# better-sqlite3 12.x declares `engines: 20.x || 22.x || ...`, so node 18 fails
# the install outright. It also has no musl prebuild and compiles from source,
# which needs a toolchain Alpine does not ship — confined to this stage so the
# runtime image carries no compilers.
FROM node:20-alpine AS deps

WORKDIR /app

RUN apk add --no-cache python3 make g++

COPY package*.json ./

RUN npm ci --omit=dev

FROM node:20-alpine

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules

COPY . .

RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

RUN mkdir -p /app/data && chown -R nodejs:nodejs /app

USER nodejs

EXPOSE 5000

CMD ["node", "server.js"]
