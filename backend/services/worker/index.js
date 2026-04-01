const AWS = require('aws-sdk');
const ffmpeg = require('fluent-ffmpeg');
const fs = require('fs-extra');
const path = require('path');
const axios = require('axios');
require('dotenv').config();

// --- CONFIGURACIÓN DE AWS (LOCALSTACK) ---
const s3 = new AWS.S3({
  endpoint: process.env.AWS_ENDPOINT || 'http://localstack:4566',
  s3ForcePathStyle: true,
  accessKeyId: 'test',
  secretAccessKey: 'test',
  region: 'us-east-1'
});

const sqs = new AWS.SQS({
  endpoint: process.env.AWS_ENDPOINT || 'http://localstack:4566',
  region: 'us-east-1'
});

const QUEUE_URL = process.env.SQS_QUEUE_URL || 'http://localstack:4566/000000000000/netflix-video-queue';
const CATALOG_SERVICE_URL = process.env.CATALOG_SERVICE_URL || 'http://catalog-service:3004';

// --- LÓGICA DE TRANSCODIFICACIÓN ---

async function processVideo(message) {
  const { videoId, s3Key, bucket } = JSON.parse(message.Body);
  const inputPath = path.join(__dirname, 'tmp_input.mp4');
  const outputDir = path.join(__dirname, 'tmp_output', videoId);
  const hlsFile = path.join(outputDir, 'index.m3u8');

  try {
    console.log(`[Worker] Iniciando procesamiento de Video ID: ${videoId}`);
    await fs.ensureDir(outputDir);

    // 1. Descargar de S3
    const videoData = await s3.getObject({ Bucket: bucket, Key: s3Key }).promise();
    await fs.writeFile(inputPath, videoData.Body);

    // 2. FFmpeg: HLS fMP4 (Segmentación real)
    await new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .outputOptions([
          '-preset fast',
          '-g 48',
          '-sc_threshold 0',
          '-hls_time 10',
          '-hls_playlist_type vod',
          '-hls_segment_type fmp4',
          '-hls_segment_filename', path.join(outputDir, 'segment_%d.m4s')
        ])
        .output(hlsFile)
        .on('end', resolve)
        .on('error', reject)
        .on('progress', (progress) => {
          console.log(`[Worker] Procesando: ${progress.percent}% completado`);
        })
        .run();
    });

    // 3. Subir todos los archivos generados a S3 (Bucket de salida)
    const files = await fs.readdir(outputDir);
    const uploadPromises = files.map(file => {
      const filePath = path.join(outputDir, file);
      const fileStream = fs.createReadStream(filePath);
      return s3.upload({
        Bucket: 'netflix-streaming-output',
        Key: `${videoId}/${file}`,
        Body: fileStream,
        ContentType: file.endsWith('.m3u8') ? 'application/x-mpegURL' : 'video/iso.segment'
      }).promise();
    });

    await Promise.all(uploadPromises);
    console.log(`[Worker] Video ${videoId} transcodificado y subido con éxito`);

    // 4. Notificar al Catalog Service
    await axios.patch(`${CATALOG_SERVICE_URL}/catalog/${videoId}`, { status: 'ready' });

    // 5. Borrar mensaje de SQS
    await sqs.deleteMessage({ QueueUrl: QUEUE_URL, ReceiptHandle: message.ReceiptHandle }).promise();

  } catch (err) {
    console.error(`[WorkerError] Fallo en Video ${videoId}:`, err.message);
  } finally {
    // Limpieza de temporales
    await fs.remove(inputPath);
    await fs.remove(outputDir);
  }
}

// --- INICIALIZACIÓN DE RECURSOS (LOCALSTACK) ---

async function initAWS() {
  console.log('[Worker] Verificando recursos en LocalStack...');
  try {
    // 1. Crear Cola SQS
    await sqs.createQueue({ QueueName: 'netflix-video-queue' }).promise();
    console.log('[Worker] Cola SQS "netflix-video-queue" lista.');

    // 2. Crear Buckets S3
    const buckets = ['netflix-video-input', 'netflix-streaming-output'];
    for (const bucket of buckets) {
      await s3.createBucket({ Bucket: bucket }).promise();
      console.log(`[Worker] Bucket S3 "${bucket}" listo.`);
    }
  } catch (err) {
    if (err.code === 'QueueAlreadyExists' || err.code === 'BucketAlreadyExists' || err.code === 'Conflict') {
      console.log('[Worker] Recursos ya existentes en LocalStack.');
    } else {
      console.error('[WorkerInitError]:', err.message);
    }
  }
}

// --- SISTEMA DE HEALING (Auto-recuperación de S3) ---

