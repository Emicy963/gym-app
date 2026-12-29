import json
import logging
from email.utils import parseaddr
from threading import Thread
from urllib.request import Request, urlopen

from django.conf import settings
from django.core.mail import send_mail
from django.core.mail.backends.base import BaseEmailBackend

logger = logging.getLogger(__name__)
API = "https://api.brevo.com/v3/smtp/email"


class BrevoBackend(BaseEmailBackend):
    """Envia pela API, em HTTPS: o Render grátis bloqueia as portas de SMTP."""

    def send_messages(self, email_messages):
        for message in email_messages:
            name, address = parseaddr(message.from_email)
            body = {
                "sender": {"name": name, "email": address},
                "to": [{"email": to} for to in message.to],
                "subject": message.subject,
                "textContent": message.body,
            }
            request = Request(
                API,
                data=json.dumps(body).encode(),
                headers={"api-key": settings.BREVO_API_KEY, "Content-Type": "application/json"},
            )
            with urlopen(request, timeout=10):
                pass
        return len(email_messages)


def send_later(subject, body, to):
    """Sem esperar: o tempo de resposta diria se o email tem conta."""

    def send():
        try:
            send_mail(subject, body, None, [to])
        except Exception:
            # Sem o corpo nem o destinatário: o registo do servidor não é sítio para um código.
            logger.exception("Falhou o envio de um email.")

    Thread(target=send).start()
