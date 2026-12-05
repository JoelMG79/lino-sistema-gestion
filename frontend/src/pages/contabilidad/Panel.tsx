import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { TrendingUp, TrendingDown, Wallet, Landmark, PiggyBank, NotebookPen, Scale } from "lucide-react";
import { api } from "../../lib/api";
import { bs, fecha, et } from "../../lib/format";
import { PageHeader, Card, CardHeader, StatCard, Spinner, Badge, DataTable } from "../../components/ui";

const COLORES = ["#1e5eff", "#ef4444", "#10b981"];

export default function PanelContable() {
  const [data, setData] = useState<any>(null);
  useEffect(() => { api.get("/contabilidad/dashboard").then(setData).catch(() => {}); }, []);
  if (!data) return <Spinner label="Calculando panel contable…" />;
  const t = data.tarjetas;

  return (
    <div>
      <PageHeader title="Panel contable" subtitle={`Partida doble · costo promedio ponderado · periodo activo: ${t.periodoActivo}`}
        actions={<Link to="/contabilidad/asientos" className="btn bg-brand-600 text-white hover:bg-brand-700"><NotebookPen size={16} /> Ver asientos</Link>} />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Ingresos acumulados" value={bs(t.ingresos)} icon={<TrendingUp size={22} />} tone="green" />
        <StatCard label="Gastos + costos" value={bs(t.gastos)} icon={<TrendingDown size={22} />} tone="red" />
        <StatCard label="Resultado" value={bs(t.resultado)} icon={<Wallet size={22} />} tone={t.resultado >= 0 ? "brand" : "red"} />
        <StatCard label="Asientos registrados" value={t.asientosRegistrados} sub={`${t.asientosPendientes} en borrador`} icon={<NotebookPen size={22} />} tone="cyan" />
      </div>
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Activos" value={bs(t.activos)} icon={<Landmark size={22} />} tone="brand" />
        <StatCard label="Pasivos" value={bs(t.pasivos)} icon={<Scale size={22} />} tone="amber" />
        <StatCard label="Patrimonio" value={bs(t.patrimonio)} icon={<PiggyBank size={22} />} tone="purple" />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Evolución mensual" subtitle="Ingresos vs egresos de los últimos 6 meses (Bs)" />
          <div className="h-64 px-4 py-4">
            <ResponsiveContainer>
              <LineChart data={data.evolucionMensual}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="mes" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: any) => bs(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="ingresos" name="Ingresos" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="egresos" name="Egresos" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardHeader title="Estructura financiera" subtitle="Activos = Pasivos + Patrimonio" />
          <div className="h-64 px-4 py-4">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={data.distribucion} dataKey="valor" nameKey="nombre" innerRadius={50} outerRadius={85} paddingAngle={2}>
                  {data.distribucion.map((_: any, i: number) => <Cell key={i} fill={COLORES[i % COLORES.length]} />)}
                </Pie>
                <Tooltip formatter={(v: any) => bs(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="Cuentas con mayor movimiento" subtitle="Debe + Haber acumulado (Bs)" />
          <div className="h-72 px-4 py-4">
            <ResponsiveContainer>
              <BarChart data={data.comportamiento} layout="vertical" margin={{ left: 60 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="cuenta" width={170} tick={{ fontSize: 9 }} />
                <Tooltip formatter={(v: any) => bs(v)} />
                <Bar dataKey="monto" name="Movimiento" fill="#1e5eff" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardHeader title="Últimos asientos" subtitle="Registro cronológico inverso" />
          <div className="px-2 pb-2">
            <DataTable rows={data.ultimosAsientos} pageSize={8} searchable={false} dense
              columns={[
                { key: "numero", header: "N°", render: (a) => <span className="font-mono font-bold text-brand-700">{a.numero}</span> },
                { key: "fecha", header: "Fecha", render: (a) => fecha(a.fecha) },
                { key: "glosa", header: "Glosa", render: (a) => <span className="block max-w-48 truncate text-xs" title={a.glosa}>{a.glosa}</span> },
                { key: "tipo", header: "Tipo", render: (a) => <span className="text-[10px]">{et(a.tipo)}</span> },
                { key: "debe", header: "Debe", align: "right", render: (a) => <span className="tabular-nums text-xs">{bs(a.debe)}</span> },
                { key: "estado", header: "Estado", render: (a) => <Badge tone={a.estado === "CONFIRMADO" ? "green" : "red"}>{et(a.estado)}</Badge> },
              ]} />
          </div>
        </Card>
      </div>
    </div>
  );
}