# Genera la carpeta deploy-monster lista para subir a MonsterASP.NET (Node.js + MSSQL).
# Uso:  powershell -ExecutionPolicy Bypass -File tools\crear-paquete-monster.ps1
$ErrorActionPreference = "Stop"

$root   = Split-Path -Parent $PSScriptRoot          # ...\lino
$deploy = Join-Path $root "deploy-monster"

Write-Host "== LINO :: preparando paquete de despliegue ==" -ForegroundColor Cyan
Write-Host "Origen : $root"
Write-Host "Destino: $deploy"

# 1) Limpiar paquete anterior
if (Test-Path $deploy) { Remove-Item $deploy -Recurse -Force }
New-Item -ItemType Directory -Force -Path (Join-Path $deploy "backend\dist") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $deploy "backend\prisma") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $deploy "frontend") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $deploy "logs") | Out-Null

# 2) Compilar el backend a un solo archivo JavaScript (sin TypeScript en produccion)
Write-Host "== Compilando backend con esbuild ==" -ForegroundColor Cyan
Push-Location (Join-Path $root "backend")
try {
  $outfile = Join-Path $deploy "backend\dist\index.js"
  npx esbuild src/index.ts --bundle --platform=node --format=esm --packages=external --target=node20 "--outfile=$outfile"
  if ($LASTEXITCODE -ne 0) { throw "esbuild fallo al compilar el backend." }
} finally { Pop-Location }

# 3) Copiar el frontend ya compilado
Write-Host "== Copiando frontend/dist ==" -ForegroundColor Cyan
Copy-Item (Join-Path $root "frontend\dist") (Join-Path $deploy "frontend\dist") -Recurse

# 4) Copiar el esquema Prisma (referencia) y el paquete base
Copy-Item (Join-Path $root "backend\prisma\schema.prisma") (Join-Path $deploy "backend\prisma\schema.prisma")
Copy-Item (Join-Path $root "backend\package.json")      (Join-Path $deploy "package.json")
Copy-Item (Join-Path $root "backend\package-lock.json") (Join-Path $deploy "package-lock.json")

# 5) Instalar SOLO dependencias de produccion
Write-Host "== Instalando dependencias de produccion ==" -ForegroundColor Cyan
Push-Location $deploy
try {
  npm ci --omit=dev --no-audit --no-fund
} finally { Pop-Location }

# 6) Copiar el cliente Prisma ya generado (incluye el motor de SQL Server para Windows)
Write-Host "== Copiando cliente Prisma generado ==" -ForegroundColor Cyan
$prismaSrc = Join-Path $root "backend\node_modules\.prisma"
if (-not (Test-Path $prismaSrc)) {
  throw "No existe backend\node_modules\.prisma. Ejecuta 'npx prisma generate' en backend antes de crear el paquete."
}
$prismaDest = Join-Path $deploy "node_modules\.prisma"
if (Test-Path $prismaDest) { Remove-Item $prismaDest -Recurse -Force }
Copy-Item $prismaSrc $prismaDest -Recurse

# 7) web.config para IISNode (MonsterASP.NET)
$webConfig = @'
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>
    <httpErrors existingResponse="PassThrough" />
    <handlers>
      <add name="iisnode" path="server.cjs" verb="*" modules="iisnode" />
    </handlers>
    <rewrite>
      <rules>
        <rule name="LINO" stopProcessing="true">
          <match url="/*" />
          <action type="Rewrite" url="server.cjs" />
        </rule>
      </rules>
    </rewrite>
    <iisnode loggingEnabled="true" logDirectory="logs" devErrorsEnabled="false" />
  </system.webServer>
</configuration>
'@
Set-Content -Path (Join-Path $deploy "web.config") -Value $webConfig -Encoding UTF8

# 7b) Arranque Node: carga variables y luego importa el backend compilado.
# Reemplazar los valores antes de subir a MonsterASP.NET.
$serverCjs = @'
// Arranque para IISNode (MonsterASP.NET).
// IISNode entrega el puerto/pipeline en process.env.PORT.
process.env.NODE_ENV = "production";
process.env.DATABASE_URL = "PEGAR_AQUI_CADENA_PRISMA_SQLSERVER";
process.env.JWT_SECRET = "PEGAR_AQUI_UN_SECRETO_LARGO_Y_ALEATORIO";

import("./backend/dist/index.js").catch((error) => {
  console.error("LINO no pudo iniciar:", error);
  process.exit(1);
});
'@
Set-Content -Path (Join-Path $deploy "server.cjs") -Value $serverCjs -Encoding UTF8

# 8) Plantilla de variables para pruebas locales
$envExample = @'
# Copia este archivo como .env solo para probar el paquete en tu PC.
# En MonsterASP las variables van en web.config o en el panel.
DATABASE_URL="sqlserver://localhost:1433;database=lino;integratedSecurity=true;trustServerCertificate=true"
JWT_SECRET="lino-sistema-integral-2026-secreto"
PORT=4100
'@
Set-Content -Path (Join-Path $deploy ".env.example") -Value $envExample -Encoding UTF8

Write-Host ""
Write-Host "== LISTO ==" -ForegroundColor Green
Write-Host "Paquete: $deploy"
Write-Host "Sube TODO el contenido de esa carpeta a /wwwroot del sitio en MonsterASP.NET."
