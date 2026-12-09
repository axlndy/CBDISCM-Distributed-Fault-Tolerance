FROM node:20-alpine

WORKDIR /app

COPY proto ./proto
COPY services/grades-service/package*.json ./services/grades-service/

WORKDIR /app/services/grades-service
RUN npm install --omit=dev

COPY services/grades-service ./

EXPOSE 50054
CMD ["npm", "start"]
