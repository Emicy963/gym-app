from rest_framework.authentication import SessionAuthentication


class ApiSessionAuthentication(SessionAuthentication):
    """Com este cabeçalho, sessão expirada dá 401 e falha de CSRF dá 403."""

    def authenticate_header(self, request):
        return "Session"


class AnonymousCsrfAuthentication(SessionAuthentication):
    """Para login e registo: o DRF só verifica CSRF em pedidos já autenticados."""

    def authenticate(self, request):
        self.enforce_csrf(request)
        return None
