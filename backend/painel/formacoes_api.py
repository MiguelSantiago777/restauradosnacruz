"""Painel → Formações (área de membros) e Membros."""
import json
import os
import secrets

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db.models import Count, Q
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.utils.text import slugify

from formacoes.api import video_externo
from formacoes.auth import link_redefinir
from formacoes.models import Acesso, Aula, Formacao, Material, Progresso

from .api import _bool, _erro, _nao_permitido, _slug_unico, _url
from .auth import exige_equipe

User = get_user_model()
EXT_VIDEO = {".mp4", ".m4v", ".webm", ".mov"}


def _json(request):
    try:
        return json.loads(request.body or b"{}")
    except json.JSONDecodeError:
        return {}


def _inteiro(v, padrao=None):
    try:
        return int(v)
    except (TypeError, ValueError):
        return padrao


# ---------------------------------------------------------------- formações
def _formacao_json(request, f, completo=False):
    d = {
        "id": f.id, "titulo": f.titulo, "slug": f.slug, "subtitulo": f.subtitulo, "descricao": f.descricao,
        "capa": _url(request, f.capa), "publicada": f.publicada, "ordem": f.ordem,
        "total_aulas": getattr(f, "n_aulas", None), "total_materiais": getattr(f, "n_materiais", None),
    }
    if completo:
        d["aulas"] = [_aula_json(a) for a in f.aulas.prefetch_related("materiais").annotate(n_concluidas=Count("concluida_por"))]
        d["materiais"] = [_material_json(m) for m in f.materiais.filter(aula__isnull=True)]
    return d


def _salvar_formacao(request, f):
    d = request.POST
    titulo = d.get("titulo", "").strip()
    if not titulo:
        return _erro("Dê um título para a formação.")
    f.titulo = titulo[:200]
    f.slug = _slug_unico(Formacao, d.get("slug") or titulo, f)
    f.subtitulo = d.get("subtitulo", "").strip()[:255]
    f.descricao = d.get("descricao", "").strip()
    f.publicada = _bool(d.get("publicada"))
    f.ordem = _inteiro(d.get("ordem"), f.ordem or 0)
    if "capa" in request.FILES:
        f.capa = request.FILES["capa"]
    elif _bool(d.get("remover_capa")):
        f.capa = None
    f.save()
    return JsonResponse({"formacao": _formacao_json(request, f, completo=True)})


def _anotar(qs):
    return qs.annotate(n_aulas=Count("aulas", distinct=True), n_materiais=Count("materiais", distinct=True))


@exige_equipe
def formacoes(request):
    if request.method == "POST":
        return _salvar_formacao(request, Formacao())
    return JsonResponse({"formacoes": [_formacao_json(request, f) for f in _anotar(Formacao.objects.all())]})


@exige_equipe
def formacao(request, pk):
    f = get_object_or_404(Formacao, pk=pk)
    if request.method == "POST":
        return _salvar_formacao(request, f)
    if request.method == "DELETE":
        for a in f.aulas.all():
            if a.video:
                a.video.delete(save=False)
        for m in f.materiais.all():
            m.arquivo.delete(save=False)
        if f.capa:
            f.capa.delete(save=False)
        f.delete()
        return JsonResponse({"ok": True})
    return JsonResponse({"formacao": _formacao_json(request, f, completo=True)})


@exige_equipe
def reordenar(request, pk):
    """Recebe {"aulas": [id, id, ...]} na nova ordem."""
    f = get_object_or_404(Formacao, pk=pk)
    if request.method != "POST":
        return _nao_permitido()
    ids = [i for i in _json(request).get("aulas", []) if isinstance(i, int)]
    for n, aula_id in enumerate(ids):
        f.aulas.filter(pk=aula_id).update(ordem=n)
    return JsonResponse({"ok": True})


