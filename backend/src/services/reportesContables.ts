import { Tx } from "../lib/prisma.js";
import { ErrorNegocio, num, r2 } from "../lib/utils.js";

const POSTED = { estado: { not: "BORRADOR" } };

async function detallesPosted(tx: Tx, filtroAsiento: any = {}, filtroCuenta: any = {}) {
  return tx.detalleAsiento.findMany({
    where: { asiento: { ...POSTED, ...filtroAsiento }, cuenta: filtroCuenta },
    include: { cuenta: true, asiento: { include: { periodo: true } } },
    orderBy: [{ asiento: { fechaAsiento: "asc" } }, { asiento: { numeroAsiento: "asc" } }, { id: "asc" }],
  });
}

export async function libroDiario(tx: Tx, f: { desde?: Date; hasta?: Date; idPeriodo?: number; q?: string }) {
  const where: any = { ...POSTED };
  if (f.idPeriodo) where.idPeriodo = f.idPeriodo;
  if (f.desde || f.hasta) where.fechaAsiento = { ...(f.desde ? { gte: f.desde } : {}), ...(f.hasta ? { lte: f.hasta } : {}) };
  if (f.q) where.numeroAsiento = Number(f.q) || undefined;
  const asientos = await tx.asientoContable.findMany({
    where, include: { detalles: { include: { cuenta: true } }, periodo: true, usuario: true },
    orderBy: [{ fechaAsiento: "asc" }, { numeroAsiento: "asc" }],
  });
  const filas: any[] = [];
  let totalDebe = 0, totalHaber = 0;
  for (const a of asientos) {
    for (const d of a.detalles) {
      filas.push({
        fecha: a.fechaAsiento.toISOString().slice(0, 10), numero: a.numeroAsiento, codigo: d.cuenta.codigoCuenta,
        cuenta: d.cuenta.nombreCuenta, glosa: d.glosaLinea || a.glosaGeneral, debe: num(d.debe), haber: num(d.haber),
        estado: a.estado, tipo: a.tipoAsiento, idAsiento: a.id,
      });
      totalDebe = r2(totalDebe + num(d.debe)); totalHaber = r2(totalHaber + num(d.haber));
    }
  }
  return { filas, totales: { debe: totalDebe, haber: totalHaber, cuadrado: Math.abs(totalDebe - totalHaber) < 0.01 }, asientos };
}

export async function libroMayor(tx: Tx, f: { idCuenta: number; desde?: Date; hasta?: Date; idPeriodo?: number }) {
  const cuenta = await tx.planCuenta.findUnique({ where: { id: f.idCuenta } });
  if (!cuenta) throw new ErrorNegocio("La cuenta contable no existe.");
  const fa: any = {};
  if (f.idPeriodo) fa.idPeriodo = f.idPeriodo;
  if (f.desde || f.hasta) fa.fechaAsiento = { ...(f.desde ? { gte: f.desde } : {}), ...(f.hasta ? { lte: f.hasta } : {}) };
  const detalles = await detallesPosted(tx, fa, { id: f.idCuenta });
  const signo = cuenta.naturaleza === "DEUDORA" ? 1 : -1;
  let saldo = 0, totalDebe = 0, totalHaber = 0;
  const movimientos = detalles.map((d) => {
    const debe = num(d.debe), haber = num(d.haber);
    saldo = r2(saldo + signo * (debe - haber));
    totalDebe = r2(totalDebe + debe); totalHaber = r2(totalHaber + haber);
    return { fecha: d.asiento.fechaAsiento.toISOString().slice(0, 10), numero: d.asiento.numeroAsiento, glosa: d.glosaLinea || d.asiento.glosaGeneral, debe, haber, saldo, estado: d.asiento.estado, idAsiento: d.asiento.id };
  });
  return { cuenta, movimientos, totales: { debe: totalDebe, haber: totalHaber, saldo } };
}

