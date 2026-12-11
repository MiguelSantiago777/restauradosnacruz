from django.contrib import admin

from .models import ItemPedido, Pedido, Produto


@admin.register(Produto)
class ProdutoAdmin(admin.ModelAdmin):
    list_display = ("nome", "categoria", "preco", "destaque", "estoque_esgotado", "ativo", "ordem")
    list_editable = ("preco", "destaque", "estoque_esgotado", "ativo", "ordem")
    list_filter = ("categoria", "ativo", "destaque")
    prepopulated_fields = {"slug": ("nome",)}
    search_fields = ("nome",)


class ItemPedidoInline(admin.TabularInline):
    model = ItemPedido
    extra = 0
    readonly_fields = ("produto", "tamanho", "quantidade", "preco_unitario")
    can_delete = False


@admin.register(Pedido)
class PedidoAdmin(admin.ModelAdmin):
    list_display = ("id", "nome", "telefone", "total", "status", "criado_em")
    list_filter = ("status",)
    list_editable = ("status",)
    search_fields = ("nome", "telefone")
    readonly_fields = ("total", "criado_em")
    inlines = [ItemPedidoInline]
