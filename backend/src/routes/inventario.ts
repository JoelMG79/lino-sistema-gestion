import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { asyncHandler, ErrorNegocio, num, r2, rangoFechas } from "../lib/utils.js";
import { authRequired, requireAdmin } from "../middleware/auth.js";
import { registrarBitacora } from "../services/bitacora.js";
import { registrarMovimiento, sincronizarAlertas } from "../services/inventario.js";

export const inventarioRouter = Router();
inventarioRouter.use(authRequired);

// ---------------- CATEGORÍAS ----------------
inventarioRouter.get("/categorias", asyncHandler(async (_req, res) => {
  res.json(await prisma.categoria.findMany({ include: { _count: { select: { productos: true } } }, orderBy: { nombre: "asc" } }));
}));
inventarioRouter.post("/categorias", requireAdmin, asyncHandler(async (req, res) => {
  const data = z.object({ nombre: z.string().min(2), descripcion: z.string().optional() }).parse(req.body);
  const cat = await prisma.categoria.create({ data: { nombre: data.nombre, descripcion: data.descripcion ?? "" } });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "CREAR_CATEGORIA", modulo: "Categorías", entidad: "Categoria", idEntidad: cat.id, descripcion: `Categoría ${cat.nombre} creada.` });
  res.status(201).json(cat);
}));
inventarioRouter.put("/categorias/:id", requireAdmin, asyncHandler(async (req, res) => {
  const data = z.object({ nombre: z.string().min(2), descripcion: z.string().optional() }).parse(req.body);
  res.json(await prisma.categoria.update({ where: { id: Number(req.params.id) }, data: { nombre: data.nombre, descripcion: data.descripcion ?? "" } }));
}));
inventarioRouter.delete("/categorias/:id", requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const n = await prisma.producto.count({ where: { idCategoria: id } });
  if (n > 0) throw new ErrorNegocio(`No se puede eliminar: la categoría tiene ${n} producto(s) asociado(s).`);
  await prisma.categoria.delete({ where: { id } });
  res.json({ ok: true });
}));

// ---------------- PRODUCTOS ----------------
const productoSchema = z.object({
  codigo: z.string().min(1), nombre: z.string().min(2), precio: z.number().positive("El precio debe ser mayor que cero"),
  costo: z.number().min(0).optional(), marca: z.string().optional(), viscosidad: z.string().optional(),
  fechaVencimiento: z.string().optional().nullable(), idCategoria: z.number().int(),
  stockMinimo: z.number().int().min(0), stockMaximo: z.number().int().min(0), unidadMedida: z.string().optional(),
});

inventarioRouter.get("/productos", asyncHandler(async (req, res) => {
  const { q, categoria, marca, viscosidad, estado, vencimiento } = req.query as Record<string, string>;
  const where: any = {};
  if (estado === "inactivos") where.activo = false; else where.activo = true;
  if (q) where.OR = [{ nombre: { contains: q } }, { codigo: { contains: q } }, { marca: { contains: q } }];
  if (categoria) where.idCategoria = Number(categoria);
  if (marca) where.marca = { contains: marca };
  if (viscosidad) where.viscosidad = { contains: viscosidad };
  if (vencimiento === "proximos") {
    const config = await prisma.configuracion.findUnique({ where: { id: 1 } });
    where.fechaVencimiento = { lte: new Date(Date.now() + (config?.diasAlertaVencimiento ?? 30) * 86400000), not: null };
  }
  res.json(await prisma.producto.findMany({ where, include: { categoria: true }, orderBy: { nombre: "asc" } }));
}));

inventarioRouter.get("/productos/:id", asyncHandler(async (req, res) => {
  const p = await prisma.producto.findUnique({
    where: { id: Number(req.params.id) },
    include: { categoria: true, movimientos: { include: { usuario: true }, orderBy: { fecha: "desc" }, take: 50 }, historialPrecios: { include: { usuario: true }, orderBy: { fecha: "desc" } }, alertas: { orderBy: { fecha: "desc" } } },
  });
  if (!p) throw new ErrorNegocio("Producto no encontrado.", 404);
  res.json(p);
}));

inventarioRouter.post("/productos", requireAdmin, asyncHandler(async (req, res) => {
  const data = productoSchema.extend({ stockInicial: z.number().int().min(0).optional() }).parse(req.body);
  const cat = await prisma.categoria.findUnique({ where: { id: data.idCategoria } });
  if (!cat) throw new ErrorNegocio("La categoría seleccionada no existe.");
  const producto = await prisma.$transaction(async (tx) => {
    const p = await tx.producto.create({
      data: {
        codigo: data.codigo, nombre: data.nombre, precio: data.precio, costo: data.costo ?? 0, stock: 0,
        marca: data.marca ?? "", viscosidad: data.viscosidad ?? "",
        fechaVencimiento: data.fechaVencimiento ? new Date(data.fechaVencimiento) : null,
        idCategoria: data.idCategoria, stockMinimo: data.stockMinimo, stockMaximo: data.stockMaximo, unidadMedida: data.unidadMedida ?? "UNIDAD",
      },
    });
    if (data.stockInicial && data.stockInicial > 0) {
      await registrarMovimiento(tx, { idProducto: p.id, tipoMovimiento: "AJUSTE", cantidad: data.stockInicial, direccion: "ENTRADA", motivo: "Stock inicial de apertura", idUsuario: req.usuario!.id });
    }
    await sincronizarAlertas(tx, p.id);
    return p;
  });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "CREAR_PRODUCTO", modulo: "Productos", entidad: "Producto", idEntidad: producto.id, descripcion: `Producto ${producto.nombre} (${producto.codigo}) creado.` });
  res.status(201).json(await prisma.producto.findUnique({ where: { id: producto.id }, include: { categoria: true } }));
}));

