FROM node:20-bookworm-slim AS build
WORKDIR /app

# Vite inlines these at build time, so they must be set before `vite build`.
ARG VITE_SERVER_BASE=http://localhost:5001
ARG VITE_NETLIFY_TOKEN=
ENV VITE_SERVER_BASE=$VITE_SERVER_BASE \
    VITE_NETLIFY_TOKEN=$VITE_NETLIFY_TOKEN

COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci --ignore-scripts

COPY packages/shared ./packages/shared
COPY apps/web ./apps/web
RUN npm -w @onyx/web run build


FROM nginx:1.27-alpine AS runtime
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
