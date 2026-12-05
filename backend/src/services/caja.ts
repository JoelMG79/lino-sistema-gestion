import { Tx } from "../lib/prisma.js";
import { ErrorNegocio, r2, num, inicioDia, mismoDia } from "../lib/utils.js";

/**
 * Regla 6: no se abre una nueva jornada sin cerrar la caja anterior.
 * Obtiene (o abre) la caja del día de la operación.
 */
export async function cajaParaFecha(tx: Tx, fecha: Date, idUsuario: number) {
  const abiertas = await tx.cierreCaja.findMany({ where: { estado: "ABIERTO" }, orderBy: { fecha: "asc" } });
  const delDia = abiertas.find((c) => mismoDia(c.fecha, fecha));
  if (delDia) return delDia;
  const pendiente = abiertas.find((c) => inicioDia(c.fecha) < inicioDia(fecha));
  if (pendiente) {
    throw new ErrorNegocio(
      `Existe una caja ABIERTA del día ${pendiente.fecha.toISOString().slice(0, 10)}. Debe registrar su cierre antes de abrir una nueva jornada de ventas.`
    );
  }
  return tx.cierreCaja.create({
    data: { fecha: inicioDia(fecha), idUsuarioApertura: idUsuario, estado: "ABIERTO" },
  });
}

export async function sumarVentaACaja(tx: Tx, idCaja: number, metodoPago: string, monto: number, signo: 1 | -1) {
  const caja = await tx.cierreCaja.findUnique({ where: { id: idCaja } });
  if (!caja || caja.estado !== "ABIERTO") return; // regla 12: cajas cerradas no se modifican
  const campo = metodoPago === "EFECTIVO" ? "totalEfectivo" : metodoPago === "QR" ? "totalQR" : "totalTransferencia";
  const data: any = { totalGeneral: r2(num(caja.totalGeneral) + signo * monto) };
  data[campo] = r2(num((caja as any)[campo]) + signo * monto);
  await tx.cierreCaja.update({ where: { id: idCaja }, data });
}

export async function cerrarCaja(tx: Tx, id: number, idUsuario: number, observaciones: string) {
  const caja = await tx.cierreCaja.findUnique({ where: { id }, include: { ventas: true } });
  if (!caja) throw new ErrorNegocio("La caja no existe.");
  if (caja.estado === "CERRADO") throw new ErrorNegocio("La caja ya está cerrada. Los cierres confirmados no se modifican (regla 12).");
  const confirmadas = caja.ventas.filter((v) => v.estado === "CONFIRMADA");
  const tot = (m: string) => r2(confirmadas.filter((v) => v.metodoPago === m).reduce((s, v) => s + num(v.total), 0));
  const efectivo = tot("EFECTIVO"), qr = tot("QR"), transf = tot("TRANSFERENCIA");
  return tx.cierreCaja.update({
    where: { id },
    data: {
      estado: "CERRADO",
      fechaCierre: new Date(),
      idUsuarioCierre: idUsuario,
      observaciones,
      totalEfectivo: efectivo,
      totalQR: qr,
      totalTransferencia: transf,
      totalGeneral: r2(efectivo + qr + transf),
    },
  });
}
