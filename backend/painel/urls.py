from django.urls import path

from . import api, auth, formacoes_api as fa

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
    path("formacoes/", fa.formacoes),
    path("formacoes/<int:pk>/", fa.formacao),
    path("formacoes/<int:pk>/reordenar/", fa.reordenar),
    path("formacoes/<int:pk>/aulas/", fa.aulas),
    path("formacoes/<int:pk>/materiais/", fa.materiais),
    path("aulas/<int:pk>/", fa.aula),
    path("materiais/<int:pk>/", fa.material),
    path("membros/", fa.membros),
    path("membros/<int:pk>/", fa.membro),
]
