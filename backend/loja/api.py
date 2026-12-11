"""API JSON da store (store.restauradosnacruz.com).

O pedido é gravado aqui (para a equipe acompanhar no admin) e depois o
cliente é levado ao WhatsApp da comunidade para combinar pagamento e entrega.
Os preços são sempre recalculados no servidor — o front nunca define valor.
"""
import json
from decimal import Decimal
from urllib.parse import quote

from django.conf import settings
from django.db import transaction
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from .models import ItemPedido, Pedido, Produto

MAX_ITENS = 30
MAX_QTD = 20


def _url(request, campo):
    return request.build_absolute_uri(campo.url) if campo else None


@require_GET
def listar_produtos(request):
    produtos = Produto.objects.filter(ativo=True)
    return JsonResponse({
        "produtos": [
            {
                "id": p.id,
                "slug": p.slug,
                "nome": p.nome,
                "categoria": p.categoria,
                "categoria_nome": p.get_categoria_display(),
                "descricao": p.descricao,
                "preco": str(p.preco),
                "imagem": _url(request, p.imagem),
                "imagem_verso": _url(request, p.imagem_verso),
                "cor": p.cor,
                "tamanhos": p.lista_tamanhos,
                "esgotado": p.estoque_esgotado,
                "destaque": p.destaque,
            }
            for p in produtos
        ],
        "categorias": [{"id": v, "nome": n} for v, n in Produto.Categoria.choices],
    })


def _brl(valor: Decimal) -> str:
    return "R$ " + f"{valor:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


@csrf_exempt
@require_POST
def criar_pedido(request):
    try:
        dados = json.loads(request.body or b"{}")
    except json.JSONDecodeError:
        return JsonResponse({"erro": "JSON inválido."}, status=400)

    nome = str(dados.get("nome", "")).strip()[:120]
    telefone = str(dados.get("telefone", "")).strip()[:30]
    observacao = str(dados.get("observacao", "")).strip()[:1000]
    itens = dados.get("itens") or []

    if not nome or not telefone:
        return JsonResponse({"erro": "Informe nome e telefone."}, status=400)
    if not isinstance(itens, list) or not itens or len(itens) > MAX_ITENS:
        return JsonResponse({"erro": "Carrinho vazio ou inválido."}, status=400)

    produtos = Produto.objects.in_bulk(
        [i.get("produto_id") for i in itens if isinstance(i, dict)]
    )
    linhas = []
    for item in itens:
        produto = produtos.get(item.get("produto_id")) if isinstance(item, dict) else None
        if not produto or not produto.ativo or produto.estoque_esgotado:
            return JsonResponse({"erro": "Algum produto do carrinho não está mais disponível."}, status=400)
        tamanho = str(item.get("tamanho") or "")
        if produto.lista_tamanhos and tamanho not in produto.lista_tamanhos:
            return JsonResponse({"erro": f"Escolha um tamanho válido para {produto.nome}."}, status=400)
        try:
            qtd = int(item.get("quantidade", 1))
        except (TypeError, ValueError):
            qtd = 0
        if not 1 <= qtd <= MAX_QTD:
            return JsonResponse({"erro": "Quantidade inválida."}, status=400)
        linhas.append((produto, tamanho if produto.lista_tamanhos else "", qtd))

    with transaction.atomic():
        pedido = Pedido.objects.create(nome=nome, telefone=telefone, observacao=observacao)
        total = Decimal("0")
        for produto, tamanho, qtd in linhas:
            ItemPedido.objects.create(
                pedido=pedido, produto=produto, tamanho=tamanho,
                quantidade=qtd, preco_unitario=produto.preco,
            )
            total += produto.preco * qtd
        pedido.total = total
        pedido.save(update_fields=["total"])

    texto = [f"Olá! Quero fechar o pedido #{pedido.id} da store Restaurados na Cruz:", ""]
    for produto, tamanho, qtd in linhas:
        tam = f" ({tamanho})" if tamanho else ""
        texto.append(f"• {qtd}× {produto.nome}{tam} — {_brl(produto.preco * qtd)}")
    texto += ["", f"Total: {_brl(total)}", f"Nome: {nome}"]
    if observacao:
        texto.append(f"Obs.: {observacao}")

    whatsapp = f"https://wa.me/{settings.WHATSAPP_LOJA}?text={quote(chr(10).join(texto))}"
    return JsonResponse({"pedido_id": pedido.id, "total": str(total), "whatsapp_url": whatsapp}, status=201)
