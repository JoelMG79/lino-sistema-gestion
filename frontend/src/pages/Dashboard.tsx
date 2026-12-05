import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, LineChart, Line,
} from "recharts";
import { TrendingUp, ShoppingCart, Wallet, Package, AlertTriangle, Users, Truck, ArrowDownRight, ArrowUpRight, Activity } from "lucide-react";
import { api } from "../lib/api";
import { bs, num, fechaHora, et } from "../lib/format";
import { Card, CardHeader, StatCard, Spinner, Badge, PageHeader } from "../components/ui";
import { useAuth } from "../context/AuthContext";

const COLORES = ["#1e5eff", "#06b6d4", "#8b5cf6", "#f59e0b", "#10b981", "#ef4444", "#64748b"];
const tooltipBs = (v: any) => bs(v);

export default function Dashboard() {
  const { usuario, esAdmin } = useAuth();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => { api.get("/dashboard").then(setData).catch((e) => setError(e.message)); }, []);

  if (error) return <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">{error}</div>;
  if (!data) return <Spinner label="Calculando indicadores desde la base de datos…" />;
  const t = data.tarjetas;

  return (
    <div>
      <PageHeader title={`Hola, ${usuario?.nombre?.split(" ")[0]} 👋`} subtitle={`Resumen operativo de Tienda de Lubricantes LINO · ${new Date().toLocaleDateString("es-BO", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}`} />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Ventas de hoy" value={bs(t.ventasHoy)} sub={`${t.ventasHoyCantidad} venta(s) confirmadas`} icon={<TrendingUp size={22} />} tone="brand" />
        {esAdmin ? <>
          <StatCard label="Compras del mes" value={bs(t.comprasMes)} icon={<ShoppingCart size={22} />} tone="cyan" />
          <StatCard label="Utilidad del periodo" value={bs(t.utilidad)} sub={`Ingresos ${bs(t.ingresos)} · Egresos ${bs(t.egresos)}`} icon={<Wallet size={22} />} tone={t.utilidad >= 0 ? "green" : "red"} />
          <StatCard label="Alertas de stock" value={num(t.stockBajo)} sub={`${t.agotados} producto(s) agotado(s)`} icon={<AlertTriangle size={22} />} tone="amber" />
        </> : <>
          <StatCard label="Productos activos" value={num(t.productos)} icon={<Package size={22} />} tone="cyan" />
          <StatCard label="Clientes registrados" value={num(t.clientes)} icon={<Users size={22} />} tone="green" />
          <StatCard label="Alertas de stock" value={num(t.stockBajo)} icon={<AlertTriangle size={22} />} tone="amber" />
        </>}
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Ventas de los últimos 7 días" subtitle="Total facturado por día (Bs)" />
          <div className="h-64 px-4 py-4">
            <ResponsiveContainer>
              <AreaChart data={data.ventas7}>
                <defs>
                  <linearGradient id="gVentas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1e5eff" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#1e5eff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="fecha" tick={{ fontSize: 11 }} tickFormatter={(d) => d.slice(8) + "/" + d.slice(5, 7)} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => num(v)} />
                <Tooltip formatter={tooltipBs} labelFormatter={(d) => `Día ${d}`} />
                <Area type="monotone" dataKey="total" name="Ventas" stroke="#1e5eff" strokeWidth={2.5} fill="url(#gVentas)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardHeader title="Inventario por categoría" subtitle="Valorizado a costo promedio (Bs)" />
          <div className="h-64 px-4 py-4">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={data.inventarioPorCategoria} dataKey="valor" nameKey="categoria" innerRadius={50} outerRadius={85} paddingAngle={2}>
                  {data.inventarioPorCategoria.map((_: any, i: number) => <Cell key={i} fill={COLORES[i % COLORES.length]} />)}
                </Pie>
                <Tooltip formatter={tooltipBs} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {esAdmin && (
        <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader title="Compras vs ventas" subtitle="Últimos 6 meses (Bs)" />
            <div className="h-64 px-4 py-4">
              <ResponsiveContainer>
                <BarChart data={data.mensual}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="mes" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => num(v)} />
                  <Tooltip formatter={tooltipBs} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="compras" name="Compras" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="ventas" name="Ventas" fill="#1e5eff" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card>
            <CardHeader title="Ingresos vs egresos contables" subtitle="Desde asientos confirmados (Bs)" />
            <div className="h-64 px-4 py-4">
              <ResponsiveContainer>
                <LineChart data={data.ingresosEgresos}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="mes" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => num(v)} />
                  <Tooltip formatter={tooltipBs} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="ingresos" name="Ingresos" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="egresos" name="Egresos" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="Productos más vendidos" subtitle="Por cantidad (ventas confirmadas)" />
          <div className="h-56 px-4 py-4">
            <ResponsiveContainer>
              <BarChart data={data.masVendidos} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="nombre" width={150} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="cantidad" name="Unidades" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardHeader title="Productos más rentables" subtitle="Utilidad = ingresos − costo de ventas (Bs)" />
          <div className="h-56 px-4 py-4">
            <ResponsiveContainer>
              <BarChart data={data.rentables} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => num(v)} />
                <YAxis type="category" dataKey="nombre" width={150} tick={{ fontSize: 10 }} />
                <Tooltip formatter={tooltipBs} />
                <Bar dataKey="utilidad" name="Utilidad" fill="#10b981" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Actividad reciente" subtitle="Bitácora del sistema" actions={esAdmin && <Link to="/configuracion" className="text-xs font-semibold text-brand-600 hover:underline">Ver bitácora completa →</Link>} />
        <div className="divide-y divide-slate-100">
          {data.actividad.map((a: any, i: number) => (
            <div key={i} className="flex items-center gap-3 px-5 py-3">
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${a.tipo.includes("VENTA") || a.descripcion.toLowerCase().includes("venta") ? "bg-emerald-50 text-emerald-600" : a.tipo.includes("COMPRA") ? "bg-cyan-50 text-cyan-600" : "bg-slate-100 text-slate-500"}`}>
                <Activity size={15} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-700">{a.descripcion}</p>
                <p className="text-xs text-slate-400">{a.usuario} · {a.modulo} · {fechaHora(a.fecha)}</p>
              </div>
              {a.importe != null && <span className="shrink-0 text-sm font-bold tabular-nums text-slate-800">{bs(a.importe)}</span>}
              {a.estado !== "—" && <Badge tone={a.estado === "CONFIRMADA" ? "green" : a.estado === "ANULADA" ? "red" : "slate"}>{et(a.estado)}</Badge>}
            </div>
          ))}
          {data.actividad.length === 0 && <p className="px-5 py-8 text-center text-sm text-slate-400">Sin actividad registrada.</p>}
        </div>
      </Card>
    </div>
  );
}