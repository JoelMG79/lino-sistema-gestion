import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { asyncHandler, ErrorNegocio, num, r2, rangoFechas } from "../lib/utils.js";
import { authRequired, requireAdmin } from "../middleware/auth.js";
import { registrarBitacora } from "../services/bitacora.js";
import { crearAsiento, validarLineas, reversarAsiento, periodoDeFecha, naturalezaDe } from "../services/contabilidad.js";
import { libroDiario, libroMayor, balanceComprobacion, estadosFinancieros, dashboardContable } from "../services/reportesContables.js";

export const contabilidadRouter = Router();
contabilidadRouter.use(authRequired, requireAdmin); // regla 20: contabilidad protegida

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const TIPOS = ["ACTIVO", "PASIVO", "PATRIMONIO", "INGRESO", "GASTO", "COSTO"] as const;

// ---------------- PLAN DE CUENTAS ----------------
contabilidadRouter.get("/contabilidad/plan", asyncHandler(async (_req, res) => {
  res.json(await prisma.planCuenta.findMany({ orderBy: { codigoCuenta: "asc" } }));
}));
contabilidadRouter.post("/contabilidad/plan", asyncHandler(async (req, res) => {
  const d = z.object({ codigoCuenta: z.string().min(1), nombreCuenta: z.string().min(2), tipoCuenta: z.enum(TIPOS), idCuentaPadre: z.number().int().nullable().optional(), aceptaMovimiento: z.boolean() }).parse(req.body);
  let nivel = 1;
  if (d.idCuentaPadre) { const padre = await prisma.planCuenta.findUnique({ where: { id: d.idCuentaPadre } }); if (!padre) throw new ErrorNegocio("La cuenta padre no existe."); nivel = padre.nivel + 1; }
  const cuenta = await prisma.planCuenta.create({ data: { codigoCuenta: d.codigoCuenta, nombreCuenta: d.nombreCuenta, tipoCuenta: d.tipoCuenta, naturaleza: naturalezaDe(d.tipoCuenta), nivel, idCuentaPadre: d.idCuentaPadre ?? null, aceptaMovimiento: d.aceptaMovimiento } });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "CREAR_CUENTA", modulo: "Contabilidad", entidad: "PlanCuenta", idEntidad: cuenta.id, descripcion: `Cuenta ${cuenta.codigoCuenta} ${cuenta.nombreCuenta} creada.` });
  res.status(201).json(cuenta);
}));
contabilidadRouter.put("/contabilidad/plan/:id", asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const d = z.object({ nombreCuenta: z.string().min(2).optional(), tipoCuenta: z.enum(TIPOS).optional(), idCuentaPadre: z.number().int().nullable().optional(), aceptaMovimiento: z.boolean().optional() }).parse(req.body);
  if (d.idCuentaPadre === id) throw new ErrorNegocio("Una cuenta no puede ser su propia padre.");
  const actual = await prisma.planCuenta.findUnique({ where: { id } });
  if (!actual) throw new ErrorNegocio("Cuenta no encontrada.", 404);
  const patch: any = { ...d };
  if (d.tipoCuenta) patch.naturaleza = naturalezaDe(d.tipoCuenta);
  if (d.idCuentaPadre !== undefined) { const padre = d.idCuentaPadre ? await prisma.planCuenta.findUnique({ where: { id: d.idCuentaPadre } }) : null; patch.nivel = padre ? padre.nivel + 1 : 1; }
  res.json(await prisma.planCuenta.update({ where: { id }, data: patch }));
}));
contabilidadRouter.delete("/contabilidad/plan/:id", asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [mov, hijas] = await Promise.all([prisma.detalleAsiento.count({ where: { idCuenta: id } }), prisma.planCuenta.count({ where: { idCuentaPadre: id } })]);
  if (mov > 0) throw new ErrorNegocio(`No se puede eliminar: la cuenta tiene ${mov} movimiento(s) contable(s).`);
  if (hijas > 0) throw new ErrorNegocio(`No se puede eliminar: la cuenta tiene ${hijas} subcuenta(s).`);
  await prisma.planCuenta.delete({ where: { id } });
  res.json({ ok: true });
}));