# ---------------------------------------------------------------- aulas
def _aula_json(a):
    tipo, _ = ("arquivo", None) if a.video else video_externo(a.video_url)
    return {
        "id": a.id, "secao": a.secao, "titulo": a.titulo, "descricao": a.descricao,
        "video_tipo": tipo, "video_nome": a.video_nome, "video_tamanho": a.video_tamanho,
        "video_url": a.video_url, "duracao_min": a.duracao_min, "publicada": a.publicada, "ordem": a.ordem,
        "concluidas": getattr(a, "n_concluidas", None),
        "materiais": [_material_json(m) for m in a.materiais.all()],
    }


def _salvar_aula(request, a):
    d = request.POST
    titulo = d.get("titulo", "").strip()
    if not titulo:
        return _erro("Dê um título para a aula.")
    video = request.FILES.get("video")
    if video and os.path.splitext(video.name)[1].lower() not in EXT_VIDEO:
        return _erro("Vídeo em formato não suportado. Use MP4 (recomendado), WEBM ou MOV.")
    a.titulo = titulo[:200]
    a.secao = d.get("secao", "").strip()[:120]
    a.descricao = d.get("descricao", "").strip()
    a.video_url = d.get("video_url", "").strip()[:200]
    a.duracao_min = _inteiro(d.get("duracao_min"))
    a.publicada = _bool(d.get("publicada", "true"))
    if a.pk is None:
        a.ordem = (a.formacao.aulas.order_by("-ordem").values_list("ordem", flat=True).first() or 0) + 1
    if video:
        if a.video:
            a.video.delete(save=False)
        a.video = video
        a.video_nome = video.name[:255]
        a.video_tamanho = video.size
    elif _bool(d.get("remover_video")) and a.video:
        a.video.delete(save=False)
        a.video, a.video_nome, a.video_tamanho = None, "", 0
    a.save()
    return JsonResponse({"aula": _aula_json(a)})


@exige_equipe
def aulas(request, pk):
    f = get_object_or_404(Formacao, pk=pk)
    if request.method != "POST":
        return _nao_permitido()
    return _salvar_aula(request, Aula(formacao=f))


@exige_equipe
def aula(request, pk):
    a = get_object_or_404(Aula, pk=pk)
    if request.method == "POST":
        return _salvar_aula(request, a)
    if request.method == "DELETE":
        if a.video:
            a.video.delete(save=False)
        for m in a.materiais.all():
            m.arquivo.delete(save=False)
        a.delete()
        return JsonResponse({"ok": True})
    return _nao_permitido()


# ---------------------------------------------------------------- materiais
def _material_json(m):
    return {"id": m.id, "titulo": m.titulo, "nome": m.nome_original, "tamanho": m.tamanho, "aula": m.aula_id}


@exige_equipe
def materiais(request, pk):
    f = get_object_or_404(Formacao, pk=pk)
    if request.method != "POST":
        return _nao_permitido()
    arq = request.FILES.get("arquivo")
    if not arq:
        return _erro("Escolha um arquivo.")
    aula_id = _inteiro(request.POST.get("aula"))
    aula_obj = f.aulas.filter(pk=aula_id).first() if aula_id else None
    titulo = request.POST.get("titulo", "").strip() or os.path.splitext(arq.name)[0]
    m = Material.objects.create(formacao=f, aula=aula_obj, titulo=titulo[:200], arquivo=arq,
                                nome_original=arq.name[:255], tamanho=arq.size)
    return JsonResponse({"material": _material_json(m)}, status=201)


@exige_equipe
def material(request, pk):
    m = get_object_or_404(Material, pk=pk)
    if request.method != "DELETE":
        return _nao_permitido()
    m.arquivo.delete(save=False)
    m.delete()
    return JsonResponse({"ok": True})


# ---------------------------------------------------------------- membros
def _membro_json(u):
    return {
        "id": u.id, "usuario": u.username, "nome": u.get_full_name(), "email": u.email,
        "ativo": u.is_active, "equipe": u.is_staff,
        "ultimo_acesso": u.last_login.isoformat() if u.last_login else None,
        "criado_em": u.date_joined.isoformat(),
        "aulas_concluidas": getattr(u, "n_concluidas", 0),
        "senha_provisoria": Acesso.precisa_trocar(u),
    }


