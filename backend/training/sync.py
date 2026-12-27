"""Sincronização do registo de treino e das medições do corpo.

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


class PushSerializer(serializers.Serializer):
    # Cada item é validado à parte, para um inválido não travar a fila.
    sessions = serializers.ListField(default=list)
    sets = serializers.ListField(default=list)
    metrics = serializers.ListField(default=list)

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
        sessions = Session.objects.owned_by(request.user)
        sets = SetLog.objects.owned_by(request.user)
        metrics = BodyMetric.objects.owned_by(request.user)
        if since := params.validated_data.get("since"):
            sessions = sessions.filter(updated_at__gte=since)
            sets = sets.filter(updated_at__gte=since)
            metrics = metrics.filter(updated_at__gte=since)
        return Response(
            {
                "cursor": now,
                "sessions": SessionSerializer(sessions, many=True).data,
                "sets": SetLogSerializer(sets, many=True).data,
                "metrics": BodyMetricSerializer(metrics, many=True).data,
            }
        )

    @transaction.atomic
    def post(self, request):
        batch = PushSerializer(data=request.data)
        batch.is_valid(raise_exception=True)
        user = request.user
        now = self.lock_user()

        days = set(TrainingDay.objects.filter(program__owner=user).values_list("id", flat=True))
        exercises = set(Exercise.objects.visible_to(user).values_list("id", flat=True))

        def prepare_session(data):
            # Um dia entretanto apagado do programa não pode custar o treino ao atleta.
            if data["training_day_id"] not in days:
                data["training_day_id"] = None
            data["user_id"] = user.pk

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

        def prepare_metric(data):
            data["user_id"] = user.pk

        metric_results = push_items(
            BodyMetricSerializer, batch.validated_data["metrics"], user, now, prepare_metric
        )
        return Response(
            {"sessions": session_results, "sets": set_results, "metrics": metric_results}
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