// ---------------- PERIODOS ----------------
contabilidadRouter.get("/contabilidad/periodos", asyncHandler(async (_req, res) => {
  const periodos = await prisma.periodoContable.findMany({ include: { _count: { select: { asientos: true } } }, orderBy: [{ anio: "desc" }, { mes: "desc" }] });
  const out = await Promise.all(periodos.map(async (p) => {
    const agg = await prisma.detalleAsiento.aggregate({ where: { asiento: { idPeriodo: p.id, estado: { not: "BORRADOR" } } }, _sum: { debe: true } });
    return { ...p, cantidadAsientos: p._count.asientos, totalMovimientos: num(agg._sum.debe) };
  }));
  res.json(out);
}));
contabilidadRouter.post("/contabilidad/periodos", asyncHandler(async (req, res) => {
  const { anio, mes } = z.object({ anio: z.number().int().min(2000).max(2100), mes: z.number().int().min(1).max(12) }).parse(req.body);
  const existe = await prisma.periodoContable.findUnique({ where: { anio_mes: { anio, mes } } });
  if (existe) throw new ErrorNegocio(`El periodo ${MESES[mes - 1]} ${anio} ya existe.`);
  const p = await prisma.periodoContable.create({ data: { anio, mes, nombrePeriodo: `${MESES[mes - 1]} ${anio}`, fechaInicio: new Date(anio, mes - 1, 1), fechaFin: new Date(anio, mes, 0, 23, 59, 59, 999), estado: "ABIERTO" } });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "CREAR_PERIODO", modulo: "Contabilidad", entidad: "PeriodoContable", idEntidad: p.id, descripcion: `Periodo ${p.nombrePeriodo} creado.` });
  res.status(201).json(p);
}));
contabilidadRouter.post("/contabilidad/periodos/:id/cerrar", asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const p = await prisma.periodoContable.findUnique({ where: { id }, include: { asientos: { include: { detalles: true } } } });
  if (!p) throw new ErrorNegocio("Periodo no encontrado.", 404);
  if (p.estado === "CERRADO") throw new ErrorNegocio("El periodo ya está cerrado.");
  if (p.asientos.some((a) => a.estado === "BORRADOR")) throw new ErrorNegocio("No se puede cerrar: existen asientos en borrador. Confírmelos o elimínelos antes del cierre.");
  for (const a of p.asientos) {
    if (a.estado !== "CONFIRMADO") continue;
    const debe = r2(a.detalles.reduce((s, d) => s + num(d.debe), 0));
    const haber = r2(a.detalles.reduce((s, d) => s + num(d.haber), 0));
    if (Math.abs(debe - haber) > 0.009) throw new ErrorNegocio(`El asiento N° ${a.numeroAsiento} no está cuadrado. No se puede cerrar el periodo.`);
  }
  const cerrado = await prisma.periodoContable.update({ where: { id }, data: { estado: "CERRADO", cerradoEn: new Date() } });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "CERRAR_PERIODO", modulo: "Contabilidad", entidad: "PeriodoContable", idEntidad: id, descripcion: `Periodo ${p.nombrePeriodo} cerrado (${p.asientos.length} asientos).` });
  res.json(cerrado);
}));
contabilidadRouter.post("/contabilidad/periodos/:id/abrir", asyncHandler(async (req, res) => {
  res.json(await prisma.periodoContable.update({ where: { id: Number(req.params.id) }, data: { estado: "ABIERTO", cerradoEn: null } }));
}));

// ---------------- ASIENTOS ----------------
const lineaSchema = z.object({ idCuenta: z.number().int(), glosaLinea: z.string().optional(), debe: z.number().min(0), haber: z.number().min(0) });

