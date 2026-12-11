from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

admin.site.site_header = "Restaurados na Cruz"
admin.site.site_title = "Restaurados na Cruz"
admin.site.index_title = "Comunidade, store e galeria"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/galeria/", include("galeria.urls")),
    path("api/loja/", include("loja.urls")),
    path("api/painel/", include("painel.urls")),
    path("api/formacoes/", include("formacoes.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
