from django.urls import path

from . import api, auth

app_name = "painel"

urlpatterns = [
    path("login/", auth.login),
    path("eu/", auth.eu),
    path("resumo/", api.resumo),
    path("pedidos/", api.pedidos),
    path("pedidos/<int:pk>/", api.pedido),
    path("produtos/", api.produtos),
    path("produtos/<int:pk>/", api.produto),
    path("eventos/", api.eventos),
    path("eventos/<int:pk>/", api.evento),
    path("eventos/<int:pk>/fotos/", api.fotos),
    path("fotos/<int:pk>/", api.foto),
    path("fotos/<int:pk>/reindexar/", api.reindexar),
]