contabilidadRouter.get("/contabilidad/asientos", asyncHandler(async (req, res) => {
  const { periodo, tipo, estado, q } = req.query as Record<string, string>;
  const { desde, hasta } = rangoFechas(req);
  const where: any = {};
  if (periodo) where.idPeriodo = Number(periodo);
  if (tipo) where.tipoAsiento = tipo;
  if (estado) where.estado = estado;
  if (q) where.numeroAsiento = Number(q) || undefined;
  if (desde || hasta) where.fechaAsiento = { ...(desde ? { gte: desde } : {}), ...(hasta ? { lte: hasta } : {}) };
  res.json(await prisma.asientoContable.findMany({ where, include: { detalles: { include: { cuenta: true } }, periodo: true, usuario: true }, orderBy: [{ fechaAsiento: "desc" }, { numeroAsiento: "desc" }], take: 300 }));
}));
contabilidadRouter.get("/contabilidad/asientos/:id", asyncHandler(async (req, res) => {
  const a = await prisma.asientoContable.findUnique({ where: { id: Number(req.params.id) }, include: { detalles: { include: { cuenta: true } }, periodo: true, usuario: true, venta: true, compra: true, asientoOrigen: true, reversiones: true } });
  if (!a) throw new ErrorNegocio("Asiento no encontrado.", 404);
  res.json(a);
}));
contabilidadRouter.post("/contabilidad/asientos", asyncHandler(async (req, res) => {
  const d = z.object({ fechaAsiento: z.string(), glosaGeneral: z.string().min(3), estado: z.enum(["BORRADOR", "CONFIRMADO"]).optional(), detalles: z.array(lineaSchema).min(1) }).parse(req.body);
  const asiento = await prisma.$transaction((tx) => crearAsiento(tx, {
    fecha: new Date(d.fechaAsiento + "T12:00:00"), tipoAsiento: "MANUAL", glosaGeneral: d.glosaGeneral, idUsuario: req.usuario!.id,
    estado: d.estado ?? "BORRADOR", lineas: d.detalles,
  }));
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "CREAR_ASIENTO", modulo: "Contabilidad", entidad: "AsientoContable", idEntidad: asiento.id, descripcion: `Asiento manual N° ${asiento.numeroAsiento} (${asiento.estado}).` });
  res.status(201).json(asiento);
}));
contabilidadRouter.put("/contabilidad/asientos/:id", asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const actual = await prisma.asientoContable.findUnique({ where: { id } });
  if (!actual) throw new ErrorNegocio("Asiento no encontrado.", 404);
  if (actual.estado !== "BORRADOR") throw new ErrorNegocio("Solo se pueden modificar asientos en estado borrador. Los confirmados conservan su trazabilidad.");
  const d = z.object({ fechaAsiento: z.string().optional(), glosaGeneral: z.string().min(3).optional(), detalles: z.array(lineaSchema).min(1).optional() }).parse(req.body);
  const fecha = d.fechaAsiento ? new Date(d.fechaAsiento + "T12:00:00") : actual.fechaAsiento;
  const asiento = await prisma.$transaction(async (tx) => {
    const periodo = await periodoDeFecha(tx, fecha);
    let lineas = actual.detalles;
    if (d.detalles) { const v = await validarLineas(tx, d.detalles, false); await tx.detalleAsiento.deleteMany({ where: { idAsiento: id } }); await tx.detalleAsiento.createMany({ data: v.lineas.map((l) => ({ ...l, idAsiento: id })) }); }
    return tx.asientoContable.update({ where: { id }, data: { fechaAsiento: fecha, idPeriodo: periodo.id, glosaGeneral: d.glosaGeneral ?? actual.glosaGeneral }, include: { detalles: { include: { cuenta: true } }, periodo: true } });
  });
  res.json(asiento);
}));
contabilidadRouter.post("/contabilidad/asientos/:id/confirmar", asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const asiento = await prisma.$transaction(async (tx) => {
    const a = await tx.asientoContable.findUnique({ where: { id }, include: { detalles: true } });
    if (!a) throw new ErrorNegocio("Asiento no encontrado.", 404);
    if (a.estado !== "BORRADOR") throw new ErrorNegocio("Solo se pueden confirmar asientos en borrador.");
    await validarLineas(tx, a.detalles.map((d) => ({ idCuenta: d.idCuenta, glosaLinea: d.glosaLinea, debe: num(d.debe), haber: num(d.haber) })), true);
    await periodoDeFecha(tx, a.fechaAsiento);
    return tx.asientoContable.update({ where: { id }, data: { estado: "CONFIRMADO" }, include: { detalles: { include: { cuenta: true } }, periodo: true } });
  });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "CONFIRMAR_ASIENTO", modulo: "Contabilidad", entidad: "AsientoContable", idEntidad: id, descripcion: `Asiento N° ${asiento.numeroAsiento} confirmado.` });
  res.json(asiento);
}));
contabilidadRouter.post("/contabilidad/asientos/:id/anular", asyncHandler(async (req, res) => {
  const { motivo } = z.object({ motivo: z.string().min(3) }).parse(req.body);
  const reversion = await prisma.$transaction((tx) => reversarAsiento(tx, Number(req.params.id), { tipo: "REVERSION_MANUAL", motivo, idUsuario: req.usuario!.id }));
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "ANULAR_ASIENTO", modulo: "Contabilidad", entidad: "AsientoContable", idEntidad: Number(req.params.id), descripcion: `Asiento anulado mediante reversión N° ${reversion.numeroAsiento}. Motivo: ${motivo}` });
  res.json(reversion);
}));

// ---------------- LIBROS Y ESTADOS ----------------
contabilidadRouter.get("/contabilidad/diario", asyncHandler(async (req, res) => {
  const { periodo, q } = req.query as Record<string, string>;
  const { desde, hasta } = rangoFechas(req);
  res.json(await libroDiario(prisma, { desde, hasta, idPeriodo: periodo ? Number(periodo) : undefined, q }));
}));
contabilidadRouter.get("/contabilidad/mayor", asyncHandler(async (req, res) => {
  const { idCuenta, periodo } = req.query as Record<string, string>;
  if (!idCuenta) throw new ErrorNegocio("Debe seleccionar una cuenta contable.");
  const { desde, hasta } = rangoFechas(req);
  res.json(await libroMayor(prisma, { idCuenta: Number(idCuenta), desde, hasta, idPeriodo: periodo ? Number(periodo) : undefined }));
}));
contabilidadRouter.get("/contabilidad/balance", asyncHandler(async (req, res) => {
  const periodo = String(req.query.periodo ?? "");
  if (!periodo) throw new ErrorNegocio("Debe seleccionar un periodo.");
  res.json(await balanceComprobacion(prisma, Number(periodo)));
}));
contabilidadRouter.get("/contabilidad/estados", asyncHandler(async (req, res) => {
  const periodo = String(req.query.periodo ?? "");
  if (!periodo) throw new ErrorNegocio("Debe seleccionar un periodo.");
  res.json(await estadosFinancieros(prisma, Number(periodo)));
}));
contabilidadRouter.get("/contabilidad/dashboard", asyncHandler(async (_req, res) => {
  res.json(await dashboardContable(prisma));
}));
