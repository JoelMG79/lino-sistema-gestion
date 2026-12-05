import { Tx } from "../lib/prisma.js";
import { num, r2, inicioDia, finDia } from "../lib/utils.js";

export async function dashboardPrincipal(tx: Tx) {
  const hoy = new Date();
  const iniMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);

  const ventasHoyAgg = await tx.venta.aggregate({ where: { estado: "CONFIRMADA", fecha: { gte: inicioDia(hoy), lte: finDia(hoy) } }, _sum: { total: true }, _count: true });
  const comprasMesAgg = await tx.compra.aggregate({ where: { estado: "CONFIRMADA", fecha: { gte: iniMes } }, _sum: { total: true } });

  const detalles = await tx.detalleAsiento.findMany({ where: { asiento: { estado: { not: "BORRADOR" } } }, include: { cuenta: true } });
  const neto: Record<string, number> = {};
  for (const d of detalles) neto[d.cuenta.tipoCuenta] = r2((neto[d.cuenta.tipoCuenta] ?? 0) + num(d.debe) - num(d.haber));
  const ingresos = r2(-(neto["INGRESO"] ?? 0));
  const egresos = r2((neto["GASTO"] ?? 0) + (neto["COSTO"] ?? 0));

  const [productos, stockBajo, agotados, clientes, proveedores] = await Promise.all([
    tx.producto.count({ where: { activo: true } }),
    tx.alertaStock.count({ where: { estado: "ACTIVA", tipo: "STOCK_BAJO" } }),
    tx.producto.count({ where: { activo: true, stock: 0 } }),
    tx.cliente.count({ where: { activo: true } }),
    tx.proveedor.count({ where: { activo: true } }),
  ]);

  // Ventas últimos 7 días
  const ventas7: { fecha: string; total: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - i);
    const agg = await tx.venta.aggregate({ where: { estado: "CONFIRMADA", fecha: { gte: inicioDia(d), lte: finDia(d) } }, _sum: { total: true } });
    ventas7.push({ fecha: d.toISOString().slice(0, 10), total: num(agg._sum.total) });
  }

  // Compras vs ventas mensual (6 meses)
  const mensual: { mes: string; compras: number; ventas: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    const fin = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
    const [c, v] = await Promise.all([
      tx.compra.aggregate({ where: { estado: "CONFIRMADA", fecha: { gte: d, lte: fin } }, _sum: { total: true } }),
      tx.venta.aggregate({ where: { estado: "CONFIRMADA", fecha: { gte: d, lte: fin } }, _sum: { total: true } }),
    ]);
    mensual.push({ mes: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, compras: num(c._sum.total), ventas: num(v._sum.total) });
  }

  // Productos más vendidos y rentables
  const dv = await tx.detalleVenta.findMany({ where: { venta: { estado: "CONFIRMADA" } }, include: { producto: true } });
  const mapa = new Map<number, any>();
  for (const d of dv) {
    const e = mapa.get(d.idProducto) ?? { nombre: d.producto.nombre, cantidad: 0, ingresos: 0, costo: 0 };
    e.cantidad += d.cantidad; e.ingresos = r2(e.ingresos + num(d.subtotal)); e.costo = r2(e.costo + d.cantidad * num(d.costoUnitario));
    mapa.set(d.idProducto, e);
  }
  const arr = [...mapa.values()].map((e) => ({ ...e, utilidad: r2(e.ingresos - e.costo) }));
  const masVendidos = [...arr].sort((a, b) => b.cantidad - a.cantidad).slice(0, 5).map((e) => ({ nombre: e.nombre, cantidad: e.cantidad }));
  const rentables = [...arr].sort((a, b) => b.utilidad - a.utilidad).slice(0, 5).map((e) => ({ nombre: e.nombre, utilidad: e.utilidad }));

  // Inventario por categoría (valorizado a costo)
  const prods = await tx.producto.findMany({ where: { activo: true }, include: { categoria: true } });
  const catMapa = new Map<string, number>();
  for (const p of prods) catMapa.set(p.categoria.nombre, r2((catMapa.get(p.categoria.nombre) ?? 0) + p.stock * num(p.costo)));
  const inventarioPorCategoria = [...catMapa.entries()].map(([categoria, valor]) => ({ categoria, valor }));

  // Ingresos vs egresos mensual (contable)
  const ingresosEgresos: { mes: string; ingresos: number; egresos: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    const fin = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
    const dd = await tx.detalleAsiento.findMany({ where: { asiento: { estado: { not: "BORRADOR" }, fechaAsiento: { gte: d, lte: fin } } }, include: { cuenta: true } });
    const n: Record<string, number> = {};
    for (const x of dd) n[x.cuenta.tipoCuenta] = r2((n[x.cuenta.tipoCuenta] ?? 0) + num(x.debe) - num(x.haber));
    ingresosEgresos.push({ mes: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, ingresos: r2(-(n["INGRESO"] ?? 0)), egresos: r2((n["GASTO"] ?? 0) + (n["COSTO"] ?? 0)) });
  }

  const movContables = await tx.asientoContable.groupBy({ by: ["tipoAsiento"], where: { estado: { not: "BORRADOR" } }, _count: true });
  const resumenMovimientos = movContables.map((m) => ({ tipo: m.tipoAsiento, cantidad: m._count }));

  // Actividad reciente
  const bit = await tx.bitacora.findMany({ include: { usuario: true }, orderBy: { fecha: "desc" }, take: 12 });
  const actividad = await Promise.all(bit.map(async (b) => {
    let importe: number | null = null, estado = "—";
    if (b.entidad === "Venta" && b.idEntidad) { const v = await tx.venta.findUnique({ where: { id: b.idEntidad } }); if (v) { importe = num(v.total); estado = v.estado; } }
    if (b.entidad === "Compra" && b.idEntidad) { const c = await tx.compra.findUnique({ where: { id: b.idEntidad } }); if (c) { importe = num(c.total); estado = c.estado; } }
    return { fecha: b.fecha.toISOString(), tipo: b.accion, modulo: b.modulo, descripcion: b.descripcion, usuario: b.usuario?.nombre ?? "Sistema", importe, estado };
  }));

  return {
    tarjetas: {
      ventasHoy: num(ventasHoyAgg._sum.total), ventasHoyCantidad: ventasHoyAgg._count,
      comprasMes: num(comprasMesAgg._sum.total), ingresos, egresos, utilidad: r2(ingresos - egresos),
      productos, stockBajo, agotados, clientes, proveedores,
    },
    ventas7, mensual, masVendidos, rentables, inventarioPorCategoria, ingresosEgresos, resumenMovimientos, actividad,
  };
}
