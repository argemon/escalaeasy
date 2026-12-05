FROM node:22-bookworm-slim AS build
WORKDIR /src/frontend
COPY frontend/package*.json ./
RUN npm ci --include=dev
COPY frontend/ ./
COPY shared/ /src/shared/
ARG VITE_ANALYTICS_ENABLED=true
ENV VITE_ANALYTICS_ENABLED=${VITE_ANALYTICS_ENABLED}
RUN npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine
COPY --from=build /src/frontend/dist/ /usr/share/nginx/html/
COPY deploy/nginx.conf.template /etc/nginx/templates/default.conf.template
ENV NGINX_ENVSUBST_FILTER=^COOLIFY_PROXY_CIDR$
EXPOSE 8080
