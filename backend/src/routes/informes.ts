import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { asyncHandler, inicioDia, finDia } from "../lib/utils.js";
import { authRequired } from "../middleware/auth.js";
import { generarInforme, TIPOS_INFORME } from "../services/informes.js";
import { registrarBitacora } from "../services/bitacora.js";

export const informesRouter = Router();
informesRouter.use(authRequired);

informesRouter.get("/informes/tipos", asyncHandler(async (_req, res) => res.json(TIPOS_INFORME)));

informesRouter.get("/informes", asyncHandler(async (_req, res) => {
  res.json(await prisma.informe.findMany({ include: { usuario: true }, orderBy: { fechaGeneracion: "desc" }, take: 100 }));
}));

informesRouter.post("/informes/generar", asyncHandler(async (req, res) => {
  const { tipo, parametros } = z.object({
    tipo: z.string(),
    parametros: z.object({
      desde: z.string().optional(), hasta: z.string().optional(),
      idProducto: z.number().int().optional(), idCategoria: z.number().int().optional(),
      idProveedor: z.number().int().optional(), idUsuario: z.number().int().optional(),
    }).optional(),
  }).parse(req.body);
  if (!TIPOS_INFORME[tipo]) throw new Error("Tipo de informe no válido.");
  const p = parametros ?? {};
  const filtro = {
    desde: p.desde ? inicioDia(new Date(p.desde + "T00:00:00")) : undefined,
    hasta: p.hasta ? finDia(new Date(p.hasta + "T00:00:00")) : undefined,
    idProducto: p.idProducto, idCategoria: p.idCategoria, idProveedor: p.idProveedor, idUsuario: p.idUsuario,
  };
  const reporte = await generarInforme(prisma, tipo, filtro);
  const informe = await prisma.informe.create({
    data: { tipoInforme: tipo, descripcion: reporte.titulo, parametros: JSON.stringify(p), idUsuario: req.usuario!.id },
  });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "GENERAR_INFORME", modulo: "Informes", entidad: "Informe", idEntidad: informe.id, descripcion: `Informe "${reporte.titulo}" generado (${reporte.filas.length} filas).` });
  res.json({ informe, reporte });
}));
