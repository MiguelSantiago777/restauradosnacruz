# Tutorial — colocar no ar no servidor (o mesmo do Tramitai e do site do escritório)

Tudo roda em Docker, igual aos outros dois projetos. Quem atende as portas 80/443 é o
**proxy de entrada** (`/root/proxy`, rede docker `proxy`). Cada site só entra nessa rede e
informa os próprios domínios, e o HTTPS (Let's Encrypt) sai sozinho.

```
                        ┌──────────── servidor ─────────────────────────────┐
 restauradosnacruz.com  │  proxy (Caddy, 80/443)                            │
 store.  galeria.  ───▶ │     ├─▶ tramitai                                  │
 painel.  formacoes. │     ├─▶ santosesantiago                           │
                        │     └─▶ restauradosnacruz-web (Caddy interno)     │
                        │            ├─ site React (os 5 subdomínios)       │
                        │            ├─ /api, /admin ─▶ api (Django)        │
                        │            ├─ /media (fotos) ◀─ volume            │
                        │            └─ vídeos/PDFs das formações ◀─ volume │
                        │                         api ─▶ db (Postgres 16)   │
                        └───────────────────────────────────────────────────┘
```

---

## 0. Antes: DNS (no painel onde o domínio foi comprado)

Crie registros **A** apontando para o **IP do servidor** (o mesmo IP do Tramitai):

| Tipo | Nome      | Valor           |
|------|-----------|-----------------|
| A    | `@`       | IP do servidor  |
| A    | `www`     | IP do servidor  |
| A    | `store`   | IP do servidor  |
| A    | `galeria` | IP do servidor  |
| A    | `painel`  | IP do servidor  |
| A    | `formacoes` | IP do servidor |

A propagação pode levar de alguns minutos a algumas horas. Para conferir, rode
`nslookup store.restauradosnacruz.com`: a resposta tem que ser o IP do servidor.

> Se o domínio estiver no Cloudflare, deixe a nuvem **cinza** (só DNS) até o HTTPS sair.
> Depois pode ligar a nuvem laranja, com SSL em "Full (strict)".

---

## 1. Entrar no servidor

```bash
ssh root@IP-DO-SERVIDOR
```

(no Windows dá para usar o PuTTY ou o WinSCP com a mesma chave `.ppk` de sempre)

## 2. Conferir o proxy de entrada

```bash
docker network ls | grep proxy     # tem que aparecer uma rede "proxy"
docker ps --format '{{.Names}}\t{{.Ports}}' | grep -E ':80|:443'
```

- **Se aparecer o container do proxy** (ex.: `proxy-caddy-1`) usando 80/443, pule para o **passo 3**.
- **Se as portas 80/443 ainda estiverem com o `tramitai-web-1`** (modo antigo) ou se não existir a rede `proxy`:
  faça a migração descrita no README do site do escritório (seção "Usar o domínio … HTTPS").
  Em resumo:
  ```bash
  docker network create proxy
  mkdir -p /root/proxy && cp deploy/proxy/docker-compose.yml /root/proxy/   # (depois do passo 3, de dentro da pasta do projeto)
  # o Tramitai precisa estar no proxy com as labels dele antes de liberar 80/443
  cd /root/proxy && docker compose up -d
  ```
  ⚠️ Só um programa pode usar as portas 80/443. Faça essa parte com calma para não derrubar o Tramitai.

## 3. Baixar o projeto e rodar o setup

```bash
cd /root
git clone https://github.com/MiguelSantiago777/restauradosnacruz.git
cd restauradosnacruz
chmod +x setup.sh atualizar.sh backup.sh
./setup.sh
```

O setup pergunta só três coisas:

1. **Domínio**: Enter para `restauradosnacruz.com`.
2. **WhatsApp da store**: só números, com 55 e DDD (ex.: `5527999999999`). É para ele que vão os pedidos.
3. **Porta local**: Enter para `8090`. Ela serve para testar por `http://IP:8090` antes do DNS.

Depois ele faz tudo sozinho:

- gera o `.env` com **SECRET_KEY** e **senha do banco** aleatórias (o arquivo fica legível só para o root);
- detecta a rede `proxy` e liga o HTTPS dos 5 endereços;
- builda e sobe **Postgres + Django + site**. Na primeira vez leva uns 5–10 min, porque o TensorFlow é grande;
- aplica as migrações do banco;
- baixa os modelos do reconhecimento facial (~300 MB);
- pede o **usuário master** (nome, e-mail e senha). É com ele que se entra no painel.

Rodar o `./setup.sh` de novo é seguro: ele mantém o `.env`, o banco e as fotos.

## 4. Testar

- `http://IP-DO-SERVIDOR:8090`: o site deve abrir.
- `http://IP-DO-SERVIDOR:8090/painel`: entre com o usuário master.

Com o DNS propagado, o HTTPS sai sozinho (até 1–2 min no primeiro acesso):

- https://restauradosnacruz.com
- https://store.restauradosnacruz.com
- https://galeria.restauradosnacruz.com
- https://painel.restauradosnacruz.com
- https://formacoes.restauradosnacruz.com (área de membros)

Se a porta 8090 não abrir de fora e o firewall estiver ativo, rode `ufw allow 8090/tcp`. Isso só é
necessário para o teste por IP, porque os domínios usam 80/443.

## 5. Primeiros passos no painel

1. **Produtos**: cadastre as camisas (fotos da frente e do verso, preço, tamanhos).
2. **Eventos e fotos**: crie o evento, arraste as fotos e espere a fila terminar.
   Cada foto aparece com quantos rostos foram encontrados.
3. Mais gente da equipe: em `https://painel.restauradosnacruz.com/admin/` → Usuários → Adicionar.
   Marque **"Membro da equipe"** para a pessoa conseguir entrar no painel.
   (Também funciona `https://restauradosnacruz.com/admin/`.)
4. **Formações**: crie a formação, depois as aulas (envie o vídeo ou cole um link do YouTube/Vimeo)
   e os materiais (PDFs, apostilas…). Só aparece para os membros quando estiver marcada como publicada.
5. **Membros**: cadastre quem pode entrar em `formacoes.`. A pessoa recebe a senha inicial
   (`SENHA_PADRAO_MEMBROS` do `.env`, ou uma aleatória) e é obrigada a criar a própria no primeiro acesso.
   Esqueceu a senha? Em Membros → **Link de nova senha**: vale 3 dias e uma vez só. Mande pelo WhatsApp.

> Vídeos: prefira MP4 (H.264). O limite de envio é 4 GB por arquivo. Muitos vídeos longos enchem o
> disco do servidor (confira com `df -h`). Nesse caso, suba no YouTube como **não listado** e cole o link.

---

## Dia a dia

| O que | Comando (dentro de `/root/restauradosnacruz`) |
|---|---|
| Publicar mudanças depois de um `git push` | `./atualizar.sh` |
| Ver o que está acontecendo | `docker compose logs -f api` |
| Status dos containers | `docker compose ps` |
| Reiniciar | `docker compose restart` |
| Criar outro usuário master | `docker compose exec api python manage.py createsuperuser` |
| Trocar a senha de alguém | `docker compose exec api python manage.py changepassword NOME` |
| Backup (banco + fotos + vídeos) | `./backup.sh` → pasta `backups/` (sem os vídeos: `SEM_VIDEOS=1 ./backup.sh`) |
| Backup automático todo dia às 3h | `(crontab -l; echo "0 3 * * * /root/restauradosnacruz/backup.sh >/dev/null 2>&1") \| crontab -` |

### Restaurar um backup

```bash
gunzip -c backups/PASTA/banco.sql.gz | docker compose exec -T db psql -U restaurados restaurados
docker compose exec -T api tar xzf - -C /data < backups/PASTA/media.tar.gz
docker compose exec -T api tar xf - -C /data < backups/PASTA/privado.tar
```

### Trocar o WhatsApp da store depois

Edite `WHATSAPP_LOJA` no `.env` (`nano .env`) e rode `docker compose up -d`.

### Senha inicial dos membros (formações)

Edite (ou acrescente) `SENHA_PADRAO_MEMBROS=...` no `.env` e rode `docker compose up -d`.
Vale para quem for cadastrado (ou voltar para a senha provisória) dali em diante.
Deixe vazio para gerar uma senha diferente por pessoa.

---

## Problemas comuns

- **`setup.sh: Permission denied`**: rode `chmod +x setup.sh`.
- **`/usr/bin/env: 'bash\r'`**: o arquivo pegou quebra de linha do Windows. Rode `sed -i 's/\r$//' *.sh`.
- **HTTPS não sai**: o DNS ainda não aponta para o servidor (confira com `nslookup`), ou a nuvem do
  Cloudflare está laranja. Veja os logs com `docker logs proxy-caddy-1 --tail 50`.
- **Fotos ficam com "erro" no painel**:
  1. Veja os logs com `docker compose logs api --tail 100`.
  2. Clique em "Reprocessar com erro".
  3. Se aparecer falta de memória, o servidor precisa de ~2 GB livres. Deixe `GUNICORN_WORKERS=1` no `.env`.
- **"Bad Request (400)"**: o endereço não está em `ALLOWED_HOSTS` no `.env`. Acrescente-o e rode `docker compose up -d`.
- **Upload de foto muito lento**: fotos direto da câmera (15–30 MB) funcionam, mas demoram para subir
  e indexar. Exportar em JPEG com ~3000 px no lado maior deixa tudo bem mais rápido.

## Desenvolvimento no computador

Veja o `README.md`. Em resumo: Django em `:8000` e `npm run dev` no `frontend/` em `:5173`, com acesso por
`localhost:5173/store`, `/galeria` e `/painel`.
