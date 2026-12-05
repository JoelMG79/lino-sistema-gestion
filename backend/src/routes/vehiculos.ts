import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { asyncHandler, ErrorNegocio } from "../lib/utils.js";
import { authRequired, requireAdmin } from "../middleware/auth.js";
import { registrarBitacora } from "../services/bitacora.js";

export const vehiculosRouter = Router();
vehiculosRouter.use(authRequired);

const vehiculoSchema = z.object({
  placa: z.string().min(3), marca: z.string().optional(), modelo: z.string().optional(),
  anio: z.number().int().min(1950).max(2100), tipoMotor: z.string().optional(),
  kilometrajeActual: z.number().int().min(0), idCliente: z.number().int(),
});

vehiculosRouter.get("/vehiculos", asyncHandler(async (req, res) => {
  const { q, cliente } = req.query as Record<string, string>;
  const where: any = {};
  if (q) where.OR = [{ placa: { contains: q } }, { marca: { contains: q } }, { modelo: { contains: q } }];
  if (cliente) where.idCliente = Number(cliente);
  res.json(await prisma.vehiculo.findMany({ where, include: { cliente: true, _count: { select: { aplicaciones: true } } }, orderBy: { placa: "asc" } }));
}));
vehiculosRouter.get("/vehiculos/:id", asyncHandler(async (req, res) => {
  const v = await prisma.vehiculo.findUnique({ where: { id: Number(req.params.id) }, include: { cliente: true, aplicaciones: { include: { detalleVenta: { include: { producto: true, venta: true } } }, orderBy: { fecha: "desc" } } } });
  if (!v) throw new ErrorNegocio("Vehículo no encontrado.", 404);
  res.json(v);
}));
vehiculosRouter.post("/vehiculos", asyncHandler(async (req, res) => {
  const d = vehiculoSchema.parse(req.body);
  const cliente = await prisma.cliente.findUnique({ where: { id: d.idCliente } });
  if (!cliente) throw new ErrorNegocio("Debe seleccionar un cliente registrado.");
  const v = await prisma.vehiculo.create({ data: { placa: d.placa.toUpperCase(), marca: d.marca ?? "", modelo: d.modelo ?? "", anio: d.anio, tipoMotor: d.tipoMotor ?? "", kilometrajeActual: d.kilometrajeActual, idCliente: d.idCliente } });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "CREAR_VEHICULO", modulo: "Vehículos", entidad: "Vehiculo", idEntidad: v.id, descripcion: `Vehículo ${v.placa} registrado.` });
  res.status(201).json(v);
}));
vehiculosRouter.put("/vehiculos/:id", asyncHandler(async (req, res) => {
  const d = vehiculoSchema.parse(req.body);
  res.json(await prisma.vehiculo.update({ where: { id: Number(req.params.id) }, data: { placa: d.placa.toUpperCase(), marca: d.marca ?? "", modelo: d.modelo ?? "", anio: d.anio, tipoMotor: d.tipoMotor ?? "", kilometrajeActual: d.kilometrajeActual, idCliente: d.idCliente } }));
}));
vehiculosRouter.delete("/vehiculos/:id", requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const n = await prisma.aplicacionProducto.count({ where: { idVehiculo: id } });
  if (n > 0) throw new ErrorNegocio(`No se puede eliminar: el vehículo tiene ${n} aplicación(es) de productos registradas.`);
  await prisma.vehiculo.delete({ where: { id } });
  res.json({ ok: true });
}));

// ---------------- APLICACIONES DE PRODUCTOS ----------------
vehiculosRouter.get("/aplicaciones", asyncHandler(async (req, res) => {
  const { vehiculo } = req.query as Record<string, string>;
  const where: any = {};
  if (vehiculo) where.idVehiculo = Number(vehiculo);
  res.json(await prisma.aplicacionProducto.findMany({ where, include: { vehiculo: { include: { cliente: true } }, detalleVenta: { include: { producto: true, venta: true } } }, orderBy: { fecha: "desc" }, take: 300 }));
}));
vehiculosRouter.post("/aplicaciones", asyncHandler(async (req, res) => {
  const d = z.object({
    idVehiculo: z.number().int(), idDetalleVenta: z.number().int(), fecha: z.string().optional(),
    kilometraje: z.number().int().min(0), cantidadUtilizada: z.number().positive(), observaciones: z.string().optional(),
  }).parse(req.body);
  const vehiculo = await prisma.vehiculo.findUnique({ where: { id: d.idVehiculo } });
  if (!vehiculo) throw new ErrorNegocio("El vehículo no existe.");
  const detalle = await prisma.detalleVenta.findUnique({ where: { id: d.idDetalleVenta }, include: { producto: true, venta: true } });
  if (!detalle) throw new ErrorNegocio("El detalle de venta seleccionado no existe.");
  if (detalle.venta.estado !== "CONFIRMADA") throw new ErrorNegocio("Solo se pueden asociar aplicaciones a ventas confirmadas.");
  const aplicacion = await prisma.$transaction(async (tx) => {
    const a = await tx.aplicacionProducto.create({
      data: { idVehiculo: d.idVehiculo, idDetalleVenta: d.idDetalleVenta, fecha: d.fecha ? new Date(d.fecha + "T12:00:00") : new Date(), kilometraje: d.kilometraje, cantidadUtilizada: d.cantidadUtilizada, observaciones: d.observaciones ?? "" },
    });
    if (d.kilometraje > vehiculo.kilometrajeActual) await tx.vehiculo.update({ where: { id: d.idVehiculo }, data: { kilometrajeActual: d.kilometraje } });
    return a;
  });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "REGISTRAR_APLICACION", modulo: "Aplicaciones", entidad: "AplicacionProducto", idEntidad: aplicacion.id, descripcion: `${detalle.producto.nombre} aplicado al vehículo ${vehiculo.placa} (${d.kilometraje} km).` });
  res.status(201).json(aplicacion);
}));
