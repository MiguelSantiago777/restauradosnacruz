"""API JSON da galeria, consumida pelo front React em galeria.restauradosnacruz.com.

A lógica de reconhecimento facial é a mesma do FaceScanNataV2 (face_service.py):
aqui só trocamos os templates Django por respostas JSON.
"""
import os
import tempfile

from django.db.models import Count, Q
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from .face_service import FACE_DISPONIVEL, FaceSearchService
from .models import Evento, FotoEvento

CONCLUIDO = FotoEvento.StatusIndexacao.CONCLUIDO
TAMANHO_MAX_SELFIE = 10 * 1024 * 1024


def _url(request, campo):
    return request.build_absolute_uri(campo.url) if campo else None


def _foto_json(request, foto):
    return {
        "id": foto.id,
        "url": _url(request, foto.imagem),
        "thumbnail_url": _url(request, foto.thumbnail) or _url(request, foto.imagem),
    }


def _evento_json(request, evento, capa=None):
    return {
        "slug": evento.slug,
        "nome": evento.nome,
        "data": evento.data_evento.isoformat(),
        "logo": _url(request, evento.logo),
        "capa": _foto_json(request, capa)["thumbnail_url"] if capa else None,
        "total_fotos": getattr(evento, "total_fotos", None),
    }


@require_GET
def listar_eventos(request):
    eventos = Evento.objects.annotate(
        total_fotos=Count("fotos", filter=Q(fotos__status_indexacao=CONCLUIDO))
    ).order_by("-data_evento")
    dados = []
    for ev in eventos:
        capa = ev.fotos.filter(status_indexacao=CONCLUIDO).order_by("criado_em").first()
        dados.append(_evento_json(request, ev, capa))
    return JsonResponse({"eventos": dados, "busca_facial_disponivel": FACE_DISPONIVEL})


@require_GET
def detalhe_evento(request, evento_slug):
    evento = get_object_or_404(Evento, slug=evento_slug)
    fotos = evento.fotos.filter(status_indexacao=CONCLUIDO).order_by("-criado_em")
    evento.total_fotos = fotos.count()
    return JsonResponse({
        "evento": _evento_json(request, evento, fotos.last()),
        "fotos": [_foto_json(request, f) for f in fotos],
        "busca_facial_disponivel": FACE_DISPONIVEL,
    })


@csrf_exempt
@require_POST
def buscar_por_selfie(request, evento_slug):
    """multipart/form-data com o campo 'selfie' → fotos do evento em que a pessoa aparece."""
    evento = get_object_or_404(Evento, slug=evento_slug)

    if not FACE_DISPONIVEL:
        return JsonResponse(
            {"erro": "A busca por rosto está temporariamente indisponível."}, status=503
        )

    selfie = request.FILES.get("selfie")
    if not selfie:
        return JsonResponse({"erro": "Nenhuma imagem enviada."}, status=400)
    if selfie.size > TAMANHO_MAX_SELFIE:
        return JsonResponse({"erro": "A imagem é muito grande (máx. 10 MB)."}, status=400)

    suffix = os.path.splitext(selfie.name)[1] or ".jpg"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        for chunk in selfie.chunks():
            tmp.write(chunk)
        caminho_tmp = tmp.name

    try:
        resultados = FaceSearchService.buscar_fotos_por_selfie(
            caminho_selfie=caminho_tmp, evento_id=evento.id
        )
    except Exception:
        return JsonResponse(
            {"erro": "Não foi possível processar a imagem. Tente uma foto com seu rosto bem visível."},
            status=422,
        )
    finally:
        os.remove(caminho_tmp)  # a selfie nunca fica salva no servidor

    if not resultados:
        return JsonResponse({"encontrado": False, "total": 0, "fotos": []})

    fotos_por_id = {f.id: f for f in FotoEvento.objects.filter(id__in=[r.foto_id for r in resultados])}
    payload = [
        {**_foto_json(request, fotos_por_id[r.foto_id]), "similaridade": r.similaridade}
        for r in resultados
        if r.foto_id in fotos_por_id
    ]
    return JsonResponse({"encontrado": True, "total": len(payload), "fotos": payload})
