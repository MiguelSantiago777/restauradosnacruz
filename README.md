# Restaurados na Cruz — sites da comunidade

| Endereço | O que é |
|---|---|
| `restauradosnacruz.com` | Site de apresentação: quem somos, Palavra fundante (Gl 2,19b-20), santos baluartes |
| `store.restauradosnacruz.com` | Store: camisas e itens, sacola e pedido fechado pelo WhatsApp |
| `galeria.restauradosnacruz.com` | Galeria de eventos com busca por selfie (reconhecimento facial) |
| `painel.restauradosnacruz.com` | Painel da equipe (tema escuro): pedidos, produtos, eventos e upload de fotos |
| `api.restauradosnacruz.com` | API Django (+ `/admin/` do Django como reserva) |

```
frontend/   React + Vite — um único build serve os quatro subdomínios
backend/    Django — apps `galeria` (vinda do FaceScanNataV2), `loja` e `painel` (API do painel)
deploy/     nginx.conf de exemplo com os subdomínios
```

## Rodando localmente

**Backend** (Python 3.9–3.11 por causa do DeepFace/TensorFlow):
```bash
cd backend
python -m venv .venv && .venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
python manage.py migrate
python manage.py createsuperuser     # ou, só em desenvolvimento: python manage.py criar_usuario_dev
python manage.py popular_loja        # produtos de exemplo (opcional)
python manage.py runserver
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

Abra:
- http://localhost:5173 → apresentação
- http://store.localhost:5173 (ou http://localhost:5173/store) → store
- http://galeria.localhost:5173 (ou http://localhost:5173/galeria) → galeria
- http://painel.localhost:5173 (ou http://localhost:5173/painel) → painel da equipe
- http://localhost:8000/admin → admin padrão do Django (reserva)

## Onde editar

- **Textos do site** (quem somos, santos, Palavra, contatos): `frontend/src/content.js`
- **Fotos dos santos**: coloque `elena-guerra.jpg`, `padre-pio.jpg` e `joao-paulo-ii.jpg` em `frontend/public/santos/`
- **Foto de fundo do topo**: `frontend/public/fotos/hero.jpg` e troque `hero.foto` em `content.js`
- **Produtos, pedidos, eventos e fotos**: no painel (`painel.`). Entra quem for usuário Django marcado como
  "membro da equipe" (`is_staff`). As fotos sobem em fila, uma por vez, e cada uma já é indexada.
- O `/admin/` do Django continua disponível (inclusive o upload de `.zip`).
- **WhatsApp da store**: `WHATSAPP_LOJA` no `backend/.env`

## Galeria / reconhecimento facial

O app `backend/galeria` é o do FaceScanNataV2 (ArcFace + RetinaFace, limiar de similaridade,
margem contra ambiguidade em fotos de grupo, comando `calibrar_threshold`). As páginas Django
foram trocadas por uma API JSON (`galeria/api.py`) consumida pelo React:

- `GET  /api/galeria/eventos/`
- `GET  /api/galeria/eventos/<slug>/`
- `POST /api/galeria/eventos/<slug>/buscar-selfie/` (campo `selfie`) — a selfie é apagada logo após a busca

Se o DeepFace não estiver instalado, a API continua no ar e a galeria mostra as fotos sem a busca.

## Deploy

Docker (Postgres + Django/gunicorn + Caddy) atrás do proxy de entrada do servidor.
**Passo a passo completo em [DEPLOY.md](DEPLOY.md)**. Resumo:

```bash
git clone https://github.com/MiguelSantiago777/restauradosnacruz.git && cd restauradosnacruz
./setup.sh      # gera .env (SECRET_KEY, senha do banco), sobe tudo, cria o usuário master
./atualizar.sh  # depois de cada git push
./backup.sh     # banco + fotos
```

`deploy/nginx.conf` fica como alternativa para um servidor sem Docker.

## Painel — API

Login em `POST /api/painel/login/` devolve um token (válido por 7 dias; trocar a senha invalida os antigos),
enviado como `Authorization: Token <token>`. Rotas: `resumo/`, `pedidos/`, `produtos/`, `eventos/`,
`eventos/<id>/fotos/`, `fotos/<id>/`, `fotos/<id>/reindexar/` — veja `backend/painel/api.py`.
