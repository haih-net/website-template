ARG CODEX_IMAGE=local/codex:npm-0.177.4-r1
FROM ${CODEX_IMAGE} AS codex-runtime

FROM node:22.22.3-bookworm-slim AS dependencies
ARG APP_UID=1000
ARG APP_GID=1000
WORKDIR /app
RUN set -eux; \
    if [ "${APP_GID}" != "$(id -g node)" ]; then groupmod -g "${APP_GID}" node; fi; \
    if [ "${APP_UID}" != "$(id -u node)" ]; then usermod -u "${APP_UID}" node; fi; \
    chown -R node:node /app /home/node
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        python3 make g++ ca-certificates bubblewrap libssl3 libbz2-1.0 \
        libzstd1 zlib1g libcap2 libasound2 \
    && rm -rf /var/lib/apt/lists/*
COPY --chown=node:node package.json package-lock.json ./
USER node
RUN npm ci

FROM dependencies AS development
ARG TARGETARCH
USER root
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*
COPY --from=codex-runtime /opt/codex /opt/codex
RUN set -eux; \
    case "${TARGETARCH}" in \
      amd64) triple="x86_64-unknown-linux-musl" ;; \
      arm64) triple="aarch64-unknown-linux-musl" ;; \
      *) echo "Unsupported architecture: ${TARGETARCH}" >&2; exit 1 ;; \
    esac; \
    ln -s "/opt/codex/vendor/${triple}/bin/codex" /usr/local/bin/codex; \
    codex --version
COPY --chown=node:node . .
USER node
EXPOSE 3000
CMD ["npm", "run", "dev"]

FROM development AS build
ARG VITE_CLIENT_CERT_LOGIN=false
ARG VITE_CHAT_AGENT=legacy
ARG VITE_CONTACT_CONFIRMATION_ENABLED=false
ARG NEXT_PUBLIC_SITE_SIGNUP_STRATEGY=
ARG NEXT_PUBLIC_SITE_SIGNIN_ENABLED=
ARG NEXT_PUBLIC_CRYPTO_ENABLED=false
ARG NEXT_PUBLIC_TELEGRAM_BOT_NAME=
ARG PUBLIC_AUTH_PROVIDERS_METAMASK_ENABLED=
ENV NODE_OPTIONS="--dns-result-order=ipv4first"
RUN npm run generate:types && npm run types && npm run build

FROM node:22.22.3-bookworm-slim AS production
ARG TARGETARCH
ARG APP_UID=1000
ARG APP_GID=1000
ENV NODE_ENV=production
WORKDIR /app
RUN set -eux; \
    if [ "${APP_GID}" != "$(id -g node)" ]; then groupmod -g "${APP_GID}" node; fi; \
    if [ "${APP_UID}" != "$(id -u node)" ]; then usermod -u "${APP_UID}" node; fi; \
    chown -R node:node /app /home/node
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        python3 make g++ ca-certificates bubblewrap libssl3 libbz2-1.0 \
        libzstd1 zlib1g libcap2 libasound2 \
    && rm -rf /var/lib/apt/lists/*
COPY --chown=node:node package.json package-lock.json ./
USER node
RUN npm ci --omit=dev && npm cache clean --force
USER root
RUN apt-get purge -y --auto-remove python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY --from=codex-runtime /opt/codex /opt/codex
RUN set -eux; \
    case "${TARGETARCH}" in \
      amd64) triple="x86_64-unknown-linux-musl" ;; \
      arm64) triple="aarch64-unknown-linux-musl" ;; \
      *) echo "Unsupported architecture: ${TARGETARCH}" >&2; exit 1 ;; \
    esac; \
    ln -s "/opt/codex/vendor/${triple}/bin/codex" /usr/local/bin/codex; \
    codex --version
COPY --from=build --chown=node:node /app/build ./build
COPY --chown=node:node scripts/create-admin.mjs ./scripts/create-admin.mjs
COPY --chown=node:node server/database/index.ts server/database/schema.ts server/database/lock.ts ./server/database/
COPY --chown=node:node server/database/migrations ./server/database/migrations
COPY --chown=node:node server/database/migration.stub ./server/database/migration.stub
COPY --chown=node:node server/env.ts ./server/env.ts
COPY --chown=node:node scripts/database.mjs ./scripts/database.mjs
RUN mkdir -p /app/server/database/data && chown node:node /app/server/database/data
USER node
EXPOSE 3000
CMD ["npm", "run", "start"]
