"""API dos membros: lista de formações, aulas, materiais e progresso."""
import re

from django.db.models import Count
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.views.decorators.http import require_POST

from .arquivos import link_assinado
from .auth import exige_membro
from .models import Aula, Formacao, Progresso


def _url(request, campo):
    return request.build_absolute_uri(campo.url) if campo else None


def video_externo(url):
    """Converte links do YouTube/Vimeo/Drive em endereço de player embutido."""
    if not url:
        return None, None
    m = re.search(r"(?:youtube\.com/(?:watch\?v=|shorts/|embed/|live/)|youtu\.be/)([\w-]{11})", url)
    if m:
        return "youtube", f"https://www.youtube-nocookie.com/embed/{m.group(1)}?rel=0&modestbranding=1"
    m = re.search(r"vimeo\.com/(?:video/)?(\d+)(?:/(\w+))?", url)
    if m:
        h = f"?h={m.group(2)}" if m.group(2) else ""
        return "vimeo", f"https://player.vimeo.com/video/{m.group(1)}{h}"
    m = re.search(r"drive\.google\.com/file/d/([\w-]+)", url)
    if m:
        return "drive", f"https://drive.google.com/file/d/{m.group(1)}/preview"
    return "link", url


def _formacoes_visiveis(user):
    qs = Formacao.objects.all()
    return qs if user.is_staff else qs.filter(publicada=True)


def _aulas_visiveis(user, formacao):
    qs = formacao.aulas.all()
    return qs if user.is_staff else qs.filter(publicada=True)


def _material_json(request, m):
    return {"id": m.id, "titulo": m.titulo, "nome": m.nome_original, "tamanho": m.tamanho,
            "url": link_assinado(request, request.user, "material", m.id)}


@exige_membro
def listar(request):
    user = request.user
    feitas = set(Progresso.objects.filter(usuario=user).values_list("aula_id", flat=True))
    saida = []
    for f in _formacoes_visiveis(user).annotate(n_materiais=Count("materiais")):
        aulas = list(_aulas_visiveis(user, f).values_list("id", "duracao_min"))
        ids = [a for a, _ in aulas]
        saida.append({
            "id": f.id, "slug": f.slug, "titulo": f.titulo, "subtitulo": f.subtitulo,
            "capa": _url(request, f.capa), "rascunho": not f.publicada,
            "total_aulas": len(ids), "concluidas": len(feitas.intersection(ids)),
            "duracao_min": sum(d or 0 for _, d in aulas), "materiais": f.n_materiais,
        })
    return JsonResponse({"formacoes": saida})


@exige_membro
def detalhe(request, slug):
    user = request.user
    f = get_object_or_404(_formacoes_visiveis(user), slug=slug)
    feitas = set(Progresso.objects.filter(usuario=user, aula__formacao=f).values_list("aula_id", flat=True))
    aulas = []
    for a in _aulas_visiveis(user, f).prefetch_related("materiais"):
        if a.video:
            tipo, src = "arquivo", link_assinado(request, user, "aula", a.id)
        else:
            tipo, src = video_externo(a.video_url)
        aulas.append({
            "id": a.id, "secao": a.secao, "titulo": a.titulo, "descricao": a.descricao,
            "duracao_min": a.duracao_min, "video_tipo": tipo, "video_src": src,
            "concluida": a.id in feitas, "rascunho": not a.publicada,
            "materiais": [_material_json(request, m) for m in a.materiais.all()],
        })
    return JsonResponse({"formacao": {
        "id": f.id, "slug": f.slug, "titulo": f.titulo, "subtitulo": f.subtitulo, "descricao": f.descricao,
        "capa": _url(request, f.capa), "rascunho": not f.publicada, "aulas": aulas,
        "materiais": [_material_json(request, m) for m in f.materiais.filter(aula__isnull=True)],
    }})


@exige_membro
@require_POST
def concluir(request, pk):
    aula = get_object_or_404(Aula, pk=pk)
    p, criado = Progresso.objects.get_or_create(usuario=request.user, aula=aula)
    if not criado:
        p.delete()
    return JsonResponse({"concluida": criado})
