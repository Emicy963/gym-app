"""Catálogo global e templates. Pode correr a cada publicação: nunca altera o que já existe."""

from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from training.models import Exercise, PlannedExercise, Program, TrainingDay
from training.template_catalog import build

# nome, músculo primário, secundários, equipamento
EXERCISES = [
    ("Supino plano com barra", "chest", "triceps front_delts", "barbell"),
    ("Supino plano com halteres", "chest", "triceps front_delts", "dumbbell"),
    ("Supino inclinado com barra", "chest", "front_delts triceps", "barbell"),
    ("Supino inclinado com halteres", "chest", "front_delts triceps", "dumbbell"),
    ("Supino inclinado no Smith", "chest", "front_delts triceps", "smith"),
    ("Supino na máquina", "chest", "triceps front_delts", "machine"),
    ("Aberturas na polia", "chest", "front_delts", "cable"),
    ("Aberturas na polia de baixo para cima", "chest", "front_delts", "cable"),
    ("Aberturas na máquina", "chest", "front_delts", "machine"),
    ("Fundos nas paralelas", "chest", "triceps front_delts", "bodyweight"),
    ("Flexões", "chest", "triceps front_delts", "bodyweight"),
    ("Elevações", "back", "biceps", "bodyweight"),
    ("Puxada com pegada neutra", "back", "biceps", "cable"),
    ("Puxada com pegada larga", "back", "biceps", "cable"),
    ("Puxada unilateral na polia", "back", "biceps", "cable"),
    ("Pullover na polia", "back", "", "cable"),
    ("Pullover com halter", "back", "chest", "dumbbell"),
    ("Remada com apoio no peito", "back", "rear_delts biceps", "machine"),
    ("Remada sentada na polia", "back", "rear_delts biceps", "cable"),
    ("Remada curvada com barra", "back", "rear_delts biceps", "barbell"),
    ("Remada com halter", "back", "rear_delts biceps", "dumbbell"),
    ("Peso morto", "back", "glutes hamstrings traps", "barbell"),
    ("Encolhimentos com halteres", "traps", "forearms", "dumbbell"),
    ("Encolhimentos com barra", "traps", "forearms", "barbell"),
    ("Press militar com barra", "front_delts", "side_delts triceps", "barbell"),
    ("Press de ombros com halteres", "front_delts", "side_delts triceps", "dumbbell"),
    ("Press de ombros na máquina", "front_delts", "side_delts triceps", "machine"),
    ("Elevação lateral com halteres", "side_delts", "", "dumbbell"),
    ("Elevação lateral na polia", "side_delts", "", "cable"),
    ("Elevação lateral na máquina", "side_delts", "", "machine"),
    ("Aberturas invertidas na máquina", "rear_delts", "", "machine"),
    ("Aberturas invertidas na polia", "rear_delts", "", "cable"),
    ("Face pull", "rear_delts", "traps", "cable"),
    ("Curl com barra", "biceps", "forearms", "barbell"),
    ("Curl com halteres", "biceps", "forearms", "dumbbell"),
    ("Curl inclinado com halteres", "biceps", "", "dumbbell"),
    ("Curl martelo", "biceps", "forearms", "dumbbell"),
    ("Curl na polia", "biceps", "", "cable"),
    ("Curl Scott na máquina", "biceps", "", "machine"),
    ("Extensão de tríceps na polia", "triceps", "", "cable"),
    ("Extensão de tríceps acima da cabeça na polia", "triceps", "", "cable"),
    ("Tríceps testa", "triceps", "", "barbell"),
    ("Extensão de tríceps com halter", "triceps", "", "dumbbell"),
    ("Supino com pegada fechada", "triceps", "chest front_delts", "barbell"),
    ("Curl de punho", "forearms", "", "dumbbell"),
    ("Agachamento com barra", "quads", "glutes", "barbell"),
    ("Agachamento goblet", "quads", "glutes", "dumbbell"),
    ("Agachamento frontal", "quads", "glutes", "barbell"),
    ("Hack squat", "quads", "glutes", "machine"),
    ("Prensa de pernas", "quads", "glutes", "machine"),
    ("Prensa de pernas com pés altos", "quads", "glutes hamstrings", "machine"),
    ("Agachamento búlgaro", "quads", "glutes", "dumbbell"),
    ("Afundos com halteres", "quads", "glutes", "dumbbell"),
    ("Extensão de pernas", "quads", "", "machine"),
    ("Peso morto romeno", "hamstrings", "glutes back", "barbell"),
    ("Peso morto romeno com halteres", "hamstrings", "glutes back", "dumbbell"),
    ("Flexão de pernas deitado", "hamstrings", "", "machine"),
    ("Flexão de pernas sentado", "hamstrings", "", "machine"),
    ("Hip thrust", "glutes", "hamstrings", "barbell"),
    ("Hip thrust com halter", "glutes", "hamstrings", "dumbbell"),
    ("Abdução da anca na máquina", "glutes", "", "machine"),
    ("Extensão da anca na polia", "glutes", "hamstrings", "cable"),
    ("Gémeos em pé na máquina", "calves", "", "machine"),
    ("Gémeos sentado", "calves", "", "machine"),
    ("Gémeos em pé com halteres", "calves", "", "dumbbell"),
    ("Gémeos na prensa", "calves", "", "machine"),
    ("Crunch na polia", "abs", "", "cable"),
    ("Elevação de pernas suspenso", "abs", "", "bodyweight"),
    ("Prancha", "abs", "", "bodyweight"),
    ("Flexões com pés elevados", "chest", "triceps front_delts", "bodyweight"),
    ("Supino no chão com halteres", "chest", "triceps front_delts", "dumbbell"),
    ("Remada sentada na polia com pegada aberta", "back", "rear_delts biceps", "cable"),
    ("Remada curvada com halteres", "back", "rear_delts biceps", "dumbbell"),
    ("Aberturas invertidas com halteres", "rear_delts", "", "dumbbell"),
    ("Curl concentrado", "biceps", "", "dumbbell"),
    ("Extensão de tríceps na polia com corda", "triceps", "", "cable"),
    ("Flexões com pegada fechada", "triceps", "chest front_delts", "bodyweight"),
    ("Agachamento no Smith", "quads", "glutes", "smith"),
    ("Peso morto romeno unilateral com halter", "hamstrings", "glutes", "dumbbell"),
    ("Subidas ao banco com halteres", "glutes", "quads", "dumbbell"),
    ("Hip thrust unilateral", "glutes", "hamstrings", "bodyweight"),
    ("Ponte de glúteos com halter", "glutes", "hamstrings", "dumbbell"),
    ("Hiperextensão a 45° para glúteos", "glutes", "hamstrings back", "machine"),
    ("Gémeos unilateral com halter", "calves", "", "dumbbell"),
    ("Crunch no chão", "abs", "", "bodyweight"),
]

