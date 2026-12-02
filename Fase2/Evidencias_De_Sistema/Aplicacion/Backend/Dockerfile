FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

# Asegura que exista la carpeta de subidas para Multer
RUN mkdir -p uploads

EXPOSE 3000

CMD ["node", "index.js"]