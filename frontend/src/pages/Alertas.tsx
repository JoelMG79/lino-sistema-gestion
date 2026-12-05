import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BellRing, CheckCircle2, AlertTriangle, PackageX, CalendarClock } from "lucide-react";
import { api } from "../lib/api";
import { fechaHora, et } from "../lib/format";
import { PageHeader, Card, StatCard, DataTable, Badge, Button, Tabs, Spinner } from "../components/ui";
import { useToast } from "../context/ToastContext";

const ICONO: Record<string, any> = { STOCK_BAJO: AlertTriangle, AGOTADO: PackageX, POR_VENCER: CalendarClock };
const TONO: Record<string, string> = { STOCK_BAJO: "amber", AGOTADO: "red", POR_VENCER: "purple" };

export default function Alertas() {
  const { notify } = useToast();
  const [alertas, setAlertas] = useState<any[]>([]);
  const [tab, setTab] = useState("ACTIVA");
  const [cargando, setCargando] = useState(true);

  const cargar = () => { setCargando(true); api.get(`/alertas?estado=${tab}`).then(setAlertas).finally(() => setCargando(false)); };
  useEffect(cargar, [tab]);

  const resolver = async (a: any) => {
    try { await api.post(`/alertas/${a.id}/resolver`); notify("Alerta marcada como resuelta."); cargar(); }
    catch (e: any) { notify(e.message, "error"); }
  };

  const cuenta = (tipo: string) => alertas.filter((a) => a.tipo === tipo).length;

  if (cargando) return <Spinner />;
  return (
    <div>
      <PageHeader title="Alertas de stock" subtitle="Generadas automáticamente: stock bajo el mínimo, productos agotados y próximos a vencer." />
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Stock bajo" value={cuenta("STOCK_BAJO")} icon={<AlertTriangle size={22} />} tone="amber" />
        <StatCard label="Agotados" value={cuenta("AGOTADO")} icon={<PackageX size={22} />} tone="red" />
        <StatCard label="Próximos a vencer" value={cuenta("POR_VENCER")} icon={<CalendarClock size={22} />} tone="purple" />
      </div>
      <Tabs active={tab} onChange={setTab} tabs={[{ key: "ACTIVA", label: "Activas" }, { key: "RESUELTA", label: "Resueltas" }]} />
      <Card className="p-5">
        <DataTable rows={alertas} pageSize={12} searchKeys={["mensaje"]}
          columns={[
            { key: "tipo", header: "Tipo", render: (a) => { const I = ICONO[a.tipo] ?? BellRing; return <span className={`inline-flex items-center gap-2 font-semibold ${a.tipo === "AGOTADO" ? "text-red-600" : a.tipo === "POR_VENCER" ? "text-purple-600" : "text-amber-600"}`}><I size={16} />{et(a.tipo)}</span>; } },
            { key: "producto", header: "Producto", render: (a) => <div><p className="font-semibold">{a.producto.nombre}</p><p className="text-xs text-slate-400">{a.producto.categoria.nombre} · stock actual: <b>{a.producto.stock}</b> (mínimo {a.producto.stockMinimo})</p></div> },
            { key: "mensaje", header: "Mensaje", render: (a) => <span className="text-sm text-slate-600">{a.mensaje}</span> },
            { key: "fecha", header: "Detectada", render: (a) => <span className="whitespace-nowrap text-xs">{fechaHora(a.fecha)}</span> },
            { key: "estado", header: "Estado", render: (a) => <Badge tone={TONO[a.tipo]}>{et(a.estado)}</Badge> },
            { key: "acc", header: "", align: "right", render: (a) => a.estado === "ACTIVA" ? (
              <div className="flex justify-end gap-2">
                <Link to="/compras"><Button variant="subtle" className="!px-3 !py-1.5 text-xs">Reabastecer</Button></Link>
                <Button variant="secondary" className="!px-3 !py-1.5 text-xs" onClick={() => resolver(a)}><CheckCircle2 size={14} /> Resolver</Button>
              </div>
            ) : null },
          ]} />
      </Card>
    </div>
  );
}