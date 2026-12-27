"""Sincronização dos treinos, das medições do corpo, das fases e das metas nutricionais.

GET  sync/?since=<cursor>  tudo o que mudou desde o cursor, incluindo apagados.
POST sync/                 upsert por UUID; ganha o `client_updated_at` mais recente, por item.

Cada item enviado recebe um estado e nunca bloqueia os restantes:
  applied   gravado (repetir o envio é seguro)
  stale     o servidor tem uma versão mais recente, devolvida em `current`
  rejected  inválido, com o motivo em `errors`

O cliente deve fazer crescer sempre o `client_updated_at` de um item (max(agora, anterior + 1 ms)):
se o relógio do telemóvel recuar, uma correção pareceria mais antiga do que o original.
"""

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import NotAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from body.models import BodyMetric
from nutrition.models import NutritionTarget, Phase

from .models import Exercise, Session, SetLog, TrainingDay

MAX_ITEMS = 500
SYNC_FIELDS = ["id", "client_updated_at", "deleted_at"]


class SessionSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField()
    training_day = serializers.IntegerField(source="training_day_id", allow_null=True)

    class Meta:
        model = Session
        fields = [*SYNC_FIELDS, "training_day", "name", "date", "started_at", "ended_at"]


class SetLogSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField()
    session = serializers.UUIDField(source="session_id")
    exercise = serializers.IntegerField(source="exercise_id")

    class Meta:
        model = SetLog
        fields = [
            *SYNC_FIELDS,
            "session",
            "exercise",
            "set_number",
            "load_kg",
            "reps",
            "rir",
            "set_type",
            "performed_at",
        ]


class BodyMetricSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField()

    class Meta:
        model = BodyMetric
        fields = [*SYNC_FIELDS, "date", *BodyMetric.MEASURES]


class PhaseSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField()

    class Meta:
        model = Phase
        fields = [
            *SYNC_FIELDS,
            "kind",
            "start_date",
            "end_date",
            "rate_min",
            "rate_max",
            "resting_kcal",
        ]

    def validate(self, attrs):
        if attrs.get("end_date") and attrs["end_date"] < attrs["start_date"]:
            raise serializers.ValidationError({"end_date": ["Tem de ser depois do início."]})
        if attrs["rate_min"] > attrs["rate_max"]:
            raise serializers.ValidationError({"rate_min": ["Tem de ser menor que o máximo."]})
        return attrs


class NutritionTargetSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField()
    phase = serializers.UUIDField(source="phase_id")

    class Meta:
        model = NutritionTarget
        fields = [
            *SYNC_FIELDS,
            "phase",
            "date",
            "kcal",
            "protein_g",
            "fat_g",
            "carbs_g",
            "reason",
            "accepted",
            "weekly_change_kg",
        ]


# O que se sincroniza, com o nome que tem nos pedidos, nas respostas e na exportação.
SYNCED = {
    "sessions": SessionSerializer,
    "sets": SetLogSerializer,
    "metrics": BodyMetricSerializer,
    "phases": PhaseSerializer,
    "targets": NutritionTargetSerializer,
}


def owned_rows(user, **filters):
    return {
        name: serializer(
            serializer.Meta.model.objects.owned_by(user).filter(**filters), many=True
        ).data
        for name, serializer in SYNCED.items()
    }


class PushSerializer(serializers.Serializer):
    # Cada item é validado à parte, para um inválido não travar a fila.
    sessions = serializers.ListField(default=list)
    sets = serializers.ListField(default=list)
    metrics = serializers.ListField(default=list)
    phases = serializers.ListField(default=list)
    targets = serializers.ListField(default=list)

    def validate(self, attrs):
        if sum(map(len, attrs.values())) > MAX_ITEMS:
            raise serializers.ValidationError(f"No máximo {MAX_ITEMS} itens por pedido.")
        return attrs


class PullSerializer(serializers.Serializer):
    since = serializers.DateTimeField(required=False)


