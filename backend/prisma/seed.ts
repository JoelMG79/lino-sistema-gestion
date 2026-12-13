import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { confirmarCompra } from "../src/services/compras.js";
import { confirmarVenta } from "../src/services/ventas.js";
import { crearAsiento, CUENTAS } from "../src/services/contabilidad.js";
import { cerrarCaja } from "../src/services/caja.js";
import { mismoDia } from "../src/lib/utils.js";

const prisma = new PrismaClient({
  // El servidor MSSQL remoto tarda mas que el local; evita timeouts de transaccion.
  transactionOptions: { maxWait: 20000, timeout: 60000 },
});
const hoy = new Date();
const dia = (offset: number, h = 10, m = 0) => new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + offset, h, m, 0);

// Credenciales de demostracion. En local/produccion se pueden sobrescribir con variables de entorno.
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "AdminDemo2026!";
const VENDEDOR_PASSWORD = process.env.SEED_VENDEDOR_PASSWORD ?? "VendedorDemo2026!";

async function limpiar() {
  await prisma.aplicacionProducto.deleteMany();
  await prisma.detalleAsiento.deleteMany();
  await prisma.asientoContable.updateMany({ data: { idAsientoOrigen: null } });
  await prisma.asientoContable.deleteMany();
  await prisma.detalleVenta.deleteMany();
  await prisma.detalleCompra.deleteMany();
  await prisma.boleto.deleteMany();
  await prisma.movimientoStock.deleteMany();
  await prisma.alertaStock.deleteMany();
  await prisma.historialPrecio.deleteMany();
  await prisma.venta.deleteMany();
  await prisma.compra.deleteMany();
  await prisma.vehiculo.deleteMany();
  await prisma.cliente.deleteMany();
  await prisma.producto.deleteMany();
  await prisma.categoria.deleteMany();
  await prisma.proveedor.deleteMany();
  await prisma.informe.deleteMany();
  await prisma.bitacora.deleteMany();
  await prisma.cierreCaja.deleteMany();
  await prisma.planCuenta.updateMany({ data: { idCuentaPadre: null } });
  await prisma.planCuenta.deleteMany();
  await prisma.periodoContable.deleteMany();
  await prisma.usuario.deleteMany();
}

