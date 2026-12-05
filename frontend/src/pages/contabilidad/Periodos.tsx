import { useEffect, useState } from "react";
import { Plus, Lock, LockOpen, CalendarRange } from "lucide-react";
import { api } from "../../lib/api";
import { bs, fecha, fechaHora, et } from "../../lib/format";
import { PageHeader, Card, DataTable, Badge, Button, Modal, Field, Input, Select, Spinner, ConfirmModal } from "../../components/ui";
import { useToast } from "../../context/ToastContext";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

export default function Periodos() {
  const { notify } = useToast();
  const [periodos, setPeriodos] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ anio: String(new Date().getFullYear()), mes: String(new Date().getMonth() + 1) });
  const [cerrar, setCerrar] = useState<any>(null);
  const [abrir, setAbrir] = useState<any>(null);

  const cargar = () => { setCargando(true); api.get("/contabilidad/periodos").then(setPeriodos).finally(() => setCargando(false)); };
  useEffect(cargar, []);

  const crear = async () => {
    try {
      await api.post("/contabilidad/periodos", { anio: Number(form.anio), mes: Number(form.mes) });
      notify("Periodo creado y abierto.");
      setModal(false); cargar();
    } catch (e: any) { notify(e.message, "error"); }
  };

  const confirmarCerrar = async () => {
    try {
      await api.post(`/contabilidad/periodos/${cerrar.id}/cerrar`);
      notify(`Periodo ${cerrar.nombrePeriodo} cerrado. Ya no admite nuevos asientos.`);
      setCerrar(null); cargar();
    } catch (e: any) { notify(e.message, "error"); }
  };

  const confirmarAbrir = async () => {
    try {
      await api.post(`/contabilidad/periodos/${abrir.id}/abrir`);
      notify(`Periodo ${abrir.nombrePeriodo} reabierto.`);
      setAbrir(null); cargar();
    } catch (e: any) { notify(e.message, "error"); }
  };

  if (cargando) return <Spinner />;
  return (
    <div>
      <PageHeader title="Periodos contables" subtitle="Un periodo por mes. Al cerrarlo se bloquean nuevos asientos y se valida que todo esté cuadrado."
        actions={<Button onClick={() => setModal(true)}><Plus size={16} /> Nuevo periodo</Button>} />
      <Card className="p-5">
        <DataTable rows={periodos} pageSize={15} searchable={false}
          columns={[
            { key: "nombre", header: "Periodo", render: (p) => <div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><CalendarRange size={16} /></div><span className="font-bold">{p.nombrePeriodo}</span></div> },
            { key: "rango", header: "Rango", render: (p) => <span className="text-xs text-slate-500">{fecha(p.fechaInicio)} → {fecha(p.fechaFin)}</span> },
            { key: "estado", header: "Estado", render: (p) => <Badge tone={p.estado === "ABIERTO" ? "green" : "slate"}>{et(p.estado)}</Badge> },
            { key: "asientos", header: "Asientos", align: "center", render: (p) => <span className="font-bold tabular-nums">{p.cantidadAsientos}</span> },
            { key: "movimientos", header: "Movimientos (Debe)", align: "right", render: (p) => <span className="tabular-nums">{bs(p.totalMovimientos)}</span> },
            { key: "cierre", header: "Cerrado", render: (p) => p.cerradoEn ? <span className="text-xs">{fechaHora(p.cerradoEn)}</span> : "—" },
            { key: "acc", header: "", align: "right", render: (p) => p.estado === "ABIERTO"
              ? <Button variant="secondary" className="!px-3 !py-1.5 text-xs" onClick={() => setCerrar(p)}><Lock size={13} /> Cerrar</Button>
              : <Button variant="subtle" className="!px-3 !py-1.5 text-xs" onClick={() => setAbrir(p)}><LockOpen size={13} /> Reabrir</Button> },
          ]} />
      </Card>

      <Modal open={modal} onClose={() => setModal(false)} title="Nuevo periodo contable" size="sm"
        footer={<><Button variant="secondary" onClick={() => setModal(false)}>Cancelar</Button><Button onClick={crear}>Crear periodo</Button></>}>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Mes">
            <Select value={form.mes} onChange={(e) => setForm({ ...form, mes: e.target.value })}>
              {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </Select>
          </Field>
          <Field label="Año"><Input type="number" min="2000" max="2100" value={form.anio} onChange={(e) => setForm({ ...form, anio: e.target.value })} /></Field>
        </div>
      </Modal>

      <ConfirmModal open={!!cerrar} onClose={() => setCerrar(null)} onConfirm={confirmarCerrar} title={`Cerrar ${cerrar?.nombrePeriodo}`}
        message={<>
          <p>Se verificará que no existan asientos en borrador ni descuadrados. Una vez cerrado, <b>no se podrán registrar asientos con fecha dentro del periodo</b>.</p>
          <p className="mt-2 text-xs text-slate-400">Asientos: {cerrar?.cantidadAsientos} · Movimientos: {bs(cerrar?.totalMovimientos ?? 0)}</p>
        </>} confirmText="Cerrar periodo" danger={false} />

      <ConfirmModal open={!!abrir} onClose={() => setAbrir(null)} onConfirm={confirmarAbrir} title={`Reabrir ${abrir?.nombrePeriodo}`}
        message={<>¿Reabrir el periodo <b>{abrir?.nombrePeriodo}</b>? Volverá a admitir asientos con fecha dentro de su rango.</>} confirmText="Reabrir" danger={false} />
    </div>
  );
}