"""Login dos membros (formacoes.restauradosnacruz.com).

Membro = qualquer usuário ATIVO do Django (a equipe cria pelo painel → Membros).
Mesmo esquema do painel: token assinado no cabeçalho Authorization, sem cookies.
"""
import json
from functools import wraps

from django.contrib.auth import authenticate, get_user_model, password_validation
from django.contrib.auth.models import update_last_login
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.core.exceptions import ValidationError
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.views.decorators.http import require_POST

from .models import Acesso

TOKEN_DIAS = 30
SAL = "formacoes-rnc"


def gerar_token(user):
    return signing.TimestampSigner(salt=SAL).sign_object({"id": user.pk, "pw": user.password[-12:]})


def usuario_do_token(token):
    try:
        dados = signing.TimestampSigner(salt=SAL).unsign_object(token, max_age=TOKEN_DIAS * 86400)
    except signing.BadSignature:
        return None
    user = get_user_model().objects.filter(pk=dados.get("id"), is_active=True).first()
    if not user or user.password[-12:] != dados.get("pw"):
        return None  # trocar a senha derruba as sessões antigas
    return user


def exige_membro(view=None, *, libera_troca=False):
    """Exige membro logado. Quem está com senha provisória só acessa o que tiver libera_troca."""
    def decorador(view):
        @csrf_exempt
        @wraps(view)
        def interna(request, *args, **kwargs):
            cab = request.headers.get("Authorization", "")
            user = usuario_do_token(cab[6:]) if cab.startswith("Token ") else None
            if not user:
                return JsonResponse({"erro": "Sua sessão expirou. Entre novamente."}, status=401)
            if not libera_troca and Acesso.precisa_trocar(user):
                return JsonResponse({"erro": "Crie sua senha para continuar.", "trocar_senha": True}, status=403)
            request.user = user
            return view(request, *args, **kwargs)
        return interna
    return decorador(view) if view else decorador


def usuario_json(user):
    return {
        "nome": user.get_full_name() or user.username,
        "primeiro_nome": user.first_name or user.username,
        "usuario": user.username,
        "email": user.email,
        "equipe": user.is_staff,
        "trocar_senha": Acesso.precisa_trocar(user),
    }


def _json(request):
    try:
        return json.loads(request.body or b"{}")
    except json.JSONDecodeError:
        return {}


@csrf_exempt
@require_POST
def login(request):
    d = _json(request)
    usuario = (d.get("usuario") or "").strip()
    # aceita o e-mail no lugar do usuário
    if "@" in usuario:
        achado = get_user_model().objects.filter(email__iexact=usuario).first()
        usuario = achado.username if achado else usuario
    user = authenticate(request, username=usuario, password=d.get("senha", ""))
    if not user:
        return JsonResponse({"erro": "Usuário ou senha incorretos."}, status=400)
    update_last_login(None, user)
    return JsonResponse({"token": gerar_token(user), "usuario": usuario_json(user)})


@exige_membro(libera_troca=True)
def eu(request):
    return JsonResponse({"usuario": usuario_json(request.user)})


def _definir_senha(user, nova):
    """Valida e grava a nova senha. Devolve a mensagem de erro, se houver."""
    try:
        password_validation.validate_password(nova, user)
    except ValidationError as e:
        return " ".join(e.messages)
    user.set_password(nova)
    user.save(update_fields=["password"])
    Acesso.marcar(user, False)
    return None


@exige_membro(libera_troca=True)
@require_POST
def trocar_senha(request):
    d = _json(request)
    user = request.user
    # no primeiro acesso (senha provisória) acabou de entrar com ela: não pede de novo
    if not Acesso.precisa_trocar(user) and not user.check_password(d.get("atual", "")):
        return JsonResponse({"erro": "A senha atual não confere."}, status=400)
    if user.check_password(d.get("nova", "")):
        return JsonResponse({"erro": "Escolha uma senha diferente da atual."}, status=400)
    erro = _definir_senha(user, d.get("nova", ""))
    if erro:
        return JsonResponse({"erro": erro}, status=400)
    return JsonResponse({"ok": True, "token": gerar_token(user), "usuario": usuario_json(user)})


# ---------------------------------------------------------------- link de nova senha
# A equipe gera o link no painel (Membros → Link de nova senha) e manda pelo WhatsApp.
# Vale por 3 dias e só uma vez: deixa de valer quando a senha muda ou a pessoa entra.

def link_redefinir(user):
    return urlsafe_base64_encode(force_bytes(user.pk)), default_token_generator.make_token(user)


def _usuario_do_link(uid, token):
    try:
        pk = force_str(urlsafe_base64_decode(uid or ""))
    except (ValueError, TypeError):
        return None
    user = get_user_model().objects.filter(pk=pk, is_active=True).first() if pk.isdigit() else None
    if user and default_token_generator.check_token(user, token or ""):
        return user
    return None


@csrf_exempt
@require_POST
def redefinir(request):
    """Sem "senha": só confere o link. Com "senha": grava e já devolve a sessão."""
    d = _json(request)
    user = _usuario_do_link(d.get("uid"), d.get("token"))
    if not user:
        return JsonResponse({"erro": "Este link não vale mais. Peça um novo para a equipe."}, status=400)
    if "senha" not in d:
        return JsonResponse({"nome": user.first_name or user.username, "usuario": user.username})
    erro = _definir_senha(user, d.get("senha") or "")
    if erro:
        return JsonResponse({"erro": erro}, status=400)
    update_last_login(None, user)
    return JsonResponse({"token": gerar_token(user), "usuario": usuario_json(user)})
