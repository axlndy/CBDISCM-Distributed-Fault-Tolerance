# Built from the repo root (see docker-compose.yml) so it can copy the shared proto/ folder.
FROM node:22-alpine
WORKDIR /app/services/schedule-service

COPY services/schedule-service/package*.json ./
RUN npm install --omit=dev

COPY services/schedule-service/ ./
COPY proto/ /app/proto/
ENV PROTO_DIR=/app/proto

EXPOSE 50055
CMD ["node", "index.js"]