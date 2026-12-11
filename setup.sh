#!/usr/bin/env bash
# =====================================================================
#  Restaurados na Cruz — setup do servidor (rode uma vez, como root)
#
#    git clone https://github.com/MiguelSantiago777/restauradosnacruz.git
#    cd restauradosnacruz && ./setup.sh
#
#  O que ele faz:
#    1. confere Docker e Docker Compose
#    2. gera o .env com SECRET_KEY e senha do banco aleatórias
#    3. liga no proxy de entrada do servidor (HTTPS automático), se existir
#    4. builda e sobe banco + API + site
#    5. baixa os modelos do reconhecimento facial
#    6. cria o usuário master (acesso ao painel e ao /admin)
#  Pode rodar de novo sem medo: o .env e o banco existentes são mantidos.
# =====================================================================
set -euo pipefail
cd "$(dirname "$0")"

verde=$'\e[32m'; amarelo=$'\e[33m'; vermelho=$'\e[31m'; negrito=$'\e[1m'; fim=$'\e[0m'
passo() { echo; echo "${negrito}▸ $*${fim}"; }
ok()    { echo "  ${verde}✓${fim} $*"; }
aviso() { echo "  ${amarelo}!${fim} $*"; }
erro()  { echo "  ${vermelho}✗ $*${fim}" >&2; exit 1; }
perguntar() { # perguntar "Texto" padrão → resposta
  local r; read -r -p "  $1 [${2}]: " r </dev/tty || true; echo "${r:-$2}"
}
aleatorio() { # aleatorio N → N caracteres seguros
  LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c "$1" || true
}

echo "${negrito}"
echo "  ✝  Restaurados na Cruz — setup do servidor"
echo "${fim}"

# ---------------------------------------------------------------- 1
passo "Conferindo o Docker"
command -v docker >/dev/null 2>&1 || {
  aviso "Docker não encontrado."
  [ "$(perguntar 'Instalar o Docker agora? (s/n)' s)" = "s" ] || erro "Instale o Docker e rode o setup de novo."
  curl -fsSL https://get.docker.com | sh
}
docker compose version >/dev/null 2>&1 || erro "Falta o plugin 'docker compose' (apt install docker-compose-plugin)."
ok "$(docker --version)"

# ---------------------------------------------------------------- 2
passo "Configuração (.env)"
if [ -f .env ]; then
  ok ".env já existe — mantendo as chaves e a senha do banco atuais"
