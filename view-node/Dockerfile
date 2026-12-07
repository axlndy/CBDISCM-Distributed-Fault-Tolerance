# Built from the repo root (see docker-compose.yml).
# Stage 1: build the React app into static files
FROM node:22-alpine AS client-build
WORKDIR /app/client
COPY view-node/client/package*.json ./
RUN npm install
COPY view-node/client/ ./
RUN npm run build

# Stage 2: run the Express gateway, which also serves the built React files
FROM node:22-alpine
WORKDIR /app/view-node/server
COPY view-node/server/package*.json ./
RUN npm install --omit=dev
COPY view-node/server/ ./
COPY proto/ /app/proto/
COPY --from=client-build /app/client/dist /app/view-node/client/dist

ENV PROTO_DIR=/app/proto
ENV CLIENT_DIST=/app/view-node/client/dist
EXPOSE 4000
CMD ["node", "index.js"]
