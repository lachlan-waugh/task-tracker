# -------------------------
# STAGE 1: Build the React frontend
# -------------------------
FROM node:18-alpine AS builder

WORKDIR /app

# Copy dependency definition lists and install
COPY package.json package-lock.json* ./
RUN npm install

# Copy source and build frontend (Assuming standard create-react-app or Vite)
COPY . .
RUN npm run build

# -------------------------
# STAGE 2: Setup the production backend container
# -------------------------
FROM node:18-alpine

WORKDIR /app

# Install backend dependencies (sqlite3 requires Python/Make to build natively on some platforms, 
# but prebuilds are usually available for Alpine node images)
RUN apk add --no-cache sqlite python3 make g++

COPY package.json package-lock.json* ./
RUN npm install --production

# Copy Express backend script
COPY server.js .

# Copy compiled frontend from Stage 1
COPY --from=builder /app/build ./build

# Create a volume-mountable directory for our SQLite database
RUN mkdir -p /app/data

# Expose the API port
EXPOSE 3000

# Run the server
CMD ["node", "server.js"]

