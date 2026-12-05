import { useEffect, useState } from "react";
import { Save, Settings, ScrollText, Building2 } from "lucide-react";
import { api, qs } from "../lib/api";
import { fechaHora } from "../lib/format";
import { PageHeader, Card, CardHeader, Button, Field, Input, Textarea, Spinner, Tabs, DataTable, Badge, Select } from "../components/ui";
import { useToast } from "../context/ToastContext";

export default function Configuracion() {
  const { notify } = useToast();
  const [tab, setTab] = useState("empresa");
  const [config, setConfig] = useState<any>(null);
  const [guardando, setGuardando] = useState(false);
  const [bitacora, setBitacora] = useState<any[]>([]);
  const [modulo, setModulo] = useState("");
  const [cargandoBit, setCargandoBit] = useState(false);

  useEffect(() => { api.get("/configuracion").then(setConfig).catch(() => {}); }, []);

  const cargarBitacora = async () => {
    setCargandoBit(true);
    try { setBitacora(await api.get("/bitacora" + qs({ modulo }))); }
    finally { setCargandoBit(false); }
  };
  useEffect(() => { if (tab === "bitacora") cargarBitacora(); }, [tab]);

  const guardar = async () => {
    setGuardando(true);
    try {
      const c = await api.put("/configuracion", {
        nombreEmpresa: config.nombreEmpresa, direccion: config.direccion, telefono: config.telefono, nit: config.nit,
        ciudad: config.ciudad, moneda: config.moneda, simboloMoneda: config.simboloMoneda,
        diasAlertaVencimiento: Number(config.diasAlertaVencimiento), mensajeComprobante: config.mensajeComprobante,
      });
      setConfig(c);
      notify("Configuración guardada.");
    } catch (e: any) { notify(e.message, "error"); }
    finally { setGuardando(false); }
  };

  const set = (k: string) => (e: any) => setConfig({ ...config, [k]: e.target.value });
  const modulos = [...new Set(bitacora.map((b) => b.modulo))].sort();

  if (!config) return <Spinner />;
  return (
    <div>
      <PageHeader title="Configuración" subtitle="Datos de la empresa, parámetros del sistema y bitácora de auditoría." />
      <Tabs active={tab} onChange={setTab} tabs={[
        { key: "empresa", label: "Empresa y sistema", icon: <Settings size={15} /> },
        { key: "bitacora", label: "Bitácora", icon: <ScrollText size={15} /> },
      ]} />

      {tab === "empresa" && (
        <Card>
          <CardHeader title="Datos de la empresa" subtitle="Aparecen en los boletos y reportes PDF" actions={<Button onClick={guardar} disabled={guardando}><Save size={16} /> {guardando ? "Guardando…" : "Guardar cambios"}</Button>} />
          <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Nombre de la empresa"><Input value={config.nombreEmpresa} onChange={set("nombreEmpresa")} /></Field></div>
            <Field label="NIT"><Input value={config.nit} onChange={set("nit")} /></Field>
            <Field label="Teléfono"><Input value={config.telefono} onChange={set("telefono")} /></Field>
            <div className="sm:col-span-2"><Field label="Dirección"><Input value={config.direccion} onChange={set("direccion")} /></Field></div>
            <Field label="Ciudad"><Input value={config.ciudad} onChange={set("ciudad")} /></Field>
            <Field label="Moneda"><Input value={config.moneda} onChange={set("moneda")} /></Field>
            <Field label="Símbolo de moneda"><Input value={config.simboloMoneda} onChange={set("simboloMoneda")} /></Field>
            <Field label="Días de alerta de vencimiento" hint="Los productos generan alerta esta cantidad de días antes de vencer."><Input type="number" min="1" value={config.diasAlertaVencimiento} onChange={set("diasAlertaVencimiento")} /></Field>
            <div className="sm:col-span-2"><Field label="Mensaje en el comprobante"><Textarea rows={2} value={config.mensajeComprobante} onChange={set("mensajeComprobante")} /></Field></div>
          </div>
          <div className="border-t border-slate-100 bg-slate-50 px-5 py-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-slate-500"><Building2 size={14} /> Vista previa del encabezado del boleto</p>
            <div className="mt-2 max-w-sm rounded-lg border border-dashed border-slate-300 bg-white p-4 text-center font-mono text-xs">
              <p className="font-bold">{config.nombreEmpresa}</p>
              <p className="text-slate-500">{config.direccion}</p>
              <p className="text-slate-500">Tel: {config.telefono} · NIT: {config.nit}</p>
              <p className="mt-1 text-slate-400">{config.mensajeComprobante}</p>
            </div>
          </div>
        </Card>
      )}

      {tab === "bitacora" && (
        <Card className="p-5">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <Select value={modulo} onChange={(e) => setModulo(e.target.value)} className="max-w-60">
              <option value="">Todos los módulos</option>
              {modulos.map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
            <Button variant="secondary" onClick={cargarBitacora}>Filtrar</Button>
            <span className="text-xs text-slate-400">{bitacora.length} evento(s) · últimas 500 acciones</span>
          </div>
          {cargandoBit ? <Spinner /> : (
            <DataTable rows={bitacora} pageSize={15} searchKeys={["descripcion", "accion"]}
              columns={[
                { key: "fecha", header: "Fecha", render: (b) => <span className="whitespace-nowrap text-xs">{fechaHora(b.fecha)}</span> },
                { key: "usuario", header: "Usuario", render: (b) => b.usuario?.nombre ?? "Sistema" },
                { key: "modulo", header: "Módulo", render: (b) => <Badge tone="slate">{b.modulo}</Badge> },
                { key: "accion", header: "Acción", render: (b) => <span className="font-mono text-[11px] font-semibold text-brand-700">{b.accion}</span> },
                { key: "descripcion", header: "Descripción", render: (b) => <span className="block max-w-md truncate text-xs text-slate-600" title={b.descripcion}>{b.descripcion}</span> },
              ]} />
          )}
        </Card>
      )}
    </div>
  );
}