else
  DOMINIO=$(perguntar "Domínio principal" "restauradosnacruz.com")
  WHATS=$(perguntar "WhatsApp que recebe os pedidos da store (só números, com 55 + DDD)" "5500000000000")
  PORTA=$(perguntar "Porta local do site (teste por IP:porta)" "8090")
  SENHA_MEMBROS=$(perguntar "Senha inicial dos membros da área de formações (Enter = uma aleatória por pessoa)" "")
  IP=$(curl -fsS --max-time 5 https://api.ipify.org 2>/dev/null || hostname -I 2>/dev/null | awk '{print $1}' || echo "")

  umask 077
  cat > .env <<ENV
# Gerado pelo setup.sh em $(date '+%d/%m/%Y %H:%M'). NÃO suba este arquivo para o GitHub.
DOMINIO=${DOMINIO}
WEB_PORT=${PORTA}

# Django
DEBUG=False
SECRET_KEY=$(aleatorio 64)
ALLOWED_HOSTS=${DOMINIO},www.${DOMINIO},store.${DOMINIO},galeria.${DOMINIO},painel.${DOMINIO},formacoes.${DOMINIO},localhost,127.0.0.1${IP:+,${IP}}
WHATSAPP_LOJA=${WHATS}
# senha inicial de quem a equipe cadastra; o membro troca no primeiro acesso
SENHA_PADRAO_MEMBROS=${SENHA_MEMBROS}

# Banco (Postgres no container "db")
DB_NAME=restaurados
DB_USER=restaurados
DB_PASSWORD=$(aleatorio 40)

# Gunicorn: 1 processo e 4 threads cabe bem em 2 GB de RAM (o modelo facial ocupa ~500 MB)
GUNICORN_WORKERS=1
GUNICORN_THREADS=4
ENV
  ok ".env criado com SECRET_KEY e senha do banco novas (só root lê o arquivo)"
fi
set -a; . ./.env; set +a

# ---------------------------------------------------------------- 3
passo "Proxy de entrada (HTTPS)"
if docker network inspect proxy >/dev/null 2>&1; then
  if ! grep -q '^COMPOSE_FILE=' .env; then
    echo "COMPOSE_FILE=docker-compose.yml:compose.proxy.yml" >> .env
  fi
  export COMPOSE_FILE=docker-compose.yml:compose.proxy.yml
  ok "Rede 'proxy' encontrada: ${DOMINIO}, store., galeria., painel. e formacoes. vão ganhar HTTPS sozinhos"
else
  aviso "Rede 'proxy' não existe neste servidor. O site sobe só em http://IP:${WEB_PORT}."
  aviso "Para os domínios com HTTPS, veja a seção 'Proxy de entrada' em DEPLOY.md e rode o setup de novo."
fi

# ---------------------------------------------------------------- 4
passo "Build e subida dos containers (a primeira vez demora: o TensorFlow é grande)"
docker compose up -d --build
echo -n "  aguardando a API ficar pronta"
for i in $(seq 1 90); do
  if docker compose exec -T api python manage.py check --database default >/dev/null 2>&1; then echo; ok "API no ar"; break; fi
  echo -n "."; sleep 2
  [ "$i" = 90 ] && { echo; docker compose logs --tail 40 api; erro "A API não subiu. Veja os logs acima."; }
done

# ---------------------------------------------------------------- 5
passo "Modelos do reconhecimento facial (ArcFace + RetinaFace, ~300 MB)"
if docker compose exec -T api python - <<'PY'
from deepface import DeepFace
from retinaface import RetinaFace
DeepFace.build_model("ArcFace")
RetinaFace.build_model()
PY
then ok "modelos baixados e guardados no volume 'deepface'"
else aviso "não deu para baixar agora; eles baixam sozinhos na primeira foto enviada"
fi

# ---------------------------------------------------------------- 6
passo "Usuário master"
TEM=$(docker compose exec -T api python manage.py shell -c \
  "from django.contrib.auth import get_user_model as u; print(u().objects.filter(is_superuser=True).count())" 2>/dev/null | tail -1)
if [ "${TEM:-0}" != "0" ]; then
  ok "já existe usuário master (${TEM}). Para criar outro: docker compose exec api python manage.py createsuperuser"
else
  echo "  Escolha o nome de usuário, e-mail e senha de quem administra tudo:"
  docker compose exec api python manage.py createsuperuser
fi

if [ "$(docker compose exec -T api python manage.py shell -c 'from loja.models import Produto; print(Produto.objects.count())' | tail -1)" = "0" ]; then
  [ "$(perguntar 'Cadastrar os produtos de exemplo na store? (s/n)' n)" = "s" ] && docker compose exec -T api python manage.py popular_loja
fi

# ---------------------------------------------------------------- fim
echo
echo "${verde}${negrito}  Pronto! ✝${fim}"
echo
echo "  Teste agora:  http://${IP:-IP-DO-SERVIDOR}:${WEB_PORT}  (e /painel)"
if [ "${COMPOSE_FILE:-}" = "docker-compose.yml:compose.proxy.yml" ]; then
  echo "  Com o DNS apontado:"
  echo "    https://${DOMINIO}"
  echo "    https://store.${DOMINIO}"
  echo "    https://galeria.${DOMINIO}"
  echo "    https://painel.${DOMINIO}   ← entre com o usuário master"
  echo "    https://formacoes.${DOMINIO}"
fi
echo
echo "  Atualizar depois de um git push:  ./atualizar.sh"
echo "  Backup do banco e das fotos:      ./backup.sh"
echo "  Logs:                             docker compose logs -f api"
