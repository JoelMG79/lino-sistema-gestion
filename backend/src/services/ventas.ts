import { Tx } from "../lib/prisma.js";
import { ErrorNegocio, r2, num, horaDe } from "../lib/utils.js";
import { registrarMovimiento } from "./inventario.js";
import { crearAsiento, reversarAsiento, CUENTAS } from "./contabilidad.js";
import { cajaParaFecha, sumarVentaACaja } from "./caja.js";
import { registrarBitacora } from "./bitacora.js";

interface DetalleVentaInput {
  idProducto: number;
  cantidad: number;
  precioUnitario?: number;
}

/**
 * Confirma una venta (POS) dentro de una transacción:
 * valida stock, registra venta + detalles, descuenta existencias, movimientos,
 * boleto, asiento contable automático (ingreso + costo de ventas), caja y bitácora.
 */
export async function confirmarVenta(
  tx: Tx,
  datos: { idCliente?: number | null; metodoPago: string; fecha?: Date; detalles: DetalleVentaInput[] },
  idUsuario: number
) {
  if (!idUsuario) throw new ErrorNegocio("Toda venta requiere un usuario autenticado (regla 8).", 401);
  if (!datos.detalles?.length) throw new ErrorNegocio("La venta debe incluir al menos un producto.");
  if (!["EFECTIVO", "QR", "TRANSFERENCIA"].includes(datos.metodoPago)) throw new ErrorNegocio("Método de pago no válido.");
  if (datos.idCliente) {
    const cliente = await tx.cliente.findUnique({ where: { id: datos.idCliente } });
    if (!cliente || !cliente.activo) throw new ErrorNegocio("El cliente seleccionado no existe o está dado de baja.");
  }

  const fecha = datos.fecha ?? new Date();
  const caja = await cajaParaFecha(tx, fecha, idUsuario);

  let total = 0, costoTotal = 0;
  const lineas: { idProducto: number; cantidad: number; precioUnitario: number; subtotal: number; costoUnitario: number }[] = [];
  for (const d of datos.detalles) {
    const producto = await tx.producto.findUnique({ where: { id: d.idProducto } });
    if (!producto || !producto.activo) throw new ErrorNegocio(`El producto (id ${d.idProducto}) no existe o está dado de baja.`);
    if (!Number.isInteger(d.cantidad) || d.cantidad <= 0) throw new ErrorNegocio(`Cantidad inválida para "${producto.nombre}".`);
    const precio = d.precioUnitario != null ? num(d.precioUnitario) : num(producto.precio);
    if (precio <= 0) throw new ErrorNegocio(`El precio de "${producto.nombre}" debe ser mayor que cero (regla 7).`);
    if (producto.stock < d.cantidad)
      throw new ErrorNegocio(`Stock insuficiente de "${producto.nombre}": disponible ${producto.stock}, solicitado ${d.cantidad}.`);
    const subtotal = r2(d.cantidad * precio);
    total = r2(total + subtotal);
    costoTotal = r2(costoTotal + d.cantidad * num(producto.costo));
    lineas.push({ idProducto: producto.id, cantidad: d.cantidad, precioUnitario: precio, subtotal, costoUnitario: num(producto.costo) });
  }

  const venta = await tx.venta.create({
    data: {
      fecha, hora: horaDe(fecha), total, estado: "CONFIRMADA", metodoPago: datos.metodoPago,
      idUsuario, idCliente: datos.idCliente ?? null, idCierreCaja: caja.id,
      detalles: { create: lineas },
    },
    include: { detalles: true },
  });

  for (const l of lineas) {
    await registrarMovimiento(tx, {
      idProducto: l.idProducto, tipoMovimiento: "SALIDA_VENTA", cantidad: l.cantidad, direccion: "SALIDA",
      motivo: `Venta N° ${venta.id}`, idUsuario, idVenta: venta.id, fecha,
    });
  }

  const boleto = await tx.boleto.create({
    data: {
      numeroComprobante: `B-${String(venta.id).padStart(8, "0")}`,
      fechaEmision: fecha, horaEmision: horaDe(fecha), estado: "EMITIDO", idVenta: venta.id,
    },
  });

  const cuentaIngreso = datos.metodoPago === "EFECTIVO" ? CUENTAS.CAJA : CUENTAS.BANCO;
  const lineasAsiento: any[] = [
    { codigo: cuentaIngreso, glosaLinea: `Cobro venta (${datos.metodoPago})`, debe: total, haber: 0 },
    { codigo: CUENTAS.VENTAS, glosaLinea: "Venta de mercaderías", debe: 0, haber: total },
  ];
  if (costoTotal > 0) {
    lineasAsiento.push({ codigo: CUENTAS.COSTO_VENTAS, glosaLinea: "Costo de mercaderías vendidas", debe: costoTotal, haber: 0 });
    lineasAsiento.push({ codigo: CUENTAS.INVENTARIO, glosaLinea: "Salida de inventario al costo", debe: 0, haber: costoTotal });
  }
  const asiento = await crearAsiento(tx, {
    fecha, tipoAsiento: "AUTOMATICO_VENTA", glosaGeneral: `Venta N° ${venta.id} (${datos.metodoPago}) - ${boleto.numeroComprobante}`,
    idUsuario, idVenta: venta.id, lineas: lineasAsiento,
  });

  await sumarVentaACaja(tx, caja.id, datos.metodoPago, total, 1);
  await registrarBitacora(tx, {
    idUsuario, accion: "CONFIRMAR_VENTA", modulo: "Ventas", entidad: "Venta", idEntidad: venta.id,
    descripcion: `Venta N° ${venta.id} por Bs ${total.toFixed(2)}. Boleto ${boleto.numeroComprobante}. Asiento N° ${asiento.numeroAsiento}.`,
  });

  return tx.venta.findUnique({
    where: { id: venta.id },
    include: { detalles: { include: { producto: true } }, cliente: true, usuario: true, boleto: true, asientos: { include: { detalles: { include: { cuenta: true } } } } },
  });
}

