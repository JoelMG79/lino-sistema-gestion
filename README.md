# LINO · Sistema Integral de Gestión Empresarial

Sistema web completo en español para **Tienda de Lubricantes LINO** (Santa Cruz, Bolivia): inventario, compras, ventas con punto de venta (POS), boletos, vehículos, y **contabilidad de partida doble** integrada, sobre **SQL Server 2025**.

---

## 🌍 Acceso público (túnel Cloudflare)

El sistema puede abrirse desde cualquier lugar del mundo con una URL HTTPS sin abrir puertos en el router:

```bat
cd lino
tools\cloudflared.exe tunnel --url http://localhost:4000 --no-autoupdate --protocol http2
```

Cloudflare imprime una URL aleatoria tipo `https://xxxx-xxxx.trycloudflare.com` que funciona mientras:
1. la laptop esté encendida,
2. el servidor LINO esté corriendo (`INICIAR-LINO.bat`),
3. el túnel siga activo.

**La URL cambia cada vez que se reinicia el túnel** (modo rápido gratuito). Para una URL fija se necesita una cuenta gratuita de Cloudflare y un dominio (túnel nombrado).

Seguridad aplicada antes de publicar: credenciales por defecto reemplazadas, botones de demo eliminados del login, contraseñas con hash bcrypt y permisos verificados en backend (vendedor → 403 en contabilidad).

### Control manual desde el escritorio

Tienes tres iconos en tu escritorio, para no depender de OpenCode ni de nadie más:

| Icono | Qué hace |
|---|---|
| **LINO - ENCENDER** | Arranca SQL Server si hace falta, levanta servidor + túnel nuevos, espera a que la URL responda de verdad, la guarda en `LINO-URL.txt` en el escritorio y abre el navegador. |
| **LINO - APAGAR** | Detiene el túnel y el servidor web. **No** apaga SQL Server (sigue listo como servicio de Windows). |
| **LINO - VER URL** | Abre en el navegador la URL pública vigente, leyéndola del log. |

Además, el acceso `LINO - Servidor.lnk` en Inicio ya ejecuta `INICIAR-PUBLICO.bat` al iniciar sesión, así que normalmente **no tienes que hacer nada**: al encender la laptop el sistema y el túnel arrancan solos. Usa los iconos solo si quieres apagarlo o reiniciarlo a mano.

> La laptop hace de servidor: debe quedar encendida, con internet y sin suspensión. Al apagarla o reiniciar el túnel, la URL cambia; la vigente está siempre en `tools\cloudflared.log` y en `LINO-URL.txt`.

---

## 🚀 Uso diario (sin OpenCode)

El backend sirve **toda la aplicación** (interfaz + API) en un solo puerto. **Ya dejé instalado el inicio automático**: al iniciar sesión en Windows aparece una ventana negra "LINO - Servidor" y solo tienes que abrir:

### **http://localhost:4000**

- **No cierres esa ventana** mientras uses el sistema. Para detenerlo, ciérrala o pulsa `Ctrl+C`.
- Los procesos iniciados desde OpenCode mueren al cerrarse la sesión; los scripts de abajo corren por tu cuenta y sobreviven a eso.
- La laptop debe seguir encendida (y no en suspensión) y el servicio de SQL Server activo.

Scripts en la carpeta `lino/`:

| Script | Para qué sirve |
|---|---|
| `INICIAR-LINO.bat` | Doble clic: arranca el sistema si no está corriendo |
| `INSTALAR-AUTO.bat` | Reinstala el arranque automático al iniciar sesión |
| `DESINSTALAR-AUTO.bat` | Quita el arranque automático |

> Si compilas cambios nuevos del frontend, ejecuta `npm run build` en `frontend/` (el backend sirve lo que esté en `frontend/dist`).

