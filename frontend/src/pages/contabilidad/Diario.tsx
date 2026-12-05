import { useEffect, useState } from "react";
import { Download, FileSpreadsheet, CheckCircle2, XCircle } from "lucide-react";
import { api, qs } from "../../lib/api";
import { bs, fecha, et } from "../../lib/format";
import { PageHeader, Card, DataTable, Badge, Button, Select, Input, Spinner } from "../../components/ui";
import { exportarPDF, exportarExcel } from "../../lib/exports";

export default function Diario() {
  const [data, setData] = useState<any>(null);
  const [periodos, setPeriodos] = useState<any[]>([]);
  const [filtros, setFiltros] = useState({ periodo: "", desde: "", hasta: "", q: "" });
  const [cargando, setCargando] = useState(true);

  const cargar = () => {
    setCargando(true);
    Promise.all([api.get("/contabilidad/diario" + qs(filtros)), api.get("/contabilidad/periodos")])
      .then(([d, p]) => { setData(d); setPeriodos(p); })
      .finally(() => setCargando(false));
  };
  useEffect(cargar, []);

  if (cargando || !data) return <Spinner label="Generando libro diario…" />;

  const tabla = {
    titulo: "Libro Diario", subtitulo: `${data.asientos.length} asientos · ${data.filas.length} líneas · ${data.totales.cuadrado ? "CUADRADO" : "DESCUADRADO"}`,
    columnas: ["Fecha", "N° asiento", "Código", "Cuenta", "Glosa", "Debe (Bs)", "Haber (Bs)", "Tipo"],
    filas: data.filas.map((f: any) => [f.fecha, f.numero, f.codigo, f.cuenta, f.glosa, f.debe > 0 ? f.debe.toFixed(2) : "", f.haber > 0 ? f.haber.toFixed(2) : "", et(f.tipo)]),
    resumen: [["Total Debe", bs(data.totales.debe)], ["Total Haber", bs(data.totales.haber)], ["Cuadre", data.totales.cuadrado ? "DEBE = HABER ✔" : "DESCUADRADO ✘"]] as [string, string][],
  };

  return (
    <div>
      <PageHeader title="Libro Diario" subtitle="Registro cronológico de todos los asientos contabilizados (incluye automáticos y reversiones)."
        actions={<>
          <Button variant="secondary" onClick={() => exportarExcel(tabla, "libro-diario")}><FileSpreadsheet size={16} /> Excel</Button>
          <Button onClick={() => exportarPDF(tabla, "libro-diario")}><Download size={16} /> PDF</Button>
        </>} />
      <Card className="p-5">
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select value={filtros.periodo} onChange={(e) => setFiltros({ ...filtros, periodo: e.target.value })}>
            <option value="">Todos los periodos</option>
            {periodos.map((p) => <option key={p.id} value={p.id}>{p.nombrePeriodo}</option>)}
          </Select>
          <Input type="date" value={filtros.desde} onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })} title="Desde" />
          <Input type="date" value={filtros.hasta} onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })} title="Hasta" />
          <Input placeholder="N° de asiento…" value={filtros.q} onChange={(e) => setFiltros({ ...filtros, q: e.target.value })} />
          <Button variant="secondary" onClick={cargar}>Aplicar</Button>
        </div>
        <div className={`mb-4 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-bold ${data.totales.cuadrado ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
          {data.totales.cuadrado ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
          Total Debe: {bs(data.totales.debe)} · Total Haber: {bs(data.totales.haber)} · {data.totales.cuadrado ? "El libro está cuadrado." : "¡Descuadre detectado!"}
        </div>
        <DataTable rows={data.filas.map((f: any, i: number) => ({ ...f, _id: i }))} keyField="_id" pageSize={20} searchKeys={["cuenta", "glosa", "codigo"]}
          columns={[
            { key: "fecha", header: "Fecha", render: (f) => <span className="whitespace-nowrap text-xs">{fecha(f.fecha)}</span> },
            { key: "numero", header: "N°", render: (f) => <span className="font-mono font-bold text-brand-700">{f.numero}</span> },
            { key: "codigo", header: "Código", render: (f) => <span className="font-mono text-xs">{f.codigo}</span> },
            { key: "cuenta", header: "Cuenta", render: (f) => <span className={Number(f.haber) > 0 ? "pl-4 text-slate-600" : "font-medium"}>{f.cuenta}</span> },
            { key: "glosa", header: "Glosa", render: (f) => <span className="block max-w-64 truncate text-xs text-slate-500" title={f.glosa}>{f.glosa}</span> },
            { key: "debe", header: "Debe", align: "right", render: (f) => f.debe > 0 ? <span className="font-semibold tabular-nums">{bs(f.debe)}</span> : "" },
            { key: "haber", header: "Haber", align: "right", render: (f) => f.haber > 0 ? <span className="font-semibold tabular-nums">{bs(f.haber)}</span> : "" },
            { key: "tipo", header: "Origen", render: (f) => <Badge tone={f.tipo.startsWith("AUTOMATICO") ? "cyan" : f.tipo.startsWith("REVERSION") ? "amber" : "slate"}>{et(f.tipo)}</Badge> },
          ]}
          footer={<tr><td className="td" colSpan={5}>TOTALES</td><td className="td text-right font-black">{bs(data.totales.debe)}</td><td className="td text-right font-black">{bs(data.totales.haber)}</td><td /></tr>} />
      </Card>
    </div>
  );
}