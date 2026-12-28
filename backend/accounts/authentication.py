from rest_framework.authentication import SessionAuthentication
from rest_framework.exceptions import NotAuthenticated


class ApiSessionAuthentication(SessionAuthentication):
    """Com este cabeçalho, sessão expirada dá 401 e falha de CSRF dá 403."""

    def authenticate(self, request):
        result = super().authenticate(request)
        # Se outra janela mudou de conta, o cookie já não é do dono dos dados locais.
        if result and request.headers.get("X-User-Id", str(result[0].pk)) != str(result[0].pk):
            raise NotAuthenticated("A sessão é de outra conta.")
        return result

    def authenticate_header(self, request):
        return "Session"


class AnonymousCsrfAuthentication(SessionAuthentication):
    """Para login e registo: o DRF só verifica CSRF em pedidos já autenticados."""

    def authenticate(self, request):
        self.enforce_csrf(request)
        return None