**Acceso desde otro equipo de la misma red:** abre `http://<IP-de-tu-laptop>:4000` (ej. `http://192.168.1.15:4000`). Si no conecta, habilita el puerto 4000 en el Firewall de Windows. Para acceder desde internet usa una VPN como Tailscale o un túnel (Cloudflare Tunnel / ngrok); no expongas el puerto directamente a internet.

---

## ☁️ Despliegue en MonsterASP.NET (Node.js + MSSQL)

El paquete de producción se genera con:

```powershell
powershell -ExecutionPolicy Bypass -File tools\crear-paquete-monster.ps1
```

Ese comando crea `deploy-monster/` con el backend compilado, el frontend, `node_modules` de producción, `server.cjs` y `web.config` para **IISNode**. Antes de subirlo, edita `deploy-monster/server.cjs` y reemplaza:

- `DATABASE_URL`: cadena Prisma de SQL Server (`sqlserver://...`); si la contraseña tiene caracteres especiales, escríbela entre llaves `{...}`.
- `JWT_SECRET`: secreto largo y aleatorio.

Luego sube **todo** el contenido de `deploy-monster/` a `/wwwroot` del sitio (FTP/SFTP o el Administrador de archivos de MonsterASP, que también permite subir un ZIP y descomprimirlo). El sitio queda disponible en `http://tiendadelubricanteslino.runasp.net`.

> En el plan Free, HTTPS no se activa solo: después de publicar el sitio hay que abrir un ticket de soporte en el panel de MonsterASP y pedir la activación de HTTPS para el subdominio.

> `deploy-monster/` y los ZIP están en `.gitignore` porque contienen secretos y dependencias. No los subas al repositorio.

---

## 🔧 Instalación inicial (solo la primera vez)

Requisitos: Node.js 20+, SQL Server 2025 (autenticación integrada de Windows).

```bash
# 1. Base de datos (crea el esquema en SQL Server)
cd backend
npm install
npx prisma db push

# 2. Datos de demostración (productos, compras, ventas, asientos, alertas…)
npm run db:seed

# 3. API (puerto 4000)
npm run dev

# 4. Frontend (puerto 5173, en otra terminal)
cd ../frontend
npm install
npm run dev
```

Abrir **http://localhost:5173**

### Credenciales de demostración

| Rol | Correo | Contraseña | Acceso |
|---|---|---|---|
| Administrador | `admin@lino.com` | `LinoAdmin2026` | Los 24 módulos |
| Vendedor | `vendedor@lino.com` | `LinoVendedor2026` | Dashboard, productos (ver), POS, clientes, boletos, vehículos, aplicaciones |

> Credenciales cambiadas para publicar el sistema. La pantalla de login **no** muestra botones de acceso rápido: las credenciales no aparecen en la interfaz. Guárdalas en un lugar seguro.

### Pruebas automatizadas (con la API corriendo)

```bash
cd backend
npm test    # 28 verificaciones sobre los 10 escenarios + ecuación contable
```

---

## 🧱 Arquitectura

```
lino/
├── backend/                 Node + Express + Prisma 6 + SQL Server 2025
│   ├── prisma/
│   │   ├── schema.prisma    21 modelos (relaciones NoAction)
│   │   └── seed.ts          Datos demo generados con los mismos servicios de negocio
│   ├── src/
│   │   ├── routes/          auth, usuarios, inventario, comercial, vehiculos,
│   │   │                    informes, contabilidad, general
│   │   ├── services/        Lógica de negocio transaccional (stock, caja,
│   │   │                    contabilidad, informes, dashboard, reportesContables)
│   │   └── lib/             prisma, auth (JWT + bcrypt), utils
│   └── tests/scenarios.ts   Suite de 28 verificaciones (idempotente)
└── frontend/                React 18 + TypeScript + Vite 6 + Tailwind v4
    └── src/
        ├── pages/           24 módulos (+ 8 páginas de contabilidad)
        ├── components/      Layout (sidebar agrupado, topbar), kit UI
        ├── context/         AuthContext (JWT), ToastContext
        └── lib/             api, format (Bs, fechas es-BO), exports (PDF/Excel)
```