export async function balanceComprobacion(tx: Tx, idPeriodo: number) {
  const periodo = await tx.periodoContable.findUnique({ where: { id: idPeriodo } });
  if (!periodo) throw new ErrorNegocio("El periodo contable no existe.");
  const cuentas = await tx.planCuenta.findMany({ where: { aceptaMovimiento: true }, orderBy: { codigoCuenta: "asc" } });
  const filas: any[] = [];
  let tSaldoIniDeu = 0, tSaldoIniAcr = 0, tDebe = 0, tHaber = 0, tFinDeu = 0, tFinAcr = 0;
  for (const c of cuentas) {
    const ini = await tx.detalleAsiento.aggregate({ where: { idCuenta: c.id, asiento: { ...POSTED, fechaAsiento: { lt: periodo.fechaInicio } } }, _sum: { debe: true, haber: true } });
    const mov = await tx.detalleAsiento.aggregate({ where: { idCuenta: c.id, asiento: { ...POSTED, idPeriodo } }, _sum: { debe: true, haber: true } });
    const netoIni = r2(num(ini._sum.debe) - num(ini._sum.haber));
    const debe = num(mov._sum.debe), haber = num(mov._sum.haber);
    if (debe === 0 && haber === 0 && netoIni === 0) continue;
    const netoFin = r2(netoIni + debe - haber);
    const f = {
      codigo: c.codigoCuenta, cuenta: c.nombreCuenta,
      saldoInicialDeudor: netoIni > 0 ? netoIni : 0, saldoInicialAcreedor: netoIni < 0 ? -netoIni : 0,
      movimientoDebe: debe, movimientoHaber: haber,
      saldoFinalDeudor: netoFin > 0 ? netoFin : 0, saldoFinalAcreedor: netoFin < 0 ? -netoFin : 0,
    };
    filas.push(f);
    tSaldoIniDeu = r2(tSaldoIniDeu + f.saldoInicialDeudor); tSaldoIniAcr = r2(tSaldoIniAcr + f.saldoInicialAcreedor);
    tDebe = r2(tDebe + debe); tHaber = r2(tHaber + haber);
    tFinDeu = r2(tFinDeu + f.saldoFinalDeudor); tFinAcr = r2(tFinAcr + f.saldoFinalAcreedor);
  }
  return {
    periodo, filas,
    totales: { saldoInicialDeudor: tSaldoIniDeu, saldoInicialAcreedor: tSaldoIniAcr, movimientoDebe: tDebe, movimientoHaber: tHaber, saldoFinalDeudor: tFinDeu, saldoFinalAcreedor: tFinAcr },
    cuadreMovimientos: Math.abs(tDebe - tHaber) < 0.01,
    cuadreSaldos: Math.abs(tFinDeu - tFinAcr) < 0.01,
  };
}

function agruparPorTipo(detalles: any[]) {
  const m: Record<string, number> = {};
  for (const d of detalles) {
    const t = d.cuenta.tipoCuenta;
    m[t] = r2((m[t] ?? 0) + num(d.debe) - num(d.haber));
  }
  return m;
}

export async function estadosFinancieros(tx: Tx, idPeriodo: number) {
  const periodo = await tx.periodoContable.findUnique({ where: { id: idPeriodo } });
  if (!periodo) throw new ErrorNegocio("El periodo contable no existe.");

  const hasta = await detallesPosted(tx, { fechaAsiento: { lte: periodo.fechaFin } });
  const neto = agruparPorTipo(hasta);
  const activos = neto["ACTIVO"] ?? 0;
  const pasivos = r2(-(neto["PASIVO"] ?? 0));
  const patrimonio = r2(-(neto["PATRIMONIO"] ?? 0));
  const ingresos = r2(-(neto["INGRESO"] ?? 0));
  const costos = neto["COSTO"] ?? 0;
  const gastos = neto["GASTO"] ?? 0;
  const resultado = r2(ingresos - costos - gastos);

  const detalleCuentas = (tipo: string, signo: number) =>
    hasta.filter((d) => d.cuenta.tipoCuenta === tipo)
      .reduce((acc: any[], d) => {
        const e = acc.find((x) => x.codigo === d.cuenta.codigoCuenta);
        const v = signo * (num(d.debe) - num(d.haber));
        if (e) e.saldo = r2(e.saldo + v); else acc.push({ codigo: d.cuenta.codigoCuenta, cuenta: d.cuenta.nombreCuenta, saldo: v });
        return acc;
      }, []).filter((x) => Math.abs(x.saldo) > 0.004).sort((a, b) => a.codigo.localeCompare(b.codigo));

  const enPeriodo = await detallesPosted(tx, { idPeriodo });
  const np = agruparPorTipo(enPeriodo);
  const ingP = r2(-(np["INGRESO"] ?? 0)), cosP = np["COSTO"] ?? 0, gasP = np["GASTO"] ?? 0;
  const detalleIng = detalleCuentasPeriodo(enPeriodo, "INGRESO", -1);
  const detalleCos = detalleCuentasPeriodo(enPeriodo, "COSTO", 1);
  const detalleGas = detalleCuentasPeriodo(enPeriodo, "GASTO", 1);

  return {
    periodo,
    balanceGeneral: {
      activos: detalleCuentas("ACTIVO", 1), pasivos: detalleCuentas("PASIVO", -1), patrimonio: detalleCuentas("PATRIMONIO", -1),
      totalActivos: activos, totalPasivos: pasivos, totalPatrimonio: patrimonio, resultadoEjercicio: resultado,
      totalPatrimonioYResultado: r2(patrimonio + resultado),
      ecuacionOk: Math.abs(activos - (pasivos + patrimonio + resultado)) < 0.01,
    },
    estadoResultados: {
      ingresos: detalleIng, costos: detalleCos, gastos: detalleGas,
      totalIngresos: ingP, totalCostoVentas: cosP, utilidadBruta: r2(ingP - cosP),
      totalGastosOperativos: gasP, resultadoEjercicio: r2(ingP - cosP - gasP),
    },
  };
}

