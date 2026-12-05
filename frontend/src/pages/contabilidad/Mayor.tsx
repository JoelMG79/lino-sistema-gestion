import { useEffect, useState } from "react";
import { Download, FileSpreadsheet, Library } from "lucide-react";
import { api, qs } from "../../lib/api";
import { bs, fecha, et } from "../../lib/format";
import { PageHeader, Card, DataTable, Badge, Button, Select, Input, Spinner, StatCard } from "../../components/ui";
import { exportarPDF, exportarExcel } from "../../lib/exports";

export default function Mayor() {
  const [cuentas, setCuentas] = useState<any[]>([]);
  const [periodos, setPeriodos] = useState<any[]>([]);
  const [idCuenta, setIdCuenta] = useState("");
  const [filtros, setFiltros] = useState({ periodo: "", desde: "", hasta: "" });
  const [data, setData] = useState<any>(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    Promise.all([api.get("/contabilidad/plan"), api.get("/contabilidad/periodos")])
      .then(([c, p]) => { setCuentas(c.filter((x: any) => x.aceptaMovimiento)); setPeriodos(p); })
      .catch(() => {});
  }, []);

  const cargar = async (cuenta = idCuenta) => {
    if (!cuenta) return;
    setCargando(true);
    try { setData(await api.get("/contabilidad/mayor" + qs({ idCuenta: cuenta, ...filtros }))); }
    finally { setCargando(false); }
  };

  const elegir = (id: string) => { setIdCuenta(id); cargar(id); };

  const tabla = data ? {
    titulo: `Libro Mayor · ${data.cuenta.codigoCuenta} ${data.cuenta.nombreCuenta}`,
    subtitulo: `Naturaleza ${et(data.cuenta.naturaleza)} · ${data.movimientos.length} movimientos`,
    columnas: ["Fecha", "N° asiento", "Glosa", "Debe (Bs)", "Haber (Bs)", "Saldo (Bs)"],
    filas: data.movimientos.map((m: any) => [m.fecha, m.numero, m.glosa, m.debe > 0 ? m.debe.toFixed(2) : "", m.haber > 0 ? m.haber.toFixed(2) : "", m.saldo.toFixed(2)]),
    resumen: [["Total Debe", bs(data.totales.debe)], ["Total Haber", bs(data.totales.haber)], ["Saldo final", bs(data.totales.saldo)]] as [string, string][],
  } : null;

  return (
    <div>
      <PageHeader title="Libro Mayor" subtitle="Movimientos y saldo acumulado por cuenta contable (tarjeta de cuenta)."
        actions={tabla && <>
          <Button variant="secondary" onClick={() => exportarExcel(tabla, `libro-mayor-${data.cuenta.codigoCuenta}`)}><FileSpreadsheet size={16} /> Excel</Button>
          <Button onClick={() => exportarPDF(tabla, `libro-mayor-${data.cuenta.codigoCuenta}`)}><Download size={16} /> PDF</Button>
        </>} />
      <Card className="mb-5 p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select value={idCuenta} onChange={(e) => elegir(e.target.value)}>
            <option value="">Seleccione una cuenta…</option>
            {cuentas.map((c) => <option key={c.id} value={c.id}>{c.codigoCuenta} · {c.nombreCuenta}</option>)}
          </Select>
          <Select value={filtros.periodo} onChange={(e) => setFiltros({ ...filtros, periodo: e.target.value })}>
            <option value="">Todos los periodos</option>
            {periodos.map((p) => <option key={p.id} value={p.id}>{p.nombrePeriodo}</option>)}
          </Select>
          <Input type="date" value={filtros.desde} onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })} title="Desde" />
          <Input type="date" value={filtros.hasta} onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })} title="Hasta" />
          <Button variant="secondary" onClick={() => cargar()} disabled={!idCuenta}>Consultar</Button>
        </div>
      </Card>

      {cargando && <Spinner label="Consultando movimientos…" />}
      {!cargando && !data && (
        <Card className="p-12 text-center">
          <Library size={32} className="mx-auto mb-3 text-slate-300" />
          <p className="text-sm font-semibold text-slate-600">Seleccione una cuenta para ver su libro mayor.</p>
          <p className="text-xs text-slate-400">Ej.: 1.1.01 Caja, 1.1.03 Inventario de mercaderías, 4.1.01 Ventas.</p>
        </Card>
      )}
      {!cargando && data && (
        <>
          <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard label="Total Debe" value={bs(data.totales.debe)} tone="brand" />
            <StatCard label="Total Haber" value={bs(data.totales.haber)} tone="cyan" />
            <StatCard label={`Saldo final (${et(data.cuenta.naturaleza)})`} value={bs(data.totales.saldo)} tone={data.totales.saldo >= 0 ? "green" : "red"} />
          </div>
          <Card className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <Badge tone="brand">{data.cuenta.codigoCuenta}</Badge>
              <span className="font-bold text-slate-800">{data.cuenta.nombreCuenta}</span>
              <Badge tone="slate">{et(data.cuenta.tipoCuenta)}</Badge>
            </div>
            <DataTable rows={data.movimientos.map((m: any, i: number) => ({ ...m, _id: i }))} keyField="_id" pageSize={15} searchable={false}
              columns={[
                { key: "fecha", header: "Fecha", render: (m) => fecha(m.fecha) },
                { key: "numero", header: "N° asiento", render: (m) => <span className="font-mono font-bold text-brand-700">{m.numero}</span> },
                { key: "glosa", header: "Glosa", render: (m) => <span className="block max-w-80 truncate text-xs text-slate-500" title={m.glosa}>{m.glosa}</span> },
                { key: "debe", header: "Debe", align: "right", render: (m) => m.debe > 0 ? <span className="tabular-nums">{bs(m.debe)}</span> : "" },
                { key: "haber", header: "Haber", align: "right", render: (m) => m.haber > 0 ? <span className="tabular-nums">{bs(m.haber)}</span> : "" },
                { key: "saldo", header: "Saldo acumulado", align: "right", render: (m) => <span className={`font-bold tabular-nums ${m.saldo >= 0 ? "text-slate-800" : "text-red-600"}`}>{bs(m.saldo)}</span> },
              ]}
              footer={<tr><td className="td" colSpan={3}>TOTALES</td><td className="td text-right font-black">{bs(data.totales.debe)}</td><td className="td text-right font-black">{bs(data.totales.haber)}</td><td className="td text-right font-black">{bs(data.totales.saldo)}</td></tr>} />
          </Card>
        </>
      )}
    </div>
  );
}