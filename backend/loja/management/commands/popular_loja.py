from decimal import Decimal

from django.core.management.base import BaseCommand

from loja.models import Produto

EXEMPLOS = [
    ("Camisa Restaurados — Preta", "camisa-restaurados-preta", "camisas", "89.90", "#111111", "P,M,G,GG,XG", True,
     "Algodão penteado fio 30.1, estampa frontal com a marca da comunidade e Gl 2,20 nas costas."),
    ("Camisa Restaurados — Off-white", "camisa-restaurados-off-white", "camisas", "89.90", "#efe9de", "P,M,G,GG,XG", True,
     "A mesma peça na cor off-white, estampa preta."),
    ("Camisa Já não sou eu", "camisa-ja-nao-sou-eu", "camisas", "94.90", "#2b2b2b", "P,M,G,GG", False,
     "“Já não sou eu que vivo, é Cristo que vive em mim.” Estampa tipográfica nas costas."),
    ("Camisa Santos Baluartes", "camisa-santos-baluartes", "camisas", "99.90", "#1c2230", "P,M,G,GG", False,
     "Santa Elena Guerra, São Padre Pio e São João Paulo II, rogai por nós."),
    ("Boné Restaurados", "bone-restaurados", "acessorios", "69.90", "#151515", "", False,
     "Boné aba curva com a marca bordada."),
    ("Ecobag Restaurados", "ecobag-restaurados", "acessorios", "44.90", "#e8e0d0", "", False,
     "Ecobag de algodão cru, estampa frontal."),
    ("Terço de madeira", "terco-de-madeira", "devocional", "29.90", "#6b4a2f", "", False,
     "Terço artesanal de contas de madeira com crucifixo."),
    ("Adesivos (kit com 5)", "adesivos-kit", "acessorios", "15.00", "#ffffff", "", False,
     "Kit com 5 adesivos vinil da comunidade."),
]


class Command(BaseCommand):
    help = "Cria produtos de exemplo na store (pode apagar/editar depois no admin)."

    def handle(self, *args, **opts):
        for i, (nome, slug, cat, preco, cor, tam, dest, desc) in enumerate(EXEMPLOS):
            Produto.objects.update_or_create(slug=slug, defaults=dict(
                nome=nome, categoria=cat, preco=Decimal(preco), cor=cor,
                tamanhos=tam, destaque=dest, descricao=desc, ordem=i,
            ))
        self.stdout.write(self.style.SUCCESS(f"{len(EXEMPLOS)} produtos de exemplo prontos."))
