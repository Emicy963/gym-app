"""Conta de demonstração, com 12 semanas de treinos, medições e uma fase, para ver a app cheia."""

import random
import uuid
from datetime import date, datetime, time, timedelta

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from accounts.models import CONSENT_VERSION, User
from body.models import BodyMetric
from nutrition.models import NutritionTarget, Phase
from training.models import Program, Session, SetLog, SetType
from training.views import clone_program

EMAIL = "demo@example.com"
PASSWORD = "demonstracao-local-2026"
TEMPLATE = "Alto volume · 5 dias"
WEEKS = 12

# Carga da primeira semana. O que falta aqui começa em 20 kg.
LOADS = {
    "Supino inclinado com halteres": 28,
    "Supino na máquina": 60,
    "Aberturas na polia": 15,
    "Elevação lateral com halteres": 10,
    "Extensão de tríceps na polia": 25,
    "Hack squat": 90,
    "Prensa de pernas": 160,
    "Extensão de pernas": 50,
    "Flexão de pernas deitado": 40,
    "Gémeos em pé na máquina": 80,
    "Crunch na polia": 35,
    "Puxada com pegada neutra": 60,
    "Remada com apoio no peito": 50,
    "Curl inclinado com halteres": 12,
    "Curl martelo": 14,
    "Peso morto romeno": 90,
    "Flexão de pernas sentado": 45,
    "Hip thrust": 100,
    "Gémeos sentado": 40,
    "Elevação de pernas suspenso": 0,
    "Supino inclinado no Smith": 60,
    "Puxada com pegada larga": 55,
    "Remada sentada na polia": 55,
    "Elevação lateral na polia": 7.5,
}
STALLED = "Supino na máquina"  # desce nas últimas 2 sessões, para se ver o alerta de estagnação

# Primeira medição e quanto muda até à última.
SIZES = {
    "waist_cm": (81, 1.5),
    "chest_cm": (105, 2.5),
    "shoulders_cm": (122, 3),
    "arm_right_cm": (38.5, 1.3),
    "arm_left_cm": (38, 1.4),
    "forearm_right_cm": (30.5, 0.5),
    "forearm_left_cm": (30, 0.6),
    "thigh_right_cm": (59, 2),
    "thigh_left_cm": (58.5, 2.1),
    "calf_right_cm": (38, 0.7),
    "calf_left_cm": (37.8, 0.8),
}


class Command(BaseCommand):
    help = "Cria de novo a conta de demonstração. Só em desenvolvimento."

    def handle(self, **options):
        # A palavra-passe é pública: em produção seria uma porta aberta.
        if not settings.DEBUG:
            raise CommandError("A conta de demonstração só existe em desenvolvimento.")
        call_command("seed", stdout=self.stdout)
        create_demo()
        self.stdout.write(f"Conta de demonstração pronta: {EMAIL} · {PASSWORD}")


@transaction.atomic
def create_demo():
    User.objects.filter(email=EMAIL).delete()
    now = timezone.now()
    user = User.objects.create_user(
        EMAIL, PASSWORD, consent_at=now, consent_version=CONSENT_VERSION
    )
    profile = user.profile
    profile.sex, profile.birth_date, profile.height_cm = "male", date(2000, 5, 14), 180
    profile.activity_level = "moderate"
    profile.save()
    program = clone_program(Program.objects.get(owner=None, name=TEMPLATE), user)
    rng = random.Random(1)  # sempre os mesmos números
    synced = {"client_updated_at": now, "updated_at": now}
    today = timezone.localdate()
    monday = today - timedelta(days=today.weekday())
    start = monday - timedelta(weeks=WEEKS - 1)
    add_training(user, program, start, today, rng, synced)
    # Até ontem, para o formulário de hoje aparecer vazio.
    add_metrics(user, start, today - timedelta(days=1), rng, synced)
    add_phase(user, today, rng, synced)


