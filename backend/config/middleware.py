from django.conf import settings
from django.http import JsonResponse

# Igual em frontend/vercel.json: em produção é o Vercel que serve a app.
CONTENT_SECURITY_POLICY = (
    "default-src 'self'; img-src 'self' data: blob:; object-src 'none'; "
    "base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
)


class ApiGuard:
    """Limita o tamanho dos pedidos, não deixa guardar respostas pessoais e aplica a CSP."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        is_api = request.path.startswith("/api/")
        # O DRF lê o corpo sem passar pelo limite do Django: um pedido anónimo enchia a memória.
        # Sem Content-Length, o Django trata o corpo como vazio.
        length = request.META.get("CONTENT_LENGTH") or "0"
        if is_api and length.isdecimal() and int(length) > settings.DATA_UPLOAD_MAX_MEMORY_SIZE:
            response = JsonResponse({"detail": "O pedido é grande demais."}, status=413)
        else:
            response = self.get_response(request)
        if is_api:
            # Sem isto, o Vercel responde com `public`.
            response.headers.setdefault("Cache-Control", "private, no-store")
        response.headers.setdefault("Content-Security-Policy", CONTENT_SECURITY_POLICY)
        return response
