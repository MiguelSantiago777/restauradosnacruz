from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

USUARIO, SENHA = "dev", "dev-restaurados"


class Command(BaseCommand):
    help = "Só em DEBUG: cria o usuário de teste do painel (dev / dev-restaurados)."

    def handle(self, *args, **opts):
        if not settings.DEBUG:
            raise CommandError("Disponível só com DEBUG=True. Em produção use createsuperuser.")
        u, _ = get_user_model().objects.get_or_create(username=USUARIO, defaults={"is_staff": True, "is_superuser": True})
        u.is_staff = u.is_superuser = True
        u.set_password(SENHA)
        u.save()
        self.stdout.write(self.style.SUCCESS(f"Usuário de teste pronto: {USUARIO} / {SENHA}"))