# Os primeiros templates. Os do catálogo estão em `training/template_catalog.py`.
# dia: (nome, dia da semana, [(exercício, séries, rep_min, rep_max, descanso)])
# fmt: off
TEMPLATES = [
    {
        "name": "Upper, Lower e PPL · 5 dias",
        "description": "Cada músculo 2 vezes por semana, com foco em peito superior, costas, "
        "deltoide lateral e pernas.",
        "level": "intermediate",
        "focus": "v_taper",
        "rir": (2, 1),
        "days": [
            ("Upper", 0, [
                ("Supino inclinado com halteres", 3, 6, 10, 150),
                ("Puxada com pegada larga", 3, 8, 12, 150),
                ("Supino na máquina", 2, 8, 12, 120),
                ("Remada sentada na polia", 3, 8, 12, 120),
                ("Elevação lateral na polia", 3, 12, 20, 90),
                ("Curl com halteres", 2, 8, 12, 90),
                ("Extensão de tríceps na polia", 2, 10, 15, 90),
            ]),
            ("Lower · quadríceps", 1, [
                ("Hack squat", 3, 6, 10, 180),
                ("Peso morto romeno", 3, 8, 10, 180),
                ("Prensa de pernas", 3, 10, 15, 150),
                ("Extensão de pernas", 2, 12, 15, 90),
                ("Flexão de pernas deitado", 3, 10, 15, 90),
                ("Gémeos em pé na máquina", 3, 10, 15, 90),
                ("Crunch na polia", 2, 10, 15, 60),
            ]),
            ("Push", 2, [
                ("Supino inclinado no Smith", 3, 6, 10, 150),
                ("Press de ombros com halteres", 2, 8, 12, 120),
                ("Aberturas na polia de baixo para cima", 3, 10, 15, 90),
                ("Elevação lateral com halteres", 4, 12, 20, 90),
                ("Extensão de tríceps acima da cabeça na polia", 3, 10, 15, 90),
                ("Fundos nas paralelas", 2, 8, 12, 120),
            ]),
            ("Pull", 3, [
                ("Puxada com pegada neutra", 3, 8, 12, 150),
                ("Remada com apoio no peito", 3, 8, 12, 150),
                ("Remada com halter", 2, 10, 15, 120),
                ("Pullover na polia", 2, 12, 15, 90),
                ("Face pull", 3, 12, 20, 90),
                ("Elevação lateral na polia", 3, 12, 20, 90),
                ("Curl inclinado com halteres", 3, 8, 12, 90),
                ("Curl martelo", 2, 10, 15, 90),
            ]),
            ("Legs · posteriores e glúteos", 4, [
                ("Agachamento búlgaro", 3, 8, 12, 120),
                ("Flexão de pernas deitado", 3, 10, 12, 90),
                ("Hip thrust", 3, 8, 12, 120),
                ("Prensa de pernas com pés altos", 2, 10, 15, 150),
                ("Extensão de pernas", 2, 12, 20, 90),
                ("Gémeos sentado", 3, 12, 20, 90),
                ("Crunch na polia", 2, 10, 15, 60),
            ]),
        ],
    },
    {
        "name": "Alto volume · 5 dias",
        "description": "Mais séries por músculo, a 2 repetições da falha. A última série vai a 1.",
        "level": "advanced",
        "focus": "balanced",
        "rir": (2, 1),
        "days": [
            ("Push", 0, [
                ("Supino inclinado com halteres", 4, 6, 10, 150),
                ("Supino na máquina", 3, 8, 12, 120),
                ("Aberturas na polia", 3, 10, 15, 90),
                ("Elevação lateral com halteres", 4, 10, 15, 90),
                ("Extensão de tríceps na polia", 3, 8, 12, 90),
                ("Extensão de tríceps acima da cabeça na polia", 3, 10, 15, 90),
            ]),
            ("Pernas · quadríceps", 1, [
                ("Hack squat", 4, 6, 10, 180),
                ("Prensa de pernas", 3, 8, 12, 150),
                ("Extensão de pernas", 3, 10, 15, 90),
                ("Flexão de pernas deitado", 3, 8, 12, 90),
                ("Gémeos em pé na máquina", 4, 8, 12, 90),
                ("Crunch na polia", 3, 10, 15, 60),
            ]),
            ("Pull", 3, [
                ("Puxada com pegada neutra", 4, 8, 12, 150),
                ("Remada com apoio no peito", 4, 8, 12, 150),
                ("Pullover na polia", 3, 10, 15, 90),
                ("Aberturas invertidas na máquina", 4, 12, 15, 90),
                ("Curl inclinado com halteres", 3, 8, 12, 90),
                ("Curl martelo", 3, 8, 12, 90),
            ]),
            ("Pernas · posteriores", 4, [
                ("Peso morto romeno", 4, 6, 10, 180),
                ("Flexão de pernas sentado", 4, 8, 12, 90),
                ("Agachamento búlgaro", 3, 8, 12, 120),
                ("Hip thrust", 3, 8, 12, 120),
                ("Gémeos sentado", 4, 10, 15, 90),
                ("Elevação de pernas suspenso", 3, 8, 15, 60),
            ]),
            ("Tronco", 5, [
                ("Supino inclinado no Smith", 4, 8, 12, 150),
                ("Puxada com pegada larga", 4, 8, 12, 150),
                ("Remada sentada na polia", 3, 8, 12, 120),
                ("Elevação lateral na polia", 4, 12, 15, 90),
                ("Curl na polia", 3, 10, 15, 90),
                ("Tríceps testa", 3, 8, 12, 90),
            ]),
        ],
    },
    {
        "name": "Baixo volume · 4 dias",
        "description": "Poucas séries, muito perto da falha, com cada músculo treinado 2 vezes.",
        "level": "intermediate",
        "focus": "low_volume",
        "rir": (1, 0),
        "days": [
            ("Tronco A", 0, [
                ("Supino inclinado com halteres", 2, 6, 10, 180),
                ("Puxada com pegada neutra", 2, 6, 10, 180),
                ("Supino na máquina", 2, 8, 12, 150),
                ("Remada com apoio no peito", 2, 6, 10, 150),
                ("Elevação lateral na polia", 2, 10, 15, 90),
                ("Curl inclinado com halteres", 2, 8, 12, 90),
                ("Extensão de tríceps na polia", 2, 8, 12, 90),
            ]),
            ("Pernas A", 1, [
                ("Hack squat", 2, 6, 10, 180),
                ("Flexão de pernas sentado", 2, 8, 12, 120),
                ("Extensão de pernas", 2, 10, 15, 120),
                ("Gémeos em pé na máquina", 2, 8, 12, 90),
                ("Crunch na polia", 2, 10, 15, 90),
            ]),
            ("Tronco B", 3, [
                ("Remada sentada na polia", 2, 6, 10, 180),
                ("Supino inclinado no Smith", 2, 6, 10, 180),
                ("Puxada com pegada larga", 2, 8, 12, 150),
                ("Aberturas na máquina", 2, 10, 15, 90),
                ("Elevação lateral com halteres", 2, 10, 15, 90),
                ("Aberturas invertidas na máquina", 2, 10, 15, 90),
                ("Curl Scott na máquina", 2, 8, 12, 90),
                ("Extensão de tríceps acima da cabeça na polia", 2, 8, 12, 90),
            ]),
            ("Pernas B", 4, [
                ("Peso morto romeno", 2, 6, 10, 180),
                ("Prensa de pernas", 2, 8, 12, 180),
                ("Flexão de pernas deitado", 2, 8, 12, 120),
                ("Hip thrust", 2, 8, 12, 150),
                ("Gémeos sentado", 2, 10, 15, 90),
            ]),
        ],
    },
]

