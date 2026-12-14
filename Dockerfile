FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev --no-audit --no-fund \
    && mkdir -p release/data && mv node_modules dist server shared package.json release/

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY --from=build --chown=node:node /app/release/ ./
USER node
VOLUME ["/app/data"]
EXPOSE 3000
CMD ["node","server/index.ts"]
