# LINO · Sistema Integral de Gestión Empresarial

Sistema web completo en español para **Tienda de Lubricantes LINO** (Santa Cruz, Bolivia): inventario, compras, ventas con punto de venta (POS), boletos, vehículos, y **contabilidad de partida doble** integrada, sobre **SQL Server 2025**.

---

## 🌍 Acceso al sistema

La versión en producción está publicada en **MonsterASP.NET** y funciona aunque la laptop esté apagada.

> La URL real y las credenciales de producción no se incluyen en este repositorio público. Se entregan por separado.

> En el plan Free de MonsterASP, HTTPS se activa abriendo un ticket de soporte desde el panel (ver la sección de despliegue).

Seguridad aplicada: contraseñas con hash bcrypt, JWT y permisos verificados en el backend (vendedor → 403 en contabilidad).

---

## 🚀 Uso local (desarrollo)

Para trabajar en tu PC, el backend sirve **toda la aplicación** (interfaz + API) en un solo puerto:

```bash
cd backend
npm run dev
```

Abre **http://localhost:4000**. Requiere SQL Server local activo y la base `lino` creada (`npx prisma db push` + `npm run db:seed`).

### Arranque local

| Script | Para qué sirve |
|---|---|
| `INICIAR-LINO.bat` | Arranca el servidor local en una sola ventana |
| `DESINSTALAR-AUTO.bat` | Quita el arranque automático |
| `ABRIR-CODIGO.bat` | Abre el proyecto en Visual Studio Code |
| `ABRIR-SSMS.bat` | Abre SQL Server Management Studio |

> El arranque automático abre una sola ventana minimizada. No usa túnel ni expone la PC a internet; el sistema publicado sigue siendo el de MonsterASP.

> Si compilas cambios nuevos del frontend, ejecuta `npm run build` en `frontend/` (el backend sirve lo que esté en `frontend/dist`).

---

## ☁️ Despliegue en MonsterASP.NET (Node.js + MSSQL)

El paquete de producción se genera con:

```powershell
powershell -ExecutionPolicy Bypass -File tools\crear-paquete-monster.ps1
```

Ese comando crea `deploy-monster/` con el backend compilado, el frontend, `node_modules` de producción, `server.cjs` y `web.config` para **IISNode**. Antes de subirlo, edita `deploy-monster/server.cjs` y reemplaza:

- `DATABASE_URL`: cadena Prisma de SQL Server (`sqlserver://...`); si la contraseña tiene caracteres especiales, escríbela entre llaves `{...}`.
- `JWT_SECRET`: secreto largo y aleatorio.

Luego sube **todo** el contenido de `deploy-monster/` a `/wwwroot` del sitio (FTP/SFTP o el Administrador de archivos de MonsterASP, que también permite subir un ZIP y descomprimirlo). El sitio queda disponible en la URL del subdominio que hayas configurado, por ejemplo `https://TU-SITIO.runasp.net`.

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

El seed crea dos usuarios de demostración:

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@lino.com` | `SEED_ADMIN_PASSWORD` (por defecto `AdminDemo2026!`) |
| Vendedor | `vendedor@lino.com` | `SEED_VENDEDOR_PASSWORD` (por defecto `VendedorDemo2026!`) |

> En local puedes definir estas variables en `backend/.env` antes de ejecutar el seed. En producción se usan credenciales distintas y no se publican en este repositorio. La pantalla de login no muestra botones de acceso rápido.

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