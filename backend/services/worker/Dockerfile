FROM node:18-alpine

# Instalar FFmpeg y dependencias de sistema
RUN apk add --no-cache ffmpeg

WORKDIR /app

COPY package*.json ./

RUN npm install --only=production

COPY . .

# Directorio temporal para procesamiento
RUN mkdir -p tmp_input tmp_output

CMD ["npm", "start"]
