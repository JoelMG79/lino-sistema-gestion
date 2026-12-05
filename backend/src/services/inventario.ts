import { Tx } from "../lib/prisma.js";
import { ErrorNegocio, r2, num } from "../lib/utils.js";

/**
 * Registra un movimiento de stock y actualiza existencias.
 * Regla: nunca se modifica el stock sin su movimiento (fecha, usuario, tipo).
 */
export async function registrarMovimiento(
  tx: Tx,
  datos: {
    idProducto: number;
    tipoMovimiento: string;
    cantidad: number; // siempre positiva
    direccion: "ENTRADA" | "SALIDA";
    motivo: string;
    idUsuario: number;
    idCompra?: number | null;
    idVenta?: number | null;
    fecha?: Date;
  }
) {
  const producto = await tx.producto.findUnique({ where: { id: datos.idProducto } });
  if (!producto) throw new ErrorNegocio("El producto no existe.");
  if (!Number.isInteger(datos.cantidad) || datos.cantidad <= 0)
    throw new ErrorNegocio("La cantidad del movimiento debe ser un entero mayor que cero.");

  const stockAnterior = producto.stock;
  const stockActual = datos.direccion === "ENTRADA" ? stockAnterior + datos.cantidad : stockAnterior - datos.cantidad;
  if (stockActual < 0)
    throw new ErrorNegocio(`Stock insuficiente de "${producto.nombre}": disponible ${stockAnterior}, solicitado ${datos.cantidad}.`);

  await tx.producto.update({ where: { id: producto.id }, data: { stock: stockActual } });
  const movimiento = await tx.movimientoStock.create({
    data: {
      fecha: datos.fecha ?? new Date(),
      tipoMovimiento: datos.tipoMovimiento,
      cantidad: datos.cantidad,
      stockAnterior,
      stockActual,
      motivo: datos.motivo,
      idProducto: producto.id,
      idUsuario: datos.idUsuario,
      idCompra: datos.idCompra ?? null,
      idVenta: datos.idVenta ?? null,
    },
  });
  await sincronizarAlertas(tx, producto.id);
  return movimiento;
}

/** Genera/resuelve alertas automáticas de stock mínimo, agotado y próximo a vencer. */
export async function sincronizarAlertas(tx: Tx, idProducto: number) {
  const producto = await tx.producto.findUnique({ where: { id: idProducto } });
  if (!producto) return;
  const config = await tx.configuracion.findUnique({ where: { id: 1 } });
  const dias = config?.diasAlertaVencimiento ?? 30;

  const condiciones: { tipo: string; cumple: boolean }[] = [
    { tipo: "AGOTADO", cumple: producto.stock <= 0 },
    { tipo: "STOCK_BAJO", cumple: producto.stock > 0 && producto.stock <= producto.stockMinimo },
    {
      tipo: "POR_VENCER",
      cumple:
        !!producto.fechaVencimiento &&
        producto.fechaVencimiento.getTime() <= Date.now() + dias * 86400000,
    },
  ];

  for (const { tipo, cumple } of condiciones) {
    const activa = await tx.alertaStock.findFirst({ where: { idProducto, tipo, estado: "ACTIVA" } });
    if (cumple) {
      if (activa) {
        await tx.alertaStock.update({
          where: { id: activa.id },
          data: { stockActual: producto.stock, stockMinimo: producto.stockMinimo, fecha: new Date() },
        });
      } else {
        await tx.alertaStock.create({
          data: { idProducto, tipo, stockActual: producto.stock, stockMinimo: producto.stockMinimo },
        });
      }
    } else if (activa) {
      await tx.alertaStock.update({ where: { id: activa.id }, data: { estado: "RESUELTA" } });
    }
  }
}

/** Actualiza el costo promedio ponderado del producto (método de valoración consistente). */
export async function actualizarCostoPromedio(
  tx: Tx,
  idProducto: number,
  stockAnterior: number,
  cantidadEntrada: number,
  precioCompra: number,
  idUsuario: number
) {
  const producto = await tx.producto.findUnique({ where: { id: idProducto } });
  if (!producto) return;
  const costoAnterior = num(producto.costo);
  const base = stockAnterior + cantidadEntrada;
  const nuevoCosto = base > 0 ? r2((stockAnterior * costoAnterior + cantidadEntrada * precioCompra) / base) : r2(precioCompra);
  if (Math.abs(nuevoCosto - costoAnterior) > 0.004) {
    await tx.producto.update({ where: { id: idProducto }, data: { costo: nuevoCosto } });
    await tx.historialPrecio.create({
      data: { idProducto, tipo: "COSTO", precioAnterior: costoAnterior, precioNuevo: nuevoCosto, idUsuario },
    });
  }
}
