#!/bin/bash
echo "Inicializando recursos de LocalStack..."

# Esperar a que SQS esté listo (opcional pero recomendado)
# awslocal sqs list-queues

# Crear Cola SQS (Solo si no existe)
echo "Configurando cola SQS..."
awslocal sqs create-queue --queue-name netflix-video-queue || true

# Crear Buckets S3 (Solo si no existen)
echo "Configurando buckets S3..."
awslocal s3 mb s3://netflix-video-input || true
awslocal s3 mb s3://netflix-streaming-output || true

# Configurar CORS (Permite al navegador subir y leer videos sin errores de red)
CORS_CONFIG='{"CORSRules": [{"AllowedOrigins": ["*"], "AllowedMethods": ["GET", "PUT", "POST", "DELETE", "HEAD"], "AllowedHeaders": ["*"]}]}'
awslocal s3api put-bucket-cors --bucket netflix-video-input --cors-configuration "$CORS_CONFIG" || true
awslocal s3api put-bucket-cors --bucket netflix-streaming-output --cors-configuration "$CORS_CONFIG" || true

echo "Recursos de LocalStack creados con éxito."
