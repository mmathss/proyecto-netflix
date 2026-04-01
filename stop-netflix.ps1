# Script para detener todo el Proyecto Netflix (Versión Microservicios)

Write-Host ">>> Deteniendo Proyecto Netflix..." -ForegroundColor Cyan

# 1. Detener toda la infraestructura con Docker Compose
Write-Host "`n[Paso 1] Bajando contenedores y limpiando red..." -ForegroundColor Yellow
Set-Location "$PSScriptRoot/backend"

# Detener los contenedores (MANTIENE DATOS EN VOLÚMENES)
docker-compose down

if ($LASTEXITCODE -ne 0) {
    Write-Host "!!! Error al ejecutar docker-compose down. Asegúrate de que Docker Desktop esté corriendo." -ForegroundColor Red
} else {
    Write-Host "`n*** Todo el sistema ha sido detenido y limpiado correctamente." -ForegroundColor Green
}
