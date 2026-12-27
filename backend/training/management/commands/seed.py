"""Catálogo global e templates. Pode correr a cada publicação: nunca altera o que já existe."""

from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from training.models import Exercise, PlannedExercise, Program, TrainingDay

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
]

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
        "focus": "balanced",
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
    {
        "name": "Corpo inteiro · 2 dias",
        "description": "Para começar com pouco tempo: o corpo todo em 2 treinos, com máquinas e "
        "exercícios fáceis de aprender.",
        "level": "beginner",
        "focus": "balanced",
        "rir": (3, 2),
        "days": [
            ("Corpo inteiro A", 0, [
                ("Prensa de pernas", 3, 8, 12, 120),
                ("Supino na máquina", 3, 8, 12, 120),
                ("Puxada com pegada neutra", 3, 8, 12, 120),
                ("Flexão de pernas deitado", 2, 10, 15, 90),
                ("Elevação lateral com halteres", 2, 12, 15, 60),
                ("Gémeos na prensa", 2, 10, 15, 60),
                ("Crunch na polia", 2, 10, 15, 60),
            ]),
            ("Corpo inteiro B", 3, [
                ("Peso morto romeno com halteres", 3, 8, 12, 120),
                ("Supino inclinado com halteres", 3, 8, 12, 120),
                ("Remada sentada na polia", 3, 8, 12, 120),
                ("Extensão de pernas", 2, 10, 15, 90),
                ("Hip thrust", 2, 8, 12, 120),
                ("Curl com halteres", 2, 8, 12, 60),
                ("Extensão de tríceps na polia", 2, 10, 15, 60),
            ]),
        ],
    },
    {
        "name": "Corpo inteiro · 3 dias",
        "description": "O melhor ponto de partida para a maioria: peito, costas e pernas 3 vezes por "
        "semana, longe da falha, para aprender os movimentos.",
        "level": "beginner",
        "focus": "balanced",
        "rir": (3, 2),
        "days": [
            ("Corpo inteiro A", 0, [
                ("Prensa de pernas", 3, 8, 12, 120),
                ("Supino na máquina", 3, 8, 12, 120),
                ("Puxada com pegada neutra", 3, 8, 12, 120),
                ("Flexão de pernas sentado", 2, 10, 15, 90),
                ("Elevação lateral com halteres", 2, 12, 15, 60),
                ("Crunch na polia", 2, 10, 15, 60),
            ]),
            ("Corpo inteiro B", 2, [
                ("Peso morto romeno com halteres", 3, 8, 12, 120),
                ("Remada com apoio no peito", 3, 8, 12, 120),
                ("Press de ombros com halteres", 2, 8, 12, 120),
                ("Hip thrust", 3, 8, 12, 120),
                ("Extensão de pernas", 2, 10, 15, 90),
                ("Curl com halteres", 2, 8, 12, 60),
                ("Gémeos em pé na máquina", 2, 10, 15, 60),
            ]),
            ("Corpo inteiro C", 4, [
                ("Hack squat", 3, 8, 12, 120),
                ("Supino inclinado com halteres", 3, 8, 12, 120),
                ("Remada sentada na polia", 3, 8, 12, 120),
                ("Flexão de pernas deitado", 2, 10, 15, 90),
                ("Elevação lateral na polia", 2, 12, 15, 60),
                ("Extensão de tríceps na polia", 2, 10, 15, 60),
                ("Gémeos sentado", 2, 12, 15, 60),
            ]),
        ],
    },
    {
        "name": "Halteres em casa · 3 dias",
        "description": "Só com halteres e um banco. O corpo todo em 3 treinos, para quem não tem "
        "ginásio.",
        "level": "beginner",
        "focus": "balanced",
        "rir": (2, 1),
        "days": [
            ("Casa A", 0, [
                ("Agachamento goblet", 3, 10, 15, 120),
                ("Supino plano com halteres", 3, 8, 12, 120),
                ("Remada com halter", 3, 8, 12, 90),
                ("Elevação lateral com halteres", 3, 12, 20, 60),
                ("Extensão de tríceps com halter", 3, 10, 15, 60),
            ]),
            ("Casa B", 2, [
                ("Peso morto romeno com halteres", 3, 8, 12, 120),
                ("Press de ombros com halteres", 3, 8, 12, 120),
                ("Pullover com halter", 3, 10, 15, 90),
                ("Hip thrust com halter", 3, 10, 15, 90),
                ("Curl com halteres", 3, 8, 12, 60),
                ("Gémeos em pé com halteres", 3, 12, 20, 60),
            ]),
            ("Casa C", 4, [
                ("Agachamento búlgaro", 3, 8, 12, 120),
                ("Supino inclinado com halteres", 3, 8, 12, 120),
                ("Remada com halter", 3, 10, 15, 90),
                ("Peso morto romeno com halteres", 2, 10, 15, 120),
                ("Elevação lateral com halteres", 2, 12, 20, 60),
                ("Curl martelo", 2, 10, 15, 60),
            ]),
        ],
    },
    {
        "name": "Upper e lower · 4 dias",
        "description": "O passo a seguir ao corpo inteiro: 2 treinos de tronco e 2 de pernas, com cada"
        " músculo 2 vezes por semana.",
        "level": "intermediate",
        "focus": "balanced",
        "rir": (2, 1),
        "days": [
            ("Upper A", 0, [
                ("Supino plano com barra", 3, 6, 10, 150),
                ("Remada com apoio no peito", 3, 8, 12, 150),
                ("Supino inclinado com halteres", 3, 8, 12, 120),
                ("Puxada com pegada larga", 3, 8, 12, 120),
                ("Elevação lateral com halteres", 3, 12, 20, 90),
                ("Curl com barra", 2, 8, 12, 90),
                ("Extensão de tríceps na polia", 2, 10, 15, 90),
            ]),
            ("Lower A", 1, [
                ("Agachamento com barra", 3, 6, 10, 180),
                ("Peso morto romeno", 3, 8, 10, 180),
                ("Extensão de pernas", 3, 10, 15, 90),
                ("Flexão de pernas sentado", 2, 10, 15, 90),
                ("Gémeos em pé na máquina", 3, 10, 15, 90),
                ("Crunch na polia", 2, 10, 15, 60),
            ]),
            ("Upper B", 3, [
                ("Puxada com pegada neutra", 3, 8, 12, 150),
                ("Supino na máquina", 3, 8, 12, 120),
                ("Remada sentada na polia", 3, 8, 12, 120),
                ("Press de ombros na máquina", 2, 8, 12, 120),
                ("Elevação lateral na polia", 3, 12, 20, 90),
                ("Face pull", 2, 12, 20, 90),
                ("Curl inclinado com halteres", 2, 8, 12, 90),
                ("Extensão de tríceps acima da cabeça na polia", 2, 10, 15, 90),
            ]),
            ("Lower B", 4, [
                ("Prensa de pernas", 3, 8, 12, 150),
                ("Flexão de pernas deitado", 3, 8, 12, 90),
                ("Hip thrust", 3, 8, 12, 120),
                ("Agachamento búlgaro", 2, 8, 12, 120),
                ("Gémeos sentado", 3, 12, 20, 90),
                ("Elevação de pernas suspenso", 2, 8, 15, 60),
            ]),
        ],
    },
    {
        "name": "Glúteos e pernas · 3 dias",
        "description": "Para começar com prioridade nos glúteos, treinados nos 3 dias, sem deixar "
        "costas, peito e ombros para trás.",
        "level": "beginner",
        "focus": "glutes",
        "rir": (3, 2),
        "days": [
            ("Glúteos e corpo A", 0, [
                ("Hip thrust", 3, 8, 12, 120),
                ("Prensa de pernas", 3, 8, 12, 120),
                ("Puxada com pegada neutra", 3, 8, 12, 120),
                ("Supino na máquina", 2, 8, 12, 120),
                ("Flexão de pernas deitado", 2, 10, 15, 90),
                ("Abdução da anca na máquina", 3, 15, 20, 60),
            ]),
            ("Glúteos e corpo B", 2, [
                ("Peso morto romeno com halteres", 3, 8, 12, 120),
                ("Extensão da anca na polia", 3, 12, 15, 60),
                ("Remada sentada na polia", 3, 8, 12, 120),
                ("Press de ombros com halteres", 2, 8, 12, 120),
                ("Extensão de pernas", 2, 10, 15, 90),
                ("Crunch na polia", 2, 10, 15, 60),
            ]),
            ("Glúteos e corpo C", 4, [
                ("Hip thrust", 3, 10, 15, 120),
                ("Prensa de pernas com pés altos", 3, 10, 15, 120),
                ("Supino inclinado com halteres", 2, 8, 12, 120),
                ("Puxada com pegada larga", 2, 8, 12, 120),
                ("Elevação lateral com halteres", 3, 12, 15, 60),
                ("Abdução da anca na máquina", 3, 15, 20, 60),
            ]),
        ],
    },
    {
        "name": "Glúteos e pernas · 4 dias",
        "description": "Glúteos como prioridade, com carga pesada e trabalho isolado. Os superiores "
        "mantêm-se, com menos séries.",
        "level": "intermediate",
        "focus": "glutes",
        "rir": (2, 1),
        "days": [
            ("Glúteos e posteriores", 0, [
                ("Hip thrust", 4, 6, 10, 150),
                ("Peso morto romeno", 3, 8, 10, 150),
                ("Flexão de pernas sentado", 3, 10, 15, 90),
                ("Extensão da anca na polia", 3, 12, 15, 60),
                ("Abdução da anca na máquina", 3, 15, 20, 60),
            ]),
            ("Superiores", 1, [
                ("Puxada com pegada neutra", 3, 8, 12, 120),
                ("Supino inclinado com halteres", 3, 8, 12, 120),
                ("Remada com apoio no peito", 3, 8, 12, 120),
                ("Elevação lateral na polia", 3, 12, 20, 60),
                ("Curl com halteres", 2, 8, 12, 60),
                ("Extensão de tríceps na polia", 2, 10, 15, 60),
            ]),
            ("Glúteos e quadríceps", 3, [
                ("Agachamento com barra", 3, 6, 10, 180),
                ("Hip thrust", 3, 10, 15, 120),
                ("Agachamento búlgaro", 3, 8, 12, 120),
                ("Extensão de pernas", 2, 12, 15, 90),
                ("Abdução da anca na máquina", 2, 15, 20, 60),
                ("Gémeos em pé na máquina", 3, 10, 15, 60),
            ]),
            ("Superiores e posteriores", 5, [
                ("Remada sentada na polia", 3, 8, 12, 120),
                ("Supino na máquina", 2, 8, 12, 120),
                ("Press de ombros com halteres", 2, 8, 12, 120),
                ("Elevação lateral com halteres", 3, 12, 20, 60),
                ("Peso morto romeno com halteres", 3, 10, 12, 120),
                ("Extensão da anca na polia", 2, 12, 15, 60),
                ("Crunch na polia", 3, 10, 15, 60),
            ]),
        ],
    },
    {
        "name": "Shape em V · 4 dias",
        "description": "Ombros e costas mais largos, para a cintura parecer mais fina: mais séries de costas "
        "e deltoide lateral, com pernas a acompanhar.",
        "level": "intermediate",
        "focus": "v_taper",
        "rir": (2, 1),
        "days": [
            ("Costas e ombros", 0, [
                ("Puxada com pegada larga", 4, 8, 12, 150),
                ("Remada com apoio no peito", 3, 8, 12, 150),
                ("Pullover na polia", 2, 12, 15, 90),
                ("Elevação lateral com halteres", 4, 12, 20, 90),
                ("Face pull", 3, 12, 20, 90),
                ("Curl inclinado com halteres", 3, 8, 12, 90),
            ]),
            ("Pernas", 1, [
                ("Hack squat", 3, 6, 10, 180),
                ("Peso morto romeno", 3, 8, 10, 180),
                ("Hip thrust", 2, 8, 12, 120),
                ("Extensão de pernas", 3, 10, 15, 90),
                ("Flexão de pernas deitado", 3, 10, 15, 90),
                ("Gémeos em pé na máquina", 4, 8, 12, 90),
                ("Crunch na polia", 2, 10, 15, 60),
            ]),
            ("Peito e ombros", 3, [
                ("Supino inclinado com halteres", 4, 6, 10, 150),
                ("Supino na máquina", 3, 8, 12, 120),
                ("Press de ombros com halteres", 2, 8, 12, 120),
                ("Elevação lateral na polia", 4, 12, 20, 90),
                ("Extensão de tríceps na polia", 3, 10, 15, 90),
            ]),
            ("Costas, peito e pernas", 5, [
                ("Puxada com pegada neutra", 3, 8, 12, 150),
                ("Supino inclinado no Smith", 2, 8, 12, 120),
                ("Remada sentada na polia", 3, 8, 12, 120),
                ("Prensa de pernas", 3, 8, 12, 150),
                ("Flexão de pernas sentado", 3, 10, 15, 90),
                ("Elevação lateral na máquina", 2, 12, 20, 60),
                ("Gémeos sentado", 3, 12, 20, 60),
            ]),
        ],
    },
    {
        "name": "Classic Physique · 5 dias",
        "description": "Para quem prepara o palco ou já treina há anos: ombros, costas, peito "
        "superior, quadríceps e gémeos, com cada músculo 2 vezes por semana.",
        "level": "advanced",
        "focus": "v_taper",
        "rir": (2, 1),
        "days": [
            ("Peito e ombros", 0, [
                ("Supino inclinado com halteres", 4, 6, 10, 150),
                ("Supino na máquina", 3, 8, 12, 120),
                ("Aberturas na polia de baixo para cima", 2, 12, 15, 90),
                ("Elevação lateral com halteres", 4, 12, 20, 90),
                ("Extensão de tríceps acima da cabeça na polia", 3, 10, 15, 90),
            ]),
            ("Pernas · quadríceps", 1, [
                ("Hack squat", 4, 6, 10, 180),
                ("Prensa de pernas", 3, 10, 15, 150),
                ("Extensão de pernas", 3, 12, 15, 90),
                ("Flexão de pernas deitado", 3, 10, 15, 90),
                ("Gémeos em pé na máquina", 4, 8, 12, 90),
                ("Elevação de pernas suspenso", 3, 8, 15, 60),
            ]),
            ("Costas", 3, [
                ("Puxada com pegada larga", 4, 8, 12, 150),
                ("Remada com apoio no peito", 4, 8, 12, 150),
                ("Puxada unilateral na polia", 3, 10, 12, 90),
                ("Pullover na polia", 2, 12, 15, 90),
                ("Aberturas invertidas na máquina", 4, 12, 20, 90),
                ("Curl inclinado com halteres", 3, 8, 12, 90),
            ]),
            ("Pernas · posteriores", 4, [
                ("Peso morto romeno", 4, 6, 10, 180),
                ("Flexão de pernas sentado", 4, 8, 12, 90),
                ("Extensão de pernas", 3, 12, 20, 90),
                ("Hip thrust", 2, 8, 12, 120),
                ("Gémeos sentado", 4, 12, 20, 90),
                ("Crunch na polia", 3, 10, 15, 60),
            ]),
            ("Ombros, peito e braços", 5, [
                ("Supino inclinado no Smith", 3, 8, 12, 150),
                ("Puxada com pegada neutra", 3, 8, 12, 120),
                ("Press de ombros na máquina", 2, 8, 12, 120),
                ("Elevação lateral na polia", 4, 12, 20, 90),
                ("Curl com barra", 3, 8, 12, 90),
                ("Extensão de tríceps na polia", 3, 10, 15, 90),
            ]),
        ],
    },
]

