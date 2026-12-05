import { Request, Response, NextFunction } from "express";

/** Error de regla de negocio (se devuelve como 400/409 con mensaje legible). */
export class ErrorNegocio extends Error {
  status: number;
  constructor(mensaje: string, status = 400) {
    super(mensaje);
    this.status = status;
  }
}

/** Redondeo monetario a 2 decimales (Bolivianos). */
export const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const num = (v: any) => (v == null ? 0 : Number(v));

export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) =>
  (req: Request, res: Response, next: NextFunction) =>
    Promise.resolve(fn(req, res, next)).catch(next);

export const horaDe = (d: Date) =>
  `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

export const inicioDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const finDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
export const mismoDia = (a: Date, b: Date) => inicioDia(a).getTime() === inicioDia(b).getTime();

export const claveDia = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function rangoFechas(req: Request): { desde?: Date; hasta?: Date } {
  const out: { desde?: Date; hasta?: Date } = {};
  if (req.query.desde) out.desde = inicioDia(new Date(String(req.query.desde) + "T00:00:00"));
  if (req.query.hasta) out.hasta = finDia(new Date(String(req.query.hasta) + "T00:00:00"));
  return out;
}

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ErrorNegocio) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err?.code === "P2002") {
    return res.status(409).json({ error: "Ya existe un registro con ese valor único (código, correo, placa o comprobante duplicado)." });
  }
  if (err?.code === "P2003") {
    return res.status(409).json({ error: "No se puede completar la operación: existen registros relacionados que lo impiden." });
  }
  if (err?.name === "ZodError") {
    return res.status(400).json({ error: "Datos inválidos: " + err.issues.map((i: any) => `${i.path.join(".")}: ${i.message}`).join("; ") });
  }
  console.error(err);
  res.status(500).json({ error: "Error interno del servidor." });
}
