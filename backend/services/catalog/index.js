const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const AWS = require('aws-sdk');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3004;

// --- CONFIGURACIÓN DE BASE DE DATOS (CON SOPORTE APACHE AGE) ---
const pool = new Pool({
  host: process.env.DB_HOST || 'db',
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'netflix_db',
});

app.use(express.json());
app.use(cors());

// Middleware para inicializar Apache AGE en cada conexión
const initAge = async (client) => {
  await client.query('LOAD "age"');
  await client.query('SET search_path = ag_catalog, "$user", public');
};

// --- CONFIGURACIÓN DE AWS (LOCALSTACK) ---
// Cliente S3 interno (para que los servicios de Docker se comuniquen entre sí)
const s3 = new AWS.S3({
  endpoint: process.env.AWS_ENDPOINT || 'http://localstack:4566',
  s3ForcePathStyle: true,
  accessKeyId: 'test',
  secretAccessKey: 'test',
  region: 'us-east-1'
});

// Cliente S3 público (solo para firmar URLs que el NAVEGADOR pueda resolver como localhost)
const s3Public = new AWS.S3({
  endpoint: 'http://localhost:4566',
  s3ForcePathStyle: true,
  accessKeyId: 'test',
  secretAccessKey: 'test',
  region: 'us-east-1'
});

const sqs = new AWS.SQS({
  endpoint: process.env.AWS_ENDPOINT || 'http://localstack:4566',
  region: 'us-east-1',
  accessKeyId: 'test',
  secretAccessKey: 'test'
});

const SQS_QUEUE_URL = process.env.SQS_QUEUE_URL || 'http://localstack:4566/000000000000/netflix-video-queue';

const JWT_SECRET = process.env.JWT_SECRET || 'secret_para_desarrollo_netflix';

// Middleware de Autenticación General
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'No autorizado' });

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido' });
  }
};

// Middleware de Autorización Admin (Extiende authenticate)
const isAdmin = (req, res, next) => {
  authenticate(req, res, () => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Requiere privilegios de administrador' });
    }
    next();
  });
};

// --- UTILIDADES ---
// Aplana los metadatos de un video para que las propiedades del JSONB estén en la raíz
const flattenMetadata = (video) => {
  if (!video) return null;
  const { metadata, ...rest } = video;
  return {
    ...rest,
    ...(metadata || {})
  };
};

// --- ENDPOINTS ---

// Solicitar URL de subida (Solo Admin)
app.post('/get-upload-url', isAdmin, async (req, res) => {
  const { 
    fileName, 
    fileType, 
    title, 
    description, 
    thumbnail_url,
    material_type,
    genre,
    release_year,
    cast,
    episodes_count,
    duration
  } = req.body;
  
  if (!fileName || !title) {
    return res.status(400).json({ error: 'Faltan campos obligatorios (fileName, title)' });
  }

  const videoId = Date.now(); // Generación simple de ID
  const s3Key = `uploads/${videoId}-${fileName}`;
  const bucket = 'netflix-video-input';

  try {
    // 1. Registrar en Base de Datos con el user_id del admin y nuevos metadatos comprimidos en JSONB
    const metadata = {
      description,
      material_type: material_type || 'Película',
      genre,
      release_year: release_year ? parseInt(release_year) : null,
      movie_cast: cast,
      episodes_count: episodes_count ? parseInt(episodes_count) : 0,
      duration
    };

    const query = `
      INSERT INTO public.videos (
        title, s3_key, thumbnail_url, status, user_id, metadata
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id
    `;
    const result = await pool.query(query, [
      title, 
      s3Key, 
      thumbnail_url, 
      'pending', 
      req.user.id,
      JSON.stringify(metadata)
    ]);
    const dbVideoId = result.rows[0].id;

    // 2. Generar Presigned URL para S3
    const params = {
      Bucket: bucket,
      Key: s3Key,
      Expires: 3600, // 1 hora
      ContentType: fileType,
    };

    // 3. Generar la URL firmada usando el cliente PÚBLICO (localhost)
    // Esto garantiza que la firma digital sea válida para el navegador.
    const uploadUrl = s3Public.getSignedUrl('putObject', params);

    res.json({
      uploadUrl,
      videoId: dbVideoId,
      s3Key
    });
  } catch (err) {
    console.error('[UploadUrlError]:', err.message);
    res.status(500).json({ error: 'Error al generar URL de subida' });
  }
});

