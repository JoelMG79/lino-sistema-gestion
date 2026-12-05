import { useEffect, useMemo, useState } from "react";
import {
  Search, Plus, Minus, Trash2, ShoppingCart, Banknote, QrCode, Landmark, Eye, Ban,
  Wallet, Lock, CheckCircle2, Receipt, Download, Store, History, X,
} from "lucide-react";
import { api, qs } from "../lib/api";
import { bs, fecha, fechaHora, et, hoyISO } from "../lib/format";
import { PageHeader, Card, DataTable, Badge, Button, Modal, Field, Input, Select, Textarea, Spinner, ConfirmModal, Tabs, StatCard } from "../components/ui";
import { useToast } from "../context/ToastContext";
import { useAuth } from "../context/AuthContext";
import { boletoPDF } from "../lib/exports";

interface ItemCarrito { idProducto: number; nombre: string; codigo: string; precio: number; cantidad: number; stock: number; }

export default function Ventas() {
  const { esAdmin, usuario } = useAuth();
  const { notify } = useToast();
  const [tab, setTab] = useState("pos");
  const [productos, setProductos] = useState<any[]>([]);
  const [clientes, setClientes] = useState<any[]>([]);
  const [ventas, setVentas] = useState<any[]>([]);
  const [caja, setCaja] = useState<any>(null);
  const [historialCaja, setHistorialCaja] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);

  // POS
  const [busqueda, setBusqueda] = useState("");
  const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
  const [idCliente, setIdCliente] = useState("");
  const [metodo, setMetodo] = useState("EFECTIVO");
  const [confirmando, setConfirmando] = useState(false);
  const [ventaOk, setVentaOk] = useState<any>(null);

  // Historial
  const [filtros, setFiltros] = useState({ estado: "", desde: "", hasta: "" });
  const [detalle, setDetalle] = useState<any>(null);
  const [anular, setAnular] = useState<any>(null);
  const [motivo, setMotivo] = useState("");
  const [cerrarCajaModal, setCerrarCajaModal] = useState(false);
  const [obsCierre, setObsCierre] = useState("");

  const cargar = async () => {
    setCargando(true);
    try {
      const [p, c, v, cj] = await Promise.all([api.get("/productos"), api.get("/clientes"), api.get("/ventas"), api.get("/caja/estado")]);
      setProductos(p); setClientes(c); setVentas(v); setCaja(cj.abierta);
      if (esAdmin) setHistorialCaja(await api.get("/caja/historial"));
      if (!idCliente && c.length) setIdCliente(String((c.find((x: any) => x.nombre === "Consumidor Final") ?? c[0]).id));
    } finally { setCargando(false); }
  };
  useEffect(() => { cargar(); }, []);

  const productosFiltrados = useMemo(() => {
    const t = busqueda.toLowerCase();
    return productos.filter((p) => !t || p.nombre.toLowerCase().includes(t) || p.codigo.toLowerCase().includes(t) || p.marca.toLowerCase().includes(t));
  }, [productos, busqueda]);

  const total = carrito.reduce((s, i) => s + i.precio * i.cantidad, 0);

  const agregar = (p: any) => {
    if (p.stock === 0) { notify(`${p.nombre} está agotado.`, "warning"); return; }
    setCarrito((c) => {
      const ex = c.find((i) => i.idProducto === p.id);
      if (ex) {
        if (ex.cantidad >= p.stock) { notify(`Stock insuficiente: solo hay ${p.stock} unidad(es) de ${p.nombre}.`, "warning"); return c; }
        return c.map((i) => i.idProducto === p.id ? { ...i, cantidad: i.cantidad + 1 } : i);
      }
      return [...c, { idProducto: p.id, nombre: p.nombre, codigo: p.codigo, precio: Number(p.precio), cantidad: 1, stock: p.stock }];
    });
  };

  const cambiarCantidad = (id: number, delta: number) => {
    setCarrito((c) => c.flatMap((i) => {
      if (i.idProducto !== id) return [i];
      const nueva = i.cantidad + delta;
      if (nueva <= 0) return [];
      if (nueva > i.stock) { notify(`Stock insuficiente: máximo ${i.stock}.`, "warning"); return [i]; }
      return [{ ...i, cantidad: nueva }];
    }));
  };

  const confirmarVenta = async () => {
    if (carrito.length === 0) { notify("Agregue productos al carrito.", "warning"); return; }
    setConfirmando(true);
    try {
      const venta = await api.post("/ventas", {
        idCliente: idCliente ? Number(idCliente) : null, metodoPago: metodo,
        detalles: carrito.map((i) => ({ idProducto: i.idProducto, cantidad: i.cantidad })),
      });
      setVentaOk(venta);
      setCarrito([]);
      notify(`Venta #${venta.id} confirmada · Boleto ${venta.boleto.numeroComprobante}`);
      cargar();
    } catch (e: any) { notify(e.message, "error"); }
    finally { setConfirmando(false); }
  };

  const confirmarAnular = async () => {
    if (motivo.trim().length < 3) { notify("Describa el motivo de la anulación.", "error"); return; }
    try {
      await api.post(`/ventas/${anular.id}/anular`, { motivo });
      notify("Venta anulada: stock devuelto, boleto anulado y asiento de reversión generado.");
      setAnular(null); setMotivo(""); cargar();
    } catch (e: any) { notify(e.message, "error"); }
  };

  const cerrarCaja = async () => {
    try {
      const c = await api.post(`/caja/${caja.id}/cerrar`, { observaciones: obsCierre });
      notify(`Caja cerrada. Total del día: ${bs(c.totalGeneral)}.`);
      setCerrarCajaModal(false); setObsCierre(""); cargar();
    } catch (e: any) { notify(e.message, "error"); }
  };

  const descargarBoleto = async (boletoId: number) => {
    const b = await api.get(`/boletos/${boletoId}`);
    boletoPDF(b);
  };

  const ventasFiltradas = ventas.filter((v) => {
    if (filtros.estado && v.estado !== filtros.estado) return false;
    if (filtros.desde && v.fecha.slice(0, 10) < filtros.desde) return false;
    if (filtros.hasta && v.fecha.slice(0, 10) > filtros.hasta) return false;
    return true;
  });

  if (cargando) return <Spinner label="Preparando punto de venta…" />;

  return (
    <div>
      <PageHeader title="Ventas" subtitle="Punto de venta con emisión de boletos, descuento de stock y asiento contable automático." />
      <Tabs active={tab} onChange={setTab} tabs={[
        { key: "pos", label: "Punto de venta", icon: <Store size={15} /> },
        { key: "historial", label: `Historial (${ventas.length})`, icon: <History size={15} /> },
        ...(esAdmin ? [{ key: "caja", label: "Caja", icon: <Wallet size={15} /> }] : []),
      ]} />

      {tab === "pos" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
          {/* Catálogo */}
          <div className="xl:col-span-3">
            <Card className="p-4">
              <div className="relative mb-4">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre, código o marca…" className="pl-9" />
              </div>
              <div className="grid max-h-[62vh] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 2xl:grid-cols-3">
                {productosFiltrados.map((p) => (
                  <button key={p.id} onClick={() => agregar(p)} disabled={p.stock === 0}
                    className={`rounded-xl border p-3 text-left transition ${p.stock === 0 ? "cursor-not-allowed border-slate-200 bg-slate-50 opacity-60" : "border-slate-200 bg-white hover:border-brand-400 hover:shadow-md"}`}>
                    <div className="mb-1 flex items-start justify-between gap-2">
                      <p className="text-[13px] font-semibold leading-tight text-slate-800">{p.nombre}</p>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${p.stock === 0 ? "bg-red-100 text-red-700" : p.stock <= p.stockMinimo ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>{p.stock === 0 ? "Agotado" : `${p.stock} u.`}</span>
                    </div>
                    <p className="text-[11px] text-slate-400">{p.codigo} · {p.marca}</p>
                    <p className="mt-1.5 text-base font-black text-brand-700">{bs(p.precio)}</p>
                  </button>
                ))}
                {productosFiltrados.length === 0 && <p className="col-span-full py-10 text-center text-sm text-slate-400">Sin productos que coincidan.</p>}
              </div>
            </Card>
          </div>

          {/* Carrito */}
          <div className="xl:col-span-2">
            <Card className="flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800"><ShoppingCart size={16} className="text-brand-600" /> Carrito de venta</h3>
                {carrito.length > 0 && <button onClick={() => setCarrito([])} className="text-xs font-semibold text-red-500 hover:underline">Vaciar</button>}
              </div>
              <div className="max-h-72 flex-1 overflow-y-auto px-5 py-3">
                {carrito.length === 0 && <p className="py-8 text-center text-sm text-slate-400">Toque un producto para agregarlo.</p>}
                {carrito.map((i) => (
                  <div key={i.idProducto} className="mb-2 flex items-center gap-2 rounded-lg border border-slate-100 p-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-slate-800">{i.nombre}</p>
                      <p className="text-[11px] text-slate-400">{bs(i.precio)} c/u</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => cambiarCantidad(i.idProducto, -1)} className="rounded-md border border-slate-200 p-1 text-slate-500 hover:bg-slate-50"><Minus size={13} /></button>
                      <span className="w-7 text-center text-sm font-bold tabular-nums">{i.cantidad}</span>
                      <button onClick={() => cambiarCantidad(i.idProducto, 1)} className="rounded-md border border-slate-200 p-1 text-slate-500 hover:bg-slate-50"><Plus size={13} /></button>
                    </div>
                    <span className="w-20 text-right text-sm font-bold tabular-nums">{bs(i.precio * i.cantidad)}</span>
                    <button onClick={() => setCarrito((c) => c.filter((x) => x.idProducto !== i.idProducto))} className="rounded-md p-1 text-slate-300 hover:bg-red-50 hover:text-red-500"><Trash2 size={14} /></button>
                  </div>
                ))}
              </div>
              <div className="space-y-3 border-t border-slate-100 px-5 py-4">
                <Field label="Cliente">
                  <Select value={idCliente} onChange={(e) => setIdCliente(e.target.value)}>
                    {clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}{c.nit ? ` · ${c.nit}` : ""}</option>)}
                  </Select>
                </Field>
                <div>
                  <label className="label">Método de pago</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[["EFECTIVO", Banknote], ["QR", QrCode], ["TRANSFERENCIA", Landmark]].map(([m, I]: any) => (
                      <button key={m} onClick={() => setMetodo(m)}
                        className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-[11px] font-semibold transition ${metodo === m ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 text-slate-500 hover:bg-slate-50"}`}>
                        <I size={17} />{et(m)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-navy-900 px-4 py-3 text-white">
                  <span className="text-sm font-semibold">TOTAL</span>
                  <span className="text-2xl font-black tabular-nums">{bs(total)}</span>
                </div>
                <Button onClick={confirmarVenta} disabled={confirmando || carrito.length === 0} className="w-full !py-3 text-base">
                  {confirmando ? "Procesando…" : <><CheckCircle2 size={18} /> Confirmar venta y emitir boleto</>}
                </Button>
                {caja && <p className="text-center text-[11px] text-slate-400">Caja del {fecha(caja.fecha)} abierta · {caja._count?.ventas ?? 0} venta(s) · {bs(caja.totalGeneral)}</p>}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === "historial" && (
        <Card className="p-5">
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
            <Select value={filtros.estado} onChange={(e) => setFiltros({ ...filtros, estado: e.target.value })}>
              <option value="">Todos los estados</option>
              <option value="CONFIRMADA">Confirmadas</option>
              <option value="ANULADA">Anuladas</option>
            </Select>
            <Input type="date" value={filtros.desde} onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })} />
            <Input type="date" value={filtros.hasta} onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })} />
            <Button variant="secondary" onClick={() => setFiltros({ estado: "", desde: "", hasta: "" })}>Limpiar</Button>
          </div>
          <DataTable rows={ventasFiltradas} pageSize={12} searchKeys={["id"]}
            columns={[
              { key: "id", header: "N°", render: (v) => <span className="font-mono font-bold text-brand-700">#{v.id}</span> },
              { key: "fecha", header: "Fecha", render: (v) => <span className="whitespace-nowrap text-xs">{fechaHora(v.fecha)}</span> },
              { key: "cliente", header: "Cliente", render: (v) => v.cliente?.nombre ?? "Consumidor Final" },
              { key: "boleto", header: "Boleto", render: (v) => v.boleto ? <button onClick={() => descargarBoleto(v.boleto.id)} className="font-mono text-xs font-semibold text-brand-600 hover:underline">{v.boleto.numeroComprobante}</button> : "—" },
              { key: "metodoPago", header: "Pago", render: (v) => et(v.metodoPago) },
              { key: "total", header: "Total", align: "right", render: (v) => <span className="font-bold tabular-nums">{bs(v.total)}</span> },
              { key: "estado", header: "Estado", render: (v) => <Badge tone={v.estado === "CONFIRMADA" ? "green" : "red"}>{et(v.estado)}</Badge> },
              { key: "usuario", header: "Vendedor", render: (v) => <span className="text-xs">{v.usuario.nombre}</span> },
              { key: "acc", header: "", align: "right", render: (v) => (
                <div className="flex justify-end gap-1">
                  <button title="Ver detalle" onClick={async () => setDetalle(await api.get(`/ventas/${v.id}`))} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Eye size={16} /></button>
                  {v.boleto && <button title="Descargar boleto PDF" onClick={() => descargarBoleto(v.boleto.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Download size={16} /></button>}
                  {esAdmin && v.estado === "CONFIRMADA" && <button title="Anular venta" onClick={() => { setAnular(v); setMotivo(""); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Ban size={16} /></button>}
                </div>
              ) },
            ]} />
        </Card>
      )}

      {tab === "caja" && esAdmin && (
        <div>
          {caja ? (
            <Card className="mb-5 p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="flex items-center gap-2 text-sm font-bold text-emerald-700"><Wallet size={16} /> Caja abierta · {fecha(caja.fecha)}</p>
                  <p className="mt-1 text-xs text-slate-400">Apertura: {caja.usuarioApertura?.nombre} · {caja._count?.ventas ?? 0} venta(s) registradas</p>
                </div>
                <Button variant="danger" onClick={() => setCerrarCajaModal(true)}><Lock size={16} /> Cerrar caja del día</Button>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
                <StatCard label="Efectivo" value={bs(caja.totalEfectivo)} tone="green" icon={<Banknote size={20} />} />
                <StatCard label="QR" value={bs(caja.totalQR)} tone="cyan" icon={<QrCode size={20} />} />
                <StatCard label="Transferencia" value={bs(caja.totalTransferencia)} tone="brand" icon={<Landmark size={20} />} />
                <StatCard label="Total general" value={bs(caja.totalGeneral)} tone="purple" icon={<Wallet size={20} />} />
              </div>
              <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">Regla de negocio: no se puede abrir una nueva jornada de ventas sin cerrar la caja del día anterior. Los cierres confirmados no se modifican.</p>
            </Card>
          ) : (
            <Card className="mb-5 p-6 text-center">
              <Wallet size={28} className="mx-auto mb-2 text-slate-300" />
              <p className="text-sm font-semibold text-slate-600">No hay caja abierta.</p>
              <p className="text-xs text-slate-400">La caja se abre automáticamente con la primera venta del día.</p>
            </Card>
          )}
          <Card className="p-5">
            <h3 className="mb-4 text-sm font-bold text-slate-800">Historial de cierres</h3>
            <DataTable rows={historialCaja} pageSize={10} searchable={false}
              columns={[
                { key: "fecha", header: "Jornada", render: (c) => fecha(c.fecha) },
                { key: "estado", header: "Estado", render: (c) => <Badge tone={c.estado === "ABIERTO" ? "green" : "slate"}>{et(c.estado)}</Badge> },
                { key: "totalEfectivo", header: "Efectivo", align: "right", render: (c) => bs(c.totalEfectivo) },
                { key: "totalQR", header: "QR", align: "right", render: (c) => bs(c.totalQR) },
                { key: "totalTransferencia", header: "Transf.", align: "right", render: (c) => bs(c.totalTransferencia) },
                { key: "totalGeneral", header: "Total", align: "right", render: (c) => <b className="tabular-nums">{bs(c.totalGeneral)}</b> },
                { key: "cierre", header: "Cerrada", render: (c) => c.fechaCierre ? <span className="text-xs">{fechaHora(c.fechaCierre)}<br />{c.usuarioCierre?.nombre}</span> : "—" },
              ]} />
          </Card>
        </div>
      )}

      {/* Venta confirmada */}
      <Modal open={!!ventaOk} onClose={() => setVentaOk(null)} title="Venta confirmada" size="sm"
        footer={<><Button variant="secondary" onClick={() => setVentaOk(null)}>Nueva venta</Button>{ventaOk?.boleto && <Button onClick={() => descargarBoleto(ventaOk.boleto.id)}><Receipt size={16} /> Boleto PDF</Button>}</>}>
        {ventaOk && (
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600"><CheckCircle2 size={30} /></div>
            <p className="text-lg font-black text-slate-900">{bs(ventaOk.total)}</p>
            <p className="mt-1 text-sm text-slate-500">Venta #{ventaOk.id} · {et(ventaOk.metodoPago)}</p>
            <p className="mt-2 font-mono text-sm font-bold text-brand-700">{ventaOk.boleto?.numeroComprobante}</p>
            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">Stock descontado, movimientos registrados y asiento contable generado (ingreso + costo de ventas).</p>
          </div>
        )}
      </Modal>

      {/* Detalle de venta */}
      <Modal open={!!detalle} onClose={() => setDetalle(null)} title={detalle ? `Venta #${detalle.id}` : ""} size="lg">
        {detalle && (
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-slate-500">
              <Badge tone={detalle.estado === "CONFIRMADA" ? "green" : "red"}>{et(detalle.estado)}</Badge>
              <span>{fechaHora(detalle.fecha)}</span><span>· {detalle.cliente?.nombre ?? "Consumidor Final"}</span><span>· {et(detalle.metodoPago)}</span><span>· {detalle.usuario.nombre}</span>
            </div>
            <DataTable rows={detalle.detalles} searchable={false} dense pageSize={10}
              columns={[
                { key: "producto", header: "Producto", render: (d) => d.producto.nombre },
                { key: "cantidad", header: "Cant.", align: "right" },
                { key: "precioUnitario", header: "P. unitario", align: "right", render: (d) => bs(d.precioUnitario) },
                { key: "costoUnitario", header: "Costo", align: "right", render: (d) => <span className="text-slate-400">{bs(d.costoUnitario)}</span> },
                { key: "subtotal", header: "Subtotal", align: "right", render: (d) => <b>{bs(d.subtotal)}</b> },
              ]}
              footer={<tr><td className="td" colSpan={4}>Total</td><td className="td text-right font-bold">{bs(detalle.total)}</td></tr>} />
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

      {/* Anular */}
      <ConfirmModal open={!!anular} onClose={() => setAnular(null)} onConfirm={confirmarAnular} title={`Anular venta #${anular?.id}`}
        message={<>
          <p>Se devolverá el stock, se anulará el boleto y se generará un <b>asiento de reversión</b>. La venta original se conserva como ANULADA.</p>
          <div className="mt-3"><Field label="Motivo de anulación"><Textarea rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Devolución del cliente, error de cobro…" /></Field></div>
        </>} confirmText="Anular venta" />

      {/* Cierre de caja */}
      <ConfirmModal open={cerrarCajaModal} onClose={() => setCerrarCajaModal(false)} onConfirm={cerrarCaja} title="Cerrar caja del día" danger={false}
        message={<>
          <p>Se consolidarán los totales por método de pago de las ventas confirmadas. El cierre <b>no podrá modificarse</b> después.</p>
          <div className="mt-3"><Field label="Observaciones (opcional)"><Textarea rows={2} value={obsCierre} onChange={(e) => setObsCierre(e.target.value)} /></Field></div>
        </>} confirmText="Cerrar caja" />
    </div>
  );
}