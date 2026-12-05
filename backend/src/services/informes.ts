import { Tx } from "../lib/prisma.js";
import { num, r2 } from "../lib/utils.js";

export interface Reporte {
  titulo: string;
  columnas: { key: string; label: string; money?: boolean }[];
  filas: Record<string, any>[];
  resumen?: Record<string, any>;
}

const col = (key: string, label: string, money = false) => ({ key, label, money });

export async function generarInforme(
  tx: Tx,
  tipo: string,
  p: { desde?: Date; hasta?: Date; idProducto?: number; idCategoria?: number; idProveedor?: number; idUsuario?: number }
): Promise<Reporte> {
  const rangoVenta: any = { estado: "CONFIRMADA" };
  const rangoCompra: any = { estado: "CONFIRMADA" };
  if (p.desde || p.hasta) {
    const f: any = {};
    if (p.desde) f.gte = p.desde;
    if (p.hasta) f.lte = p.hasta;
    rangoVenta.fecha = { ...f };
    rangoCompra.fecha = { ...f };
  }
  if (p.idUsuario) rangoVenta.idUsuario = p.idUsuario;
  if (p.idProveedor) rangoCompra.idProveedor = p.idProveedor;

  const prodWhere: any = { activo: true };
  if (p.idCategoria) prodWhere.idCategoria = p.idCategoria;
  if (p.idProducto) prodWhere.id = p.idProducto;

  switch (tipo) {
    case "inventario_general":
    case "stock_valorizado_costo":
    case "stock_valorizado_venta": {
      const productos = await tx.producto.findMany({ where: prodWhere, include: { categoria: true }, orderBy: { nombre: "asc" } });
      const filas = productos.map((x) => ({
        codigo: x.codigo, nombre: x.nombre, marca: x.marca, categoria: x.categoria.nombre,
        stock: x.stock, unidad: x.unidadMedida, precio: num(x.precio), costo: num(x.costo),
        valorCosto: r2(x.stock * num(x.costo)), valorVenta: r2(x.stock * num(x.precio)),
      }));
      const base = tipo === "stock_valorizado_venta" ? "valorVenta" : "valorCosto";
      return {
        titulo: tipo === "inventario_general" ? "Inventario general" : tipo === "stock_valorizado_costo" ? "Stock valorizado a precio de costo" : "Stock valorizado a precio de venta",
        columnas: [col("codigo", "Código"), col("nombre", "Producto"), col("marca", "Marca"), col("categoria", "Categoría"), col("stock", "Stock"), col("unidad", "Unidad"), col("precio", "P. Venta", true), col("costo", "P. Costo", true), col("valorCosto", "Valor Costo", true), col("valorVenta", "Valor Venta", true)],
        filas,
        resumen: { productos: filas.length, unidades: filas.reduce((s, f) => s + f.stock, 0), totalValorizado: r2(filas.reduce((s, f) => s + f[base], 0)) },
      };
    }
    case "stock_minimo": {
      const todos = await tx.producto.findMany({ where: prodWhere, include: { categoria: true } });
      const filas = todos.filter((x) => x.stock <= x.stockMinimo).map((x) => ({ codigo: x.codigo, nombre: x.nombre, categoria: x.categoria.nombre, stock: x.stock, stockMinimo: x.stockMinimo, faltante: x.stockMinimo - x.stock }));
      return { titulo: "Productos con stock mínimo", columnas: [col("codigo", "Código"), col("nombre", "Producto"), col("categoria", "Categoría"), col("stock", "Stock actual"), col("stockMinimo", "Stock mínimo"), col("faltante", "Faltante")], filas, resumen: { productos: filas.length } };
    }
    case "agotados": {
      const productos = await tx.producto.findMany({ where: { ...prodWhere, stock: 0 }, include: { categoria: true } });
      const filas = productos.map((x) => ({ codigo: x.codigo, nombre: x.nombre, categoria: x.categoria.nombre, stockMinimo: x.stockMinimo }));
      return { titulo: "Productos agotados", columnas: [col("codigo", "Código"), col("nombre", "Producto"), col("categoria", "Categoría"), col("stockMinimo", "Stock mínimo")], filas, resumen: { productos: filas.length } };
    }
    case "sin_movimiento": {
      const productos = await tx.producto.findMany({ where: prodWhere, include: { categoria: true, movimientos: { where: p.desde || p.hasta ? { fecha: { ...(p.desde ? { gte: p.desde } : {}), ...(p.hasta ? { lte: p.hasta } : {}) } } : {}, take: 1 } } });
      const filas = productos.filter((x) => x.movimientos.length === 0).map((x) => ({ codigo: x.codigo, nombre: x.nombre, categoria: x.categoria.nombre, stock: x.stock }));
      return { titulo: "Productos sin movimiento", columnas: [col("codigo", "Código"), col("nombre", "Producto"), col("categoria", "Categoría"), col("stock", "Stock")], filas, resumen: { productos: filas.length } };
    }
    case "historial_movimientos": {
      const where: any = {};
      if (p.idProducto) where.idProducto = p.idProducto;
      if (p.desde || p.hasta) where.fecha = { ...(p.desde ? { gte: p.desde } : {}), ...(p.hasta ? { lte: p.hasta } : {}) };
      const movs = await tx.movimientoStock.findMany({ where, include: { producto: true, usuario: true }, orderBy: { fecha: "desc" }, take: 1000 });
      const filas = movs.map((m) => ({ fecha: m.fecha.toISOString(), producto: m.producto.nombre, tipo: m.tipoMovimiento, cantidad: m.cantidad, stockAnterior: m.stockAnterior, stockActual: m.stockActual, motivo: m.motivo, usuario: m.usuario.nombre }));
      return { titulo: "Historial de movimientos de inventario", columnas: [col("fecha", "Fecha"), col("producto", "Producto"), col("tipo", "Tipo"), col("cantidad", "Cantidad"), col("stockAnterior", "Stock ant."), col("stockActual", "Stock act."), col("motivo", "Motivo"), col("usuario", "Usuario")], filas, resumen: { movimientos: filas.length } };
    }
    case "proximos_vencer": {
      const config = await tx.configuracion.findUnique({ where: { id: 1 } });
      const limite = new Date(Date.now() + (config?.diasAlertaVencimiento ?? 30) * 86400000);
      const productos = await tx.producto.findMany({ where: { ...prodWhere, fechaVencimiento: { lte: limite, not: null } }, include: { categoria: true }, orderBy: { fechaVencimiento: "asc" } });
      const filas = productos.map((x) => ({ codigo: x.codigo, nombre: x.nombre, categoria: x.categoria.nombre, stock: x.stock, vencimiento: x.fechaVencimiento?.toISOString().slice(0, 10) }));
      return { titulo: "Productos próximos a vencer", columnas: [col("codigo", "Código"), col("nombre", "Producto"), col("categoria", "Categoría"), col("stock", "Stock"), col("vencimiento", "Vencimiento")], filas, resumen: { productos: filas.length } };
    }
    case "compras_periodo": {
      const compras = await tx.compra.findMany({ where: rangoCompra, include: { proveedor: true }, orderBy: { fecha: "desc" } });
      const filas = compras.map((c) => ({ id: c.id, fecha: c.fecha.toISOString().slice(0, 10), proveedor: c.proveedor.nombre, formaPago: c.formaPago, total: num(c.total), estado: c.estado }));
      return { titulo: "Compras por periodo", columnas: [col("id", "N°"), col("fecha", "Fecha"), col("proveedor", "Proveedor"), col("formaPago", "Forma de pago"), col("total", "Total", true), col("estado", "Estado")], filas, resumen: { compras: filas.length, total: r2(filas.reduce((s, f) => s + f.total, 0)) } };
    }
    case "compras_proveedor": {
      const compras = await tx.compra.findMany({ where: rangoCompra, include: { proveedor: true } });
      const mapa = new Map<string, any>();
      for (const c of compras) {
        const k = c.proveedor.nombre;
        const e = mapa.get(k) ?? { proveedor: k, empresa: c.proveedor.empresa, compras: 0, total: 0 };
        e.compras++; e.total = r2(e.total + num(c.total)); mapa.set(k, e);
      }
      const filas = [...mapa.values()].sort((a, b) => b.total - a.total);
      return { titulo: "Compras por proveedor", columnas: [col("proveedor", "Proveedor"), col("empresa", "Empresa"), col("compras", "N° compras"), col("total", "Total comprado", true)], filas, resumen: { total: r2(filas.reduce((s, f) => s + f.total, 0)) } };
    }
    case "historial_costos": {
      const where: any = { tipo: "COSTO" };
      if (p.idProducto) where.idProducto = p.idProducto;
      if (p.desde || p.hasta) where.fecha = { ...(p.desde ? { gte: p.desde } : {}), ...(p.hasta ? { lte: p.hasta } : {}) };
      const h = await tx.historialPrecio.findMany({ where, include: { producto: true, usuario: true }, orderBy: { fecha: "desc" }, take: 1000 });
      const filas = h.map((x) => ({ fecha: x.fecha.toISOString(), producto: x.producto.nombre, precioAnterior: num(x.precioAnterior), precioNuevo: num(x.precioNuevo), usuario: x.usuario.nombre }));
      return { titulo: "Historial de costos", columnas: [col("fecha", "Fecha"), col("producto", "Producto"), col("precioAnterior", "Costo anterior", true), col("precioNuevo", "Costo nuevo", true), col("usuario", "Usuario")], filas };
    }
    case "variacion_precios": {
      const detalles = await tx.detalleCompra.findMany({ where: { compra: { ...rangoCompra, ...(p.idProducto ? {} : {}) } }, include: { producto: true, compra: true }, orderBy: { compra: { fecha: "asc" } } });
      const mapa = new Map<number, any>();
      for (const d of detalles) {
        if (p.idProducto && d.idProducto !== p.idProducto) continue;
        const e = mapa.get(d.idProducto) ?? { producto: d.producto.nombre, primero: num(d.precioCompra), ultimo: num(d.precioCompra), compras: 0 };
        e.ultimo = num(d.precioCompra); e.compras++; mapa.set(d.idProducto, e);
      }
      const filas = [...mapa.values()].map((e) => ({ ...e, variacion: e.primero > 0 ? r2(((e.ultimo - e.primero) / e.primero) * 100) : 0 }));
      return { titulo: "Variación de precios de compra", columnas: [col("producto", "Producto"), col("compras", "N° compras"), col("primero", "Primer precio", true), col("ultimo", "Último precio", true), col("variacion", "Variación %")], filas };
    }
    case "ventas_diarias":
    case "ventas_semanales":
    case "ventas_mensuales": {
      const ventas = await tx.venta.findMany({ where: rangoVenta, orderBy: { fecha: "asc" } });
      const mapa = new Map<string, any>();
      for (const v of ventas) {
        const d = v.fecha;
        let k: string;
        if (tipo === "ventas_diarias") k = d.toISOString().slice(0, 10);
        else if (tipo === "ventas_mensuales") k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        else { const inicio = new Date(d); inicio.setDate(d.getDate() - ((d.getDay() + 6) % 7)); k = inicio.toISOString().slice(0, 10); }
        const e = mapa.get(k) ?? { periodo: k, ventas: 0, total: 0 };
        e.ventas++; e.total = r2(e.total + num(v.total)); mapa.set(k, e);
      }
      const filas = [...mapa.values()];
      const titulo = tipo === "ventas_diarias" ? "Ventas diarias" : tipo === "ventas_semanales" ? "Ventas semanales" : "Ventas mensuales";
      return { titulo, columnas: [col("periodo", "Periodo"), col("ventas", "N° ventas"), col("total", "Total", true)], filas, resumen: { total: r2(filas.reduce((s, f) => s + f.total, 0)), ventas: filas.reduce((s, f) => s + f.ventas, 0) } };
    }
    case "ventas_vendedor": {
      const ventas = await tx.venta.findMany({ where: rangoVenta, include: { usuario: true } });
      const mapa = new Map<string, any>();
      for (const v of ventas) { const e = mapa.get(v.usuario.nombre) ?? { vendedor: v.usuario.nombre, ventas: 0, total: 0 }; e.ventas++; e.total = r2(e.total + num(v.total)); mapa.set(v.usuario.nombre, e); }
      const filas = [...mapa.values()].sort((a, b) => b.total - a.total);
      return { titulo: "Ventas por vendedor", columnas: [col("vendedor", "Vendedor"), col("ventas", "N° ventas"), col("total", "Total", true)], filas };
    }
    case "productos_mas_vendidos":
    case "productos_rentables": {
      const detalles = await tx.detalleVenta.findMany({ where: { venta: rangoVenta, ...(p.idProducto ? { idProducto: p.idProducto } : {}) }, include: { producto: true } });
      const mapa = new Map<number, any>();
      for (const d of detalles) {
        const e = mapa.get(d.idProducto) ?? { producto: d.producto.nombre, codigo: d.producto.codigo, cantidad: 0, ingresos: 0, costo: 0 };
        e.cantidad += d.cantidad; e.ingresos = r2(e.ingresos + num(d.subtotal)); e.costo = r2(e.costo + d.cantidad * num(d.costoUnitario)); mapa.set(d.idProducto, e);
      }
      let filas = [...mapa.values()].map((e) => ({ ...e, utilidad: r2(e.ingresos - e.costo), margen: e.ingresos > 0 ? r2(((e.ingresos - e.costo) / e.ingresos) * 100) : 0 }));
      filas.sort((a, b) => (tipo === "productos_mas_vendidos" ? b.cantidad - a.cantidad : b.utilidad - a.utilidad));
      return {
        titulo: tipo === "productos_mas_vendidos" ? "Productos más vendidos" : "Productos más rentables",
        columnas: [col("codigo", "Código"), col("producto", "Producto"), col("cantidad", "Cantidad"), col("ingresos", "Ingresos", true), col("costo", "Costo", true), col("utilidad", "Utilidad", true), col("margen", "Margen %")],
        filas, resumen: { utilidad: r2(filas.reduce((s, f) => s + f.utilidad, 0)) },
      };
    }
    case "ingresos_metodo_pago": {
      const ventas = await tx.venta.findMany({ where: rangoVenta });
      const mapa = new Map<string, any>();
      for (const v of ventas) { const e = mapa.get(v.metodoPago) ?? { metodo: v.metodoPago, ventas: 0, total: 0 }; e.ventas++; e.total = r2(e.total + num(v.total)); mapa.set(v.metodoPago, e); }
      const filas = [...mapa.values()];
      return { titulo: "Ingresos por método de pago", columnas: [col("metodo", "Método"), col("ventas", "N° ventas"), col("total", "Total", true)], filas, resumen: { total: r2(filas.reduce((s, f) => s + f.total, 0)) } };
    }
    case "actividad_usuarios": {
      const where: any = {};
      if (p.desde || p.hasta) where.fecha = { ...(p.desde ? { gte: p.desde } : {}), ...(p.hasta ? { lte: p.hasta } : {}) };
      const bit = await tx.bitacora.findMany({ where, include: { usuario: true } });
      const mapa = new Map<string, any>();
      for (const b of bit) { const n = b.usuario?.nombre ?? "Sistema"; const e = mapa.get(n) ?? { usuario: n, operaciones: 0 }; e.operaciones++; mapa.set(n, e); }
      const filas = [...mapa.values()].sort((a, b) => b.operaciones - a.operaciones);
      return { titulo: "Actividad de usuarios", columnas: [col("usuario", "Usuario"), col("operaciones", "Operaciones")], filas };
    }
    case "operaciones": {
      const where: any = {};
      if (p.desde || p.hasta) where.fecha = { ...(p.desde ? { gte: p.desde } : {}), ...(p.hasta ? { lte: p.hasta } : {}) };
      if (p.idUsuario) where.idUsuario = p.idUsuario;
      const bit = await tx.bitacora.findMany({ where, include: { usuario: true }, orderBy: { fecha: "desc" }, take: 1000 });
      const filas = bit.map((b) => ({ fecha: b.fecha.toISOString(), usuario: b.usuario?.nombre ?? "Sistema", modulo: b.modulo, accion: b.accion, descripcion: b.descripcion }));
      return { titulo: "Operaciones realizadas (bitácora)", columnas: [col("fecha", "Fecha"), col("usuario", "Usuario"), col("modulo", "Módulo"), col("accion", "Acción"), col("descripcion", "Descripción")], filas };
    }
    case "resumen_negocio": {
      const ventas = await tx.venta.findMany({ where: rangoVenta });
      const compras = await tx.compra.findMany({ where: rangoCompra });
      const totalVentas = r2(ventas.reduce((s, v) => s + num(v.total), 0));
      const totalCompras = r2(compras.reduce((s, c) => s + num(c.total), 0));
      const filas = [
        { indicador: "Ventas confirmadas", valor: ventas.length },
        { indicador: "Total vendido (Bs)", valor: totalVentas },
        { indicador: "Compras confirmadas", valor: compras.length },
        { indicador: "Total comprado (Bs)", valor: totalCompras },
        { indicador: "Productos activos", valor: await tx.producto.count({ where: { activo: true } }) },
        { indicador: "Clientes", valor: await tx.cliente.count({ where: { activo: true } }) },
        { indicador: "Proveedores", valor: await tx.proveedor.count({ where: { activo: true } }) },
      ];
      return { titulo: "Resumen general del negocio", columnas: [col("indicador", "Indicador"), col("valor", "Valor")], filas };
    }
    default:
      throw new Error("Tipo de informe no reconocido: " + tipo);
  }
}

export const TIPOS_INFORME: Record<string, string> = {
  inventario_general: "Inventario general",
  stock_valorizado_costo: "Stock valorizado a costo",
  stock_valorizado_venta: "Stock valorizado a precio de venta",
  stock_minimo: "Productos con stock mínimo",
  agotados: "Productos agotados",
  sin_movimiento: "Productos sin movimiento",
  historial_movimientos: "Historial de movimientos",
  proximos_vencer: "Productos próximos a vencer",
  compras_periodo: "Compras por periodo",
  compras_proveedor: "Compras por proveedor",
  historial_costos: "Historial de costos",
  variacion_precios: "Variación de precios de compra",
  ventas_diarias: "Ventas diarias",
  ventas_semanales: "Ventas semanales",
  ventas_mensuales: "Ventas mensuales",
  ventas_vendedor: "Ventas por vendedor",
  productos_mas_vendidos: "Productos más vendidos",
  productos_rentables: "Productos más rentables",
  ingresos_metodo_pago: "Ingresos por método de pago",
  actividad_usuarios: "Actividad de usuarios",
  operaciones: "Operaciones realizadas",
  resumen_negocio: "Resumen general del negocio",
};