// Solicitar URL de subida para portada/miniatura (Solo Admin)
app.post('/get-image-upload-url', isAdmin, async (req, res) => {
  const { fileName, fileType } = req.body;
  
  if (!fileName || !fileType) {
    return res.status(400).json({ error: 'Faltan parámetros de imagen (fileName, fileType)' });
  }

  const imageId = Date.now();
  // Sanitizar el nombre archivo y guardar en carpeta banners
  const s3Key = `banners/${imageId}-${fileName.replace(/\s+/g, '-')}`;
  const bucket = 'netflix-video-input';

  try {
    const params = {
      Bucket: bucket,
      Key: s3Key,
      Expires: 3600, // 1 hora
      ContentType: fileType,
    };

    const uploadUrl = s3Public.getSignedUrl('putObject', params);
    
    // Obtenemos la URL final pública asumiendo que el bucket es leible en S3
    // Como estamos en un entorno emulado (Localstack), la ruta estática estándar es:
    const publicUrl = `${process.env.AWS_ENDPOINT || 'http://localhost:4566'}/${bucket}/${s3Key}`;

    res.json({ uploadUrl, publicUrl, s3Key });
  } catch (err) {
    console.error('[ImageUploadUrlError]:', err.message);
    res.status(500).json({ error: 'Error al generar URL de subida de imagen' });
  }
});

// Notificar que la subida ha terminado (Despierta al Worker)
app.post('/notify-upload-complete', isAdmin, async (req, res) => {
  const { videoId, s3Key } = req.body;
  
  if (!videoId || !s3Key) {
    return res.status(400).json({ error: 'Faltan parámetros (videoId, s3Key)' });
  }

  const messageBody = JSON.stringify({
    videoId: videoId.toString(),
    s3Key,
    bucket: 'netflix-video-input'
  });

  try {
    await sqs.sendMessage({
      QueueUrl: SQS_QUEUE_URL,
      MessageBody: messageBody
    }).promise();

    console.log(`[SQS] Mensaje enviado para Video ID: ${videoId}`);
    res.json({ success: true, message: 'Procesamiento encolado' });
  } catch (err) {
    console.error('[SQSError]:', err.message);
    res.status(500).json({ error: 'Fallo al notificar al Worker' });
  }
});

// 0. Búsqueda de contenido (Título + Metadatos JSONB)
app.get('/search', async (req, res) => {
  const { q } = req.query;
  if (!q) return res.json([]);

  const searchTerm = `%${q}%`;
  const query = `
    SELECT * FROM public.videos 
    WHERE status = 'ready' 
    AND (
      title ILIKE $1 
      OR metadata->>'description' ILIKE $1 
      OR metadata->>'genre' ILIKE $1 
      OR metadata->>'movie_cast' ILIKE $1
    )
    LIMIT 20
  `;

  try {
    const result = await pool.query(query, [searchTerm]);
    const results = result.rows.map(v => ({
      ...flattenMetadata(v),
      hls_url: `http://localhost:3002/api/v1/streaming/hls/${v.id}/index.m3u8`
    }));
    res.json(results);
  } catch (err) {
    console.error('[SearchError]:', err.message);
    res.status(500).json({ error: 'Error en la búsqueda' });
  }
});

