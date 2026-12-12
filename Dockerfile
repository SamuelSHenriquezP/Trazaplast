FROM node:22-bookworm-slim AS functions-build
WORKDIR /app/functions
COPY functions/package.json functions/package-lock.json ./
RUN npm ci
COPY functions/tsconfig.json ./
COPY functions/src/ ./src/
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --from=functions-build /app/functions/dist/ ./functions/dist/
COPY --from=functions-build /app/functions/node_modules/ ./functions/node_modules/
COPY functions/package.json ./functions/
COPY server/api.mjs server/firestore.mjs ./server/
COPY src/chain/model.ts ./src/chain/
USER node
CMD ["node", "server/api.mjs"]
