import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { asyncHandler, ErrorNegocio } from "../lib/utils.js";
import { authRequired, firmarToken } from "../middleware/auth.js";
import { registrarBitacora } from "../services/bitacora.js";

export const authRouter = Router();

authRouter.post("/login", asyncHandler(async (req, res) => {
  const { correo, contrasena } = z.object({ correo: z.string().min(3), contrasena: z.string().min(1) }).parse(req.body);
  const usuario = await prisma.usuario.findUnique({ where: { correo } });
  if (!usuario || !usuario.activo || !(await bcrypt.compare(contrasena, usuario.contrasena))) {
    throw new ErrorNegocio("Credenciales inválidas. Verifique correo y contraseña.", 401);
  }
  const token = firmarToken({ id: usuario.id });
  await registrarBitacora(prisma, { idUsuario: usuario.id, accion: "INICIO_SESION", modulo: "Autenticación", descripcion: `Inicio de sesión de ${usuario.nombre}` });
  res.json({ token, usuario: { id: usuario.id, nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol } });
}));

authRouter.get("/me", authRequired, asyncHandler(async (req, res) => {
  res.json({ usuario: req.usuario });
}));

authRouter.post("/logout", authRequired, asyncHandler(async (req, res) => {
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "CIERRE_SESION", modulo: "Autenticación", descripcion: `Cierre de sesión de ${req.usuario!.nombre}` });
  res.json({ ok: true });
}));
