import { Tx } from "../lib/prisma.js";
import { ErrorNegocio, r2, num } from "../lib/utils.js";

export const naturalezaDe = (tipoCuenta: string) =>
  ["ACTIVO", "GASTO", "COSTO"].includes(tipoCuenta) ? "DEUDORA" : "ACREEDORA";

export const CUENTAS = {
  CAJA: "1.1.01",
  BANCO: "1.1.02",
  INVENTARIO: "1.1.03",
  CXC: "1.1.04",
  CXP: "2.1.01",
  CAPITAL: "3.1.01",
  RESULTADO: "3.1.03",
  VENTAS: "4.1.01",
  OTROS_INGRESOS: "4.1.02",
  GASTOS_ADM: "5.1.01",
  SERVICIOS: "5.1.02",
  COSTO_VENTAS: "5.2.01",
};

export async function cuentaPorCodigo(tx: Tx, codigo: string) {
  const c = await tx.planCuenta.findUnique({ where: { codigoCuenta: codigo } });
  if (!c) throw new ErrorNegocio(`La cuenta contable ${codigo} no existe en el plan de cuentas.`);
  return c;
}

/** Busca el periodo contable ABIERTO que contiene la fecha. Regla 14. */
export async function periodoDeFecha(tx: Tx, fecha: Date) {
  const periodo = await tx.periodoContable.findFirst({
    where: { estado: "ABIERTO", fechaInicio: { lte: fecha }, fechaFin: { gte: fecha } },
  });
  if (!periodo) {
    throw new ErrorNegocio(
      `No existe un periodo contable abierto que contenga la fecha ${fecha.toISOString().slice(0, 10)}. Cree o abra el periodo correspondiente.`
    );
  }
  return periodo;
}

interface LineaInput {
  idCuenta?: number;
  codigo?: string;
  glosaLinea?: string;
  debe?: number;
  haber?: number;
}

/** Valida las líneas de un asiento. Si exigirCuadre, aplica partida doble estricta. */
export async function validarLineas(tx: Tx, lineas: LineaInput[], exigirCuadre: boolean) {
  if (!lineas?.length) throw new ErrorNegocio("El asiento debe tener al menos una línea de detalle.");
  const resueltas: { idCuenta: number; glosaLinea: string; debe: number; haber: number }[] = [];
  for (const l of lineas) {
    let cuenta = l.idCuenta
      ? await tx.planCuenta.findUnique({ where: { id: l.idCuenta } })
      : l.codigo
      ? await tx.planCuenta.findUnique({ where: { codigoCuenta: l.codigo } })
      : null;
    if (!cuenta) throw new ErrorNegocio("Cada línea debe estar asociada a una cuenta contable existente.");
    if (!cuenta.aceptaMovimiento)
      throw new ErrorNegocio(`La cuenta ${cuenta.codigoCuenta} ${cuenta.nombreCuenta} es agrupadora y no acepta movimientos.`);
    const debe = r2(num(l.debe));
    const haber = r2(num(l.haber));
    if (debe < 0 || haber < 0) throw new ErrorNegocio("No se permiten importes negativos en las líneas contables.");
    if (debe > 0 && haber > 0)
      throw new ErrorNegocio("Una línea debe registrar importe en el Debe o en el Haber, no en ambos simultáneamente.");
    if (debe === 0 && haber === 0) throw new ErrorNegocio("Cada línea debe tener un importe mayor que cero en el Debe o el Haber.");
    resueltas.push({ idCuenta: cuenta.id, glosaLinea: l.glosaLinea ?? "", debe, haber });
  }
  const totalDebe = r2(resueltas.reduce((s, l) => s + l.debe, 0));
  const totalHaber = r2(resueltas.reduce((s, l) => s + l.haber, 0));
  if (exigirCuadre) {
    if (totalDebe <= 0 || totalHaber <= 0) throw new ErrorNegocio("El asiento debe tener importes mayores que cero.");
    if (Math.abs(totalDebe - totalHaber) > 0.009)
      throw new ErrorNegocio(
        `El asiento no está cuadrado: Debe ${totalDebe.toFixed(2)} ≠ Haber ${totalHaber.toFixed(2)} (diferencia ${r2(totalDebe - totalHaber).toFixed(2)}). No se puede confirmar.`
      );
  }
  return { lineas: resueltas, totalDebe, totalHaber };
}

interface AsientoInput {
  fecha: Date;
  tipoAsiento: string;
  glosaGeneral: string;
  idUsuario: number;
  idVenta?: number | null;
  idCompra?: number | null;
  idAsientoOrigen?: number | null;
  estado?: "BORRADOR" | "CONFIRMADO";
  lineas: LineaInput[];
}

/**
 * Crea un asiento contable con control de duplicados (regla 17):
 * una única asiento automático por venta/compra, garantizado por referencia única.
 */
