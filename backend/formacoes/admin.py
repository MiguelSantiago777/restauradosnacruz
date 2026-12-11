from django.contrib import admin

from .models import Aula, Formacao, Material


class AulaInline(admin.TabularInline):
    model = Aula
    extra = 0
    fields = ("ordem", "secao", "titulo", "video_url", "publicada")


@admin.register(Formacao)
class FormacaoAdmin(admin.ModelAdmin):
    list_display = ("titulo", "publicada", "ordem")
    prepopulated_fields = {"slug": ("titulo",)}
    inlines = [AulaInline]


admin.site.register(Material)
