FROM node:22-bookworm-slim
WORKDIR /app

# Copiamos solo los package para instalar una vez (cache de Docker)
COPY package.json package-lock.json ./
COPY apps/mobile/package.json apps/mobile/package.json
COPY apps/backend/package.json apps/backend/package.json
RUN npm ci

# Ahora sí copiamos todo el código
COPY . .

EXPOSE 3001 8081