- **Moneda:** Bolivianos (Bs), formato `es-BO`.
- **Exportaciones:** PDF (jspdf + autotable) y Excel (xlsx) en boletos, listados, informes y libros contables.
- **Gráficos:** Recharts alimentados 100 % por datos reales de la base.
- **Seguridad:** contraseñas con bcrypt, JWT, middleware de rol en el backend (el vendedor recibe 403 aunque conozca la URL) y guards de ruta en el frontend.

## 📒 Contabilidad (partida doble)

- Plan de cuentas jerárquico (`idCuentaPadre`), naturaleza automática (deudora/acreedora), cuentas agrupadoras no aceptan movimientos.
- **Asientos automáticos**: venta confirmada → Dr Caja/Banco + Cr Ventas, y Dr Costo de ventas + Cr Inventario; compra confirmada → Dr Inventario + Cr Caja/Banco/CXP.
- **Anulación por reversión**: ventas, compras y asientos confirmados nunca se eliminan físicamente; se genera un asiento espejo con importes invertidos.
- **Periodos mensuales** con cierre/apertura; un periodo cerrado bloquea nuevos asientos.
- Libros: **Diario**, **Mayor** (saldo acumulado por cuenta), **Balance de comprobación** (sumas y saldos) y **Estados financieros** (balance general + estado de resultados), todos con verificación de cuadre en pantalla.
- Costo de ventas calculado con **costo promedio ponderado**.

## 📦 Reglas de negocio destacadas

1. El stock solo cambia mediante movimientos (compra, venta, ajuste, baja, reversión).
2. No se vende sin stock; la cantidad se valida en el carrito y en el backend.
3. Alertas automáticas de stock mínimo, agotados y próximos a vencer.
4. La caja se abre con la primera venta del día; **no se puede vender en una nueva jornada sin cerrar la caja anterior**.
5. El cierre de caja consolida totales por método de pago y es inmutable.
6. Boletos correlativos (`B-00000001`…); se anulan junto con la venta.
7. Historial de costos y precios de compra por producto.
8. Aplicaciones de producto por vehículo con kilometraje (trazabilidad).
9. Bitácora de auditoría de todas las acciones relevantes.
10. Asientos descuadrados rechazados (DEBE = HABER obligatorio al confirmar).

## ✅ Escenarios verificados (28/28 OK)

| # | Escenario | Verificaciones |
|---|---|---|
| 1 | Compra confirmada | stock +5, asiento automático, movimiento ENTRADA_COMPRA |
| 2 | Venta confirmada | stock −2, boleto, asiento con costo de ventas |
| 3 | Stock mínimo | alerta STOCK_BAJO generada |
| 4 | Asiento manual | descuadrado rechazado (400), cuadrado confirmado |
| 5 | Libro diario | contiene compras y ventas, Debe = Haber |
| 6 | Libro mayor | movimientos de Caja y saldo acumulado |
| 7 | Balance de comprobación | movimientos y saldos cuadrados |
| 8 | Periodo cerrado | bloquea asientos con fecha dentro del periodo |
| 9 | Seguridad por roles | vendedor 403 en contabilidad/usuarios, sí accede a ventas |
| 10 | Anulación de venta | ANULADA, stock revertido, boleto anulado, reversión generada, original conservado |
| + | Estados financieros | ACTIVO = PASIVO + PATRIMONIO + resultado |

## 🔧 Notas técnicas

- SQL Server trata los NULL como duplicados en índices únicos compuestos: la unicidad `(idVenta, tipoAsiento)` y `(idCompra, tipoAsiento)` se aplica transaccionalmente en los servicios (índices simples en el esquema).
- `sqlcmd` requiere `-E -C` (autenticación integrada + confiar en el certificado).
- El proxy de Vite enruta `/api` → `http://localhost:4000`.
- Build de producción del frontend: `npm run build` (tsc + vite).