/** Anulación controlada de venta: devuelve stock, anula boleto y genera asiento de reversión. */
export async function anularVenta(tx: Tx, idVenta: number, motivo: string, idUsuario: number) {
  if (!motivo?.trim()) throw new ErrorNegocio("Debe indicar el motivo de la anulación.");
  const venta = await tx.venta.findUnique({ where: { id: idVenta }, include: { detalles: true, boleto: true } });
  if (!venta) throw new ErrorNegocio("La venta no existe.");
  if (venta.estado !== "CONFIRMADA") throw new ErrorNegocio("Solo se pueden anular ventas confirmadas.");

  const fecha = new Date();
  for (const d of venta.detalles) {
    await registrarMovimiento(tx, {
      idProducto: d.idProducto, tipoMovimiento: "REVERSION_VENTA", cantidad: d.cantidad, direccion: "ENTRADA",
      motivo: `Anulación venta N° ${venta.id}: ${motivo}`, idUsuario, idVenta: venta.id, fecha,
    });
  }
  if (venta.boleto) await tx.boleto.update({ where: { id: venta.boleto.id }, data: { estado: "ANULADO" } });

  const asientoOriginal = await tx.asientoContable.findFirst({
    where: { idVenta: venta.id, tipoAsiento: "AUTOMATICO_VENTA", estado: "CONFIRMADO" },
  });
  if (!asientoOriginal) throw new ErrorNegocio("La venta no tiene asiento contable confirmado para reversar.");
  await reversarAsiento(tx, asientoOriginal.id, { tipo: "REVERSION_VENTA", motivo, idUsuario, idVenta: venta.id, fecha });

  if (venta.idCierreCaja) await sumarVentaACaja(tx, venta.idCierreCaja, venta.metodoPago, num(venta.total), -1);
  await tx.venta.update({ where: { id: venta.id }, data: { estado: "ANULADA", motivoAnulacion: motivo } });
  await registrarBitacora(tx, {
    idUsuario, accion: "ANULAR_VENTA", modulo: "Ventas", entidad: "Venta", idEntidad: venta.id,
    descripcion: `Venta N° ${venta.id} anulada. Motivo: ${motivo}. Stock y contabilidad revertidos.`,
  });
  return tx.venta.findUnique({
    where: { id: venta.id },
    include: { detalles: { include: { producto: true } }, cliente: true, usuario: true, boleto: true, asientos: { include: { detalles: { include: { cuenta: true } } } } },
  });
}
