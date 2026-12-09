FROM node:20-alpine

WORKDIR /app

COPY proto ./proto
COPY services/analytics-service/package*.json ./services/analytics-service/

WORKDIR /app/services/analytics-service
RUN npm install --omit=dev

COPY services/analytics-service ./

EXPOSE 50056
CMD ["npm", "start"]
