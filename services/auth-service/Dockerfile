FROM node:20-alpine

WORKDIR /app

COPY proto ./proto
COPY services/auth-service/package*.json ./services/auth-service/

WORKDIR /app/services/auth-service
RUN npm install --omit=dev

COPY services/auth-service ./

EXPOSE 50051
CMD ["npm", "start"]