from datetime import timedelta

from django.conf import settings
from django.contrib import admin
from django.contrib.auth import authenticate, login, logout, update_session_auth_hash
from django.core import signing
from django.db.models import Q
from django.http import HttpResponse
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle
from rest_framework.views import APIView

from body.models import ProgressPhoto
from body.serializers import PhotoSerializer
from core.mail import send_later
from training.models import Exercise, Program
from training.serializers import ExerciseSerializer, ProgramSerializer
from training.sync import owned_rows

from .authentication import AnonymousCsrfAuthentication
from .models import CONSENT_VERSION, PasswordReset, User, WaitingEmail
from .serializers import (
    JoinWaitingSerializer,
    LeaveWaitingSerializer,
    LoginSerializer,
    MeSerializer,
    PasswordSerializer,
    RegisterSerializer,
    ResetConfirmSerializer,
    ResetSerializer,
    WaitingSerializer,
)


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(status=status.HTTP_204_NO_CONTENT)


WELCOME_EMAIL = """A tua conta na Sópeso está criada. Falta pôr o primeiro disco na barra.

1. Escolhe um plano, em Plano: pela experiência, pelos dias e pelo foco.
2. No ginásio, abre Hoje, toca em "Começar treino" e confirma cada série.
3. No treino seguinte, a app diz-te se já podes subir a carga.

Põe a app no ecrã principal do telemóvel, para também funcionar sem rede:
- iPhone, no Safari: Partilhar, "Adicionar ao ecrã principal".
- Android, no Chrome: menu, "Instalar app".

Abrir a Sópeso: {url}

Se não foste tu a criar esta conta, usa "Esqueci-me da palavra-passe" na app: ficas com a conta e \
podes eliminá-la no Perfil."""


