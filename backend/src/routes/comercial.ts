import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { asyncHandler, ErrorNegocio, rangoFechas } from "../lib/utils.js";
import { authRequired, requireAdmin } from "../middleware/auth.js";
import { registrarBitacora } from "../services/bitacora.js";
import { confirmarCompra, anularCompra } from "../services/compras.js";
import { confirmarVenta, anularVenta } from "../services/ventas.js";
import { cerrarCaja } from "../services/caja.js";

export const comercialRouter = Router();
comercialRouter.use(authRequired);

// ---------------- PROVEEDORES ----------------
comercialRouter.get("/proveedores", asyncHandler(async (req, res) => {
  const q = String(req.query.q ?? "");
  res.json(await prisma.proveedor.findMany({
    where: { activo: true, ...(q ? { OR: [{ nombre: { contains: q } }, { empresa: { contains: q } }] } : {}) },
    include: { _count: { select: { compras: true } } }, orderBy: { nombre: "asc" },
  }));
}));
comercialRouter.get("/proveedores/:id", asyncHandler(async (req, res) => {
  const p = await prisma.proveedor.findUnique({ where: { id: Number(req.params.id) }, include: { compras: { include: { usuario: true }, orderBy: { fecha: "desc" }, take: 50 } } });
  if (!p) throw new ErrorNegocio("Proveedor no encontrado.", 404);
  res.json(p);
}));
const proveedorSchema = z.object({ nombre: z.string().min(2), telefono: z.string().optional(), direccion: z.string().optional(), empresa: z.string().optional() });
comercialRouter.post("/proveedores", requireAdmin, asyncHandler(async (req, res) => {
  const d = proveedorSchema.parse(req.body);
  const p = await prisma.proveedor.create({ data: { nombre: d.nombre, telefono: d.telefono ?? "", direccion: d.direccion ?? "", empresa: d.empresa ?? "" } });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "CREAR_PROVEEDOR", modulo: "Proveedores", entidad: "Proveedor", idEntidad: p.id, descripcion: `Proveedor ${p.nombre} creado.` });
  res.status(201).json(p);
}));
comercialRouter.put("/proveedores/:id", requireAdmin, asyncHandler(async (req, res) => {
  const d = proveedorSchema.parse(req.body);
  res.json(await prisma.proveedor.update({ where: { id: Number(req.params.id) }, data: { nombre: d.nombre, telefono: d.telefono ?? "", direccion: d.direccion ?? "", empresa: d.empresa ?? "" } }));
}));
comercialRouter.delete("/proveedores/:id", requireAdmin, asyncHandler(async (req, res) => {
  res.json(await prisma.proveedor.update({ where: { id: Number(req.params.id) }, data: { activo: false } }));
}));

// ---------------- COMPRAS ----------------
comercialRouter.get("/compras", asyncHandler(async (req, res) => {
  const { proveedor, estado } = req.query as Record<string, string>;
  const { desde, hasta } = rangoFechas(req);
  const where: any = {};
  if (proveedor) where.idProveedor = Number(proveedor);
  if (estado) where.estado = estado;
  if (desde || hasta) where.fecha = { ...(desde ? { gte: desde } : {}), ...(hasta ? { lte: hasta } : {}) };
  res.json(await prisma.compra.findMany({ where, include: { proveedor: true, usuario: true, _count: { select: { detalles: true } } }, orderBy: { fecha: "desc" } }));
}));
comercialRouter.get("/compras/:id", asyncHandler(async (req, res) => {
  const c = await prisma.compra.findUnique({ where: { id: Number(req.params.id) }, include: { detalles: { include: { producto: true } }, proveedor: true, usuario: true, asientos: { include: { detalles: { include: { cuenta: true } } } } } });
  if (!c) throw new ErrorNegocio("Compra no encontrada.", 404);
  res.json(c);
}));
comercialRouter.post("/compras", requireAdmin, asyncHandler(async (req, res) => {
  const data = z.object({
    idProveedor: z.number().int(), formaPago: z.enum(["EFECTIVO", "QR", "TRANSFERENCIA", "CREDITO"]),
    observaciones: z.string().optional(), fecha: z.string().optional(),
    detalles: z.array(z.object({ idProducto: z.number().int(), cantidad: z.number().int().positive(), precioCompra: z.number().positive() })).min(1),
  }).parse(req.body);
  const compra = await prisma.$transaction((tx) => confirmarCompra(tx, { ...data, fecha: data.fecha ? new Date(data.fecha + "T12:00:00") : undefined }, req.usuario!.id));
  res.status(201).json(compra);
}));
comercialRouter.post("/compras/:id/anular", requireAdmin, asyncHandler(async (req, res) => {
  const { motivo } = z.object({ motivo: z.string().min(3) }).parse(req.body);
  res.json(await prisma.$transaction((tx) => anularCompra(tx, Number(req.params.id), motivo, req.usuario!.id)));
}));

