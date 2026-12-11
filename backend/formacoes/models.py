"""Área de membros: formações com aulas (vídeo enviado ou link) e materiais (PDF, etc.).

Vídeos e materiais ficam no armazenamento PRIVADO (settings.PRIVATE_ROOT), fora do /media
público: só saem por um link assinado e temporário, gerado para quem está logado
(ver formacoes/arquivos.py). As capas das formações são públicas (/media).
"""
import os
import uuid

from django.conf import settings
from django.core.files.storage import FileSystemStorage
from django.db import models

privado = FileSystemStorage(location=settings.PRIVATE_ROOT, base_url=None)


def _caminho(pasta):
    def gerar(instancia, nome):
        ext = os.path.splitext(nome)[1].lower()[:10]
        return f"{pasta}/{uuid.uuid4().hex}{ext}"
    return gerar


# funções nomeadas (migrations não serializam closures)
def caminho_video(instancia, nome):
    return _caminho("videos")(instancia, nome)


def caminho_material(instancia, nome):
    return _caminho("materiais")(instancia, nome)


class Formacao(models.Model):
    titulo = models.CharField(max_length=200)
    slug = models.SlugField(max_length=60, unique=True)
    subtitulo = models.CharField(max_length=255, blank=True)
    descricao = models.TextField(blank=True)
    capa = models.ImageField(upload_to="formacoes/capas/", null=True, blank=True)
    publicada = models.BooleanField(default=False, help_text="Só aparece para os membros quando publicada.")
    ordem = models.PositiveIntegerField(default=0)
    criado_em = models.DateTimeField(auto_now_add=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["ordem", "-criado_em"]
        verbose_name = "formação"
        verbose_name_plural = "formações"

    def __str__(self):
        return self.titulo


class Aula(models.Model):
    formacao = models.ForeignKey(Formacao, related_name="aulas", on_delete=models.CASCADE)
    secao = models.CharField("seção / módulo", max_length=120, blank=True,
                             help_text="Aulas com a mesma seção ficam agrupadas (ex.: Módulo 1).")
    titulo = models.CharField(max_length=200)
    descricao = models.TextField(blank=True)
    video = models.FileField(storage=privado, upload_to=caminho_video, null=True, blank=True)
    video_nome = models.CharField(max_length=255, blank=True)
    video_tamanho = models.BigIntegerField(default=0)
    video_url = models.URLField("link do vídeo (YouTube, Vimeo, Drive…)", blank=True)
    duracao_min = models.PositiveIntegerField("duração (min)", null=True, blank=True)
    publicada = models.BooleanField(default=True)
    ordem = models.PositiveIntegerField(default=0)
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["ordem", "id"]

    def __str__(self):
        return self.titulo


class Material(models.Model):
    formacao = models.ForeignKey(Formacao, related_name="materiais", on_delete=models.CASCADE)
    aula = models.ForeignKey(Aula, related_name="materiais", on_delete=models.CASCADE, null=True, blank=True,
                             help_text="Vazio = material geral da formação.")
    titulo = models.CharField(max_length=200)
    arquivo = models.FileField(storage=privado, upload_to=caminho_material)
    nome_original = models.CharField(max_length=255)
    tamanho = models.BigIntegerField(default=0)
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["criado_em"]
        verbose_name_plural = "materiais"

    def __str__(self):
        return self.titulo


class Progresso(models.Model):
    usuario = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="aulas_concluidas", on_delete=models.CASCADE)
    aula = models.ForeignKey(Aula, related_name="concluida_por", on_delete=models.CASCADE)
    concluida_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [("usuario", "aula")]


class Acesso(models.Model):
    """Situação do acesso do membro à área de formações."""
    usuario = models.OneToOneField(settings.AUTH_USER_MODEL, related_name="acesso_formacoes", on_delete=models.CASCADE)
    # senha provisória criada pela equipe: no próximo login o membro precisa criar a dele
    trocar_senha = models.BooleanField(default=False)

    @classmethod
    def marcar(cls, user, trocar):
        cls.objects.update_or_create(usuario=user, defaults={"trocar_senha": trocar})

    @classmethod
    def precisa_trocar(cls, user):
        return cls.objects.filter(usuario=user, trocar_senha=True).exists()