class SyncView(APIView):
    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        # Se outra janela mudou de conta, o cookie já não é do dono dos dados locais.
        if request.headers.get("X-User-Id", str(request.user.pk)) != str(request.user.pk):
            raise NotAuthenticated("A sessão é de outra conta.")

    def lock_user(self):
        """Põe em fila os pedidos do mesmo utilizador e devolve a hora já dentro da fila.

        Assim nenhuma gravação fica com hora anterior a um cursor já entregue.
        """
        User.objects.select_for_update().get(pk=self.request.user.pk)
        return timezone.now()

    @transaction.atomic
    def get(self, request):
        # shortcut: histórico inteiro no primeiro pedido; paginar quando passar de alguns MB.
        params = PullSerializer(data=request.query_params)
        params.is_valid(raise_exception=True)
        now = self.lock_user()
        since = params.validated_data.get("since")
        changed = {"updated_at__gte": since} if since else {}
        return Response({"cursor": now, **owned_rows(request.user, **changed)})

    @transaction.atomic
    def post(self, request):
        batch = PushSerializer(data=request.data)
        batch.is_valid(raise_exception=True)
        user = request.user
        now = self.lock_user()

        days = set(TrainingDay.objects.filter(program__owner=user).values_list("id", flat=True))
        exercises = set(Exercise.objects.visible_to(user).values_list("id", flat=True))

        def set_owner(data):
            data["user_id"] = user.pk

        def prepare_session(data):
            # Um dia entretanto apagado do programa não pode custar o treino ao atleta.
            if data["training_day_id"] not in days:
                data["training_day_id"] = None
            set_owner(data)

        session_results = push_items(
            SessionSerializer, batch.validated_data["sessions"], user, now, prepare_session
        )
        sessions = set(Session.objects.owned_by(user).values_list("id", flat=True))

        def prepare_set(data):
            if data["session_id"] not in sessions:
                raise serializers.ValidationError({"session": ["Sessão desconhecida."]})
            if data["exercise_id"] not in exercises:
                raise serializers.ValidationError({"exercise": ["Exercício desconhecido."]})

        set_results = push_items(
            SetLogSerializer, batch.validated_data["sets"], user, now, prepare_set
        )

        metric_results = push_items(
            BodyMetricSerializer, batch.validated_data["metrics"], user, now, set_owner
        )
        phase_results = push_items(
            PhaseSerializer, batch.validated_data["phases"], user, now, set_owner
        )
        phases = set(Phase.objects.owned_by(user).values_list("id", flat=True))

        def prepare_target(data):
            if data["phase_id"] not in phases:
                raise serializers.ValidationError({"phase": ["Fase desconhecida."]})

        target_results = push_items(
            NutritionTargetSerializer, batch.validated_data["targets"], user, now, prepare_target
        )
        return Response(
            {
                "sessions": session_results,
                "sets": set_results,
                "metrics": metric_results,
                "phases": phase_results,
                "targets": target_results,
            }
        )


def push_items(serializer_class, items, user, now, prepare):
    model = serializer_class.Meta.model
    batch = [serializer_class(data=item) for item in items]
    ids = [serializer.validated_data["id"] for serializer in batch if serializer.is_valid()]
    stored = model.objects.in_bulk(ids)
    owned = set(model.objects.owned_by(user).filter(pk__in=ids).values_list("pk", flat=True))
    foreign = stored.keys() - owned

    def push(item, serializer):
        try:
            serializer.is_valid(raise_exception=True)
            data = dict(serializer.validated_data)
            if data["id"] in foreign:
                raise serializers.ValidationError({"id": ["Identificador inválido."]})
            prepare(data)
        except serializers.ValidationError as error:
            item_id = item.get("id") if isinstance(item, dict) else None
            return {"id": item_id, "status": "rejected", "errors": error.detail}

        # Um relógio adiantado não pode ganhar a alterações futuras.
        data["client_updated_at"] = min(data["client_updated_at"], now)
        existing = stored.get(data["id"])
        if existing and existing.client_updated_at > data["client_updated_at"]:
            current = serializer_class(existing).data
            return {"id": current["id"], "status": "stale", "current": current}

        row = model(**data, updated_at=now)
        row.save(force_insert=not existing, force_update=bool(existing))
        stored[row.pk] = row  # o mesmo id pode vir repetido no lote
        return {"id": str(row.pk), "status": "applied"}

    return [push(item, serializer) for item, serializer in zip(items, batch, strict=True)]
