"""API do painel da equipe: store (produtos e pedidos) e galeria (eventos e fotos).

Todas as rotas exigem o token do login (painel/auth.py). Uploads usam multipart/form-data
via POST — inclusive para editar, porque o Django só lê arquivos em POST.
"""
import json
from datetime import date
from decimal import Decimal, InvalidOperation

from django.db.models import Count, ProtectedError, Q, Sum
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.utils.text import slugify

from galeria.face_service import FACE_DISPONIVEL, FaceIndexingService
from galeria.models import Evento, FotoEvento, RostoDetectado
from loja.models import Pedido, Produto

from .auth import exige_equipe

EXT_IMAGEM = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}


def _url(request, campo):
    return request.build_absolute_uri(campo.url) if campo else None


def _erro(msg, status=400):
    return JsonResponse({"erro": msg}, status=status)


def _nao_permitido():
    return _erro("Método não permitido.", 405)


def _slug_unico(modelo, texto, atual=None):
    base = slugify(texto)[:45] or "item"
    slug, n = base, 2
    while modelo.objects.filter(slug=slug).exclude(pk=getattr(atual, "pk", None)).exists():
        slug, n = f"{base}-{n}", n + 1
    return slug


def _bool(v):
    return str(v).lower() in {"1", "true", "on", "sim"}


# ---------------------------------------------------------------- resumo
def _soma(qs):
    total = qs.aggregate(s=Sum("total"))["s"] or Decimal("0")
    return str(Decimal(total).quantize(Decimal("0.01")))


@exige_equipe
def resumo(request):
    pedidos_validos = Pedido.objects.exclude(status=Pedido.Status.CANCELADO)
    fotos = FotoEvento.objects.aggregate(
        total=Count("id"),
        erro=Count("id", filter=Q(status_indexacao=FotoEvento.StatusIndexacao.ERRO)),
        pendentes=Count("id", filter=Q(status_indexacao__in=["PENDENTE", "PROCESSANDO"])),
    )
    return JsonResponse({
        "pedidos_novos": Pedido.objects.filter(status=Pedido.Status.NOVO).count(),
        "pedidos_total": pedidos_validos.count(),
        "faturamento_pago": _soma(pedidos_validos.filter(status__in=[Pedido.Status.PAGO, Pedido.Status.ENTREGUE])),
        "faturamento_aberto": _soma(Pedido.objects.filter(status=Pedido.Status.NOVO)),
        "produtos_ativos": Produto.objects.filter(ativo=True).count(),
        "produtos_esgotados": Produto.objects.filter(ativo=True, estoque_esgotado=True).count(),
        "eventos": Evento.objects.count(),
        "fotos": fotos["total"],
        "fotos_erro": fotos["erro"],
        "fotos_pendentes": fotos["pendentes"],
        "rostos": RostoDetectado.objects.count(),
        "busca_facial_disponivel": FACE_DISPONIVEL,
        "ultimos_pedidos": [_pedido_json(p) for p in Pedido.objects.prefetch_related("itens__produto")[:5]],
    })


# ---------------------------------------------------------------- pedidos
def _pedido_json(p):
    return {
        "id": p.id,
        "nome": p.nome,
        "telefone": p.telefone,
        "observacao": p.observacao,
        "total": str(p.total),
        "status": p.status,
        "criado_em": p.criado_em.isoformat(),
        "itens": [
            {"produto": i.produto.nome, "tamanho": i.tamanho, "quantidade": i.quantidade, "preco_unitario": str(i.preco_unitario)}
            for i in p.itens.all()
        ],
    }


@exige_equipe
def pedidos(request):
    qs = Pedido.objects.prefetch_related("itens__produto")
    status = request.GET.get("status")
    if status:
        qs = qs.filter(status=status)
    busca = request.GET.get("q", "").strip()
    if busca:
        filtro = Q(nome__icontains=busca) | Q(telefone__icontains=busca)
        if busca.lstrip("#").isdigit():
            filtro |= Q(pk=int(busca.lstrip("#")))
        qs = qs.filter(filtro)
    return JsonResponse({
        "pedidos": [_pedido_json(p) for p in qs[:300]],
        "status": [{"id": v, "nome": n} for v, n in Pedido.Status.choices],
    })


