import { Tx } from "../lib/prisma.js";

/** Bitácora: registro de auditoría de operaciones importantes (regla 19). */
export async function registrarBitacora(
  tx: Tx,
  datos: { idUsuario?: number | null; accion: string; modulo: string; descripcion?: string; entidad?: string; idEntidad?: number | null }
) {
  await tx.bitacora.create({
    data: {
      idUsuario: datos.idUsuario ?? null,
      accion: datos.accion,
      modulo: datos.modulo,
      descripcion: datos.descripcion ?? "",
      entidad: datos.entidad ?? "",
      idEntidad: datos.idEntidad ?? null,
    },
  });
}
