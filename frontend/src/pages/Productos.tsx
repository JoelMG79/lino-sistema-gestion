import { useEffect, useState } from "react";
import { Plus, Pencil, Eye, SlidersHorizontal, PackageX, Download, FileSpreadsheet } from "lucide-react";
import { api } from "../lib/api";
import { bs, fecha, fechaHora, et } from "../lib/format";
import { PageHeader, Card, DataTable, Badge, Button, Modal, Field, Input, Select, Textarea, Spinner, ConfirmModal, Tabs } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { exportarPDF, exportarExcel } from "../lib/exports";

const VACIO = { codigo: "", nombre: "", marca: "", viscosidad: "", precio: "", costo: "", idCategoria: "", stockMinimo: "5", stockMaximo: "50", unidadMedida: "UNIDAD", fechaVencimiento: "", stockInicial: "0" };

export default function Productos() {
  const { esAdmin } = useAuth();
  const { notify } = useToast();
  const [productos, setProductos] = useState<any[]>([]);
  const [categorias, setCategorias] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [cat, setCat] = useState("");
  const [verInactivos, setVerInactivos] = useState(false);
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<any>(VACIO);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);
  const [detalle, setDetalle] = useState<any>(null);
  const [tabDetalle, setTabDetalle] = useState("movimientos");
  const [ajuste, setAjuste] = useState<any>(null);
  const [ajusteForm, setAjusteForm] = useState({ nuevoStock: "", motivo: "" });
  const [baja, setBaja] = useState<any>(null);

  const cargar = () => {
    setCargando(true);
    Promise.all([api.get(`/productos${verInactivos ? "?estado=inactivos" : ""}`), api.get("/categorias")])
      .then(([p, c]) => { setProductos(p); setCategorias(c); })
      .finally(() => setCargando(false));
  };
  useEffect(cargar, [verInactivos]);

  const filtrados = cat ? productos.filter((p) => p.idCategoria === Number(cat)) : productos;

  const abrirNuevo = () => { setEditId(null); setForm({ ...VACIO, idCategoria: categorias[0]?.id ?? "" }); setErrores({}); setModal(true); };
  const abrirEditar = (p: any) => {
    setEditId(p.id);
    setForm({ codigo: p.codigo, nombre: p.nombre, marca: p.marca, viscosidad: p.viscosidad, precio: String(p.precio), costo: String(p.costo), idCategoria: String(p.idCategoria), stockMinimo: String(p.stockMinimo), stockMaximo: String(p.stockMaximo), unidadMedida: p.unidadMedida, fechaVencimiento: p.fechaVencimiento ? p.fechaVencimiento.slice(0, 10) : "", stockInicial: "0" });
    setErrores({}); setModal(true);
  };

  const validar = () => {
    const e: Record<string, string> = {};
    if (!form.codigo.trim()) e.codigo = "Requerido";
    if (!form.nombre.trim()) e.nombre = "Requerido";
    if (!form.precio || Number(form.precio) <= 0) e.precio = "Debe ser mayor que cero";
    if (form.costo === "" || Number(form.costo) < 0) e.costo = "Inválido";
    if (!form.idCategoria) e.idCategoria = "Seleccione una categoría";
    if (form.stockMinimo === "" || Number(form.stockMinimo) < 0) e.stockMinimo = "Inválido";
    if (form.stockMaximo === "" || Number(form.stockMaximo) < Number(form.stockMinimo)) e.stockMaximo = "Debe ser ≥ mínimo";
    setErrores(e);
    return Object.keys(e).length === 0;
  };

  const guardar = async () => {
    if (!validar()) return;
    setGuardando(true);
    const body: any = {
      codigo: form.codigo.trim(), nombre: form.nombre.trim(), marca: form.marca, viscosidad: form.viscosidad,
      precio: Number(form.precio), costo: Number(form.costo), idCategoria: Number(form.idCategoria),
      stockMinimo: Number(form.stockMinimo), stockMaximo: Number(form.stockMaximo), unidadMedida: form.unidadMedida,
      fechaVencimiento: form.fechaVencimiento || null,
    };
    try {
      if (editId) { await api.put(`/productos/${editId}`, body); notify("Producto actualizado correctamente."); }
      else { await api.post("/productos", { ...body, stockInicial: Number(form.stockInicial || 0) }); notify("Producto creado. El stock inicial quedó registrado como movimiento."); }
      setModal(false); cargar();
    } catch (e: any) { notify(e.message, "error"); }
    finally { setGuardando(false); }
  };

  const verDetalle = async (p: any) => { setDetalle(await api.get(`/productos/${p.id}`)); setTabDetalle("movimientos"); };

  const guardarAjuste = async () => {
    if (ajusteForm.nuevoStock === "" || Number(ajusteForm.nuevoStock) < 0) { notify("Ingrese el nuevo stock (≥ 0).", "error"); return; }
    if (ajusteForm.motivo.trim().length < 3) { notify("Describa el motivo del ajuste (mínimo 3 caracteres).", "error"); return; }
    try {
      await api.post(`/productos/${ajuste.id}/ajuste`, { nuevoStock: Number(ajusteForm.nuevoStock), motivo: ajusteForm.motivo });
      notify("Ajuste registrado como movimiento de stock.");
      setAjuste(null); cargar();
    } catch (e: any) { notify(e.message, "error"); }
  };

  const darBaja = async () => {
    try { await api.del(`/productos/${baja.id}`); notify(`Producto ${baja.nombre} dado de baja (baja lógica).`); setBaja(null); cargar(); }
    catch (e: any) { notify(e.message, "error"); }
  };

  const set = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value });

  const tablaExport = {
    titulo: "Catálogo de productos", subtitulo: `${filtrados.length} productos · precios en Bs`,
    columnas: ["Código", "Producto", "Marca", "Viscosidad", "Categoría", "Precio (Bs)", "Costo (Bs)", "Stock", "Mínimo", "Vencimiento"],
    filas: filtrados.map((p) => [p.codigo, p.nombre, p.marca, p.viscosidad, p.categoria.nombre, Number(p.precio).toFixed(2), Number(p.costo).toFixed(2), p.stock, p.stockMinimo, fecha(p.fechaVencimiento)]),
  };

  if (cargando) return <Spinner />;

  return (
    <div>
      <PageHeader title="Productos" subtitle="Catálogo de lubricantes, filtros y accesorios. Los cambios de precio quedan en el historial."
        actions={<>
          <Button variant="secondary" onClick={() => exportarExcel(tablaExport, "productos-lino")}><FileSpreadsheet size={16} /> Excel</Button>
          <Button variant="secondary" onClick={() => exportarPDF(tablaExport, "productos-lino")}><Download size={16} /> PDF</Button>
          {esAdmin && <Button onClick={abrirNuevo}><Plus size={16} /> Nuevo producto</Button>}
        </>} />

      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Select value={cat} onChange={(e) => setCat(e.target.value)} className="max-w-60">
            <option value="">Todas las categorías</option>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </Select>
          {esAdmin && (
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={verInactivos} onChange={(e) => setVerInactivos(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-brand-600" />
              Ver dados de baja
            </label>
          )}
        </div>
        <DataTable rows={filtrados} searchKeys={["codigo", "nombre", "marca", "viscosidad"]}
          columns={[
            { key: "codigo", header: "Código", render: (p) => <span className="font-mono text-xs font-semibold text-slate-500">{p.codigo}</span> },
            { key: "nombre", header: "Producto", render: (p) => <div><p className="font-semibold text-slate-800">{p.nombre}</p><p className="text-xs text-slate-400">{p.marca}{p.viscosidad ? ` · ${p.viscosidad}` : ""}</p></div> },
            { key: "categoria", header: "Categoría", render: (p) => <Badge tone="slate">{p.categoria.nombre}</Badge> },
            { key: "precio", header: "Precio", align: "right", render: (p) => <span className="font-bold tabular-nums text-slate-900">{bs(p.precio)}</span> },
            { key: "costo", header: "Costo prom.", align: "right", render: (p) => <span className="tabular-nums text-slate-500">{bs(p.costo)}</span> },
            { key: "stock", header: "Stock", align: "center", render: (p) => <span className={`font-bold tabular-nums ${p.stock === 0 ? "text-red-600" : p.stock <= p.stockMinimo ? "text-amber-600" : "text-emerald-600"}`}>{p.stock}</span> },
            { key: "estado", header: "Estado", render: (p) => !p.activo ? <Badge tone="slate">Inactivo</Badge> : p.stock === 0 ? <Badge tone="red">Agotado</Badge> : p.stock <= p.stockMinimo ? <Badge tone="amber">Stock bajo</Badge> : <Badge tone="green">Disponible</Badge> },
            { key: "acciones", header: "", align: "right", render: (p) => (
              <div className="flex justify-end gap-1">
                <button title="Ver detalle" onClick={() => verDetalle(p)} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Eye size={16} /></button>
                {esAdmin && p.activo && <>
                  <button title="Editar" onClick={() => abrirEditar(p)} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Pencil size={16} /></button>
                  <button title="Ajustar stock" onClick={() => { setAjuste(p); setAjusteForm({ nuevoStock: String(p.stock), motivo: "" }); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-amber-50 hover:text-amber-600"><SlidersHorizontal size={16} /></button>
                  <button title="Dar de baja" onClick={() => setBaja(p)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><PackageX size={16} /></button>
                </>}
              </div>
            ) },
          ]} />
      </Card>

      {/* Modal crear/editar */}
      <Modal open={modal} onClose={() => setModal(false)} title={editId ? "Editar producto" : "Nuevo producto"} size="lg"
        footer={<><Button variant="secondary" onClick={() => setModal(false)}>Cancelar</Button><Button onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : editId ? "Guardar cambios" : "Crear producto"}</Button></>}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Código" error={errores.codigo}><Input value={form.codigo} onChange={set("codigo")} placeholder="ACE-009" /></Field>
          <Field label="Categoría" error={errores.idCategoria}>
            <Select value={form.idCategoria} onChange={set("idCategoria")}>
              <option value="">Seleccione…</option>
              {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </Select>
          </Field>
          <div className="sm:col-span-2"><Field label="Nombre del producto" error={errores.nombre}><Input value={form.nombre} onChange={set("nombre")} placeholder="Elaion Auro 10W-40 4L" /></Field></div>
          <Field label="Marca"><Input value={form.marca} onChange={set("marca")} placeholder="YPF, Shell, Castrol…" /></Field>
          <Field label="Viscosidad / especificación"><Input value={form.viscosidad} onChange={set("viscosidad")} placeholder="10W-40, ATF, DOT4…" /></Field>
          <Field label="Precio de venta (Bs)" error={errores.precio}><Input type="number" step="0.01" min="0" value={form.precio} onChange={set("precio")} /></Field>
          <Field label="Costo (Bs)" error={errores.costo} hint={editId ? "El costo se recalcula con cada compra (promedio ponderado)." : "Costo inicial de referencia."}><Input type="number" step="0.01" min="0" value={form.costo} onChange={set("costo")} /></Field>
          <Field label="Stock mínimo" error={errores.stockMinimo}><Input type="number" min="0" value={form.stockMinimo} onChange={set("stockMinimo")} /></Field>
          <Field label="Stock máximo" error={errores.stockMaximo}><Input type="number" min="0" value={form.stockMaximo} onChange={set("stockMaximo")} /></Field>
          <Field label="Unidad de medida"><Input value={form.unidadMedida} onChange={set("unidadMedida")} /></Field>
          <Field label="Fecha de vencimiento" hint="Opcional. Genera alerta 30 días antes."><Input type="date" value={form.fechaVencimiento} onChange={set("fechaVencimiento")} /></Field>
          {!editId && <div className="sm:col-span-2"><Field label="Stock inicial" hint="Se registrará como movimiento de ajuste de apertura."><Input type="number" min="0" value={form.stockInicial} onChange={set("stockInicial")} /></Field></div>}
        </div>
      </Modal>

      {/* Modal detalle */}
      <Modal open={!!detalle} onClose={() => setDetalle(null)} title={detalle ? `${detalle.nombre} (${detalle.codigo})` : ""} size="xl">
        {detalle && (
          <div>
            <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[["Stock actual", String(detalle.stock)], ["Precio venta", bs(detalle.precio)], ["Costo promedio", bs(detalle.costo)], ["Valor en stock", bs(detalle.stock * Number(detalle.costo))]].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{k}</p><p className="text-lg font-bold text-slate-800">{v}</p></div>
              ))}
            </div>
            <Tabs active={tabDetalle} onChange={setTabDetalle} tabs={[
              { key: "movimientos", label: `Movimientos (${detalle.movimientos.length})` },
              { key: "precios", label: `Historial de precios (${detalle.historialPrecios.length})` },
              { key: "alertas", label: `Alertas (${detalle.alertas.length})` },
            ]} />
            {tabDetalle === "movimientos" && (
              <DataTable rows={detalle.movimientos} pageSize={8} searchable={false} dense
                columns={[
                  { key: "fecha", header: "Fecha", render: (m) => fechaHora(m.fecha) },
                  { key: "tipo", header: "Tipo", render: (m) => et(m.tipoMovimiento) },
                  { key: "direccion", header: "Dir.", render: (m) => <Badge tone={m.direccion === "ENTRADA" ? "green" : "red"}>{m.direccion}</Badge> },
                  { key: "cantidad", header: "Cant.", align: "right", render: (m) => <span className="font-bold tabular-nums">{m.direccion === "ENTRADA" ? "+" : "−"}{m.cantidad}</span> },
                  { key: "stockResultante", header: "Stock result.", align: "right" },
                  { key: "motivo", header: "Motivo", render: (m) => <span className="text-xs">{m.motivo}</span> },
                  { key: "usuario", header: "Usuario", render: (m) => m.usuario?.nombre ?? "—" },
                ]} />
            )}
            {tabDetalle === "precios" && (
              <DataTable rows={detalle.historialPrecios} pageSize={8} searchable={false} dense
                columns={[
                  { key: "fecha", header: "Fecha", render: (h) => fechaHora(h.fecha) },
                  { key: "tipo", header: "Tipo", render: (h) => h.tipo === "VENTA" ? "Precio de venta" : "Costo de compra" },
                  { key: "anterior", header: "Anterior", align: "right", render: (h) => bs(h.precioAnterior) },
                  { key: "nuevo", header: "Nuevo", align: "right", render: (h) => <span className="font-bold">{bs(h.precioNuevo)}</span> },
                  { key: "usuario", header: "Usuario", render: (h) => h.usuario?.nombre ?? "—" },
                ]} />
            )}
            {tabDetalle === "alertas" && (
              <DataTable rows={detalle.alertas} pageSize={8} searchable={false} dense
                columns={[
                  { key: "fecha", header: "Fecha", render: (a) => fechaHora(a.fecha) },
                  { key: "tipo", header: "Tipo", render: (a) => <Badge tone={a.tipo === "AGOTADO" ? "red" : a.tipo === "POR_VENCER" ? "purple" : "amber"}>{et(a.tipo)}</Badge> },
                  { key: "mensaje", header: "Mensaje" },
                  { key: "estado", header: "Estado", render: (a) => <Badge tone={a.estado === "ACTIVA" ? "red" : "slate"}>{et(a.estado)}</Badge> },
                ]} />
            )}
          </div>
        )}
      </Modal>

      {/* Modal ajuste */}
      <Modal open={!!ajuste} onClose={() => setAjuste(null)} title={`Ajustar stock · ${ajuste?.nombre ?? ""}`} size="sm"
        footer={<><Button variant="secondary" onClick={() => setAjuste(null)}>Cancelar</Button><Button onClick={guardarAjuste}>Registrar ajuste</Button></>}>
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">El stock actual es <b>{ajuste?.stock}</b>. El ajuste generará un movimiento de stock con motivo; nunca se edita el stock directamente.</p>
        <div className="space-y-4">
          <Field label="Nuevo stock"><Input type="number" min="0" value={ajusteForm.nuevoStock} onChange={(e) => setAjusteForm({ ...ajusteForm, nuevoStock: e.target.value })} /></Field>
          <Field label="Motivo del ajuste"><Textarea rows={3} value={ajusteForm.motivo} onChange={(e) => setAjusteForm({ ...ajusteForm, motivo: e.target.value })} placeholder="Conteo físico, merma, corrección…" /></Field>
        </div>
      </Modal>

      <ConfirmModal open={!!baja} onClose={() => setBaja(null)} onConfirm={darBaja} title="Dar de baja producto"
        message={<>¿Dar de baja <b>{baja?.nombre}</b>? Es una baja lógica: el historial de movimientos, ventas y compras se conserva.</>} confirmText="Dar de baja" />
    </div>
  );
}