"""Login do painel (painel.restauradosnacruz.com).

Usa os mesmos usuários do Django (precisam ser "membro da equipe"). O login devolve
um token assinado pelo SECRET_KEY, enviado no cabeçalho Authorization: Token <...>.
Sem cookies entre subdomínios, sem CSRF: o token expira em TOKEN_DIAS.
"""
import json
from functools import wraps

from django.contrib.auth import authenticate, get_user_model
from django.core import signing
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

TOKEN_DIAS = 7
SAL = "painel-rnc"


def gerar_token(user):
    return signing.TimestampSigner(salt=SAL).sign_object({"id": user.pk, "pw": user.password[-12:]})


def usuario_do_token(token):
    try:
        dados = signing.TimestampSigner(salt=SAL).unsign_object(token, max_age=TOKEN_DIAS * 86400)
    except signing.BadSignature:
        return None
    user = get_user_model().objects.filter(pk=dados.get("id"), is_active=True, is_staff=True).first()
    # trocar a senha invalida os tokens antigos
    if not user or user.password[-12:] != dados.get("pw"):
        return None
    return user


def exige_equipe(view):
    @csrf_exempt
    @wraps(view)
    def interna(request, *args, **kwargs):
        cab = request.headers.get("Authorization", "")
        user = usuario_do_token(cab[6:]) if cab.startswith("Token ") else None
        if not user:
            return JsonResponse({"erro": "Sessão expirada. Entre novamente."}, status=401)
        request.user = user
        return view(request, *args, **kwargs)
    return interna


def _usuario_json(user):
    return {"nome": user.get_full_name() or user.username, "usuario": user.username}


@csrf_exempt
@require_POST
def login(request):
    try:
        dados = json.loads(request.body or b"{}")
    except json.JSONDecodeError:
        dados = {}
    user = authenticate(request, username=dados.get("usuario", ""), password=dados.get("senha", ""))
    if not user or not user.is_staff:
        return JsonResponse({"erro": "Usuário ou senha incorretos."}, status=400)
    return JsonResponse({"token": gerar_token(user), "usuario": _usuario_json(user)})


@exige_equipe
def eu(request):
    return JsonResponse({"usuario": _usuario_json(request.user)})
