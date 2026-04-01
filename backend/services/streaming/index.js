const express = require('express');
const AWS = require('aws-sdk');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3005;

// --- CONFIGURACIÓN DE AWS (LOCALSTACK) ---
const s3 = new AWS.S3({
  endpoint: process.env.AWS_ENDPOINT || 'http://localstack:4566',
  s3ForcePathStyle: true,
  accessKeyId: 'test',
  secretAccessKey: 'test',
  region: 'us-east-1'
});

app.use(cors());

// --- ENDPOINTS ---

// Entrega de Manifiesto HLS (.m3u8) o Segmentos (.m4s / .ts)
app.get('/hls/:videoKey/index.m3u8', async (req, res) => {
  const { videoKey } = req.params;
  const bucket = 'netflix-streaming-output';
  const key = `${videoKey}/index.m3u8`;

  try {
    const data = await s3.getObject({ Bucket: bucket, Key: key }).promise();
    res.setHeader('Content-Type', 'application/x-mpegURL');
    res.send(data.Body);
  } catch (err) {
    console.error(`[StreamingError] Manifiesto no encontrado: ${key}`);
    res.status(404).json({ error: 'Video no disponible o aún procesándose' });
  }
});

// Entrega de Segmentos
app.get('/hls/:videoKey/:segment', async (req, res) => {
  const { videoKey, segment } = req.params;
  const bucket = 'netflix-streaming-output';
  const key = `${videoKey}/${segment}`;

  try {
    const data = await s3.getObject({ Bucket: bucket, Key: key }).promise();
    // Determinar tipo de contenido basado en extensión
    const contentType = segment.endsWith('.m3u8') ? 'application/x-mpegURL' : 'video/mp4';
    res.setHeader('Content-Type', contentType);
    res.send(data.Body);
  } catch (err) {
    res.status(404).send('Segmento no encontrado');
  }
});

// Health Check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'streaming-service' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[StreamingService] Activo en puerto ${PORT}`);
  console.log(`[S3] Conectado a endpoint: ${process.env.AWS_ENDPOINT || 'http://localstack:4566'}`);
});
