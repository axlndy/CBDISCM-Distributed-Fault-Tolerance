
# Use Node.js 20
FROM node:20-alpine

# Set the working directory inside the container
WORKDIR /app

# Copy package files and install dependencies
COPY services/enrollment-service/package*.json ./
RUN npm install --omit=dev

# Copy the Enrollment Service source code
COPY services/enrollment-service/ ./

# Copy the shared gRPC protocol definitions
COPY proto/ /app/proto/

# Configure the service port
ENV PORT=50053
ENV PROTO_DIR=/app/proto

# Expose the gRPC port
EXPOSE 50053

# Start the Enrollment Service
CMD ["npm", "start"]
