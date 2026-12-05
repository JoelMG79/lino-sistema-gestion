import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, BookOpen, Download, FileSpreadsheet } from "lucide-react";
import { api } from "../../lib/api";
import { et } from "../../lib/format";
import { PageHeader, Card, DataTable, Badge, Button, Modal, Field, Input, Select, Spinner, ConfirmModal } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import { exportarPDF, exportarExcel } from "../../lib/exports";

const TIPOS = ["ACTIVO", "PASIVO", "PATRIMONIO", "INGRESO", "GASTO", "COSTO"];
const TONO_TIPO: Record<string, string> = { ACTIVO: "brand", PASIVO: "amber", PATRIMONIO: "purple", INGRESO: "green", GASTO: "red", COSTO: "cyan" };

export default function PlanCuentas() {
  const { notify } = useToast();
  const [cuentas, setCuentas] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<any>({ codigoCuenta: "", nombreCuenta: "", tipoCuenta: "ACTIVO", idCuentaPadre: "", aceptaMovimiento: true });
  const [eliminar, setEliminar] = useState<any>(null);

  const cargar = () => { setCargando(true); api.get("/contabilidad/plan").then(setCuentas).finally(() => setCargando(false)); };
  useEffect(cargar, []);

  const guardar = async () => {
    if (!form.codigoCuenta.trim() || form.nombreCuenta.trim().length < 2) { notify("Complete código y nombre de la cuenta.", "error"); return; }
    const body = { codigoCuenta: form.codigoCuenta.trim(), nombreCuenta: form.nombreCuenta.trim(), tipoCuenta: form.tipoCuenta, idCuentaPadre: form.idCuentaPadre ? Number(form.idCuentaPadre) : null, aceptaMovimiento: form.aceptaMovimiento };
    try {
      if (editId) await api.put(`/contabilidad/plan/${editId}`, body); else await api.post("/contabilidad/plan", body);
      notify(editId ? "Cuenta actualizada." : "Cuenta creada en el plan.");
      setModal(false); cargar();
    } catch (e: any) { notify(e.message, "error"); }
  };

  const borrar = async () => {
    try { await api.del(`/contabilidad/plan/${eliminar.id}`); notify("Cuenta eliminada."); setEliminar(null); cargar(); }
    catch (e: any) { notify(e.message, "error"); setEliminar(null); }
  };

  const tabla = {
    titulo: "Plan de cuentas", subtitulo: `${cuentas.length} cuentas · estructura jerárquica`,
    columnas: ["Código", "Cuenta", "Tipo", "Naturaleza", "Nivel", "Acepta movimiento"],
    filas: cuentas.map((c) => [c.codigoCuenta, "  ".repeat(c.nivel - 1) + c.nombreCuenta, et(c.tipoCuenta), et(c.naturaleza), c.nivel, c.aceptaMovimiento ? "Sí" : "No (agrupadora)"]),
  };

  if (cargando) return <Spinner />;
  return (
    <div>
      <PageHeader title="Plan de cuentas" subtitle="Estructura jerárquica (cuenta padre → subcuentas). Solo las cuentas que aceptan movimiento reciben asientos."
        actions={<>
          <Button variant="secondary" onClick={() => exportarExcel(tabla, "plan-cuentas")}><FileSpreadsheet size={16} /> Excel</Button>
          <Button variant="secondary" onClick={() => exportarPDF(tabla, "plan-cuentas")}><Download size={16} /> PDF</Button>
          <Button onClick={() => { setEditId(null); setForm({ codigoCuenta: "", nombreCuenta: "", tipoCuenta: "ACTIVO", idCuentaPadre: "", aceptaMovimiento: true }); setModal(true); }}><Plus size={16} /> Nueva cuenta</Button>
        </>} />
      <Card className="p-5">
        <DataTable rows={cuentas} pageSize={30} searchKeys={["codigoCuenta", "nombreCuenta"]}
          columns={[
            { key: "codigo", header: "Código", render: (c) => <span className="font-mono text-sm font-bold text-slate-700" style={{ paddingLeft: (c.nivel - 1) * 16 }}>{c.codigoCuenta}</span> },
            { key: "nombre", header: "Cuenta", render: (c) => (
              <span className={c.nivel === 1 ? "font-black uppercase tracking-wide text-slate-900" : c.nivel === 2 ? "font-semibold text-slate-700" : "text-slate-600"} style={{ paddingLeft: (c.nivel - 1) * 16 }}>
                {c.nombreCuenta}
              </span>
            ) },
            { key: "tipo", header: "Tipo", render: (c) => <Badge tone={TONO_TIPO[c.tipoCuenta]}>{et(c.tipoCuenta)}</Badge> },
            { key: "naturaleza", header: "Naturaleza", render: (c) => <span className="text-xs text-slate-500">{et(c.naturaleza)}</span> },
            { key: "movimiento", header: "Movimientos", align: "center", render: (c) => c.aceptaMovimiento ? <Badge tone="green">Sí</Badge> : <Badge tone="slate">Agrupadora</Badge> },
            { key: "acc", header: "", align: "right", render: (c) => (
              <div className="flex justify-end gap-1">
                <button title="Editar" onClick={() => { setEditId(c.id); setForm({ codigoCuenta: c.codigoCuenta, nombreCuenta: c.nombreCuenta, tipoCuenta: c.tipoCuenta, idCuentaPadre: c.idCuentaPadre ? String(c.idCuentaPadre) : "", aceptaMovimiento: c.aceptaMovimiento }); setModal(true); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Pencil size={16} /></button>
                <button title="Eliminar" onClick={() => setEliminar(c)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>
              </div>
            ) },
          ]} />
      </Card>

      <Modal open={modal} onClose={() => setModal(false)} title={editId ? "Editar cuenta" : "Nueva cuenta contable"} size="md"
        footer={<><Button variant="secondary" onClick={() => setModal(false)}>Cancelar</Button><Button onClick={guardar}>Guardar</Button></>}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Código" hint="Ej.: 1.1.05 para una subcuenta de activo corriente."><Input value={form.codigoCuenta} onChange={(e) => setForm({ ...form, codigoCuenta: e.target.value })} disabled={!!editId} className="font-mono" /></Field>
          <Field label="Tipo de cuenta">
            <Select value={form.tipoCuenta} onChange={(e) => setForm({ ...form, tipoCuenta: e.target.value })}>
              {TIPOS.map((t) => <option key={t} value={t}>{et(t)}</option>)}
            </Select>
          </Field>
          <div className="sm:col-span-2"><Field label="Nombre de la cuenta"><Input value={form.nombreCuenta} onChange={(e) => setForm({ ...form, nombreCuenta: e.target.value })} /></Field></div>
          <Field label="Cuenta padre (opcional)">
            <Select value={form.idCuentaPadre} onChange={(e) => setForm({ ...form, idCuentaPadre: e.target.value })}>
              <option value="">Ninguna (nivel 1)</option>
              {cuentas.filter((c) => !c.aceptaMovimiento && c.id !== editId).map((c) => <option key={c.id} value={c.id}>{c.codigoCuenta} · {c.nombreCuenta}</option>)}
            </Select>
          </Field>
          <Field label="¿Acepta movimientos?">
            <Select value={form.aceptaMovimiento ? "si" : "no"} onChange={(e) => setForm({ ...form, aceptaMovimiento: e.target.value === "si" })}>
              <option value="si">Sí — cuenta de detalle</option>
              <option value="no">No — cuenta agrupadora</option>
            </Select>
          </Field>
        </div>
        <p className="mt-4 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700">La naturaleza se asigna automáticamente: DEUDORA para activos, gastos y costos; ACREEDORA para pasivos, patrimonio e ingresos.</p>
      </Modal>

      <ConfirmModal open={!!eliminar} onClose={() => setEliminar(null)} onConfirm={borrar} title="Eliminar cuenta"
        message={<>¿Eliminar <b>{eliminar?.codigoCuenta} · {eliminar?.nombreCuenta}</b>? Solo es posible si no tiene movimientos ni subcuentas.</>} confirmText="Eliminar" />
    </div>
  );
}