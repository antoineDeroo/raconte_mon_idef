FROM node:22-bookworm-slim AS base
# ffmpeg : compression des vidéos et des fichiers audio.
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN mkdir -p /data/medias && chown node:node /data/medias

# Développement : TypeScript exécuté directement par tsx, avec rechargement à chaud.
FROM base AS dev
RUN npm install
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev"]

# Compilation TypeScript -> JavaScript (dist/).
FROM base AS build
RUN npm ci
COPY . .
RUN npm run build

FROM base AS prod
ENV NODE_ENV=production
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY migrations ./migrations
USER node
EXPOSE 3000
CMD ["node", "dist/index.js"]
