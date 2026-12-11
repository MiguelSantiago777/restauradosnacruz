"""Entrega dos arquivos privados (vídeos e materiais) por link assinado e temporário.

O membro logado recebe, junto com a aula, um link /api/formacoes/arquivo/<tipo>/<id>/?t=<assinatura>.
A assinatura vale LINK_HORAS e é do usuário: copiar o link para fora não dura.

Em produção (ARQUIVOS_VIA_PROXY=True) o Django só confere a assinatura e devolve o cabeçalho
X-Accel-Redirect; quem envia o arquivo é o Caddy (rápido e com suporte a "pular" no vídeo).
Em desenvolvimento o próprio Django envia, também com suporte a Range.
"""
import mimetypes
import os
import re

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import signing
from django.http import FileResponse, Http404, HttpResponse, StreamingHttpResponse
from django.urls import reverse
from django.utils.http import content_disposition_header

from .models import Aula, Material

LINK_HORAS = 6
SAL = "arquivo-rnc"


def link_assinado(request, user, tipo, obj_id):
    t = signing.TimestampSigner(salt=SAL).sign_object({"u": user.pk, "k": tipo, "i": obj_id})
    return request.build_absolute_uri(reverse("formacoes:arquivo", args=[tipo, obj_id])) + f"?t={t}"


def _arquivo_e_nome(tipo, obj_id):
    if tipo == "aula":
        a = Aula.objects.filter(pk=obj_id).first()
        if a and a.video:
            return a.video, a.video_nome or os.path.basename(a.video.name), False
    elif tipo == "material":
        m = Material.objects.filter(pk=obj_id).first()
        if m and m.arquivo:
            return m.arquivo, m.nome_original, True
    raise Http404


def servir(request, tipo, obj_id):
    try:
        dados = signing.TimestampSigner(salt=SAL).unsign_object(request.GET.get("t", ""), max_age=LINK_HORAS * 3600)
    except signing.BadSignature:
        return HttpResponse("Link expirado. Recarregue a página da aula.", status=403, content_type="text/plain; charset=utf-8")
    if dados.get("k") != tipo or dados.get("i") != obj_id:
        return HttpResponse("Link inválido.", status=403)
    if not get_user_model().objects.filter(pk=dados.get("u"), is_active=True).exists():
        return HttpResponse("Acesso encerrado.", status=403)

    campo, nome, baixar = _arquivo_e_nome(tipo, obj_id)
    # PDF abre no navegador; outros materiais baixam com o nome original
    inline = not baixar or nome.lower().endswith(".pdf")
    disposicao = content_disposition_header(not inline, nome)

    if settings.ARQUIVOS_VIA_PROXY:
        resp = HttpResponse()
        resp["X-Accel-Redirect"] = "/" + campo.name.lstrip("/")
        resp["Content-Disposition"] = disposicao
        resp["Cache-Control"] = "private, max-age=3600"
        return resp
    return _enviar_com_range(request, campo.path, disposicao)


def _enviar_com_range(request, caminho, disposicao):
    tamanho = os.path.getsize(caminho)
    tipo = mimetypes.guess_type(caminho)[0] or "application/octet-stream"
    faixa = re.match(r"bytes=(\d*)-(\d*)", request.headers.get("Range", ""))
    if not faixa:
        resp = FileResponse(open(caminho, "rb"), content_type=tipo)
    else:
        ini = int(faixa.group(1) or 0)
        fim = min(int(faixa.group(2) or tamanho - 1), tamanho - 1)
        if ini > fim:
            return HttpResponse(status=416)
        f = open(caminho, "rb")
        f.seek(ini)

        def pedacos(restante=fim - ini + 1):
            while restante > 0:
                bloco = f.read(min(65536, restante))
                if not bloco:
                    break
                restante -= len(bloco)
                yield bloco
            f.close()

        resp = StreamingHttpResponse(pedacos(), status=206, content_type=tipo)
        resp["Content-Range"] = f"bytes {ini}-{fim}/{tamanho}"
        resp["Content-Length"] = str(fim - ini + 1)
    resp["Accept-Ranges"] = "bytes"
    resp["Content-Disposition"] = disposicao
    return resp