async function checkSystemHealth() {
  console.log('[Healing] Iniciando escaneo de salud del sistema...');
  try {
    const { data: videos } = await axios.get(`${CATALOG_SERVICE_URL}/catalog`);
    
    for (const video of videos) {
      if (video.status === 'ready') {
        const videoId = video.id.toString();
        const videoKey = `${videoId}/index.m3u8`;

        // 1. Verificar Video (HLS)
        try {
          await s3.headObject({ Bucket: 'netflix-streaming-output', Key: videoKey }).promise();
        } catch (s3Err) {
          if (s3Err.code === 'NotFound' || s3Err.statusCode === 404) {
            console.warn(`[Healing] !!! Contenido HLS para Video ${videoId} falta en S3. Reconstruyendo...`);
            
            // Extraer nombre original de forma segura (Ej: de 'uploads/177...-video 1.mp4' a 'video 1.mp4')
            // El formato es: uploads/ID-NOMBRE_ORIGINAL.mp4
            const s3KeyParts = video.s3_key.split('/');
            const filenameWithPrefix = s3KeyParts[s3KeyParts.length - 1];
            const originalName = filenameWithPrefix.split('-').slice(1).join('-');
            
            // En el contenedor, el volumen está en /app/media
            const localFilePath = path.join('/app', 'media', 'Videos', originalName);

            // Verificar si el original está en S3 input, sino subirlo desde Videos/
            try {
              await s3.headObject({ Bucket: 'netflix-video-input', Key: video.s3_key }).promise();
            } catch (inputErr) {
              if (await fs.pathExists(localFilePath)) {
                console.log(`[Healing] Subiendo original de respaldo: ${originalName} -> ${video.s3_key}`);
                await s3.upload({
                  Bucket: 'netflix-video-input',
                  Key: video.s3_key,
                  Body: fs.createReadStream(localFilePath)
                }).promise();
              } else {
                console.error(`[Healing] Error: No se encontró el archivo original en ${localFilePath}`);
                continue;
              }
            }

            // Lanzar transcodificación
            const recoveryMessage = {
              Body: JSON.stringify({ videoId, s3Key: video.s3_key, bucket: 'netflix-video-input' })
            };
            processVideo(recoveryMessage).catch(err => console.error(`[HealingError] Falló recuperación de ${videoId}:`, err.message));
          }
        }

        // 2. Verificar Banner (Portada)
        if (video.thumbnail_url && video.thumbnail_url.includes('banners/')) {
          const bannerS3Key = video.thumbnail_url.split('netflix-video-input/')[1] || video.thumbnail_url.split('banners/')[1];
          const bannerKey = bannerS3Key.startsWith('banners/') ? bannerS3Key : `banners/${bannerS3Key}`;

          try {
            await s3.headObject({ Bucket: 'netflix-video-input', Key: bannerKey }).promise();
          } catch (bannerErr) {
            if (bannerErr.code === 'NotFound' || bannerErr.statusCode === 404) {
              // Extraer nombre original de banner (Ej: de 'banners/177...-banner 2.jpg' a 'banner 2.jpg')
              const bannerFilename = bannerKey.split('/').pop();
              const originalBannerName = bannerFilename.split('-').slice(1).join('-');
              const localBannerPath = path.join('/app', 'media', 'Banners', originalBannerName);

              if (await fs.pathExists(localBannerPath)) {
                console.log(`[Healing] !!! Portada de Video ${videoId} falta en S3. Recuperando desde ${originalBannerName}...`);
                await s3.upload({
                  Bucket: 'netflix-video-input',
                  Key: bannerKey,
                  Body: fs.createReadStream(localBannerPath),
                  ContentType: 'image/jpeg'
                }).promise();
              }
            }
          }
        }
      }
    }
  } catch (err) {
    console.error('[HealingError] Falló conexión con catálogo:', err.message);
  }
}

// --- POLLING DE SQS ---

async function startWorker() {
  await initAWS();
  // Lanzar Healing tras un breve retraso para asegurar que el catálogo esté listo
  setTimeout(() => {
    checkSystemHealth();
  }, 5000);
  
  console.log('[Worker] Escuchando tareas en SQS...');
  
  while (true) {
    try {
      const data = await sqs.receiveMessage({
        QueueUrl: QUEUE_URL,
        MaxNumberOfMessages: 1,
        WaitTimeSeconds: 20
      }).promise();

      if (data.Messages && data.Messages.length > 0) {
        await processVideo(data.Messages[0]);
      }
    } catch (err) {
      console.error('[SQSError]:', err.message);
      await new Promise(r => setTimeout(r, 5000));
    }
  }
}

startWorker();
