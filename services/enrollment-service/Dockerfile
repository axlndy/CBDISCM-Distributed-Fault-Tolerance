FROM node:20-alpine

WORKDIR /app

COPY proto ./proto
COPY services/enrollment-service/package*.json ./services/enrollment-service/

WORKDIR /app/services/enrollment-service
RUN npm install --omit=dev

COPY services/enrollment-service ./

EXPOSE 50053
CMD ["npm", "start"]