# fmt: on
INCREMENTS = {"dumbbell": Decimal("2")}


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

        created = 0
        for template in TEMPLATES:
            tags = {"level": template["level"], "focus": template["focus"]}
            existing = Program.objects.filter(owner=None, name=template["name"])
            if existing.exists():
                # Os que já existiam antes de haver experiência e foco.
                existing.filter(level="", focus="").update(**tags)
                continue
            program = Program.objects.create(
                name=template["name"], description=template["description"], **tags
            )
            rir, rir_last = template["rir"]
            for order, (name, weekday, planned) in enumerate(template["days"]):
                day = TrainingDay.objects.create(
                    program=program, name=name, weekday=weekday, order=order
                )
                PlannedExercise.objects.bulk_create(
                    PlannedExercise(
                        training_day=day,
                        order=i,
                        exercise=catalog[exercise],
                        sets=sets,
                        rep_min=rep_min,
                        rep_max=rep_max,
                        rest_seconds=rest,
                        target_rir=rir,
                        target_rir_last=rir_last,
                        load_increment=INCREMENTS.get(catalog[exercise].equipment, Decimal("2.5")),
                    )
                    for i, (exercise, sets, rep_min, rep_max, rest) in enumerate(planned)
                )
            created += 1
        self.stdout.write(f"{len(missing)} exercícios e {created} templates criados.")
