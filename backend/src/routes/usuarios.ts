import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { asyncHandler, ErrorNegocio } from "../lib/utils.js";
import { authRequired, requireAdmin } from "../middleware/auth.js";
import { registrarBitacora } from "../services/bitacora.js";

export const usuariosRouter = Router();
usuariosRouter.use(authRequired, requireAdmin);

const publico = { id: true, nombre: true, correo: true, rol: true, activo: true, creadoEn: true };

usuariosRouter.get("/", asyncHandler(async (req, res) => {
  const q = String(req.query.q ?? "");
  const usuarios = await prisma.usuario.findMany({
    where: q ? { OR: [{ nombre: { contains: q } }, { correo: { contains: q } }] } : {},
    select: publico, orderBy: { nombre: "asc" },
  });
  res.json(usuarios);
}));

usuariosRouter.post("/", asyncHandler(async (req, res) => {
  const data = z.object({
    nombre: z.string().min(2), correo: z.string().email(),
    contrasena: z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
    rol: z.enum(["ADMINISTRADOR", "VENDEDOR"]),
  }).parse(req.body);
  const usuario = await prisma.usuario.create({
    data: { nombre: data.nombre, correo: data.correo, contrasena: await bcrypt.hash(data.contrasena, 10), rol: data.rol },
    select: publico,
  });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "CREAR_USUARIO", modulo: "Usuarios", entidad: "Usuario", idEntidad: usuario.id, descripcion: `Usuario ${usuario.nombre} (${usuario.rol}) creado.` });
  res.status(201).json(usuario);
}));

usuariosRouter.put("/:id", asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const data = z.object({
    nombre: z.string().min(2).optional(), correo: z.string().email().optional(),
    contrasena: z.string().min(6).optional(), rol: z.enum(["ADMINISTRADOR", "VENDEDOR"]).optional(), activo: z.boolean().optional(),
  }).parse(req.body);
  if (id === req.usuario!.id && data.activo === false) throw new ErrorNegocio("No puede dar de baja su propio usuario.");
  const patch: any = { ...data };
  if (data.contrasena) patch.contrasena = await bcrypt.hash(data.contrasena, 10);
  const usuario = await prisma.usuario.update({ where: { id }, data: patch, select: publico });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "MODIFICAR_USUARIO", modulo: "Usuarios", entidad: "Usuario", idEntidad: id, descripcion: `Usuario ${usuario.nombre} modificado.` });
  res.json(usuario);
}));

usuariosRouter.delete("/:id", asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.usuario!.id) throw new ErrorNegocio("No puede dar de baja su propio usuario.");
  const usuario = await prisma.usuario.update({ where: { id }, data: { activo: false }, select: publico });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "BAJA_USUARIO", modulo: "Usuarios", entidad: "Usuario", idEntidad: id, descripcion: `Usuario ${usuario.nombre} dado de baja.` });
  res.json(usuario);
}));