// 0.2 Gestión de "Mi Lista" (Favoritos)
app.get('/my-list', authenticate, async (req, res) => {
  try {
    const query = `
      SELECT v.* FROM public.videos v
      JOIN public.user_list ul ON v.id = ul.video_id
      WHERE ul.user_id = $1 AND v.status = 'ready'
      ORDER BY ul.added_at DESC
    `;
    const result = await pool.query(query, [req.user.id]);
    const videos = result.rows.map(v => ({
      ...flattenMetadata(v),
      hls_url: `http://localhost:3002/api/v1/streaming/hls/${v.id}/index.m3u8`
    }));
    res.json(videos);
  } catch (err) {
    console.error('[MyListError]:', err.message);
    res.status(500).json({ error: 'Fallo al recuperar Mi Lista' });
  }
});

app.post('/my-list', authenticate, async (req, res) => {
  const { videoId } = req.body;
  try {
    await pool.query(
      'INSERT INTO public.user_list (user_id, video_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.user.id, videoId]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Fallo al añadir a Mi Lista' });
  }
});

app.delete('/my-list/:videoId', authenticate, async (req, res) => {
  const { videoId } = req.params;
  try {
    await pool.query('DELETE FROM public.user_list WHERE user_id = $1 AND video_id = $2', [req.user.id, videoId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Fallo al eliminar de Mi Lista' });
  }
});

// 1. Obtención del catálogo completo (Relacional)
app.get('/catalog', async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM public.videos WHERE status = 'ready' ORDER BY created_at DESC");
    const videos = result.rows.map(v => ({
      ...flattenMetadata(v),
      hls_url: `http://localhost:3002/api/v1/streaming/hls/${v.id}/index.m3u8`
    }));
    res.json(videos);
  } catch (err) {
    console.error('[CatalogError]:', err.message);
    res.status(500).json({ error: 'Fallo al recuperar catálogo' });
  }
});

// 2. Recomendaciones SocialCache (Grafos con Cypher)
// Calcula el 'Effective Size' para priorizar el contenido basado en la influencia social
app.get('/recommendations', async (req, res) => {
  const { userId } = req.query; // Ejemplo: /recommendations?userId=1
  
  const client = await pool.connect();
  try {
    await initAge(client);

    // Consulta Cypher simplificada para demostrar SocialCache
    // Busca videos que gustan a los contactos del usuario en el grafo 'netflix_graph'
    const cypherQuery = `
      SELECT * FROM cypher('netflix_graph', $$
        MATCH (u:User {id: ${userId}})-[:FOLLOWS]->(friend)-[l:LIKED]->(v:Video)
        RETURN v.title, v.id, count(l) as effective_size
        ORDER BY effective_size DESC
        LIMIT 10
      $$) as (v_title agtype, v_id agtype, effective_size agtype);
    `;

    const result = await client.query(cypherQuery);
    res.json(result.rows);
  } catch (err) {
    console.error('[SocialCacheError]:', err.message);
    // Fallback: Si el grafo no está listo, devolver populares r_relacionales
    const fallback = await client.query('SELECT * FROM public.videos LIMIT 5');
    res.json(fallback.rows);
  } finally {
    client.release();
  }
});

// 3. Detalles de un video específico
app.get('/catalog/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('SELECT * FROM public.videos WHERE id = $1', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Video no encontrado' });
    }
    const video = flattenMetadata(result.rows[0]);
    res.json({
      ...video,
      hls_url: `http://localhost:3002/api/v1/streaming/hls/${video.id}/index.m3u8`
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al recuperar video' });
  }
});

// 4. Actualización de estado del video (Usado por el Worker)
app.patch('/catalog/:id', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  try {
    await pool.query('UPDATE public.videos SET status = $1 WHERE id = $2', [status, id]);
    res.json({ success: true });
  } catch (err) {
    console.error('[UpdateStatusError]:', err.message);
    res.status(500).json({ error: 'Error al actualizar estado del video' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[CatalogService] Activo en puerto ${PORT}`);
  console.log(`[SocialCache] Soporte para consultas Cypher activado`);
});