inventarioRouter.put("/productos/:id", requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const data = productoSchema.partial().parse(req.body);
  const actual = await prisma.producto.findUnique({ where: { id } });
  if (!actual) throw new ErrorNegocio("Producto no encontrado.", 404);
  const patch: any = { ...data };
  if (data.fechaVencimiento !== undefined) patch.fechaVencimiento = data.fechaVencimiento ? new Date(data.fechaVencimiento) : null;
  delete patch.stock; // el stock solo cambia mediante movimientos
  const producto = await prisma.$transaction(async (tx) => {
    if (data.precio != null && Math.abs(num(actual.precio) - data.precio) > 0.004) {
      await tx.historialPrecio.create({ data: { idProducto: id, tipo: "VENTA", precioAnterior: num(actual.precio), precioNuevo: data.precio, idUsuario: req.usuario!.id } });
    }
    const p = await tx.producto.update({ where: { id }, data: patch });
    await sincronizarAlertas(tx, id);
    return p;
  });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "MODIFICAR_PRODUCTO", modulo: "Productos", entidad: "Producto", idEntidad: id, descripcion: `Producto ${producto.nombre} modificado.` });
  res.json(await prisma.producto.findUnique({ where: { id }, include: { categoria: true } }));
}));

inventarioRouter.delete("/productos/:id", requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const p = await prisma.producto.update({ where: { id }, data: { activo: false } });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "BAJA_PRODUCTO", modulo: "Productos", entidad: "Producto", idEntidad: id, descripcion: `Producto ${p.nombre} dado de baja.` });
  res.json({ ok: true });
}));

inventarioRouter.post("/productos/:id/ajuste", requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { nuevoStock, motivo } = z.object({ nuevoStock: z.number().int().min(0), motivo: z.string().min(3) }).parse(req.body);
  const p = await prisma.producto.findUnique({ where: { id } });
  if (!p) throw new ErrorNegocio("Producto no encontrado.", 404);
  const delta = nuevoStock - p.stock;
  if (delta === 0) throw new ErrorNegocio("El nuevo stock es igual al actual; no hay ajuste que registrar.");
  await prisma.$transaction(async (tx) => {
    await registrarMovimiento(tx, { idProducto: id, tipoMovimiento: "AJUSTE", cantidad: Math.abs(delta), direccion: delta > 0 ? "ENTRADA" : "SALIDA", motivo, idUsuario: req.usuario!.id });
  });
  await registrarBitacora(prisma, { idUsuario: req.usuario!.id, accion: "AJUSTE_STOCK", modulo: "Inventario", entidad: "Producto", idEntidad: id, descripcion: `Ajuste de stock de ${p.nombre}: ${p.stock} → ${nuevoStock}. ${motivo}` });
  res.json(await prisma.producto.findUnique({ where: { id }, include: { categoria: true } }));
}));

// ---------------- MOVIMIENTOS ----------------
inventarioRouter.get("/movimientos", asyncHandler(async (req, res) => {
  const { producto, tipo } = req.query as Record<string, string>;
  const { desde, hasta } = rangoFechas(req);
  const where: any = {};
  if (producto) where.idProducto = Number(producto);
  if (tipo) where.tipoMovimiento = tipo;
  if (desde || hasta) where.fecha = { ...(desde ? { gte: desde } : {}), ...(hasta ? { lte: hasta } : {}) };
  res.json(await prisma.movimientoStock.findMany({ where, include: { producto: true, usuario: true }, orderBy: { fecha: "desc" }, take: 500 }));
}));

// ---------------- ALERTAS ----------------
inventarioRouter.get("/alertas", asyncHandler(async (req, res) => {
  const estado = String(req.query.estado ?? "ACTIVA");
  res.json(await prisma.alertaStock.findMany({ where: { estado }, include: { producto: { include: { categoria: true } } }, orderBy: { fecha: "desc" } }));
}));
inventarioRouter.post("/alertas/:id/resolver", requireAdmin, asyncHandler(async (req, res) => {
  res.json(await prisma.alertaStock.update({ where: { id: Number(req.params.id) }, data: { estado: "RESUELTA" } }));
}));
