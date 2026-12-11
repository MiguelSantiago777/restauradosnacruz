from django.urls import path

from . import api, arquivos, auth

app_name = "formacoes"

urlpatterns = [
    path("login/", auth.login),
    path("eu/", auth.eu),
    path("senha/", auth.trocar_senha),
    path("redefinir/", auth.redefinir),
    path("", api.listar),
    path("f/<slug:slug>/", api.detalhe),
    path("aulas/<int:pk>/concluir/", api.concluir),
    path("arquivo/<str:tipo>/<int:obj_id>/", arquivos.servir, name="arquivo"),
]
