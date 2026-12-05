import { Tx } from "../lib/prisma.js";
import { ErrorNegocio, r2, num, horaDe } from "../lib/utils.js";
import { registrarMovimiento, actualizarCostoPromedio } from "./inventario.js";
import { crearAsiento, reversarAsiento, CUENTAS } from "./contabilidad.js";
import { registrarBitacora } from "./bitacora.js";

interface DetalleCompraInput {
  idProducto: number;
  cantidad: number;
  precioCompra: number;
}

/**
 * Confirma una compra dentro de una transacción:
 * registra compra + detalles, incrementa stock, movimientos, costo promedio,
 * asiento contable automático y bitácora (reglas 5, 11, 16, 18).
 */
export async function confirmarCompra(
  tx: Tx,
  datos: { idProveedor: number; formaPago: string; observaciones?: string; fecha?: Date; detalles: DetalleCompraInput[] },
  idUsuario: number
) {
  const proveedor = await tx.proveedor.findUnique({ where: { id: datos.idProveedor } });
  if (!proveedor || !proveedor.activo) throw new ErrorNegocio("Debe seleccionar un proveedor registrado y activo.");
  if (!datos.detalles?.length) throw new ErrorNegocio("La compra debe incluir al menos un producto.");
  if (!["EFECTIVO", "QR", "TRANSFERENCIA", "CREDITO"].includes(datos.formaPago))
    throw new ErrorNegocio("Forma de pago no válida.");

  const fecha = datos.fecha ?? new Date();
  let total = 0;
  const lineas: { idProducto: number; cantidad: number; precioCompra: number; subtotal: number; stockAnterior: number }[] = [];

  for (const d of datos.detalles) {
    const producto = await tx.producto.findUnique({ where: { id: d.idProducto } });
    if (!producto || !producto.activo) throw new ErrorNegocio(`El producto (id ${d.idProducto}) no existe o está dado de baja.`);
    if (!Number.isInteger(d.cantidad) || d.cantidad <= 0) throw new ErrorNegocio(`Cantidad recibida inválida para "${producto.nombre}".`);
    if (num(d.precioCompra) <= 0) throw new ErrorNegocio(`El precio de compra de "${producto.nombre}" debe ser mayor que cero.`);
    const subtotal = r2(d.cantidad * num(d.precioCompra));
    total = r2(total + subtotal);
    lineas.push({ idProducto: producto.id, cantidad: d.cantidad, precioCompra: num(d.precioCompra), subtotal, stockAnterior: producto.stock });
  }

  const compra = await tx.compra.create({
    data: {
      fecha,
      hora: horaDe(fecha),
      total,
      estado: "CONFIRMADA",
      formaPago: datos.formaPago,
      observaciones: datos.observaciones ?? "",
      idProveedor: datos.idProveedor,
      idUsuario,
      detalles: { create: lineas.map((l) => ({ idProducto: l.idProducto, cantidad: l.cantidad, precioCompra: l.precioCompra, subtotal: l.subtotal })) },
    },
    include: { detalles: true },
  });

  for (const l of lineas) {
    await registrarMovimiento(tx, {
      idProducto: l.idProducto,
      tipoMovimiento: "ENTRADA_COMPRA",
      cantidad: l.cantidad,
      direccion: "ENTRADA",
      motivo: `Compra N° ${compra.id} - ${proveedor.nombre}`,
      idUsuario,
      idCompra: compra.id,
      fecha,
    });
    await actualizarCostoPromedio(tx, l.idProducto, l.stockAnterior, l.cantidad, l.precioCompra, idUsuario);
  }

  const cuentaCredito =
    datos.formaPago === "EFECTIVO" ? CUENTAS.CAJA : datos.formaPago === "CREDITO" ? CUENTAS.CXP : CUENTAS.BANCO;
  const asiento = await crearAsiento(tx, {
    fecha,
    tipoAsiento: "AUTOMATICO_COMPRA",
    glosaGeneral: `Compra N° ${compra.id} a ${proveedor.nombre} (${datos.formaPago})`,
    idUsuario,
    idCompra: compra.id,
    lineas: [
      { codigo: CUENTAS.INVENTARIO, glosaLinea: "Ingreso de mercaderías", debe: total, haber: 0 },
      { codigo: cuentaCredito, glosaLinea: `Pago ${datos.formaPago}`, debe: 0, haber: total },
    ],
  });

  await registrarBitacora(tx, {
    idUsuario, accion: "CONFIRMAR_COMPRA", modulo: "Compras", entidad: "Compra", idEntidad: compra.id,
    descripcion: `Compra N° ${compra.id} por Bs ${total.toFixed(2)} a ${proveedor.nombre}. Asiento N° ${asiento.numeroAsiento}.`,
  });

  return tx.compra.findUnique({ where: { id: compra.id }, include: { detalles: { include: { producto: true } }, proveedor: true, asientos: { include: { detalles: { include: { cuenta: true } } } } } });
}

/** Anulación controlada: revierte stock y contabilidad conservando el historial (reglas 10, 15, 16). */
export async function anularCompra(tx: Tx, idCompra: number, motivo: string, idUsuario: number) {
  if (!motivo?.trim()) throw new ErrorNegocio("Debe indicar el motivo de la anulación.");
  const compra = await tx.compra.findUnique({ where: { id: idCompra }, include: { detalles: true, proveedor: true } });
  if (!compra) throw new ErrorNegocio("La compra no existe.");
  if (compra.estado !== "CONFIRMADA") throw new ErrorNegocio("Solo se pueden anular compras confirmadas.");

  for (const d of compra.detalles) {
    const producto = await tx.producto.findUnique({ where: { id: d.idProducto } });
    if (!producto) throw new ErrorNegocio("Producto de la compra no encontrado.");
    if (producto.stock < d.cantidad)
      throw new ErrorNegocio(`No se puede anular: "${producto.nombre}" tiene stock ${producto.stock} y la compra recibió ${d.cantidad} (ya fue vendido).`);
  }

  const fecha = new Date();
  for (const d of compra.detalles) {
    await registrarMovimiento(tx, {
      idProducto: d.idProducto, tipoMovimiento: "REVERSION_COMPRA", cantidad: d.cantidad, direccion: "SALIDA",
      motivo: `Anulación compra N° ${compra.id}: ${motivo}`, idUsuario, idCompra: compra.id, fecha,
    });
  }

  const asientoOriginal = await tx.asientoContable.findFirst({
    where: { idCompra: compra.id, tipoAsiento: "AUTOMATICO_COMPRA", estado: "CONFIRMADO" },
  });
  if (!asientoOriginal) throw new ErrorNegocio("La compra no tiene asiento contable confirmado para reversar.");
  await reversarAsiento(tx, asientoOriginal.id, { tipo: "REVERSION_COMPRA", motivo, idUsuario, idCompra: compra.id, fecha });

  await tx.compra.update({ where: { id: compra.id }, data: { estado: "ANULADA" } });
  await registrarBitacora(tx, {
    idUsuario, accion: "ANULAR_COMPRA", modulo: "Compras", entidad: "Compra", idEntidad: compra.id,
    descripcion: `Compra N° ${compra.id} anulada. Motivo: ${motivo}. Stock y contabilidad revertidos.`,
  });
  return tx.compra.findUnique({ where: { id: compra.id }, include: { detalles: { include: { producto: true } }, proveedor: true, asientos: { include: { detalles: { include: { cuenta: true } } } } } });
}