@exige_equipe
def pedido(request, pk):
    p = get_object_or_404(Pedido, pk=pk)
    if request.method != "POST":
        return _nao_permitido()
    dados = json.loads(request.body or b"{}")
    if dados.get("status") not in Pedido.Status.values:
        return _erro("Status inválido.")
    p.status = dados["status"]
    p.save(update_fields=["status"])
    return JsonResponse({"pedido": _pedido_json(p)})


# ---------------------------------------------------------------- produtos
def _produto_json(request, p):
    return {
        "id": p.id, "nome": p.nome, "slug": p.slug, "categoria": p.categoria, "descricao": p.descricao,
        "preco": str(p.preco), "imagem": _url(request, p.imagem), "imagem_verso": _url(request, p.imagem_verso),
        "cor": p.cor, "tamanhos": p.lista_tamanhos, "esgotado": p.estoque_esgotado, "destaque": p.destaque,
        "ativo": p.ativo, "ordem": p.ordem, "vendidos": getattr(p, "vendidos", None) or 0,
    }


def _salvar_produto(request, p):
    d = request.POST
    nome = d.get("nome", "").strip()
    if not nome:
        return _erro("Dê um nome ao produto.")
    try:
        preco = Decimal(d.get("preco", "").replace(",", "."))
        if preco < 0:
            raise InvalidOperation
    except (InvalidOperation, ValueError):
        return _erro("Preço inválido.")
    if d.get("categoria") not in Produto.Categoria.values:
        return _erro("Categoria inválida.")
    cor = d.get("cor", "#111111")
    if not (len(cor) == 7 and cor.startswith("#")):
        return _erro("Cor inválida.")

    p.nome = nome[:120]
    p.slug = _slug_unico(Produto, d.get("slug") or nome, p)
    p.categoria = d["categoria"]
    p.descricao = d.get("descricao", "")
    p.preco = preco
    p.cor = cor
    p.tamanhos = ",".join(t.strip().upper() for t in d.get("tamanhos", "").split(",") if t.strip())[:60]
    p.estoque_esgotado = _bool(d.get("esgotado"))
    p.destaque = _bool(d.get("destaque"))
    p.ativo = _bool(d.get("ativo", "true"))
    p.ordem = int(d.get("ordem") or 0)
    for campo in ("imagem", "imagem_verso"):
        if campo in request.FILES:
            setattr(p, campo, request.FILES[campo])
        elif _bool(d.get(f"remover_{campo}")):
            setattr(p, campo, None)
    p.save()
    return JsonResponse({"produto": _produto_json(request, p)})


@exige_equipe
def produtos(request):
    if request.method == "POST":
        return _salvar_produto(request, Produto())
    qs = Produto.objects.annotate(
        vendidos=Sum("itempedido__quantidade", filter=~Q(itempedido__pedido__status=Pedido.Status.CANCELADO))
    ).order_by("ordem", "nome")  # consultas com agregação ignoram o Meta.ordering
    return JsonResponse({
        "produtos": [_produto_json(request, p) for p in qs],
        "categorias": [{"id": v, "nome": n} for v, n in Produto.Categoria.choices],
    })


@exige_equipe
def produto(request, pk):
    p = get_object_or_404(Produto, pk=pk)
    if request.method == "POST":
        return _salvar_produto(request, p)
    if request.method == "DELETE":
        try:
            p.delete()
        except ProtectedError:
            p.ativo = False
            p.save(update_fields=["ativo"])
            return JsonResponse({"ok": True, "aviso": "O produto já tem pedidos, então foi apenas desativado (some da store)."})
        return JsonResponse({"ok": True})
    return _nao_permitido()


# ---------------------------------------------------------------- eventos
def _evento_json(request, ev):
    capa = ev.fotos.filter(status_indexacao=FotoEvento.StatusIndexacao.CONCLUIDO).order_by("criado_em").first()
    return {
        "id": ev.id, "nome": ev.nome, "slug": ev.slug, "data": ev.data_evento.isoformat(),
        "logo": _url(request, ev.logo),
        "capa": _url(request, (capa.thumbnail or capa.imagem)) if capa else None,
        "total_fotos": getattr(ev, "total_fotos", None),
        "fotos_erro": getattr(ev, "fotos_erro", None),
        "rostos": getattr(ev, "rostos", None),
    }


