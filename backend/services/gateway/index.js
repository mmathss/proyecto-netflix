const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const morgan = require('morgan');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3002;

// --- CONFIGURACIÓN DE LOAD SHEDDING ---
let activeRequests = 0;
const MAX_CONCURRENT_REQUESTS = 50; // Límite para el prototipo

app.use((req, res, next) => {
  if (activeRequests >= MAX_CONCURRENT_REQUESTS) {
    console.warn(`[LoadShedding] Solicitud rechazada. Peticiones activas: ${activeRequests}`);
    return res.status(503).json({
      error: 'Servicio saturado. Por favor, reintente en unos momentos.',
      status: 503
    });
  }

  activeRequests++;
  
  res.on('finish', () => {
    activeRequests--;
  });

  next();
});

// --- LOGGING ---
app.use(morgan('dev'));

// --- ENDPOINT DE SALUD (MONITOREO) ---
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/', (req, res) => {
  res.json({ message: 'Netflix Clone API Gateway', version: '1.0.0' });
});

// --- RUTEZADO A MICROSERVICIOS (PROXY) ---

const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://auth-service:3003';
const CATALOG_SERVICE_URL = process.env.CATALOG_SERVICE_URL || 'http://catalog-service:3004';
const STREAMING_SERVICE_URL = process.env.STREAMING_SERVICE_URL || 'http://streaming-service:3005';
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://ai-service:3006';

// Autenticación
app.use('/api/v1/auth', createProxyMiddleware({
  target: AUTH_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: { '^/api/v1/auth': '' },
}));

// Catálogo y SocialCache
app.use('/api/v1/catalog', createProxyMiddleware({
  target: CATALOG_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: { '^/api/v1/catalog': '' },
}));

// Streaming y HLS
app.use('/api/v1/streaming', createProxyMiddleware({
  target: STREAMING_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: { '^/api/v1/streaming': '' },
}));

// Videos (Gestión y Subida) -> Redirigido a Catalog Service
app.use('/api/v1/video', createProxyMiddleware({
  target: CATALOG_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: { '^/api/v1/video': '' },
}));

// AI Agent (Movie Contextual Chat con SSE)
// proxyTimeout: 0 para evitar cortar streams SSE largos
app.use('/api/v1/ai', createProxyMiddleware({
  target: AI_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: { '^/api/v1/ai': '' },
  proxyTimeout: 0,
  timeout: 0,
}));

// --- MANEJO DE ERRORES ---
app.use((err, req, res, next) => {
  console.error('[GatewayError]:', err.message);
  res.status(500).json({ error: 'Fallo crítico en el Gateway' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[Gateway] Activo en puerto ${PORT}`);
  console.log(`[LoadShedding] Límite: ${MAX_CONCURRENT_REQUESTS} peticiones simultáneas`);
});