export async function crearAsiento(tx: Tx, input: AsientoInput) {
  if (!input.glosaGeneral?.trim()) throw new ErrorNegocio("El asiento requiere una glosa o descripción.");
  const estado = input.estado ?? "CONFIRMADO";

  if (input.idVenta && input.tipoAsiento === "AUTOMATICO_VENTA") {
    const dup = await tx.asientoContable.findFirst({ where: { idVenta: input.idVenta, tipoAsiento: "AUTOMATICO_VENTA" } });
    if (dup) throw new ErrorNegocio(`La venta ya tiene el asiento automático N° ${dup.numeroAsiento}. No se duplican asientos.`);
  }
  if (input.idCompra && input.tipoAsiento === "AUTOMATICO_COMPRA") {
    const dup = await tx.asientoContable.findFirst({ where: { idCompra: input.idCompra, tipoAsiento: "AUTOMATICO_COMPRA" } });
    if (dup) throw new ErrorNegocio(`La compra ya tiene el asiento automático N° ${dup.numeroAsiento}. No se duplican asientos.`);
  }
  if (input.idAsientoOrigen) {
    const dup = await tx.asientoContable.findFirst({ where: { idAsientoOrigen: input.idAsientoOrigen, tipoAsiento: input.tipoAsiento } });
    if (dup) throw new ErrorNegocio("La operación de origen ya tiene un asiento de reversión registrado.");
  }

  const periodo = await periodoDeFecha(tx, input.fecha);
  const { lineas } = await validarLineas(tx, input.lineas, estado === "CONFIRMADO");

  const ultimo = await tx.asientoContable.findFirst({
    where: { idPeriodo: periodo.id },
    orderBy: { numeroAsiento: "desc" },
  });
  const numeroAsiento = (ultimo?.numeroAsiento ?? 0) + 1;

  return tx.asientoContable.create({
    data: {
      numeroAsiento,
      fechaAsiento: input.fecha,
      idPeriodo: periodo.id,
      idVenta: input.idVenta ?? null,
      idCompra: input.idCompra ?? null,
      tipoAsiento: input.tipoAsiento,
      glosaGeneral: input.glosaGeneral.trim(),
      estado,
      idUsuario: input.idUsuario,
      idAsientoOrigen: input.idAsientoOrigen ?? null,
      detalles: { create: lineas },
    },
    include: { detalles: { include: { cuenta: true } }, periodo: true },
  });
}

/**
 * Anulación controlada (regla 15): nunca se elimina el asiento original.
 * Se genera un asiento de reversión con Debe/Haber invertidos y trazabilidad.
 */
export async function reversarAsiento(
  tx: Tx,
  idAsiento: number,
  opts: { tipo: string; motivo: string; idUsuario: number; idVenta?: number | null; idCompra?: number | null; fecha?: Date }
) {
  const original = await tx.asientoContable.findUnique({
    where: { id: idAsiento },
    include: { detalles: true },
  });
  if (!original) throw new ErrorNegocio("El asiento de origen no existe.");
  if (original.estado !== "CONFIRMADO") throw new ErrorNegocio("Solo se pueden reversar asientos confirmados.");

  const fecha = opts.fecha ?? new Date();
  const reversion = await crearAsiento(tx, {
    fecha,
    tipoAsiento: opts.tipo,
    glosaGeneral: `Reversión del asiento N° ${original.numeroAsiento} (${original.glosaGeneral}). Motivo: ${opts.motivo}`,
    idUsuario: opts.idUsuario,
    idVenta: opts.idVenta ?? original.idVenta,
    idCompra: opts.idCompra ?? original.idCompra,
    idAsientoOrigen: original.id,
    estado: "CONFIRMADO",
    lineas: original.detalles.map((d) => ({
      idCuenta: d.idCuenta,
      glosaLinea: d.glosaLinea,
      debe: num(d.haber),
      haber: num(d.debe),
    })),
  });

  await tx.asientoContable.update({
    where: { id: original.id },
    data: { estado: "ANULADO", motivoAnulacion: opts.motivo },
  });
  return reversion;
}

/** Saldo neto (debe - haber) de una cuenta hasta una fecha, sobre asientos posted (no borradores). */
export async function saldoCuenta(tx: Tx, idCuenta: number, hasta?: Date) {
  const where: any = { idCuenta, asiento: { estado: { not: "BORRADOR" } } };
  if (hasta) where.asiento.fechaAsiento = { lte: hasta };
  const agg = await tx.detalleAsiento.aggregate({ where, _sum: { debe: true, haber: true } });
  return { debe: num(agg._sum.debe), haber: num(agg._sum.haber), neto: r2(num(agg._sum.debe) - num(agg._sum.haber)) };
}

/** Asientos que afectan resultados (ingresos, costos y gastos) posted. */
export async function movimientosResultados(tx: Tx, desde?: Date, hasta?: Date) {
  const where: any = {
    asiento: { estado: { not: "BORRADOR" } },
    cuenta: { tipoCuenta: { in: ["INGRESO", "GASTO", "COSTO"] } },
  };
  if (desde || hasta) {
    where.asiento.fechaAsiento = {};
    if (desde) where.asiento.fechaAsiento.gte = desde;
    if (hasta) where.asiento.fechaAsiento.lte = hasta;
  }
  return tx.detalleAsiento.findMany({ where, include: { cuenta: true, asiento: true } });
}
