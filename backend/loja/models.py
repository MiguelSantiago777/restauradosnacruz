from decimal import Decimal

from django.db import models


class Produto(models.Model):
    class Categoria(models.TextChoices):
        CAMISAS = "camisas", "Camisas"
        ACESSORIOS = "acessorios", "Acessórios"
        DEVOCIONAL = "devocional", "Devocional"

    nome = models.CharField(max_length=120)
    slug = models.SlugField(unique=True)
    categoria = models.CharField(max_length=20, choices=Categoria.choices, default=Categoria.CAMISAS)
    descricao = models.TextField(blank=True)
    preco = models.DecimalField(max_digits=8, decimal_places=2)
    imagem = models.ImageField(upload_to="loja/", null=True, blank=True)
    imagem_verso = models.ImageField(upload_to="loja/", null=True, blank=True)
    cor = models.CharField(
        max_length=7, default="#111111",
        help_text="Cor da peça em hex (usada na arte de prévia enquanto não houver foto).",
    )
    tamanhos = models.CharField(
        max_length=60, blank=True, default="P,M,G,GG",
        help_text="Separados por vírgula. Deixe vazio para itens sem tamanho.",
    )
    estoque_esgotado = models.BooleanField(default=False)
    destaque = models.BooleanField(default=False)
    ativo = models.BooleanField(default=True)
    ordem = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["ordem", "nome"]

    def __str__(self):
        return self.nome

    @property
    def lista_tamanhos(self):
        return [t.strip() for t in self.tamanhos.split(",") if t.strip()]


class Pedido(models.Model):
    class Status(models.TextChoices):
        NOVO = "NOVO", "Novo"
        PAGO = "PAGO", "Pago"
        ENTREGUE = "ENTREGUE", "Entregue"
        CANCELADO = "CANCELADO", "Cancelado"

    nome = models.CharField(max_length=120)
    telefone = models.CharField(max_length=30)
    observacao = models.TextField(blank=True)
    total = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0"))
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.NOVO)
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-criado_em"]

    def __str__(self):
        return f"Pedido #{self.id} – {self.nome}"


class ItemPedido(models.Model):
    pedido = models.ForeignKey(Pedido, on_delete=models.CASCADE, related_name="itens")
    produto = models.ForeignKey(Produto, on_delete=models.PROTECT)
    tamanho = models.CharField(max_length=10, blank=True)
    quantidade = models.PositiveIntegerField(default=1)
    preco_unitario = models.DecimalField(max_digits=8, decimal_places=2)

    def __str__(self):
        return f"{self.quantidade}× {self.produto} {self.tamanho}".strip()
