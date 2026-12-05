import { useEffect, useMemo, useState } from "react";
import { Plus, Eye, Ban, Trash2, Download, FileSpreadsheet, ShoppingCart } from "lucide-react";
import { api, qs } from "../lib/api";
import { bs, fecha, fechaHora, et, hoyISO } from "../lib/format";
import { PageHeader, Card, DataTable, Badge, Button, Modal, Field, Input, Select, Textarea, Spinner, ConfirmModal, StatCard } from "../components/ui";
import { useToast } from "../context/ToastContext";
import { exportarPDF, exportarExcel } from "../lib/exports";

export default function Compras() {
  const { notify } = useToast();
  const [compras, setCompras] = useState<any[]>([]);
  const [proveedores, setProveedores] = useState<any[]>([]);
  const [productos, setProductos] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtros, setFiltros] = useState({ proveedor: "", estado: "", desde: "", hasta: "" });
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<any>({ idProveedor: "", formaPago: "EFECTIVO", fecha: hoyISO(), observaciones: "" });
  const [lineas, setLineas] = useState<any[]>([{ idProducto: "", cantidad: 1, precioCompra: "" }]);
  const [guardando, setGuardando] = useState(false);
  const [detalle, setDetalle] = useState<any>(null);
  const [anular, setAnular] = useState<any>(null);
  const [motivo, setMotivo] = useState("");

  const cargar = () => {
    setCargando(true);
    Promise.all([api.get("/compras" + qs(filtros)), api.get("/proveedores"), api.get("/productos")])
      .then(([c, p, pr]) => { setCompras(c); setProveedores(p); setProductos(pr); })
      .finally(() => setCargando(false));
  };
  useEffect(cargar, []);

  const total = useMemo(() => lineas.reduce((s, l) => s + (Number(l.cantidad) || 0) * (Number(l.precioCompra) || 0), 0), [lineas]);

  const abrirNueva = () => {
    setForm({ idProveedor: proveedores[0]?.id ?? "", formaPago: "EFECTIVO", fecha: hoyISO(), observaciones: "" });
    setLineas([{ idProducto: "", cantidad: 1, precioCompra: "" }]);
    setModal(true);
  };

  const setLinea = (i: number, k: string, v: any) => {
    const nuevas = [...lineas];
    nuevas[i] = { ...nuevas[i], [k]: v };
    if (k === "idProducto") { const p = productos.find((x) => x.id === Number(v)); if (p) nuevas[i].precioCompra = String(Number(p.costo) || Number(p.precio) * 0.65); }
    setLineas(nuevas);
  };

  const guardar = async () => {
    if (!form.idProveedor) { notify("Seleccione un proveedor.", "error"); return; }
    const validas = lineas.filter((l) => l.idProducto && Number(l.cantidad) > 0 && Number(l.precioCompra) > 0);
    if (validas.length === 0) { notify("Agregue al menos un producto con cantidad y precio de compra válidos.", "error"); return; }
    setGuardando(true);
    try {
      const compra = await api.post("/compras", {
        idProveedor: Number(form.idProveedor), formaPago: form.formaPago, fecha: form.fecha, observaciones: form.observaciones,
        detalles: validas.map((l) => ({ idProducto: Number(l.idProducto), cantidad: Number(l.cantidad), precioCompra: Number(l.precioCompra) })),
      });
      notify(`Compra #${compra.id} confirmada: stock actualizado y asiento contable generado automáticamente.`);
      setModal(false); cargar();
    } catch (e: any) { notify(e.message, "error"); }
    finally { setGuardando(false); }
  };

  const confirmarAnular = async () => {
    if (motivo.trim().length < 3) { notify("Describa el motivo de la anulación.", "error"); return; }
    try {
      await api.post(`/compras/${anular.id}/anular`, { motivo });
      notify("Compra anulada: stock revertido y asiento de reversión generado.");
      setAnular(null); setMotivo(""); cargar();
    } catch (e: any) { notify(e.message, "error"); }
  };

  const totalConfirmadas = compras.filter((c) => c.estado === "CONFIRMADA").reduce((s, c) => s + Number(c.total), 0);

  const tabla = {
    titulo: "Registro de compras", subtitulo: `${compras.length} compras · total confirmado ${bs(totalConfirmadas)}`,
    columnas: ["N°", "Fecha", "Proveedor", "Forma de pago", "Ítems", "Total (Bs)", "Estado", "Usuario"],
    filas: compras.map((c) => [c.id, fecha(c.fecha), c.proveedor.nombre, et(c.formaPago), c._count.detalles, Number(c.total).toFixed(2), et(c.estado), c.usuario.nombre]),
  };

  if (cargando) return <Spinner />;
  return (
    <div>
      <PageHeader title="Compras" subtitle="Cada compra confirmada incrementa el stock, recalcula el costo promedio y genera su asiento contable."
        actions={<>
          <Button variant="secondary" onClick={() => exportarExcel(tabla, "compras-lino")}><FileSpreadsheet size={16} /> Excel</Button>
          <Button variant="secondary" onClick={() => exportarPDF(tabla, "compras-lino")}><Download size={16} /> PDF</Button>
          <Button onClick={abrirNueva}><Plus size={16} /> Nueva compra</Button>
        </>} />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Compras registradas" value={compras.length} icon={<ShoppingCart size={22} />} tone="brand" />
        <StatCard label="Total confirmado" value={bs(totalConfirmadas)} tone="cyan" icon={<ShoppingCart size={22} />} />
        <StatCard label="Anuladas" value={compras.filter((c) => c.estado === "ANULADA").length} tone="red" icon={<Ban size={22} />} />
      </div>

      <Card className="p-5">
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select value={filtros.proveedor} onChange={(e) => setFiltros({ ...filtros, proveedor: e.target.value })}>
            <option value="">Todos los proveedores</option>
            {proveedores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </Select>
          <Select value={filtros.estado} onChange={(e) => setFiltros({ ...filtros, estado: e.target.value })}>
            <option value="">Todos los estados</option>
            <option value="CONFIRMADA">Confirmadas</option>
            <option value="ANULADA">Anuladas</option>
          </Select>
          <Input type="date" value={filtros.desde} onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })} />
          <Input type="date" value={filtros.hasta} onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })} />
          <Button variant="secondary" onClick={cargar}>Filtrar</Button>
        </div>
        <DataTable rows={compras} pageSize={12} searchKeys={["id"]}
          columns={[
            { key: "id", header: "N°", render: (c) => <span className="font-mono font-bold text-brand-700">#{c.id}</span> },
            { key: "fecha", header: "Fecha", render: (c) => fecha(c.fecha) },
            { key: "proveedor", header: "Proveedor", render: (c) => <span className="font-semibold">{c.proveedor.nombre}</span> },
            { key: "formaPago", header: "Pago", render: (c) => <Badge tone={c.formaPago === "CREDITO" ? "amber" : "slate"}>{et(c.formaPago)}</Badge> },
            { key: "items", header: "Ítems", align: "center", render: (c) => c._count.detalles },
            { key: "total", header: "Total", align: "right", render: (c) => <span className="font-bold tabular-nums">{bs(c.total)}</span> },
            { key: "estado", header: "Estado", render: (c) => <Badge tone={c.estado === "CONFIRMADA" ? "green" : "red"}>{et(c.estado)}</Badge> },
            { key: "usuario", header: "Usuario", render: (c) => <span className="text-xs">{c.usuario.nombre}</span> },
            { key: "acc", header: "", align: "right", render: (c) => (
              <div className="flex justify-end gap-1">
                <button title="Ver detalle" onClick={async () => setDetalle(await api.get(`/compras/${c.id}`))} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Eye size={16} /></button>
                {c.estado === "CONFIRMADA" && <button title="Anular" onClick={() => { setAnular(c); setMotivo(""); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Ban size={16} /></button>}
              </div>
            ) },
          ]} />
      </Card>

      {/* Nueva compra */}
      <Modal open={modal} onClose={() => setModal(false)} title="Nueva compra" size="xl"
        footer={<><div className="mr-auto text-sm text-slate-500">Total: <b className="text-lg text-slate-900">{bs(total)}</b></div><Button variant="secondary" onClick={() => setModal(false)}>Cancelar</Button><Button onClick={guardar} disabled={guardando}>{guardando ? "Confirmando…" : "Confirmar compra"}</Button></>}>
        <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Proveedor">
            <Select value={form.idProveedor} onChange={(e) => setForm({ ...form, idProveedor: e.target.value })}>
              <option value="">Seleccione…</option>
              {proveedores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </Select>
          </Field>
          <Field label="Forma de pago">
            <Select value={form.formaPago} onChange={(e) => setForm({ ...form, formaPago: e.target.value })}>
              {["EFECTIVO", "QR", "TRANSFERENCIA", "CREDITO"].map((f) => <option key={f} value={f}>{et(f)}</option>)}
            </Select>
          </Field>
          <Field label="Fecha"><Input type="date" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} /></Field>
        </div>
        <p className="label">Productos comprados</p>
        <div className="space-y-2">
          {lineas.map((l, i) => (
            <div key={i} className="grid grid-cols-12 items-center gap-2">
              <div className="col-span-6">
                <Select value={l.idProducto} onChange={(e) => setLinea(i, "idProducto", e.target.value)}>
                  <option value="">Producto…</option>
                  {productos.map((p) => <option key={p.id} value={p.id}>{p.codigo} · {p.nombre}</option>)}
                </Select>
              </div>
              <div className="col-span-2"><Input type="number" min="1" placeholder="Cant." value={l.cantidad} onChange={(e) => setLinea(i, "cantidad", e.target.value)} /></div>
              <div className="col-span-2"><Input type="number" min="0" step="0.01" placeholder="P. compra" value={l.precioCompra} onChange={(e) => setLinea(i, "precioCompra", e.target.value)} /></div>
              <div className="col-span-1 text-right text-sm font-semibold tabular-nums">{bs((Number(l.cantidad) || 0) * (Number(l.precioCompra) || 0))}</div>
              <div className="col-span-1 text-right">
                <button onClick={() => setLineas(lineas.filter((_, j) => j !== i))} disabled={lineas.length === 1} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
        </div>
        <Button variant="subtle" className="mt-3" onClick={() => setLineas([...lineas, { idProducto: "", cantidad: 1, precioCompra: "" }])}><Plus size={15} /> Agregar producto</Button>
        <div className="mt-4"><Field label="Observaciones"><Textarea rows={2} value={form.observaciones} onChange={(e) => setForm({ ...form, observaciones: e.target.value })} /></Field></div>
        <p className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700">Al confirmar: se registran movimientos de entrada, se recalcula el costo promedio ponderado y se genera el asiento <b>Dr Inventario / Cr Caja–Banco–Cuentas por pagar</b>.</p>
      </Modal>

      {/* Detalle */}
      <Modal open={!!detalle} onClose={() => setDetalle(null)} title={detalle ? `Compra #${detalle.id} · ${detalle.proveedor.nombre}` : ""} size="lg">
        {detalle && (
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-slate-500">
              <Badge tone={detalle.estado === "CONFIRMADA" ? "green" : "red"}>{et(detalle.estado)}</Badge>
              <span>{fechaHora(detalle.fecha)}</span><span>· {et(detalle.formaPago)}</span><span>· {detalle.usuario.nombre}</span>
            </div>
            <DataTable rows={detalle.detalles} searchable={false} dense pageSize={10}
              columns={[
                { key: "producto", header: "Producto", render: (d) => d.producto.nombre },
                { key: "cantidad", header: "Cant.", align: "right" },
                { key: "precioCompra", header: "P. compra", align: "right", render: (d) => bs(d.precioCompra) },
                { key: "subtotal", header: "Subtotal", align: "right", render: (d) => <b>{bs(d.subtotal)}</b> },
              ]}
              footer={<tr><td className="td" colSpan={3}>Total</td><td className="td text-right font-bold">{bs(detalle.total)}</td></tr>} />
            {detalle.asientos?.length > 0 && (
              <div className="mt-5">
                <p className="label">Asientos contables vinculados</p>
                {detalle.asientos.map((a: any) => (
                  <div key={a.id} className="mb-2 rounded-xl border border-slate-200 p-3">
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-700">Asiento N° {a.numeroAsiento} · {et(a.tipoAsiento)}</span>
                      <Badge tone={a.estado === "CONFIRMADO" ? "green" : a.estado === "ANULADO" ? "red" : "amber"}>{et(a.estado)}</Badge>
                    </div>
                    <table className="w-full text-xs">
                      <thead><tr className="text-slate-400"><th className="py-1 text-left">Cuenta</th><th className="text-right">Debe</th><th className="text-right">Haber</th></tr></thead>
                      <tbody>
                        {a.detalles.map((d: any) => (
                          <tr key={d.id} className="border-t border-slate-100">
                            <td className="py-1">{d.cuenta.codigoCuenta} · {d.cuenta.nombreCuenta}</td>
                            <td className="text-right tabular-nums">{Number(d.debe) > 0 ? bs(d.debe) : ""}</td>
                            <td className="text-right tabular-nums">{Number(d.haber) > 0 ? bs(d.haber) : ""}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmModal open={!!anular} onClose={() => setAnular(null)} onConfirm={confirmarAnular} title={`Anular compra #${anular?.id}`}
        message={<>
          <p>Se revertirá el stock y se generará un <b>asiento de reversión</b>. La compra original se conserva como ANULADA (nunca se elimina).</p>
          <div className="mt-3"><Field label="Motivo de anulación"><Textarea rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Devolución al proveedor, error de registro…" /></Field></div>
        </>} confirmText="Anular compra" />
    </div>
  );
}