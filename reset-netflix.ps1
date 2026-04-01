# Script para RESETEAR COMPLETAMENTE el Proyecto Netflix (Borra Base de Datos y S3)
Write-Host ">>> RESETEANDO PROYECTO NETFLIX (BORRADO TOTAL)..." -ForegroundColor Red
Write-Host "ATENCION: Esto eliminara todos los videos subidos, usuarios y configuraciones." -ForegroundColor Yellow

# 1. Detener y eliminar volumenes
Write-Host "`n[Paso 1] Eliminando contenedores y volumenes permanentes..." -ForegroundColor Yellow
Set-Location "$PSScriptRoot/backend"

# El flag -v es vital: elimina los volumenes de base de datos y LocalStack
docker-compose down -v

if ($LASTEXITCODE -ne 0) {
    Write-Host "!!! Error al ejecutar docker-compose down -v." -ForegroundColor Red
} else {
    Write-Host "`n*** El sistema ha sido reseteado al estado de fabrica vacio." -ForegroundColor Green
    Write-Host "Para iniciar de cero: .\start-netflix.ps1" -ForegroundColor Cyan
}
