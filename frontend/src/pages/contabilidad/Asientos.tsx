import { useEffect, useMemo, useState } from "react";
import { Plus, Eye, Ban, CheckCircle2, Trash2, NotebookPen, Download, FileSpreadsheet } from "lucide-react";
import { api, qs } from "../../lib/api";
import { bs, fecha, et, hoyISO } from "../../lib/format";
import { PageHeader, Card, DataTable, Badge, Button, Modal, Field, Input, Select, Textarea, Spinner, ConfirmModal } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import { exportarPDF, exportarExcel } from "../../lib/exports";

const LINEA_VACIA = { idCuenta: "", glosaLinea: "", debe: "", haber: "" };

export default function Asientos() {
  const { notify } = useToast();
  const [asientos, setAsientos] = useState<any[]>([]);
  const [cuentas, setCuentas] = useState<any[]>([]);
  const [periodos, setPeriodos] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtros, setFiltros] = useState({ periodo: "", tipo: "", estado: "" });
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<any>({ fechaAsiento: hoyISO(), glosaGeneral: "", estado: "BORRADOR" });
  const [lineas, setLineas] = useState<any[]>([{ ...LINEA_VACIA }, { ...LINEA_VACIA }]);
  const [guardando, setGuardando] = useState(false);
  const [detalle, setDetalle] = useState<any>(null);
  const [anular, setAnular] = useState<any>(null);
  const [motivo, setMotivo] = useState("");
  const [confirmar, setConfirmar] = useState<any>(null);

  const cargar = () => {
    setCargando(true);
    Promise.all([api.get("/contabilidad/asientos" + qs(filtros)), api.get("/contabilidad/plan"), api.get("/contabilidad/periodos")])
      .then(([a, c, p]) => { setAsientos(a); setCuentas(c.filter((x: any) => x.aceptaMovimiento)); setPeriodos(p); })
      .finally(() => setCargando(false));
  };
  useEffect(cargar, []);

  const totDebe = useMemo(() => lineas.reduce((s, l) => s + (Number(l.debe) || 0), 0), [lineas]);
  const totHaber = useMemo(() => lineas.reduce((s, l) => s + (Number(l.haber) || 0), 0), [lineas]);
  const cuadrado = Math.abs(totDebe - totHaber) < 0.005 && totDebe > 0;

  const abrirNuevo = () => {
    setEditId(null);
    setForm({ fechaAsiento: hoyISO(), glosaGeneral: "", estado: "BORRADOR" });
    setLineas([{ ...LINEA_VACIA }, { ...LINEA_VACIA }]);
    setModal(true);
  };

  const abrirEditar = (a: any) => {
    setEditId(a.id);
    setForm({ fechaAsiento: a.fechaAsiento.slice(0, 10), glosaGeneral: a.glosaGeneral, estado: a.estado });
    setLineas(a.detalles.map((d: any) => ({ idCuenta: String(d.idCuenta), glosaLinea: d.glosaLinea, debe: Number(d.debe) ? String(d.debe) : "", haber: Number(d.haber) ? String(d.haber) : "" })));
    setModal(true);
  };

  const setLinea = (i: number, k: string, v: string) => {
    const nuevas = [...lineas];
    nuevas[i] = { ...nuevas[i], [k]: v };
    if (k === "debe" && v) nuevas[i].haber = "";
    if (k === "haber" && v) nuevas[i].debe = "";
    setLineas(nuevas);
  };

  const guardar = async (estado: string) => {
    if (form.glosaGeneral.trim().length < 3) { notify("Ingrese la glosa general del asiento.", "error"); return; }
    const validas = lineas.filter((l) => l.idCuenta && ((Number(l.debe) || 0) > 0 || (Number(l.haber) || 0) > 0));
    if (validas.length < 2) { notify("Un asiento requiere al menos dos líneas con importe.", "error"); return; }
    if (estado === "CONFIRMADO" && !cuadrado) { notify("El asiento no está cuadrado: DEBE debe ser igual a HABER.", "error"); return; }
    setGuardando(true);
    const body = {
      fechaAsiento: form.fechaAsiento, glosaGeneral: form.glosaGeneral, estado,
      detalles: validas.map((l) => ({ idCuenta: Number(l.idCuenta), glosaLinea: l.glosaLinea, debe: Number(l.debe) || 0, haber: Number(l.haber) || 0 })),
    };
    try {
      if (editId) { await api.put(`/contabilidad/asientos/${editId}`, body); if (estado === "CONFIRMADO") await api.post(`/contabilidad/asientos/${editId}/confirmar`); notify("Asiento actualizado."); }
      else { const a = await api.post("/contabilidad/asientos", body); notify(`Asiento N° ${a.numeroAsiento} creado (${et(estado)}).`); }
      setModal(false); cargar();
    } catch (e: any) { notify(e.message, "error"); }
    finally { setGuardando(false); }
  };

  const confirmarAsiento = async () => {
    try { await api.post(`/contabilidad/asientos/${confirmar.id}/confirmar`); notify("Asiento confirmado y contabilizado."); setConfirmar(null); cargar(); }
    catch (e: any) { notify(e.message, "error"); }
  };

  const confirmarAnular = async () => {
    if (motivo.trim().length < 3) { notify("Describa el motivo de la anulación.", "error"); return; }
    try {
      await api.post(`/contabilidad/asientos/${anular.id}/anular`, { motivo });
      notify("Asiento anulado mediante reversión. El original se conserva.");
      setAnular(null); setMotivo(""); cargar();
    } catch (e: any) { notify(e.message, "error"); }
  };

  const tabla = {
    titulo: "Asientos contables", subtitulo: `${asientos.length} asientos`,
    columnas: ["N°", "Fecha", "Glosa", "Tipo", "Debe (Bs)", "Haber (Bs)", "Estado", "Periodo"],
    filas: asientos.map((a) => {
      const d = a.detalles.reduce((s: number, x: any) => s + Number(x.debe), 0);
      const h = a.detalles.reduce((s: number, x: any) => s + Number(x.haber), 0);
      return [a.numeroAsiento, fecha(a.fechaAsiento), a.glosaGeneral, et(a.tipoAsiento), d.toFixed(2), h.toFixed(2), et(a.estado), a.periodo.nombrePeriodo];
    }),
  };

  if (cargando) return <Spinner />;
  return (
    <div>
      <PageHeader title="Asientos contables" subtitle="Partida doble obligatoria (DEBE = HABER). Los asientos confirmados no se eliminan: se anulan mediante reversión."
        actions={<>
          <Button variant="secondary" onClick={() => exportarExcel(tabla, "asientos-contables")}><FileSpreadsheet size={16} /> Excel</Button>
          <Button variant="secondary" onClick={() => exportarPDF(tabla, "asientos-contables")}><Download size={16} /> PDF</Button>
          <Button onClick={abrirNuevo}><Plus size={16} /> Nuevo asiento</Button>
        </>} />
      <Card className="p-5">
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <Select value={filtros.periodo} onChange={(e) => setFiltros({ ...filtros, periodo: e.target.value })}>
            <option value="">Todos los periodos</option>
            {periodos.map((p) => <option key={p.id} value={p.id}>{p.nombrePeriodo}</option>)}
          </Select>
          <Select value={filtros.tipo} onChange={(e) => setFiltros({ ...filtros, tipo: e.target.value })}>
            <option value="">Todos los tipos</option>
            {["MANUAL", "AUTOMATICO_VENTA", "AUTOMATICO_COMPRA", "REVERSION_VENTA", "REVERSION_COMPRA", "REVERSION_MANUAL"].map((t) => <option key={t} value={t}>{et(t)}</option>)}
          </Select>
          <Select value={filtros.estado} onChange={(e) => setFiltros({ ...filtros, estado: e.target.value })}>
            <option value="">Todos los estados</option>
            {["BORRADOR", "CONFIRMADO", "ANULADO"].map((t) => <option key={t} value={t}>{et(t)}</option>)}
          </Select>
          <Button variant="secondary" onClick={cargar}>Filtrar</Button>
        </div>
        <DataTable rows={asientos} pageSize={12} searchKeys={["glosaGeneral"]}
          columns={[
            { key: "numero", header: "N°", render: (a) => <span className="font-mono font-bold text-brand-700">{a.numeroAsiento}</span> },
            { key: "fecha", header: "Fecha", render: (a) => fecha(a.fechaAsiento) },
            { key: "glosa", header: "Glosa", render: (a) => <span className="block max-w-64 truncate" title={a.glosaGeneral}>{a.glosaGeneral}</span> },
            { key: "tipo", header: "Tipo", render: (a) => <Badge tone={a.tipoAsiento.startsWith("AUTOMATICO") ? "cyan" : a.tipoAsiento.startsWith("REVERSION") ? "amber" : "slate"}>{et(a.tipoAsiento)}</Badge> },
            { key: "debe", header: "Debe", align: "right", render: (a) => <span className="tabular-nums">{bs(a.detalles.reduce((s: number, d: any) => s + Number(d.debe), 0))}</span> },
            { key: "haber", header: "Haber", align: "right", render: (a) => <span className="tabular-nums">{bs(a.detalles.reduce((s: number, d: any) => s + Number(d.haber), 0))}</span> },
            { key: "estado", header: "Estado", render: (a) => <Badge tone={a.estado === "CONFIRMADO" ? "green" : a.estado === "BORRADOR" ? "amber" : "red"}>{et(a.estado)}</Badge> },
            { key: "acc", header: "", align: "right", render: (a) => (
              <div className="flex justify-end gap-1">
                <button title="Ver detalle" onClick={async () => setDetalle(await api.get(`/contabilidad/asientos/${a.id}`))} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Eye size={16} /></button>
                {a.estado === "BORRADOR" && <>
                  <button title="Editar" onClick={() => abrirEditar(a)} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><NotebookPen size={16} /></button>
                  <button title="Confirmar" onClick={() => setConfirmar(a)} className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600"><CheckCircle2 size={16} /></button>
                </>}
                {a.estado === "CONFIRMADO" && <button title="Anular (reversión)" onClick={() => { setAnular(a); setMotivo(""); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Ban size={16} /></button>}
              </div>
            ) },
          ]} />
      </Card>

      {/* Editor de asiento */}
      <Modal open={modal} onClose={() => setModal(false)} title={editId ? `Editar asiento (borrador)` : "Nuevo asiento contable"} size="xl"
        footer={<>
          <div className={`mr-auto flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-bold ${cuadrado ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
            {cuadrado ? <CheckCircle2 size={16} /> : <Ban size={16} />}
            Debe {bs(totDebe)} · Haber {bs(totHaber)} {cuadrado ? "· CUADRADO" : "· DESCUADRADO"}
          </div>
          <Button variant="secondary" onClick={() => setModal(false)}>Cancelar</Button>
          <Button variant="secondary" onClick={() => guardar("BORRADOR")} disabled={guardando}>Guardar borrador</Button>
          <Button onClick={() => guardar("CONFIRMADO")} disabled={guardando || !cuadrado}>{guardando ? "Guardando…" : "Confirmar asiento"}</Button>
        </>}>
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Fecha del asiento"><Input type="date" value={form.fechaAsiento} onChange={(e) => setForm({ ...form, fechaAsiento: e.target.value })} /></Field>
          <div className="sm:col-span-2"><Field label="Glosa general"><Input value={form.glosaGeneral} onChange={(e) => setForm({ ...form, glosaGeneral: e.target.value })} placeholder="Descripción de la operación…" /></Field></div>
        </div>
        <div className="mb-2 grid grid-cols-12 gap-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">
          <span className="col-span-4">Cuenta</span><span className="col-span-4">Glosa de línea</span><span className="col-span-2 text-right">Debe (Bs)</span><span className="col-span-1 text-right">Haber (Bs)</span><span className="col-span-1" />
        </div>
        <div className="space-y-2">
          {lineas.map((l, i) => (
            <div key={i} className="grid grid-cols-12 items-center gap-2">
              <div className="col-span-4">
                <Select value={l.idCuenta} onChange={(e) => setLinea(i, "idCuenta", e.target.value)}>
                  <option value="">Cuenta…</option>
                  {cuentas.map((c) => <option key={c.id} value={c.id}>{c.codigoCuenta} · {c.nombreCuenta}</option>)}
                </Select>
              </div>
              <div className="col-span-4"><Input value={l.glosaLinea} onChange={(e) => setLinea(i, "glosaLinea", e.target.value)} placeholder="Detalle…" /></div>
              <div className="col-span-2"><Input type="number" min="0" step="0.01" className="text-right" value={l.debe} onChange={(e) => setLinea(i, "debe", e.target.value)} /></div>
              <div className="col-span-1"><Input type="number" min="0" step="0.01" className="text-right" value={l.haber} onChange={(e) => setLinea(i, "haber", e.target.value)} /></div>
              <div className="col-span-1 text-right">
                <button onClick={() => setLineas(lineas.filter((_, j) => j !== i))} disabled={lineas.length <= 2} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
        </div>
        <Button variant="subtle" className="mt-3" onClick={() => setLineas([...lineas, { ...LINEA_VACIA }])}><Plus size={15} /> Agregar línea</Button>
        <p className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700">Reglas: cada línea lleva importe solo en el Debe o en el Haber; solo cuentas que aceptan movimiento; la fecha debe caer en un periodo ABIERTO; al confirmar se exige DEBE = HABER.</p>
      </Modal>

      {/* Detalle */}
      <Modal open={!!detalle} onClose={() => setDetalle(null)} title={detalle ? `Asiento N° ${detalle.numeroAsiento} · ${detalle.periodo.nombrePeriodo}` : ""} size="lg">
        {detalle && (
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-slate-500">
              <Badge tone={detalle.estado === "CONFIRMADO" ? "green" : detalle.estado === "BORRADOR" ? "amber" : "red"}>{et(detalle.estado)}</Badge>
              <Badge tone="slate">{et(detalle.tipoAsiento)}</Badge>
              <span>{fecha(detalle.fechaAsiento)}</span><span>· {detalle.usuario.nombre}</span>
            </div>
            <p className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">{detalle.glosaGeneral}</p>
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-400"><tr><th className="px-3 py-2 text-left">Cuenta</th><th className="px-3 py-2 text-left">Glosa</th><th className="px-3 py-2 text-right">Debe</th><th className="px-3 py-2 text-right">Haber</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {detalle.detalles.map((d: any) => (
                  <tr key={d.id}>
                    <td className="px-3 py-2"><span className="font-mono text-xs font-bold">{d.cuenta.codigoCuenta}</span> {d.cuenta.nombreCuenta}</td>
                    <td className="px-3 py-2 text-xs text-slate-500">{d.glosaLinea || "—"}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{Number(d.debe) > 0 ? bs(d.debe) : ""}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{Number(d.haber) > 0 ? bs(d.haber) : ""}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-slate-200 font-bold">
                <tr>
                  <td className="px-3 py-2" colSpan={2}>TOTALES</td>
                  <td className="px-3 py-2 text-right tabular-nums">{bs(detalle.detalles.reduce((s: number, d: any) => s + Number(d.debe), 0))}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{bs(detalle.detalles.reduce((s: number, d: any) => s + Number(d.haber), 0))}</td>
                </tr>
              </tfoot>
            </table>
            {(detalle.venta || detalle.compra) && <p className="mt-3 text-xs text-slate-400">Vinculado a {detalle.venta ? `venta #${detalle.venta.id}` : `compra #${detalle.compra.id}`}.</p>}
            {detalle.asientoOrigen && <p className="mt-1 text-xs text-amber-600">Reversión del asiento N° {detalle.asientoOrigen.numeroAsiento}.</p>}
          </div>
        )}
      </Modal>

      <ConfirmModal open={!!confirmar} onClose={() => setConfirmar(null)} onConfirm={confirmarAsiento} title="Confirmar asiento" danger={false}
        message={<>¿Confirmar el asiento N° <b>{confirmar?.numeroAsiento}</b>? Se validará la partida doble y quedará contabilizado de forma irreversible (solo podrá anularse por reversión).</>} confirmText="Confirmar" />

      <ConfirmModal open={!!anular} onClose={() => setAnular(null)} onConfirm={confirmarAnular} title={`Anular asiento N° ${anular?.numeroAsiento}`}
        message={<>
          <p>Se generará un <b>asiento de reversión</b> con los importes invertidos. El asiento original se conserva como ANULADO.</p>
          <div className="mt-3"><Field label="Motivo"><Textarea rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></Field></div>
        </>} confirmText="Anular por reversión" />
    </div>
  );
}