def _senha_provisoria():
    if settings.SENHA_PADRAO_MEMBROS:
        return settings.SENHA_PADRAO_MEMBROS
    # fácil de ditar por WhatsApp: 3 blocos de 4 letras/números sem caracteres parecidos
    alfabeto = "abcdefghjkmnpqrstuvwxyz23456789"
    return "-".join("".join(secrets.choice(alfabeto) for _ in range(4)) for _ in range(3))


def _usuario_livre(base, atual=None):
    base = slugify(base.replace(".", " ")).replace("-", ".")[:28] or "membro"
    nome, n = base, 2
    while User.objects.filter(username__iexact=nome).exclude(pk=getattr(atual, "pk", None)).exists():
        nome, n = f"{base}{n}", n + 1
    return nome


def _aplicar_nome(u, nome):
    partes = nome.split(" ", 1)
    u.first_name = partes[0][:150]
    u.last_name = (partes[1] if len(partes) > 1 else "")[:150]


@exige_equipe
def membros(request):
    if request.method == "POST":
        d = _json(request)
        nome = (d.get("nome") or "").strip()
        if not nome:
            return _erro("Informe o nome do membro.")
        email = (d.get("email") or "").strip().lower()
        if email and User.objects.filter(email__iexact=email).exists():
            return _erro("Já existe um membro com esse e-mail.")
        usuario = (d.get("usuario") or "").strip()
        if usuario and User.objects.filter(username__iexact=usuario).exists():
            return _erro("Esse nome de usuário já está em uso.")
        u = User(username=usuario or _usuario_livre(email.split("@")[0] if email else nome), email=email)
        _aplicar_nome(u, nome)
        senha = _senha_provisoria()
        u.set_password(senha)
        u.save()
        Acesso.marcar(u, True)  # no primeiro acesso cria a própria senha
        return JsonResponse({"membro": _membro_json(u), "senha": senha}, status=201)

    qs = User.objects.annotate(n_concluidas=Count("aulas_concluidas")).order_by("-is_active", "first_name", "username")
    q = request.GET.get("q", "").strip()
    if q:
        qs = qs.filter(Q(username__icontains=q) | Q(first_name__icontains=q) | Q(last_name__icontains=q) | Q(email__icontains=q))
    return JsonResponse({"membros": [_membro_json(u) for u in qs[:500]], "total_aulas": Aula.objects.filter(publicada=True).count()})


@exige_equipe
def membro(request, pk):
    u = get_object_or_404(User, pk=pk)
    if request.method != "POST":
        return _nao_permitido()
    d = _json(request)
    if d.get("acao") == "nova_senha":
        senha = _senha_provisoria()
        u.set_password(senha)
        u.save(update_fields=["password"])
        Acesso.marcar(u, True)
        return JsonResponse({"membro": _membro_json(u), "senha": senha})
    if d.get("acao") == "link_senha":
        if not u.is_active:
            return _erro("Reative o acesso antes de gerar o link.")
        uid, token = link_redefinir(u)
        return JsonResponse({"membro": _membro_json(u), "uid": uid, "token": token})
    if "nome" in d:
        _aplicar_nome(u, (d.get("nome") or "").strip())
    if "email" in d:
        email = (d.get("email") or "").strip().lower()
        if email and User.objects.filter(email__iexact=email).exclude(pk=u.pk).exists():
            return _erro("Já existe um membro com esse e-mail.")
        u.email = email
    if "ativo" in d:
        if u.pk == request.user.pk and not d["ativo"]:
            return _erro("Você não pode desativar o seu próprio acesso.")
        u.is_active = bool(d["ativo"])
    u.save()
    u.n_concluidas = Progresso.objects.filter(usuario=u).count()
    return JsonResponse({"membro": _membro_json(u)})