// ---------------- CLIENTES ----------------
comercialRouter.get("/clientes", asyncHandler(async (req, res) => {
  const q = String(req.query.q ?? "");
  res.json(await prisma.cliente.findMany({
    where: { activo: true, ...(q ? { OR: [{ nombre: { contains: q } }, { nit: { contains: q } }] } : {}) },
    include: { _count: { select: { ventas: true, vehiculos: true } } }, orderBy: { nombre: "asc" },
  }));
}));
comercialRouter.get("/clientes/:id", asyncHandler(async (req, res) => {
  const c = await prisma.cliente.findUnique({ where: { id: Number(req.params.id) }, include: { ventas: { include: { boleto: true, usuario: true }, orderBy: { fecha: "desc" }, take: 50 }, vehiculos: true } });
  if (!c) throw new ErrorNegocio("Cliente no encontrado.", 404);
  res.json(c);
}));
const clienteSchema = z.object({ nombre: z.string().min(2), nit: z.string().optional(), telefono: z.string().optional(), direccion: z.string().optional() });
comercialRouter.post("/clientes", asyncHandler(async (req, res) => {
  const d = clienteSchema.parse(req.body);
  const c = await prisma.cliente.create({ data: { nombre: d.nombre, nit: d.nit ?? "", telefono: d.telefono ?? "", direccion: d.direccion ?? "", idUsuario: req.usuario!.id } });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "CREAR_CLIENTE", modulo: "Clientes", entidad: "Cliente", idEntidad: c.id, descripcion: `Cliente ${c.nombre} creado.` });
  res.status(201).json(c);
}));
comercialRouter.put("/clientes/:id", asyncHandler(async (req, res) => {
  const d = clienteSchema.parse(req.body);
  res.json(await prisma.cliente.update({ where: { id: Number(req.params.id) }, data: { nombre: d.nombre, nit: d.nit ?? "", telefono: d.telefono ?? "", direccion: d.direccion ?? "" } }));
}));
comercialRouter.delete("/clientes/:id", requireAdmin, asyncHandler(async (req, res) => {
  res.json(await prisma.cliente.update({ where: { id: Number(req.params.id) }, data: { activo: false } }));
}));

// ---------------- VENTAS (POS) ----------------
comercialRouter.get("/ventas", asyncHandler(async (req, res) => {
  const { usuario, cliente, estado } = req.query as Record<string, string>;
  const { desde, hasta } = rangoFechas(req);
  const where: any = {};
  if (usuario) where.idUsuario = Number(usuario);
  if (cliente) where.idCliente = Number(cliente);
  if (estado) where.estado = estado;
  if (desde || hasta) where.fecha = { ...(desde ? { gte: desde } : {}), ...(hasta ? { lte: hasta } : {}) };
  res.json(await prisma.venta.findMany({ where, include: { cliente: true, usuario: true, boleto: true }, orderBy: { fecha: "desc" }, take: 300 }));
}));
comercialRouter.get("/ventas/:id", asyncHandler(async (req, res) => {
  const v = await prisma.venta.findUnique({ where: { id: Number(req.params.id) }, include: { detalles: { include: { producto: true } }, cliente: true, usuario: true, boleto: true, asientos: { include: { detalles: { include: { cuenta: true } } } } } });
  if (!v) throw new ErrorNegocio("Venta no encontrada.", 404);
  res.json(v);
}));
comercialRouter.post("/ventas", asyncHandler(async (req, res) => {
  const data = z.object({
    idCliente: z.number().int().nullable().optional(), metodoPago: z.enum(["EFECTIVO", "QR", "TRANSFERENCIA"]), fecha: z.string().optional(),
    detalles: z.array(z.object({ idProducto: z.number().int(), cantidad: z.number().int().positive(), precioUnitario: z.number().positive().optional() })).min(1),
  }).parse(req.body);
  const venta = await prisma.$transaction((tx) => confirmarVenta(tx, { ...data, fecha: data.fecha ? new Date(data.fecha + "T12:00:00") : undefined }, req.usuario!.id));
  res.status(201).json(venta);
}));
comercialRouter.post("/ventas/:id/anular", requireAdmin, asyncHandler(async (req, res) => {
  const { motivo } = z.object({ motivo: z.string().min(3) }).parse(req.body);
  res.json(await prisma.$transaction((tx) => anularVenta(tx, Number(req.params.id), motivo, req.usuario!.id)));
}));

// ---------------- BOLETOS ----------------
comercialRouter.get("/boletos", asyncHandler(async (req, res) => {
  const { q, estado } = req.query as Record<string, string>;
  const where: any = {};
  if (estado) where.estado = estado;
  if (q) where.numeroComprobante = { contains: q };
  res.json(await prisma.boleto.findMany({ where, include: { venta: { include: { cliente: true, usuario: true } } }, orderBy: { fechaEmision: "desc" }, take: 300 }));
}));
comercialRouter.get("/boletos/:id", asyncHandler(async (req, res) => {
  const b = await prisma.boleto.findUnique({ where: { id: Number(req.params.id) }, include: { venta: { include: { detalles: { include: { producto: true } }, cliente: true, usuario: true } } } });
  if (!b) throw new ErrorNegocio("Boleto no encontrado.", 404);
  const config = await prisma.configuracion.findUnique({ where: { id: 1 } });
  res.json({ ...b, config });
}));

// ---------------- CAJA ----------------
comercialRouter.get("/caja/estado", asyncHandler(async (_req, res) => {
  const abierta = await prisma.cierreCaja.findFirst({ where: { estado: "ABIERTO" }, orderBy: { fecha: "desc" }, include: { usuarioApertura: true, _count: { select: { ventas: true } } } });
  res.json({ abierta });
}));
comercialRouter.get("/caja/historial", asyncHandler(async (_req, res) => {
  res.json(await prisma.cierreCaja.findMany({ include: { usuarioApertura: true, usuarioCierre: true }, orderBy: { fecha: "desc" }, take: 30 }));
}));
comercialRouter.post("/caja/:id/cerrar", requireAdmin, asyncHandler(async (req, res) => {
  const { observaciones } = z.object({ observaciones: z.string().optional() }).parse(req.body ?? {});
  const caja = await prisma.$transaction((tx) => cerrarCaja(tx, Number(req.params.id), req.usuario!.id, observaciones ?? ""));
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "CERRAR_CAJA", modulo: "Caja", entidad: "CierreCaja", idEntidad: caja.id, descripcion: `Caja del ${caja.fecha.toISOString().slice(0, 10)} cerrada. Total Bs ${Number(caja.totalGeneral).toFixed(2)}.` });
  res.json(caja);
}));
