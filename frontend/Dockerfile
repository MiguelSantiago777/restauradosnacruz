# 1) build do React (um build só para os quatro sites)
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_DOMINIO=restauradosnacruz.com
ENV VITE_DOMINIO=$VITE_DOMINIO
RUN npm run build

# 2) Caddy serve o site e repassa /api, /admin para o Django; /media e /static saem direto do disco
FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv/site
