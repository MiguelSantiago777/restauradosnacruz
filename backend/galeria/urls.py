from django.urls import path

from . import api

app_name = "galeria"

urlpatterns = [
    path("eventos/", api.listar_eventos, name="eventos"),
    path("eventos/<slug:evento_slug>/", api.detalhe_evento, name="evento"),
    path("eventos/<slug:evento_slug>/buscar-selfie/", api.buscar_por_selfie, name="buscar_por_selfie"),
]