# fmt: on
INCREMENTS = {"dumbbell": Decimal("2")}


def with_fields(template):
    """Um dos primeiros templates, com os campos de `PlannedExercise` por extenso."""
    keys = ("exercise", "sets", "rep_min", "rep_max", "rest_seconds")
    rir, rir_last = template["rir"]
    days = [
        (
            name,
            weekday,
            [
                dict(zip(keys, row, strict=True), target_rir=rir, target_rir_last=rir_last)
                for row in rows
            ],
        )
        for name, weekday, rows in template["days"]
    ]
    return template | {"days": days}


class Command(BaseCommand):
    help = "Cria o catálogo global de exercícios e os templates que ainda não existam."

    @transaction.atomic
    def handle(self, **options):
        catalog = {e.name: e for e in Exercise.objects.filter(owner=None)}
        missing = [
            Exercise(
                name=name,
                primary_muscle=primary,
                secondary_muscles=secondary.split(),
                equipment=equipment,
            )
            for name, primary, secondary, equipment in EXERCISES
            if name not in catalog
        ]
        for exercise in missing:
            exercise.full_clean()
        Exercise.objects.bulk_create(missing)
        catalog |= {e.name: e for e in missing}

        equipment = {name: exercise.equipment for name, exercise in catalog.items()}
        existing = {p.name: p for p in Program.objects.filter(owner=None)}
        days, planned, created = [], [], 0
        for template in [*map(with_fields, TEMPLATES), *build(equipment)]:
            tags = {"level": template["level"], "focus": template["focus"]}
            if old := existing.get(template["name"]):
                # Os que já existiam antes de haver experiência e foco.
                if not old.level and not old.focus:
                    Program.objects.filter(pk=old.pk).update(**tags)
                continue
            program = Program.objects.create(
                name=template["name"], description=template["description"], **tags
            )
            created += 1
            for order, (name, weekday, rows) in enumerate(template["days"]):
                day = TrainingDay(program=program, name=name, weekday=weekday, order=order)
                days.append(day)
                planned += [
                    PlannedExercise(
                        training_day=day,
                        order=i,
                        load_increment=INCREMENTS.get(equipment[row["exercise"]], Decimal("2.5")),
                        **row | {"exercise": catalog[row["exercise"]]},
                    )
                    for i, row in enumerate(rows)
                ]
        TrainingDay.objects.bulk_create(days)
        PlannedExercise.objects.bulk_create(planned)
        self.stdout.write(f"{len(missing)} exercícios e {created} templates criados.")