function detalleCuentasPeriodo(detalles: any[], tipo: string, signo: number) {
  return detalles.filter((d) => d.cuenta.tipoCuenta === tipo)
    .reduce((acc: any[], d) => {
      const e = acc.find((x) => x.codigo === d.cuenta.codigoCuenta);
      const v = r2(signo * (num(d.debe) - num(d.haber)));
      if (e) e.saldo = r2(e.saldo + v); else acc.push({ codigo: d.cuenta.codigoCuenta, cuenta: d.cuenta.nombreCuenta, saldo: v });
      return acc;
    }, []).filter((x) => Math.abs(x.saldo) > 0.004).sort((a, b) => a.codigo.localeCompare(b.codigo));
}

export async function dashboardContable(tx: Tx) {
  const todos = await detallesPosted(tx);
  const neto = agruparPorTipo(todos);
  const activos = neto["ACTIVO"] ?? 0;
  const pasivos = r2(-(neto["PASIVO"] ?? 0));
  const patrimonio = r2(-(neto["PATRIMONIO"] ?? 0));
  const ingresos = r2(-(neto["INGRESO"] ?? 0));
  const gastos = r2((neto["GASTO"] ?? 0) + (neto["COSTO"] ?? 0));
  const resultado = r2(ingresos - gastos);

  const asientosRegistrados = await tx.asientoContable.count({ where: POSTED });
  const asientosPendientes = await tx.asientoContable.count({ where: { estado: "BORRADOR" } });
  const periodoActivo = await tx.periodoContable.findFirst({ where: { estado: "ABIERTO" }, orderBy: { fechaInicio: "desc" } });

  // Evolución mensual (últimos 6 meses)
  const meses: { mes: string; ingresos: number; egresos: number }[] = [];
  const hoy = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    const fin = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
    const dd = await detallesPosted(tx, { fechaAsiento: { gte: d, lte: fin } });
    const n = agruparPorTipo(dd);
    meses.push({ mes: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, ingresos: r2(-(n["INGRESO"] ?? 0)), egresos: r2((n["GASTO"] ?? 0) + (n["COSTO"] ?? 0)) });
  }

  const ultimosAsientos = await tx.asientoContable.findMany({
    where: POSTED, include: { detalles: true, usuario: true, periodo: true }, orderBy: [{ fechaAsiento: "desc" }, { numeroAsiento: "desc" }], take: 8,
  });
  const ultimos = ultimosAsientos.map((a) => ({
    id: a.id, numero: a.numeroAsiento, fecha: a.fechaAsiento.toISOString().slice(0, 10), glosa: a.glosaGeneral,
    tipo: a.tipoAsiento, estado: a.estado, usuario: a.usuario.nombre,
    debe: r2(a.detalles.reduce((s, d) => s + num(d.debe), 0)), haber: r2(a.detalles.reduce((s, d) => s + num(d.haber), 0)),
  }));

  const comportamiento = Object.entries(
    todos.reduce((acc: Record<string, number>, d) => { const k = `${d.cuenta.codigoCuenta} ${d.cuenta.nombreCuenta}`; acc[k] = r2((acc[k] ?? 0) + num(d.debe) + num(d.haber)); return acc; }, {})
  ).map(([cuenta, monto]) => ({ cuenta, monto })).sort((a, b) => b.monto - a.monto).slice(0, 8);

  return {
    tarjetas: { ingresos, gastos, activos, pasivos, patrimonio, resultado, asientosRegistrados, asientosPendientes, periodoActivo: periodoActivo?.nombrePeriodo ?? "—" },
    evolucionMensual: meses,
    distribucion: [{ nombre: "Activos", valor: activos }, { nombre: "Pasivos", valor: pasivos }, { nombre: "Patrimonio", valor: r2(patrimonio + resultado) }],
    comportamiento, ultimosAsientos: ultimos,
  };
}
