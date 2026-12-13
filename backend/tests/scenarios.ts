/**
 * LINO - Pruebas de los 10 escenarios del proyecto (sección 18).
 * Ejecutar con el servidor corriendo: npm test
 */
const BASE = "http://localhost:4000/api";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "AdminDemo2026!";
const VENDEDOR_PASSWORD = process.env.SEED_VENDEDOR_PASSWORD ?? "VendedorDemo2026!";
let tokenAdmin = "", tokenVendedor = "";
let pasadas = 0, fallidas = 0;

function check(nombre: string, cond: boolean, detalle = "") {
  if (cond) { pasadas++; console.log(`  ✔ ${nombre}`); }
  else { fallidas++; console.log(`  ✘ ${nombre} ${detalle}`); }
}

async function api(metodo: string, ruta: string, body?: any, token = tokenAdmin, esperarError = false) {
  const res = await fetch(BASE + ruta, {
    method: metodo,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok && !esperarError) throw new Error(`${metodo} ${ruta} → ${res.status}: ${data.error ?? ""}`);
  return { status: res.status, data };
}

const hoy = new Date().toISOString().slice(0, 10);

async function main() {
  console.log("\n=== LINO · Pruebas de escenarios ===\n");

  // Login
  const la = await api("POST", "/auth/login", { correo: "admin@lino.com", contrasena: ADMIN_PASSWORD }, "");
  tokenAdmin = la.data.token;
  const lv = await api("POST", "/auth/login", { correo: "vendedor@lino.com", contrasena: VENDEDOR_PASSWORD }, "");
  tokenVendedor = lv.data.token;
  check("Login administrador y vendedor", !!tokenAdmin && !!tokenVendedor);

  const productos = (await api("GET", "/productos")).data;
  const prod = (codigo: string) => productos.find((p: any) => p.codigo === codigo);
  const clientes = (await api("GET", "/clientes")).data;
  const consumidor = clientes.find((c: any) => c.nombre === "Consumidor Final");
  const proveedores = (await api("GET", "/proveedores")).data;
  const cuentas = (await api("GET", "/contabilidad/plan")).data;
  const cuenta = (cod: string) => cuentas.find((c: any) => c.codigoCuenta === cod);
  const periodos = (await api("GET", "/contabilidad/periodos")).data;

  // ESCENARIO 1: Compra
  console.log("\nEscenario 1 · Compra (stock + asiento automático)");
  const p1 = prod("ACE-001");
  const stockAntes = p1.stock;
  const compra = (await api("POST", "/compras", { idProveedor: proveedores[0].id, formaPago: "EFECTIVO", detalles: [{ idProducto: p1.id, cantidad: 5, precioCompra: 120 }] })).data;
  const p1Desp = (await api("GET", `/productos/${p1.id}`)).data;
  check("Stock incrementado en 5", p1Desp.stock === stockAntes + 5, `(${stockAntes}→${p1Desp.stock})`);
  check("Asiento automático de compra generado", compra.asientos?.some((a: any) => a.tipoAsiento === "AUTOMATICO_COMPRA"));
  const movs = (await api("GET", `/movimientos?producto=${p1.id}`)).data;
  check("Movimiento ENTRADA_COMPRA registrado", movs.some((m: any) => m.tipoMovimiento === "ENTRADA_COMPRA" && m.idCompra === compra.id));

  // ESCENARIO 2: Venta
  console.log("\nEscenario 2 · Venta (stock + boleto + asiento)");
  const stockVentaAntes = p1Desp.stock;
  const venta = (await api("POST", "/ventas", { idCliente: consumidor.id, metodoPago: "EFECTIVO", detalles: [{ idProducto: p1.id, cantidad: 2 }] })).data;
  const p1Venta = (await api("GET", `/productos/${p1.id}`)).data;
  check("Stock descontado en 2", p1Venta.stock === stockVentaAntes - 2);
  check("Boleto generado", !!venta.boleto?.numeroComprobante);
  check("Asiento automático de venta generado", venta.asientos?.some((a: any) => a.tipoAsiento === "AUTOMATICO_VENTA"));
  check("Asiento incluye costo de ventas", venta.asientos?.some((a: any) => a.detalles?.some((d: any) => d.cuenta.codigoCuenta === "5.2.01")));

  // ESCENARIO 3: Stock mínimo
  console.log("\nEscenario 3 · Alerta de stock mínimo");
  const p3 = prod("ACE-004");
  // Preparación determinista: dejar stock en mínimo + 5 y luego vender 6 (queda bajo el mínimo)
  await api("POST", `/productos/${p3.id}/ajuste`, { nuevoStock: p3.stockMinimo + 5, motivo: "Preparación de prueba de stock mínimo" });
  await api("POST", "/ventas", { idCliente: consumidor.id, metodoPago: "QR", detalles: [{ idProducto: p3.id, cantidad: 6 }] });
  const alertas = (await api("GET", "/alertas?estado=ACTIVA")).data;
  check("Alerta STOCK_BAJO generada", alertas.some((a: any) => a.idProducto === p3.id && a.tipo === "STOCK_BAJO"));

  // ESCENARIO 4: Partida doble
  console.log("\nEscenario 4 · Asiento manual descuadrado es rechazado");
  const descuadrado = await api("POST", "/contabilidad/asientos", {
    fechaAsiento: hoy, glosaGeneral: "Prueba descuadre", estado: "CONFIRMADO",
    detalles: [{ idCuenta: cuenta("1.1.01").id, debe: 100, haber: 0 }, { idCuenta: cuenta("4.1.02").id, debe: 0, haber: 50 }],
  }, tokenAdmin, true);
  check("Asiento descuadrado rechazado (400)", descuadrado.status === 400 && /cuadrado/i.test(descuadrado.data.error ?? ""), `→ ${descuadrado.data.error}`);
  const cuadrado = await api("POST", "/contabilidad/asientos", {
    fechaAsiento: hoy, glosaGeneral: "Prueba asiento cuadrado", estado: "CONFIRMADO",
    detalles: [{ idCuenta: cuenta("1.1.01").id, debe: 100, haber: 0 }, { idCuenta: cuenta("4.1.02").id, debe: 0, haber: 100 }],
  });
  check("Asiento cuadrado confirmado", cuadrado.data.estado === "CONFIRMADO");

  // ESCENARIO 5: Libro diario
  console.log("\nEscenario 5 · Libro diario");
  const diario = (await api("GET", "/contabilidad/diario")).data;
  check("Diario contiene asientos de compra", diario.filas.some((f: any) => f.tipo === "AUTOMATICO_COMPRA"));
  check("Diario contiene asientos de venta", diario.filas.some((f: any) => f.tipo === "AUTOMATICO_VENTA"));
  check("Diario cuadrado (Debe = Haber)", diario.totales.cuadrado);

  // ESCENARIO 6: Libro mayor
  console.log("\nEscenario 6 · Libro mayor");
  const mayor = (await api("GET", `/contabilidad/mayor?idCuenta=${cuenta("1.1.01").id}`)).data;
  check("Mayor muestra movimientos de Caja", mayor.movimientos.length > 0);
  check("Mayor calcula saldo acumulado", mayor.movimientos.every((m: any) => typeof m.saldo === "number"));

  // ESCENARIO 7: Balance de comprobación
  console.log("\nEscenario 7 · Balance de comprobación");
  const periodoActual = periodos.find((p: any) => p.estado === "ABIERTO");
  const balance = (await api("GET", `/contabilidad/balance?periodo=${periodoActual.id}`)).data;
  check("Movimientos del debe = haber", balance.cuadreMovimientos);
  check("Saldos deudores = acreedores", balance.cuadreSaldos);

  // ESCENARIO 8: Periodo cerrado
  console.log("\nEscenario 8 · Periodo cerrado bloquea asientos");
  const periodoCerrar = periodos[periodos.length - 1]; // el más antiguo
  await api("POST", `/contabilidad/periodos/${periodoCerrar.id}/cerrar`);
  const fechaCerrada = new Date(periodoCerrar.fechaInicio).toISOString().slice(0, 10);
  const enCerrado = await api("POST", "/contabilidad/asientos", {
    fechaAsiento: fechaCerrada, glosaGeneral: "Intento en periodo cerrado", estado: "CONFIRMADO",
    detalles: [{ idCuenta: cuenta("1.1.01").id, debe: 10, haber: 0 }, { idCuenta: cuenta("4.1.02").id, debe: 0, haber: 10 }],
  }, tokenAdmin, true);
  check("Asiento en periodo cerrado rechazado", enCerrado.status === 400, `→ ${enCerrado.data.error}`);
  await api("POST", `/contabilidad/periodos/${periodoCerrar.id}/abrir`);

  // ESCENARIO 9: Seguridad (vendedor sin acceso contable)
  console.log("\nEscenario 9 · Seguridad por roles");
  const denegado = await api("GET", "/contabilidad/plan", undefined, tokenVendedor, true);
  check("Vendedor recibe 403 en contabilidad", denegado.status === 403);
  const ventasVendedor = await api("GET", "/ventas", undefined, tokenVendedor);
  check("Vendedor sí accede a ventas", ventasVendedor.status === 200);
  const usuariosDenegado = await api("GET", "/usuarios", undefined, tokenVendedor, true);
  check("Vendedor recibe 403 en usuarios", usuariosDenegado.status === 403);

  // ESCENARIO 10: Anulación de venta
  console.log("\nEscenario 10 · Anulación con reversión");
  const stockAntesAnular = (await api("GET", `/productos/${p1.id}`)).data.stock;
  const anulada = (await api("POST", `/ventas/${venta.id}/anular`, { motivo: "Prueba de anulación - devolución del cliente" })).data;
  const stockDespAnular = (await api("GET", `/productos/${p1.id}`)).data.stock;
  check("Venta queda ANULADA", anulada.estado === "ANULADA");
  check("Stock revertido (+2)", stockDespAnular === stockAntesAnular + 2);
  check("Boleto queda ANULADO", anulada.boleto?.estado === "ANULADO");
  check("Asiento de reversión generado", anulada.asientos?.some((a: any) => a.tipoAsiento === "REVERSION_VENTA"));
  check("Asiento original conservado (ANULADO, no eliminado)", anulada.asientos?.some((a: any) => a.tipoAsiento === "AUTOMATICO_VENTA" && a.estado === "ANULADO"));

  // Estados financieros
  console.log("\nVerificación adicional · Estados financieros");
  const estados = (await api("GET", `/contabilidad/estados?periodo=${periodoActual.id}`)).data;
  check("Ecuación contable ACTIVO = PASIVO + PATRIMONIO (+ resultado)", estados.balanceGeneral.ecuacionOk);

  console.log(`\n=== Resultado: ${pasadas} verificaciones OK, ${fallidas} fallidas ===\n`);
  process.exitCode = fallidas > 0 ? 1 : 0;
}

main().catch((e) => { console.error("\nERROR EN PRUEBAS:", e.message); process.exitCode = 1; });