def _anotar(qs):
    return qs.annotate(
        total_fotos=Count("fotos", distinct=True),
        fotos_erro=Count("fotos", filter=Q(fotos__status_indexacao="ERRO"), distinct=True),
        rostos=Count("fotos__rostos", distinct=True),
    )


def _salvar_evento(request, ev):
    d = request.POST
    nome = d.get("nome", "").strip()
    if not nome:
        return _erro("Dê um nome ao evento.")
    try:
        data = date.fromisoformat(d.get("data", ""))
    except ValueError:
        return _erro("Data inválida.")
    ev.nome = nome[:255]
    ev.data_evento = data
    ev.slug = _slug_unico(Evento, d.get("slug") or nome, ev)
    if not ev.criado_por_id:
        ev.criado_por = request.user
    if "logo" in request.FILES:
        ev.logo = request.FILES["logo"]
    elif _bool(d.get("remover_logo")):
        ev.logo = None
    ev.save()
    return JsonResponse({"evento": _evento_json(request, _anotar(Evento.objects).get(pk=ev.pk))})


@exige_equipe
def eventos(request):
    if request.method == "POST":
        return _salvar_evento(request, Evento())
    return JsonResponse({
        "eventos": [_evento_json(request, e) for e in _anotar(Evento.objects.order_by("-data_evento"))],
        "busca_facial_disponivel": FACE_DISPONIVEL,
    })


@exige_equipe
def evento(request, pk):
    ev = get_object_or_404(Evento, pk=pk)
    if request.method == "POST":
        return _salvar_evento(request, ev)
    if request.method == "DELETE":
        for f in ev.fotos.all():
            _apagar_arquivos(f)
        ev.delete()  # apaga as fotos e rostos junto (CASCADE)
        return JsonResponse({"ok": True})
    return JsonResponse({"evento": _evento_json(request, _anotar(Evento.objects).get(pk=ev.pk))})


# ---------------------------------------------------------------- fotos
def _foto_json(request, f):
    return {
        "id": f.id, "url": _url(request, f.imagem), "thumbnail_url": _url(request, f.thumbnail or f.imagem),
        "status": f.status_indexacao, "rostos": f.qtd_rostos_detectados, "criado_em": f.criado_em.isoformat(),
    }


@exige_equipe
def fotos(request, pk):
    ev = get_object_or_404(Evento, pk=pk)
    if request.method == "POST":
        # uma foto por requisição: o painel envia em fila e mostra o progresso de cada uma
        arquivo = request.FILES.get("imagem")
        if not arquivo:
            return _erro("Nenhuma imagem enviada.")
        if not any(arquivo.name.lower().endswith(e) for e in EXT_IMAGEM):
            return _erro("Formato não suportado. Use JPG, PNG ou WEBP.")
        foto = FotoEvento.objects.create(evento=ev, imagem=arquivo, enviada_por=request.user)
        FaceIndexingService.indexar_foto(foto)
        foto.refresh_from_db()
        return JsonResponse({"foto": _foto_json(request, foto)}, status=201)
    return JsonResponse({"fotos": [_foto_json(request, f) for f in ev.fotos.order_by("-criado_em")]})


def _apagar_arquivos(f):
    f.imagem.delete(save=False)
    if f.thumbnail:
        f.thumbnail.delete(save=False)


@exige_equipe
def foto(request, pk):
    f = get_object_or_404(FotoEvento, pk=pk)
    if request.method != "DELETE":
        return _nao_permitido()
    _apagar_arquivos(f)
    f.delete()
    return JsonResponse({"ok": True})


@exige_equipe
def reindexar(request, pk):
    f = get_object_or_404(FotoEvento, pk=pk)
    if request.method != "POST":
        return _nao_permitido()
    FaceIndexingService.indexar_foto(f)
    f.refresh_from_db()
    return JsonResponse({"foto": _foto_json(request, f)})
