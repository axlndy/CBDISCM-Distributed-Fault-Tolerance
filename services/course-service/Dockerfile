# Built from the repo root (see docker-compose.yml) so it can copy the shared proto/ folder.
FROM node:22-alpine
WORKDIR /app/services/course-service

COPY services/course-service/package*.json ./
RUN npm install --omit=dev

COPY services/course-service/ ./
COPY proto/ /app/proto/
ENV PROTO_DIR=/app/proto

EXPOSE 50052
CMD ["node", "index.js"]
