FROM node:20-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

EXPOSE 5173

# Usar --host para que Vite escuche en todas las interfaces dentro de Docker
CMD ["npm", "run", "dev", "--", "--host"]
