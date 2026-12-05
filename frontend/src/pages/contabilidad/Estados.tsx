import { useEffect, useState } from "react";
import { Download, FileSpreadsheet, CheckCircle2, XCircle, FileSpreadsheet as FS } from "lucide-react";
import { api } from "../../lib/api";
import { bs, et } from "../../lib/format";
import { PageHeader, Card, CardHeader, Button, Select, Spinner, Badge } from "../../components/ui";
import { exportarPDF, exportarExcel } from "../../lib/exports";

function Seccion({ titulo, filas, total, labelTotal, tono = "slate" }: { titulo: string; filas: any[]; total: number; labelTotal: string; tono?: string }) {
  return (
    <div className="mb-4">
      <p className={`mb-1 rounded-lg px-3 py-1.5 text-xs font-black uppercase tracking-wide ${tono === "brand" ? "bg-brand-50 text-brand-700" : tono === "red" ? "bg-red-50 text-red-700" : tono === "green" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{titulo}</p>
      {filas.map((f) => (
        <div key={f.codigo} className="flex items-center justify-between border-b border-slate-50 px-3 py-1.5 text-sm">
          <span className="text-slate-600"><span className="font-mono text-xs text-slate-400">{f.codigo}</span> {f.cuenta}</span>
          <span className="tabular-nums">{bs(f.saldo)}</span>
        </div>
      ))}
      {filas.length === 0 && <p className="px-3 py-1.5 text-xs text-slate-400">Sin movimientos.</p>}
      <div className="flex items-center justify-between px-3 py-2 text-sm font-black text-slate-900">
        <span>{labelTotal}</span><span className="tabular-nums">{bs(total)}</span>
      </div>
    </div>
  );
}

export default function Estados() {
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
    try { setData(await api.get(`/contabilidad/estados?periodo=${id}`)); }
    finally { setCargando(false); }
  };

  const bg = data?.balanceGeneral;
  const er = data?.estadoResultados;

  const exportar = (tipo: "pdf" | "excel") => {
    if (!data) return;
    const filas: (string | number)[][] = [];
    filas.push(["BALANCE GENERAL", "", ""]);
    bg.activos.forEach((f: any) => filas.push([f.codigo, f.cuenta, f.saldo.toFixed(2)]));
    filas.push(["", "TOTAL ACTIVOS", bg.totalActivos.toFixed(2)]);
    bg.pasivos.forEach((f: any) => filas.push([f.codigo, f.cuenta, f.saldo.toFixed(2)]));
    filas.push(["", "TOTAL PASIVOS", bg.totalPasivos.toFixed(2)]);
    bg.patrimonio.forEach((f: any) => filas.push([f.codigo, f.cuenta, f.saldo.toFixed(2)]));
    filas.push(["", "RESULTADO DEL EJERCICIO", bg.resultadoEjercicio.toFixed(2)]);
    filas.push(["", "PATRIMONIO + RESULTADO", bg.totalPatrimonioYResultado.toFixed(2)]);
    filas.push(["", "", ""]);
    filas.push(["ESTADO DE RESULTADOS (del periodo)", "", ""]);
    er.ingresos.forEach((f: any) => filas.push([f.codigo, f.cuenta, f.saldo.toFixed(2)]));
    filas.push(["", "TOTAL INGRESOS", er.totalIngresos.toFixed(2)]);
    er.costos.forEach((f: any) => filas.push([f.codigo, f.cuenta, f.saldo.toFixed(2)]));
    filas.push(["", "COSTO DE VENTAS", er.totalCostoVentas.toFixed(2)]);
    filas.push(["", "UTILIDAD BRUTA", er.utilidadBruta.toFixed(2)]);
    er.gastos.forEach((f: any) => filas.push([f.codigo, f.cuenta, f.saldo.toFixed(2)]));
    filas.push(["", "GASTOS OPERATIVOS", er.totalGastosOperativos.toFixed(2)]);
    filas.push(["", "RESULTADO DEL PERIODO", er.resultadoEjercicio.toFixed(2)]);
    const tabla = {
      titulo: `Estados Financieros · ${data.periodo.nombrePeriodo}`,
      subtitulo: "Balance general acumulado y estado de resultados del periodo",
      columnas: ["Código", "Cuenta", "Importe (Bs)"], filas,
      resumen: [["Ecuación contable", bg.ecuacionOk ? "ACTIVO = PASIVO + PATRIMONIO + RESULTADO ✔" : "DESCUADRADA ✘"]] as [string, string][],
    };
    const nombre = `estados-financieros-${data.periodo.nombrePeriodo.replace(/\s+/g, "-")}`;
    if (tipo === "pdf") exportarPDF(tabla, nombre); else exportarExcel(tabla, nombre);
  };

  return (
    <div>
      <PageHeader title="Estados financieros" subtitle="Balance general y estado de resultados calculados desde los asientos contabilizados."
        actions={data && <>
          <Button variant="secondary" onClick={() => exportar("excel")}><FileSpreadsheet size={16} /> Excel</Button>
          <Button onClick={() => exportar("pdf")}><Download size={16} /> PDF</Button>
        </>} />
      <Card className="mb-5 p-5">
        <div className="w-full max-w-xs">
          <label className="label">Periodo</label>
          <Select value={idPeriodo} onChange={(e) => { setIdPeriodo(e.target.value); consultar(e.target.value); }}>
            <option value="">Seleccione…</option>
            {periodos.map((p) => <option key={p.id} value={p.id}>{p.nombrePeriodo}</option>)}
          </Select>
        </div>
      </Card>

      {cargando && <Spinner label="Elaborando estados financieros…" />}
      {!cargando && !data && <Card className="p-12 text-center"><FS size={32} className="mx-auto mb-3 text-slate-300" /><p className="text-sm text-slate-500">Seleccione un periodo.</p></Card>}
      {!cargando && data && (
        <>
          <div className={`mb-5 flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold ${bg.ecuacionOk ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
            {bg.ecuacionOk ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
            Ecuación contable: Activos {bs(bg.totalActivos)} = Pasivos {bs(bg.totalPasivos)} + Patrimonio {bs(bg.totalPatrimonio)} + Resultado {bs(bg.resultadoEjercicio)}
          </div>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <Card>
              <CardHeader title="Balance General" subtitle={`Acumulado al cierre de ${data.periodo.nombrePeriodo}`} />
              <div className="p-5">
                <Seccion titulo="Activos" filas={bg.activos} total={bg.totalActivos} labelTotal="TOTAL ACTIVOS" tono="brand" />
                <Seccion titulo="Pasivos" filas={bg.pasivos} total={bg.totalPasivos} labelTotal="TOTAL PASIVOS" tono="red" />
                <Seccion titulo="Patrimonio" filas={bg.patrimonio} total={bg.totalPatrimonio} labelTotal="TOTAL PATRIMONIO" tono="green" />
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm font-semibold"><span>Resultado del ejercicio (acumulado)</span><span className="tabular-nums">{bs(bg.resultadoEjercicio)}</span></div>
                <div className="mt-2 flex items-center justify-between rounded-lg bg-navy-900 px-3 py-2.5 text-sm font-black text-white"><span>PATRIMONIO + RESULTADO</span><span className="tabular-nums">{bs(bg.totalPatrimonioYResultado)}</span></div>
              </div>
            </Card>
            <Card>
              <CardHeader title="Estado de Resultados" subtitle={`Movimientos del periodo ${data.periodo.nombrePeriodo}`} />
              <div className="p-5">
                <Seccion titulo="Ingresos" filas={er.ingresos} total={er.totalIngresos} labelTotal="TOTAL INGRESOS" tono="green" />
                <Seccion titulo="Costo de ventas" filas={er.costos} total={er.totalCostoVentas} labelTotal="TOTAL COSTO DE VENTAS" tono="red" />
                <div className="mb-4 flex items-center justify-between rounded-lg bg-brand-50 px-3 py-2 text-sm font-black text-brand-800"><span>UTILIDAD BRUTA</span><span className="tabular-nums">{bs(er.utilidadBruta)}</span></div>
                <Seccion titulo="Gastos operativos" filas={er.gastos} total={er.totalGastosOperativos} labelTotal="TOTAL GASTOS OPERATIVOS" tono="red" />
                <div className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-black text-white ${er.resultadoEjercicio >= 0 ? "bg-emerald-600" : "bg-red-600"}`}>
                  <span>RESULTADO DEL PERIODO</span><span className="tabular-nums">{bs(er.resultadoEjercicio)}</span>
                </div>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}