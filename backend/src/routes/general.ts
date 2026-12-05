import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { asyncHandler, rangoFechas } from "../lib/utils.js";
import { authRequired, requireAdmin } from "../middleware/auth.js";
import { dashboardPrincipal } from "../services/dashboard.js";
import { registrarBitacora } from "../services/bitacora.js";

export const generalRouter = Router();
generalRouter.use(authRequired);

generalRouter.get("/dashboard", asyncHandler(async (_req, res) => res.json(await dashboardPrincipal(prisma))));

generalRouter.get("/bitacora", requireAdmin, asyncHandler(async (req, res) => {
  const { modulo } = req.query as Record<string, string>;
  const { desde, hasta } = rangoFechas(req);
  const where: any = {};
  if (modulo) where.modulo = modulo;
  if (desde || hasta) where.fecha = { ...(desde ? { gte: desde } : {}), ...(hasta ? { lte: hasta } : {}) };
  res.json(await prisma.bitacora.findMany({ where, include: { usuario: true }, orderBy: { fecha: "desc" }, take: 500 }));
}));

generalRouter.get("/configuracion", asyncHandler(async (_req, res) => {
  res.json((await prisma.configuracion.findUnique({ where: { id: 1 } })) ?? (await prisma.configuracion.create({ data: { id: 1 } })));
}));
generalRouter.put("/configuracion", requireAdmin, asyncHandler(async (req, res) => {
  const d = z.object({
    nombreEmpresa: z.string().min(2), direccion: z.string(), telefono: z.string(), nit: z.string(),
    ciudad: z.string(), moneda: z.string(), simboloMoneda: z.string(), diasAlertaVencimiento: z.number().int().min(1),
    mensajeComprobante: z.string(),
  }).parse(req.body);
  const config = await prisma.configuracion.upsert({ where: { id: 1 }, update: d, create: { id: 1, ...d } });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "MODIFICAR_CONFIGURACION", modulo: "Configuración", descripcion: "Configuración de la empresa actualizada." });
  res.json(config);
}));

generalRouter.get("/buscar", asyncHandler(async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  if (q.length < 2) return res.json({ productos: [], clientes: [], proveedores: [], vehiculos: [] });
  const [productos, clientes, proveedores, vehiculos] = await Promise.all([
    prisma.producto.findMany({ where: { activo: true, OR: [{ nombre: { contains: q } }, { codigo: { contains: q } }, { marca: { contains: q } }] }, take: 5 }),
    prisma.cliente.findMany({ where: { activo: true, nombre: { contains: q } }, take: 5 }),
    prisma.proveedor.findMany({ where: { activo: true, OR: [{ nombre: { contains: q } }, { empresa: { contains: q } }] }, take: 5 }),
    prisma.vehiculo.findMany({ where: { OR: [{ placa: { contains: q } }, { marca: { contains: q } }] }, take: 5 }),
  ]);
  res.json({ productos, clientes, proveedores, vehiculos });
}));
