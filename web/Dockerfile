# Build context is the repo root: docker build -f web/Dockerfile .
FROM node:26-alpine@sha256:86e5f875d14818ce8131f24a3e8936c20694140045b8f03b645e60534852424e AS build

WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.31-alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e

COPY web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --chmod=0755 web/40-adventure-config.sh /docker-entrypoint.d/40-adventure-config.sh
COPY --from=build /app/dist /usr/share/nginx/html/adventure

# Base digests lag Alpine's security fixes, and the scan gate fails on them.
# CI passes a new APK_REFRESH on every run, so the buildx cache never serves an
# older upgrade. Last, so the layers above stay cached.
USER root
ARG APK_REFRESH
RUN apk upgrade --no-cache
USER 101

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget --spider -q http://127.0.0.1:8080/healthz || exit 1