def add_training(user, program, start, today, rng, synced):
    sessions, sets = [], []
    done = {}  # séries de cada sessão, por exercício planeado
    state = {}  # carga e repetições a mais que o mínimo, por exercício planeado
    days = list(program.days.prefetch_related("exercises__exercise"))
    for week in range(WEEKS):
        for day in days:
            date = start + timedelta(weeks=week, days=day.weekday)
            if date >= today or (week < WEEKS - 2 and rng.random() < 0.08):
                continue
            clock = timezone.make_aware(datetime.combine(date, time(18, rng.randrange(30))))
            session = Session(
                id=uuid.UUID(int=rng.getrandbits(128), version=4),
                user=user,
                training_day=day,
                name=day.name,
                date=date,
                started_at=clock,
                **synced,
            )
            sessions.append(session)
            for planned in day.exercises.all():
                load, extra = state.get(planned.pk, (LOADS.get(planned.exercise.name, 20), 0))
                logs = []
                for number in range(1, planned.sets + 1):
                    clock += timedelta(seconds=planned.rest_seconds + 45)
                    # O cansaço tira uma repetição às últimas séries, até chegar ao topo da faixa.
                    tired = 1 if number > 2 and extra < planned.rep_max - planned.rep_min else 0
                    logs.append(
                        SetLog(
                            id=uuid.UUID(int=rng.getrandbits(128), version=4),
                            session=session,
                            exercise=planned.exercise,
                            set_number=number,
                            load_kg=load,
                            reps=max(planned.rep_min, planned.rep_min + extra - tired),
                            rir=planned.target_rir_last
                            if number == planned.sets
                            else planned.target_rir,
                            set_type=SetType.WORK,
                            performed_at=clock,
                            **synced,
                        )
                    )
                sets += logs
                done.setdefault(planned.pk, (planned, []))[1].append(logs)
                extra += rng.choice([1, 1, 2])
                if logs[-1].reps == planned.rep_max:
                    load, extra = load + float(planned.load_increment if load else 0), 0
                state[planned.pk] = load, min(extra, planned.rep_max - planned.rep_min)
            session.ended_at = clock
    for planned, history in done.values():
        if planned.exercise.name == STALLED:
            for drop, logs in enumerate(history[-3:]):
                for log in logs:
                    log.load_kg, log.reps = history[-3][0].load_kg, planned.rep_max - 1 - drop
    Session.objects.bulk_create(sessions)
    SetLog.objects.bulk_create(sets)


def add_metrics(user, start, end, rng, synced):
    total = (end - start).days
    metrics = []
    for day in range(total + 1):
        done = day / total
        values = {}
        if (total - day) % 14 == 0:
            values = {
                name: round(first + change * done + rng.uniform(-0.2, 0.2), 1)
                for name, (first, change) in SIZES.items()
            }
        # Peso parado nas últimas 3 semanas, com pesagens suficientes para haver uma revisão.
        recent = total - day < 21
        if values or recent or rng.random() < 0.75:
            metrics.append(
                BodyMetric(
                    id=uuid.UUID(int=rng.getrandbits(128), version=4),
                    user=user,
                    date=start + timedelta(days=day),
                    weight_kg=round(81 + 3 * min(done, 1 - 21 / total) + rng.uniform(-0.7, 0.7), 1),
                    **values,
                    **synced,
                )
            )
    BodyMetric.objects.bulk_create(metrics)


def add_phase(user, today, rng, synced):
    """Construção com uma revisão já aceite e outra à espera."""
    start = today - timedelta(days=35)
    phase = Phase.objects.create(
        id=uuid.UUID(int=rng.getrandbits(128), version=4),
        user=user,
        kind=Phase.Kind.BULK,
        start_date=start,
        rate_min="0.30",
        rate_max="0.48",
        resting_kcal=1835,
        **synced,
    )
    for date_, kcal, carbs, reason, change in [
        (start, 3000, 410, NutritionTarget.Reason.START, None),
        (start + timedelta(days=21), 3150, 445, NutritionTarget.Reason.BELOW, "0.12"),
    ]:
        NutritionTarget.objects.create(
            id=uuid.UUID(int=rng.getrandbits(128), version=4),
            phase=phase,
            date=date_,
            kcal=kcal,
            protein_g=150,
            fat_g=85,
            carbs_g=carbs,
            reason=reason,
            weekly_change_kg=change,
            **synced,
        )