class RegisterView(APIView):
    authentication_classes = [AnonymousCsrfAuthentication]
    permission_classes = [AllowAny]
    throttle_scope = "auth"

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.create_user(
            serializer.validated_data["email"],
            serializer.validated_data["password"],
            consent_at=timezone.now(),
            consent_version=CONSENT_VERSION,
        )
        if settings.EMAIL_ENABLED:
            body = WELCOME_EMAIL.format(url=settings.APP_URL)
            send_later("A tua conta na Sópeso está pronta", body, user.email)
        login(request, user)
        return Response(MeSerializer(user.profile).data, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    authentication_classes = [AnonymousCsrfAuthentication]
    permission_classes = [AllowAny]
    throttle_scope = "auth"

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(
            request,
            username=serializer.validated_data["email"],
            password=serializer.validated_data["password"],
        )
        if user is None:
            raise ValidationError({"detail": "Email ou palavra-passe incorretos."})
        login(request, user)
        return Response(MeSerializer(user.profile).data)


RESET_EMAIL = """O teu código para mudar a palavra-passe da Sópeso:

{code}

Escreve-o na app nos próximos 15 minutos. Se não foste tu a pedir, ignora este email: ninguém \
entra na tua conta sem o código. Nunca o digas a ninguém."""


def resettable(email):
    # Os administradores recuperam a conta no servidor: o email não pode ser a chave do admin.
    return User.objects.filter(email=email.lower(), is_active=True, is_staff=False).first()


class ResetView(APIView):
    """Pede um código. A resposta é sempre a mesma: não diz se o email tem conta."""

    authentication_classes = [AnonymousCsrfAuthentication]
    permission_classes = [AllowAny]
    throttle_scope = "reset"

    def post(self, request):
        if not settings.EMAIL_ENABLED:
            raise ValidationError({"detail": "A recuperação por email ainda não está disponível."})
        serializer = ResetSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = resettable(serializer.validated_data["email"])
        code = user and PasswordReset.issue(user)
        if code:
            send_later("O teu código da Sópeso", RESET_EMAIL.format(code=code), user.email)
        return Response(status=status.HTTP_204_NO_CONTENT)


class ResetConfirmView(APIView):
    authentication_classes = [AnonymousCsrfAuthentication]
    permission_classes = [AllowAny]
    throttle_scope = "reset"

    def post(self, request):
        serializer = ResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = resettable(data["email"])
        if user is None or not PasswordReset.redeem(user, data["code"]):
            raise ValidationError({"code": ["Código errado ou fora do prazo. Podes pedir outro."]})
        # Mudar a palavra-passe fecha as sessões de todos os aparelhos.
        user.set_password(data["password"])
        user.save(update_fields=["password"])
        login(request, user)
        return Response(MeSerializer(user.profile).data)


class WaitingListView(APIView):
    """Entrar e sair da lista. A resposta é sempre a mesma: não diz se o email já lá estava."""

    authentication_classes = [AnonymousCsrfAuthentication]
    permission_classes = [AllowAny]
    # À parte do login: atrás do Vercel o limite é partilhado, e uma enchente aqui fechava a app.
    throttle_scope = "waiting"

    def post(self, request):
        serializer = JoinWaitingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        WaitingEmail.objects.get_or_create(email=serializer.validated_data["email"])
        return Response(status=status.HTTP_204_NO_CONTENT)

    def delete(self, request):
        """Com a ligação recebida por email: saber o email de alguém não chega para o tirar."""
        serializer = LeaveWaitingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            pk = signing.loads(serializer.validated_data["token"], salt=WaitingEmail.LEAVE_SALT)
        except signing.BadSignature as error:
            raise ValidationError({"detail": "Esta ligação não é válida. Pede outra."}) from error
        WaitingEmail.objects.filter(pk=pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


LEAVE_EMAIL = """Alguém pediu para tirar este email da lista de espera da Sópeso.

Se foste tu, confirma aqui:
{url}

Se não foste, ignora este email: continuas na lista."""
# O Brevo grátis envia 300 por dia: ninguém os pode gastar todos com pedidos destes.
MAX_LEAVE_EMAILS = 20


class LeaveWaitingView(APIView):
    """Pede a ligação para sair. A resposta é sempre a mesma, como a de entrar."""

    authentication_classes = [AnonymousCsrfAuthentication]
    permission_classes = [AllowAny]
    throttle_scope = "waiting"

    def post(self, request):
        if not settings.EMAIL_ENABLED:
            raise ValidationError({"detail": "Ainda não é possível sair por aqui."})
        serializer = WaitingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        now = timezone.now()
        entry = WaitingEmail.objects.filter(email=serializer.validated_data["email"]).first()
        today = WaitingEmail.objects.filter(leave_sent_at__gt=now - timedelta(days=1)).count()
        if entry and today < MAX_LEAVE_EMAILS:
            # Um por hora, para não servir para encher a caixa de alguém.
            free = Q(leave_sent_at=None) | Q(leave_sent_at__lt=now - timedelta(hours=1))
            if WaitingEmail.objects.filter(free, pk=entry.pk).update(leave_sent_at=now):
                body = LEAVE_EMAIL.format(url=entry.leave_url)
                send_later("Sair da lista da Sópeso", body, entry.email)
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminLoginThrottle(SimpleRateThrottle):
    scope = "auth"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": "admin", "ident": self.get_ident(request)}


def admin_login(request):
    """O login do admin não passa pelo DRF, por isso não tinha limite de tentativas."""
    if request.method == "POST" and not AdminLoginThrottle().allow_request(request, None):
        return HttpResponse("Demasiadas tentativas. Espera um minuto.", status=429)
    return admin.site.login(request)


class PasswordView(APIView):
    throttle_scope = "auth"

    def post(self, request):
        serializer = PasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new"])
        request.user.save(update_fields=["password"])
        # Esta sessão continua; as dos outros aparelhos deixam de valer.
        update_session_auth_hash(request, request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class LogoutView(APIView):
    def post(self, request):
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    def get_throttles(self):
        # Eliminar a conta verifica a palavra-passe, por isso tem o mesmo limite do login.
        if self.request.method == "DELETE":
            self.throttle_scope = "auth"
        return super().get_throttles()

    def get(self, request):
        return Response(MeSerializer(request.user.profile).data)

    def patch(self, request):
        serializer = MeSerializer(request.user.profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request):
        user = request.user
        password = request.data.get("password")
        if not isinstance(password, str) or not user.check_password(password):
            raise ValidationError({"password": ["Palavra-passe incorreta."]})
        WaitingEmail.objects.filter(email=user.email).delete()
        user.delete()
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class ExportView(APIView):
    def get(self, request):
        user = request.user
        return Response(
            {
                "account": {
                    **MeSerializer(user.profile).data,
                    "date_joined": user.date_joined,
                    "consent_at": user.consent_at,
                    "consent_version": user.consent_version,
                    "photo_consent_at": user.photo_consent_at,
                    "photo_consent_version": user.photo_consent_version,
                },
                "exercises": ExerciseSerializer(Exercise.objects.owned_by(user), many=True).data,
                "programs": ProgramSerializer(Program.objects.owned_by(user), many=True).data,
                **owned_rows(user),
                # As imagens vão à parte, em `me/export/photos/`.
                "photos": PhotoSerializer(
                    ProgressPhoto.objects.owned_by(user).defer("image"), many=True
                ).data,
            },
            headers={"Content-Disposition": 'attachment; filename="os-meus-dados.json"'},
        )
