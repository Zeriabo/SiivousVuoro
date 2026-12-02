FROM node:20-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm ci

COPY backend ./backend
RUN npx prisma generate --schema=backend/prisma/schema.prisma \
    && npm run build -w backend \
    && mkdir -p /data \
    && chown node:node /data

FROM build AS migrate

USER node
CMD ["sh", "-c", "NEW_DATABASE=0; if [ ! -s /data/dev.db ]; then NEW_DATABASE=1; fi; npx prisma migrate deploy --schema=backend/prisma/schema.prisma && if [ \"$NEW_DATABASE\" = 1 ]; then npm run db:seed; fi"]

FROM node:20-bookworm-slim AS production-dependencies

WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm ci --omit=dev --ignore-scripts
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma

FROM node:20-bookworm-slim AS production

ENV NODE_ENV=production
WORKDIR /app

COPY --from=production-dependencies /app/node_modules ./node_modules
COPY package.json ./
COPY backend/package.json ./backend/package.json
COPY --from=build /app/backend/dist ./backend/dist

RUN mkdir -p /data && chown node:node /data

USER node
EXPOSE 3001
CMD ["npm", "start"]