async function main() {
  console.log("Limpiando datos previos...");
  await limpiar();
  await prisma.configuracion.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  // ---------------- USUARIOS ----------------
  const admin = await prisma.usuario.create({ data: { nombre: "Administrador LINO", correo: "admin@lino.com", contrasena: await bcrypt.hash(ADMIN_PASSWORD, 10), rol: "ADMINISTRADOR" } });
  const vendedor = await prisma.usuario.create({ data: { nombre: "Carlos Mendoza (Vendedor)", correo: "vendedor@lino.com", contrasena: await bcrypt.hash(VENDEDOR_PASSWORD, 10), rol: "VENDEDOR" } });
  console.log(`Usuarios creados: admin@lino.com / ${ADMIN_PASSWORD} · vendedor@lino.com / ${VENDEDOR_PASSWORD}`);

  // ---------------- CATEGORÍAS ----------------
  const cats = ["Aceites para motor", "Aceites para transmisión", "Grasas", "Refrigerantes", "Filtros", "Aditivos", "Líquidos automotrices"];
  const desc = ["Lubricantes para motor de combustión", "Aceites para cajas y transmisiones", "Grasas lubricantes industriales y automotrices", "Refrigerantes y anticongelantes", "Filtros de aceite, aire y combustible", "Aditivos para motor y sistemas", "Líquidos de frenos, limpiaparabrisas y otros"];
  const categorias: any[] = [];
  for (let i = 0; i < cats.length; i++) categorias.push(await prisma.categoria.create({ data: { nombre: cats[i], descripcion: desc[i] } }));
  const cat = (n: number) => categorias[n - 1].id;

  // ---------------- PLAN DE CUENTAS ----------------
  const cuentas: [string, string, string, number, string | null, boolean][] = [
    ["1", "ACTIVO", "ACTIVO", 1, null, false],
    ["1.1", "Activo corriente", "ACTIVO", 2, "1", false],
    ["1.1.01", "Caja", "ACTIVO", 3, "1.1", true],
    ["1.1.02", "Banco", "ACTIVO", 3, "1.1", true],
    ["1.1.03", "Inventario de mercaderías", "ACTIVO", 3, "1.1", true],
    ["1.1.04", "Cuentas por cobrar", "ACTIVO", 3, "1.1", true],
    ["1.2", "Activo no corriente", "ACTIVO", 2, "1", false],
    ["1.2.01", "Equipos y mobiliario", "ACTIVO", 3, "1.2", true],
    ["2", "PASIVO", "PASIVO", 1, null, false],
    ["2.1", "Pasivo corriente", "PASIVO", 2, "2", false],
    ["2.1.01", "Cuentas por pagar a proveedores", "PASIVO", 3, "2.1", true],
    ["2.1.02", "Obligaciones pendientes", "PASIVO", 3, "2.1", true],
    ["3", "PATRIMONIO", "PATRIMONIO", 1, null, false],
    ["3.1", "Capital", "PATRIMONIO", 2, "3", false],
    ["3.1.01", "Capital social", "PATRIMONIO", 3, "3.1", true],
    ["3.1.02", "Resultados acumulados", "PATRIMONIO", 3, "3.1", true],
    ["3.1.03", "Resultado del ejercicio", "PATRIMONIO", 3, "3.1", true],
    ["4", "INGRESOS", "INGRESO", 1, null, false],
    ["4.1", "Ingresos operativos", "INGRESO", 2, "4", false],
    ["4.1.01", "Ventas de mercaderías", "INGRESO", 3, "4.1", true],
    ["4.1.02", "Otros ingresos", "INGRESO", 3, "4.1", true],
    ["5", "GASTOS", "GASTO", 1, null, false],
    ["5.1", "Gastos operativos", "GASTO", 2, "5", false],
    ["5.1.01", "Gastos administrativos", "GASTO", 3, "5.1", true],
    ["5.1.02", "Servicios básicos", "GASTO", 3, "5.1", true],
    ["5.1.03", "Otros gastos", "GASTO", 3, "5.1", true],
    ["5.2", "Costo de ventas", "COSTO", 2, "5", false],
    ["5.2.01", "Costo de mercaderías vendidas", "COSTO", 3, "5.2", true],
  ];
  const natura = (t: string) => (["ACTIVO", "GASTO", "COSTO"].includes(t) ? "DEUDORA" : "ACREEDORA");
  const mapaCuentas = new Map<string, number>();
  for (const [codigo, nombre, tipo, nivel, padre, acepta] of cuentas) {
    const c = await prisma.planCuenta.create({ data: { codigoCuenta: codigo, nombreCuenta: nombre, tipoCuenta: tipo, naturaleza: natura(tipo), nivel, idCuentaPadre: padre ? mapaCuentas.get(padre)! : null, aceptaMovimiento: acepta } });
    mapaCuentas.set(codigo, c.id);
  }

  // ---------------- PERIODOS (últimos 5 meses) ----------------
  const periodos: any[] = [];
  for (let i = 4; i >= 0; i--) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    const nombres = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
    periodos.push(await prisma.periodoContable.create({ data: { anio: d.getFullYear(), mes: d.getMonth() + 1, nombrePeriodo: `${nombres[d.getMonth()]} ${d.getFullYear()}`, fechaInicio: new Date(d.getFullYear(), d.getMonth(), 1), fechaFin: new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999), estado: "ABIERTO" } }));
  }

  // ---------------- PROVEEDORES ----------------
  const provs = [
    ["Distribuidora YPF Santa Cruz", "+591 3-352-1100", "Av. Banzer #450", "YPF Bolivia S.A."],
    ["Importadora Lubrimax", "+591 3-348-2200", "Calle Libertad #230", "Lubrimax S.R.L."],
    ["AutoPartes Oriente", "+591 3-336-7700", "Av. Grigotá #1200", "AutoPartes Oriente S.A."],
    ["Comercial El Tromillo", "+591 3-355-9900", "Av. Santos Dumont #890", "Comercial El Tromillo"],
  ];
  const proveedores: any[] = [];
  for (const [nombre, telefono, direccion, empresa] of provs) proveedores.push(await prisma.proveedor.create({ data: { nombre, telefono, direccion, empresa } }));

  // ---------------- CLIENTES ----------------
  const clientesData = [
    ["Consumidor Final", "", "", ""],
    ["Transportes Surubí S.R.L.", "3021547011", "+591 700-11223", "Parque Industrial, Santa Cruz"],
    ["Taller Mecánico El Rápido", "4185236015", "+591 700-44556", "Av. Radial 17, Santa Cruz"],
    ["María Fernanda Rojas", "5621489012", "+591 700-77889", "Barrio Equipetrol, Santa Cruz"],
    ["Jorge Antelo Suárez", "3914725018", "+591 700-33221", "Av. Alemania, Santa Cruz"],
    ["Taxi Radio Móvil Santa Cruz", "2014785013", "+591 700-66554", "Av. Cañoto, Santa Cruz"],
  ];
  const clientes: any[] = [];
  for (const [nombre, nit, telefono, direccion] of clientesData) clientes.push(await prisma.cliente.create({ data: { nombre, nit, telefono, direccion, idUsuario: admin.id } }));

  // ---------------- VEHÍCULOS ----------------
  const vehiculosData = [
    ["4521-ABC", "Toyota", "Hilux", 2021, "Diésel 2.8", 68500, 1],
    ["3310-XYZ", "Nissan", "Sentra", 2019, "Gasolina 1.8", 92300, 3],
    ["7845-DEF", "Suzuki", "Jimny", 2022, "Gasolina 1.5", 31200, 4],
    ["1290-GHI", "Toyota", "Corolla", 2020, "Gasolina 1.8", 75400, 5],
    ["6634-JKL", "Volkswagen", "Gol", 2018, "Gasolina 1.6", 118700, 2],
  ];
  const vehiculos: any[] = [];
  for (const [placa, marca, modelo, anio, tipoMotor, km, ci] of vehiculosData) vehiculos.push(await prisma.vehiculo.create({ data: { placa, marca, modelo, anio, tipoMotor, kilometrajeActual: km, idCliente: clientes[ci].id } }));

  // ---------------- PRODUCTOS ----------------
  // [codigo, nombre, marca, viscosidad, categoria, precio, stockMin, stockMax, unidad, vencOffset]
  const productosData: [string, string, string, string, number, number, number, number, string, number][] = [
    ["ACE-001", "Elaion Auro 10W-40 4L", "YPF", "10W-40", 1, 185, 6, 60, "UNIDAD", 240],
    ["ACE-002", "Elaion Moto 4T 20W-50 1L", "YPF", "20W-50", 1, 55, 10, 100, "UNIDAD", 300],
    ["ACE-003", "Helix Ultra 5W-30 4L", "Shell", "5W-30", 1, 320, 5, 50, "UNIDAD", 200],
    ["ACE-004", "Helix HX7 10W-40 4L", "Shell", "10W-40", 1, 245, 5, 50, "UNIDAD", 180],
    ["ACE-005", "Mobil 1 5W-30 4L", "Mobil", "5W-30", 1, 380, 4, 40, "UNIDAD", 260],
    ["ACE-006", "Actevo 4T 20W-50 1L", "Castrol", "20W-50", 1, 48, 12, 120, "UNIDAD", 280],
    ["ACE-007", "GTX 20W-50 4L", "Castrol", "20W-50", 1, 210, 6, 60, "UNIDAD", 220],
    ["ACE-008", "Premium 15W-40 4L", "Valvoline", "15W-40", 1, 195, 6, 60, "UNIDAD", 190],
    ["TRA-001", "ATF Dexron III 1L", "YPF", "ATF", 2, 65, 8, 80, "UNIDAD", 320],
    ["TRA-002", "Transmax Dexron VI 1L", "Castrol", "ATF", 2, 85, 6, 60, "UNIDAD", 300],
    ["TRA-003", "MTF 75W-90 1L", "Valvoline", "75W-90", 2, 95, 5, 50, "UNIDAD", 280],
    ["GRA-001", "Grasa Multipropósito EP2 1kg", "Shell", "EP2", 3, 75, 8, 60, "UNIDAD", 500],
    ["GRA-002", "Grasa de Litio MP3 500g", "YPF", "MP3", 3, 45, 10, 80, "UNIDAD", 500],
    ["REF-001", "Refrigerante Concentrado 1L", "Prestone", "—", 4, 60, 10, 100, "UNIDAD", 150],
    ["REF-002", "Refrigerante Listo 50% 4L", "AC Delco", "—", 4, 130, 6, 60, "UNIDAD", 25],
    ["FIL-001", "Filtro de Aceite W712/95", "Mann", "—", 5, 55, 10, 100, "UNIDAD", 600],
    ["FIL-002", "Filtro de Aire C25114", "Mann", "—", 5, 70, 8, 80, "UNIDAD", 600],
    ["FIL-003", "Filtro de Combustible WK512", "Bosch", "—", 5, 65, 8, 80, "UNIDAD", 600],
    ["ADI-001", "Aditivo Limpiador Inyectores 300ml", "Bardahl", "—", 6, 45, 10, 100, "UNIDAD", 200],
    ["ADI-002", "Aditivo Motor Flush 500ml", "Liqui Moly", "—", 6, 80, 6, 60, "UNIDAD", 180],
    ["LIQ-001", "Líquido de Frenos DOT4 500ml", "Bosch", "DOT4", 7, 50, 10, 100, "UNIDAD", 160],
    ["LIQ-002", "Limpiaparabrisas Concentrado 1L", "Sonax", "—", 7, 35, 12, 120, "UNIDAD", 220],
  ];
  const productos = new Map<string, any>();
  for (const [codigo, nombre, marca, viscosidad, c, precio, min, max, unidad, venc] of productosData) {
    const p = await prisma.producto.create({ data: { codigo, nombre, marca, viscosidad, idCategoria: cat(c), precio, costo: 0, stock: 0, stockMinimo: min, stockMaximo: max, unidadMedida: unidad, fechaVencimiento: dia(venc) } });
    productos.set(codigo, p);
  }
  const pid = (codigo: string) => productos.get(codigo).id;

  // ---------------- ASIENTO DE APERTURA ----------------
  await prisma.$transaction((tx) => crearAsiento(tx, {
    fecha: new Date(periodos[0].fechaInicio.getTime() + 86400000), tipoAsiento: "MANUAL",
    glosaGeneral: "Asiento de apertura: aporte inicial de capital", idUsuario: admin.id, estado: "CONFIRMADO",
    lineas: [{ codigo: CUENTAS.BANCO, glosaLinea: "Aporte inicial en banco", debe: 60000, haber: 0 }, { codigo: CUENTAS.CAPITAL, glosaLinea: "Capital social", debe: 0, haber: 60000 }],
  }));

  // ---------------- OPERACIONES (compras y ventas) ----------------
  type Op = { fecha: Date; tipo: "compra" | "venta"; data: any; usuario: number };
  const ops: Op[] = [];
  const compra = (offset: number, prov: number, formaPago: string, items: [string, number, number][]) =>
    ops.push({ fecha: dia(offset, 9), tipo: "compra", usuario: admin.id, data: { idProveedor: proveedores[prov - 1].id, formaPago, detalles: items.map(([c, cant, pc]) => ({ idProducto: pid(c), cantidad: cant, precioCompra: pc })) } });
  const venta = (offset: number, cli: number, metodoPago: string, items: [string, number][], h = 10, m = 0) =>
    ops.push({ fecha: dia(offset, h, m), tipo: "venta", usuario: offset === 0 ? vendedor.id : (offset % 2 === 0 ? vendedor.id : admin.id), data: { idCliente: clientes[cli - 1].id, metodoPago, detalles: items.map(([c, cant]) => ({ idProducto: pid(c), cantidad: cant })) } });

  compra(-85, 1, "CREDITO", [["ACE-001", 40, 120], ["ACE-002", 60, 35], ["TRA-001", 40, 42], ["GRA-002", 50, 28]]);
  compra(-78, 2, "TRANSFERENCIA", [["ACE-003", 30, 210], ["ACE-004", 30, 160], ["ACE-005", 20, 250]]);
  compra(-70, 3, "EFECTIVO", [["FIL-001", 60, 35], ["FIL-002", 40, 45], ["FIL-003", 40, 42], ["REF-001", 50, 38]]);
  compra(-55, 1, "CREDITO", [["ACE-006", 60, 30], ["ACE-007", 30, 135], ["ACE-008", 30, 125]]);
  compra(-45, 4, "QR", [["GRA-001", 40, 48], ["ADI-001", 50, 28], ["ADI-002", 30, 52], ["LIQ-001", 50, 32], ["LIQ-002", 60, 22]]);
  compra(-38, 2, "TRANSFERENCIA", [["TRA-002", 30, 55], ["TRA-003", 25, 62], ["REF-002", 30, 85]]);
  compra(-12, 3, "EFECTIVO", [["FIL-001", 40, 36], ["FIL-003", 30, 43], ["REF-001", 30, 39]]);
  compra(-6, 1, "CREDITO", [["ACE-001", 20, 122], ["ACE-003", 15, 215]]);

  venta(-33, 2, "TRANSFERENCIA", [["ACE-001", 4], ["ACE-002", 10], ["FIL-001", 5]]);
  venta(-30, 3, "EFECTIVO", [["ACE-005", 4], ["REF-002", 10], ["FIL-002", 10]]);
  venta(-28, 1, "EFECTIVO", [["ACE-006", 3], ["LIQ-001", 2]]);
  venta(-26, 4, "QR", [["ACE-003", 2], ["ADI-001", 2]]);
  venta(-24, 5, "EFECTIVO", [["ACE-002", 10], ["GRA-002", 3]]);
  venta(-22, 2, "TRANSFERENCIA", [["ACE-007", 3], ["FIL-003", 4], ["ACE-001", 3]]);
  venta(-20, 3, "EFECTIVO", [["ACE-005", 4], ["REF-002", 10], ["FIL-002", 8]]);
  venta(-18, 6, "QR", [["ACE-002", 10], ["ACE-008", 2]]);
  venta(-16, 1, "EFECTIVO", [["LIQ-002", 3], ["ADI-001", 2]]);
  venta(-14, 4, "TRANSFERENCIA", [["ACE-004", 2], ["TRA-001", 2]]);
  venta(-12, 3, "EFECTIVO", [["ACE-005", 4], ["FIL-002", 8], ["FIL-001", 5]]);
  venta(-10, 5, "QR", [["ACE-002", 10], ["REF-002", 10], ["GRA-001", 2]]);
  venta(-9, 2, "TRANSFERENCIA", [["ACE-006", 4], ["TRA-002", 2], ["FIL-003", 4]]);
  venta(-8, 1, "EFECTIVO", [["ACE-003", 2], ["ADI-002", 1]]);
  venta(-7, 6, "EFECTIVO", [["ACE-002", 10], ["LIQ-001", 2], ["ACE-008", 2]]);
  venta(-6, 3, "QR", [["ACE-005", 4], ["FIL-002", 8], ["FIL-001", 5]]);
  venta(-5, 4, "EFECTIVO", [["ACE-004", 2], ["GRA-002", 3]]);
  venta(-4, 2, "TRANSFERENCIA", [["ACE-001", 3], ["TRA-003", 2], ["REF-001", 5]]);
  venta(-3, 5, "EFECTIVO", [["ACE-006", 4], ["ADI-001", 3], ["LIQ-002", 4]]);
  venta(-2, 1, "QR", [["ACE-003", 2], ["FIL-003", 3]]);
  venta(-1, 3, "EFECTIVO", [["ACE-007", 3], ["GRA-001", 3], ["REF-001", 5]]);
  venta(0, 1, "EFECTIVO", [["ACE-004", 2], ["LIQ-001", 2]], 9, 15);
  venta(0, 6, "QR", [["ACE-008", 2], ["ADI-001", 3], ["FIL-001", 5]], 11, 40);
  venta(0, 4, "TRANSFERENCIA", [["ACE-003", 2], ["TRA-001", 3], ["LIQ-002", 4]], 15, 5);

  ops.sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
  const ventasCreadas: any[] = [];
  let diaActual = "";
  for (const op of ops) {
    const clave = op.fecha.toISOString().slice(0, 10);
    if (clave !== diaActual) {
      // cerrar caja del día anterior si quedó abierta y no es hoy
      if (diaActual) {
        const abierta = await prisma.cierreCaja.findFirst({ where: { estado: "ABIERTO" } });
        if (abierta && !mismoDia(abierta.fecha, hoy)) await prisma.$transaction((tx) => cerrarCaja(tx, abierta.id, admin.id, "Cierre automático de jornada (demo)"));
      }
      diaActual = clave;
    }
    if (op.tipo === "compra") await prisma.$transaction((tx) => confirmarCompra(tx, { ...op.data, fecha: op.fecha }, op.usuario));
    else { const v = await prisma.$transaction((tx) => confirmarVenta(tx, { ...op.data, fecha: op.fecha }, op.usuario)); ventasCreadas.push(v); }
  }

  // ---------------- ASIENTOS MANUALES (gastos, servicios, otros) ----------------
  const manual = (offset: number, glosa: string, lineas: any[]) =>
    prisma.$transaction((tx) => crearAsiento(tx, { fecha: dia(offset, 16), tipoAsiento: "MANUAL", glosaGeneral: glosa, idUsuario: admin.id, estado: "CONFIRMADO", lineas }));
  await manual(-20, "Compra de mobiliario y equipos para la tienda", [{ codigo: "1.2.01", glosaLinea: "Equipos y mobiliario", debe: 3500, haber: 0 }, { codigo: CUENTAS.BANCO, glosaLinea: "Pago por transferencia", debe: 0, haber: 3500 }]);
  await manual(-15, "Gastos administrativos del mes", [{ codigo: CUENTAS.GASTOS_ADM, glosaLinea: "Gastos administrativos", debe: 1500, haber: 0 }, { codigo: CUENTAS.CAJA, glosaLinea: "Pago en efectivo", debe: 0, haber: 1500 }]);
  await manual(-10, "Servicios básicos (luz, agua, internet)", [{ codigo: CUENTAS.SERVICIOS, glosaLinea: "Servicios básicos", debe: 480, haber: 0 }, { codigo: CUENTAS.BANCO, glosaLinea: "Débito bancario", debe: 0, haber: 480 }]);
  await manual(-5, "Otros ingresos por servicio de asesoría", [{ codigo: CUENTAS.CAJA, glosaLinea: "Cobro en efectivo", debe: 350, haber: 0 }, { codigo: CUENTAS.OTROS_INGRESOS, glosaLinea: "Otros ingresos", debe: 0, haber: 350 }]);

  // ---------------- APLICACIONES DE PRODUCTOS A VEHÍCULOS ----------------
  const buscarDetalle = (v: any, codigo: string) => v?.detalles.find((d: any) => d.producto.codigo === codigo);
  const aplic = async (veh: number, v: any, codigo: string, km: number, obs: string) => {
    const d = buscarDetalle(v, codigo);
    if (!d) return;
    await prisma.aplicacionProducto.create({ data: { idVehiculo: vehiculos[veh].id, idDetalleVenta: d.id, fecha: v.fecha, kilometraje: km, cantidadUtilizada: d.cantidad, observaciones: obs } });
    await prisma.vehiculo.update({ where: { id: vehiculos[veh].id }, data: { kilometrajeActual: km } });
  };
  await aplic(0, ventasCreadas[0], "ACE-001", 69000, "Cambio de aceite y filtro, motor diésel.");
  await aplic(1, ventasCreadas[3], "ACE-003", 92800, "Cambio de aceite sintético.");
  await aplic(2, ventasCreadas[4], "ACE-002", 31800, "Cambio de aceite para motor gasolina.");
  await aplic(3, ventasCreadas[7], "ACE-008", 76000, "Cambio de aceite de alto kilometraje.");

  // ---------------- RESUMEN ----------------
  const [nProd, nVenta, nCompra, nAsiento, nAlerta] = await Promise.all([
    prisma.producto.count(), prisma.venta.count(), prisma.compra.count(), prisma.asientoContable.count(), prisma.alertaStock.count({ where: { estado: "ACTIVA" } }),
  ]);
  console.log(`\nDatos de demostración cargados:`);
  console.log(`  ${nProd} productos · ${proveedores.length} proveedores · ${clientes.length} clientes · ${vehiculos.length} vehículos`);
  console.log(`  ${nCompra} compras · ${nVenta} ventas · ${nAsiento} asientos contables · ${nAlerta} alertas de stock activas`);
  console.log(`  ${mapaCuentas.size} cuentas contables · ${periodos.length} periodos\n`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
