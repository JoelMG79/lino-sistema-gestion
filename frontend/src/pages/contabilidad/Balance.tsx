import { useEffect, useState } from "react";
import { Download, FileSpreadsheet, CheckCircle2, XCircle, Scale } from "lucide-react";
import { api } from "../../lib/api";
import { bs, et } from "../../lib/format";
import { PageHeader, Card, Button, Select, Spinner, Badge } from "../../components/ui";
import { exportarPDF, exportarExcel } from "../../lib/exports";

export default function Balance() {
  const [periodos, setPeriodos] = useState<any[]>([]);
  const [idPeriodo, setIdPeriodo] = useState("");
  const [data, setData] = useState<any>(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    api.get("/contabilidad/periodos").then((p) => {
      setPeriodos(p);
      const actual = p.find((x: any) => x.estado === "ABIERTO");
      if (actual) { setIdPeriodo(String(actual.id)); consultar(String(actual.id)); }
    }).catch(() => {});
  }, []);

  const consultar = async (id = idPeriodo) => {
    if (!id) return;
    setCargando(true);
    try { setData(await api.get(`/contabilidad/balance?periodo=${id}`)); }
    finally { setCargando(false); }
  };

  const t = data?.totales;
  const tabla = data ? {
    titulo: `Balance de Comprobación · ${data.periodo.nombrePeriodo}`,
    subtitulo: "Saldos iniciales + movimientos del periodo = saldos finales",
    columnas: ["Código", "Cuenta", "Saldo ini. deudor", "Saldo ini. acreedor", "Mov. Debe", "Mov. Haber", "Saldo fin. deudor", "Saldo fin. acreedor"],
    filas: data.filas.map((f: any) => [f.codigo, f.cuenta, f.saldoInicialDeudor.toFixed(2), f.saldoInicialAcreedor.toFixed(2), f.movimientoDebe.toFixed(2), f.movimientoHaber.toFixed(2), f.saldoFinalDeudor.toFixed(2), f.saldoFinalAcreedor.toFixed(2)]),
    resumen: [
      ["Movimientos Debe", bs(t.movimientoDebe)], ["Movimientos Haber", bs(t.movimientoHaber)],
      ["Saldos deudores", bs(t.saldoFinalDeudor)], ["Saldos acreedores", bs(t.saldoFinalAcreedor)],
      ["Cuadre", data.cuadreMovimientos && data.cuadreSaldos ? "CUADRADO ✔" : "DESCUADRADO ✘"],
    ] as [string, string][],
  } : null;

  return (
    <div>
      <PageHeader title="Balance de comprobación" subtitle="Sumas y saldos por cuenta del periodo: verifica la integridad de la partida doble."
        actions={tabla && <>
          <Button variant="secondary" onClick={() => exportarExcel(tabla, `balance-comprobacion-${data.periodo.nombrePeriodo}`)}><FileSpreadsheet size={16} /> Excel</Button>
          <Button onClick={() => exportarPDF(tabla, `balance-comprobacion-${data.periodo.nombrePeriodo}`)}><Download size={16} /> PDF</Button>
        </>} />
      <Card className="mb-5 p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full max-w-xs">
            <label className="label">Periodo</label>
            <Select value={idPeriodo} onChange={(e) => { setIdPeriodo(e.target.value); consultar(e.target.value); }}>
              <option value="">Seleccione…</option>
              {periodos.map((p) => <option key={p.id} value={p.id}>{p.nombrePeriodo} {p.estado === "CERRADO" ? "(cerrado)" : ""}</option>)}
            </Select>
          </div>
        </div>
      </Card>

      {cargando && <Spinner label="Calculando balance…" />}
      {!cargando && !data && <Card className="p-12 text-center"><Scale size={32} className="mx-auto mb-3 text-slate-300" /><p className="text-sm text-slate-500">Seleccione un periodo para generar el balance.</p></Card>}
      {!cargando && data && (
        <>
          <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold ${data.cuadreMovimientos ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
              {data.cuadreMovimientos ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
              Movimientos: Debe {bs(t.movimientoDebe)} = Haber {bs(t.movimientoHaber)}
            </div>
            <div className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold ${data.cuadreSaldos ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
              {data.cuadreSaldos ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
              Saldos: Deudores {bs(t.saldoFinalDeudor)} = Acreedores {bs(t.saldoFinalAcreedor)}
            </div>
          </div>
          <Card className="overflow-x-auto p-5">
            <div className="mb-3 flex items-center gap-2"><Badge tone="brand">{data.periodo.nombrePeriodo}</Badge><Badge tone={data.periodo.estado === "ABIERTO" ? "green" : "slate"}>{et(data.periodo.estado)}</Badge></div>
            <table className="w-full border-collapse text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="th" rowSpan={2}>Código</th><th className="th" rowSpan={2}>Cuenta</th>
                  <th className="th text-center" colSpan={2}>Saldos iniciales</th>
                  <th className="th text-center" colSpan={2}>Movimientos del periodo</th>
                  <th className="th text-center" colSpan={2}>Saldos finales</th>
                </tr>
                <tr>
                  {["Deudor", "Acreedor", "Debe", "Haber", "Deudor", "Acreedor"].map((h, i) => <th key={i} className="th text-right">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.filas.map((f: any) => (
                  <tr key={f.codigo} className="hover:bg-brand-50/40">
                    <td className="td font-mono text-xs font-bold">{f.codigo}</td>
                    <td className="td">{f.cuenta}</td>
                    <td className="td text-right tabular-nums">{f.saldoInicialDeudor > 0 ? bs(f.saldoInicialDeudor) : ""}</td>
                    <td className="td text-right tabular-nums">{f.saldoInicialAcreedor > 0 ? bs(f.saldoInicialAcreedor) : ""}</td>
                    <td className="td text-right tabular-nums">{f.movimientoDebe > 0 ? bs(f.movimientoDebe) : ""}</td>
                    <td className="td text-right tabular-nums">{f.movimientoHaber > 0 ? bs(f.movimientoHaber) : ""}</td>
                    <td className="td text-right font-semibold tabular-nums">{f.saldoFinalDeudor > 0 ? bs(f.saldoFinalDeudor) : ""}</td>
                    <td className="td text-right font-semibold tabular-nums">{f.saldoFinalAcreedor > 0 ? bs(f.saldoFinalAcreedor) : ""}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-black">
                <tr>
                  <td className="td" colSpan={2}>TOTALES</td>
                  <td className="td text-right tabular-nums">{bs(t.saldoInicialDeudor)}</td>
                  <td className="td text-right tabular-nums">{bs(t.saldoInicialAcreedor)}</td>
                  <td className="td text-right tabular-nums">{bs(t.movimientoDebe)}</td>
                  <td className="td text-right tabular-nums">{bs(t.movimientoHaber)}</td>
                  <td className="td text-right tabular-nums text-brand-700">{bs(t.saldoFinalDeudor)}</td>
                  <td className="td text-right tabular-nums text-brand-700">{bs(t.saldoFinalAcreedor)}</td>
                </tr>
              </tfoot>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}