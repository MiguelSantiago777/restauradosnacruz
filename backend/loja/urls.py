from django.urls import path

from . import api

app_name = "loja"

urlpatterns = [
    path("produtos/", api.listar_produtos, name="produtos"),
    path("pedidos/", api.criar_pedido, name="criar_pedido"),
]
