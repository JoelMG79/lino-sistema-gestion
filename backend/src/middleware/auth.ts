import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import { ErrorNegocio } from "../lib/utils.js";

const SECRET = process.env.JWT_SECRET || "lino-sistema-integral-2026-secreto";
export const firmarToken = (payload: object) => jwt.sign(payload, SECRET, { expiresIn: "12h" });

declare global {
  namespace Express {
    interface Request {
      usuario?: { id: number; nombre: string; correo: string; rol: string };
    }
  }
}

export async function authRequired(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) throw new ErrorNegocio("No autenticado. Inicie sesión.", 401);
    const data = jwt.verify(header.slice(7), SECRET) as any;
    const usuario = await prisma.usuario.findUnique({ where: { id: data.id } });
    if (!usuario || !usuario.activo) throw new ErrorNegocio("Sesión inválida o usuario dado de baja.", 401);
    req.usuario = { id: usuario.id, nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol };
    next();
  } catch (e: any) {
    if (e instanceof ErrorNegocio) return next(e);
    next(new ErrorNegocio("Sesión expirada o token inválido. Inicie sesión nuevamente.", 401));
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.usuario?.rol !== "ADMINISTRADOR") {
    return next(new ErrorNegocio("Acceso denegado: se requiere rol Administrador para este módulo.", 403));
  }
  next();
}
