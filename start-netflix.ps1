# Script de Arranque Unificado para Proyecto Netflix (Versión Microservicios)

Write-Host ">>> Iniciando Proyecto Netflix en Arquitectura de Microservicios..." -ForegroundColor Cyan

# 1. Levantar toda la infraestructura con Docker Compose
Write-Host "`n[Paso 1] Construyendo y levantando contenedores..." -ForegroundColor Yellow
Set-Location "$PSScriptRoot/backend"

# Ejecutar docker-compose construyendo imágenes y en segundo plano
docker-compose up --build -d

if ($LASTEXITCODE -ne 0) {
    Write-Host "!!! Error al ejecutar docker-compose. Asegúrate de que Docker Desktop esté corriendo." -ForegroundColor Red
    exit $LASTEXITCODE
}

# 2. Esperar a que el API Gateway esté listo
Write-Host "`n[Paso 2] Esperando a que el API Gateway responda en http://localhost:3002..." -ForegroundColor Yellow
$retryCount = 0
$maxRetries = 20
$ready = $false

while (-not $ready -and $retryCount -lt $maxRetries) {
    try {
        # El Gateway responde en este endpoint según nuestra configuración anterior
        $response = Invoke-RestMethod -Uri "http://localhost:3002/health" -Method Get -ErrorAction Stop
        if ($response.status -eq "ok") { $ready = $true }
    } catch {
        $retryCount++
        Start-Sleep -Seconds 3
        Write-Host "... Reintentando ($retryCount/$maxRetries)..." -ForegroundColor Gray
    }
}

if (-not $ready) {
    Write-Host "[!] El sistema está tardando más de lo esperado en arrancar." -ForegroundColor Magenta
    Write-Host "Puedes revisar los logs con: docker-compose logs -f" -ForegroundColor Gray
} else {
    Write-Host "[OK] Sistema listo y saludable." -ForegroundColor Green
}

Write-Host "`n*** Todo listo! Acceso al sistema:" -ForegroundColor Cyan
Write-Host "Frontend (Web): http://localhost:5173" -ForegroundColor Green
Write-Host "API Gateway (Backend): http://localhost:3002" -ForegroundColor Green
Write-Host "--------------------------------------------------"
Write-Host "Para ver logs en tiempo real: docker-compose logs -f" -ForegroundColor Gray
