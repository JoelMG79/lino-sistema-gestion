import { useEffect, useState } from "react";
import { FileBarChart, Download, FileSpreadsheet, Play, History } from "lucide-react";
import { api } from "../lib/api";
import { bs, fechaHora } from "../lib/format";
import { PageHeader, Card, CardHeader, DataTable, Button, Field, Input, Select, Spinner, Badge } from "../components/ui";
import { useToast } from "../context/ToastContext";
import { exportarPDF, exportarExcel } from "../lib/exports";

const GRUPOS: { titulo: string; tipos: string[] }[] = [
  { titulo: "Inventario", tipos: ["inventario_general", "stock_valorizado_costo", "stock_valorizado_venta", "stock_minimo", "agotados", "sin_movimiento", "historial_movimientos", "proximos_vencer"] },
  { titulo: "Compras", tipos: ["compras_periodo", "compras_proveedor", "historial_costos", "variacion_precios"] },
  { titulo: "Ventas", tipos: ["ventas_diarias", "ventas_semanales", "ventas_mensuales", "ventas_vendedor", "productos_mas_vendidos", "productos_rentables", "ingresos_metodo_pago"] },
  { titulo: "General", tipos: ["actividad_usuarios", "operaciones", "resumen_negocio"] },
];

export default function Informes() {
  const { notify } = useToast();
  const [tipos, setTipos] = useState<Record<string, string>>({});
  const [tipo, setTipo] = useState("inventario_general");
  const [params, setParams] = useState<any>({ desde: "", hasta: "", idProducto: "", idCategoria: "", idProveedor: "", idUsuario: "" });
  const [productos, setProductos] = useState<any[]>([]);
  const [categorias, setCategorias] = useState<any[]>([]);
  const [proveedores, setProveedores] = useState<any[]>([]);
  const [usuarios, setUsuarios] = useState<any[]>([]);
  const [reporte, setReporte] = useState<any>(null);
  const [generando, setGenerando] = useState(false);
  const [historial, setHistorial] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([api.get("/informes/tipos"), api.get("/productos"), api.get("/categorias"), api.get("/proveedores"), api.get("/usuarios"), api.get("/informes")])
      .then(([t, p, c, pr, u, h]) => { setTipos(t); setProductos(p); setCategorias(c); setProveedores(pr); setUsuarios(u); setHistorial(h); })
      .catch(() => {});
  }, []);

  const generar = async () => {
    setGenerando(true);
    try {
      const p: any = {};
      if (params.desde) p.desde = params.desde;
      if (params.hasta) p.hasta = params.hasta;
      if (params.idProducto) p.idProducto = Number(params.idProducto);
      if (params.idCategoria) p.idCategoria = Number(params.idCategoria);
      if (params.idProveedor) p.idProveedor = Number(params.idProveedor);
      if (params.idUsuario) p.idUsuario = Number(params.idUsuario);
      const r = await api.post("/informes/generar", { tipo, parametros: p });
      setReporte(r.reporte);
      setHistorial(await api.get("/informes"));
      notify(`Informe generado: ${r.reporte.filas.length} fila(s).`);
    } catch (e: any) { notify(e.message, "error"); }
    finally { setGenerando(false); }
  };

  const tablaExport = reporte ? {
    titulo: reporte.titulo,
    subtitulo: `${reporte.filas.length} registros · generado el ${new Date().toLocaleString("es-BO")}`,
    columnas: reporte.columnas.map((c: any) => c.label),
    filas: reporte.filas.map((f: any) => reporte.columnas.map((c: any) => {
      const v = f[c.key];
      return c.money ? Number(v ?? 0).toFixed(2) : (v ?? "");
    })),
    resumen: reporte.resumen ? Object.entries(reporte.resumen).map(([k, v]) => [k, typeof v === "number" ? bs(v) : String(v)]) as [string, string][] : undefined,
  } : null;

  const conFechas = ["compras_periodo", "compras_proveedor", "historial_movimientos", "ventas_diarias", "ventas_semanales", "ventas_mensuales", "ventas_vendedor", "actividad_usuarios", "operaciones", "ingresos_metodo_pago", "historial_costos", "variacion_precios"].includes(tipo);

  return (
    <div>
      <PageHeader title="Informes" subtitle="22 reportes calculados en tiempo real desde la base de datos, exportables a PDF y Excel." />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-1">
          <CardHeader title="Tipo de informe" subtitle="Seleccione el reporte a generar" />
          <div className="max-h-[60vh] overflow-y-auto p-3">
            {GRUPOS.map((g) => (
              <div key={g.titulo} className="mb-3">
                <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">{g.titulo}</p>
                {g.tipos.map((t) => tipos[t] && (
                  <button key={t} onClick={() => { setTipo(t); setReporte(null); }}
                    className={`mb-0.5 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition ${tipo === t ? "bg-brand-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"}`}>
                    <FileBarChart size={14} className="shrink-0 opacity-70" />{tipos[t]}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </Card>

        <div className="xl:col-span-2">
          <Card className="mb-5 p-5">
            <h3 className="mb-4 text-sm font-bold text-slate-800">Parámetros · {tipos[tipo] ?? tipo}</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {conFechas && <>
                <Field label="Desde"><Input type="date" value={params.desde} onChange={(e) => setParams({ ...params, desde: e.target.value })} /></Field>
                <Field label="Hasta"><Input type="date" value={params.hasta} onChange={(e) => setParams({ ...params, hasta: e.target.value })} /></Field>
              </>}
              {["inventario_general", "stock_valorizado_costo", "stock_valorizado_venta", "stock_minimo", "agotados", "historial_movimientos", "productos_mas_vendidos", "productos_rentables"].includes(tipo) && (
                <Field label="Producto (opcional)">
                  <Select value={params.idProducto} onChange={(e) => setParams({ ...params, idProducto: e.target.value })}>
                    <option value="">Todos</option>
                    {productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  </Select>
                </Field>
              )}
              {["inventario_general", "stock_valorizado_costo", "stock_valorizado_venta"].includes(tipo) && (
                <Field label="Categoría (opcional)">
                  <Select value={params.idCategoria} onChange={(e) => setParams({ ...params, idCategoria: e.target.value })}>
                    <option value="">Todas</option>
                    {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                  </Select>
                </Field>
              )}
              {["compras_proveedor", "compras_periodo"].includes(tipo) && (
                <Field label="Proveedor (opcional)">
                  <Select value={params.idProveedor} onChange={(e) => setParams({ ...params, idProveedor: e.target.value })}>
                    <option value="">Todos</option>
                    {proveedores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  </Select>
                </Field>
              )}
              {["ventas_vendedor", "actividad_usuarios"].includes(tipo) && (
                <Field label="Usuario (opcional)">
                  <Select value={params.idUsuario} onChange={(e) => setParams({ ...params, idUsuario: e.target.value })}>
                    <option value="">Todos</option>
                    {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
                  </Select>
                </Field>
              )}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button onClick={generar} disabled={generando}><Play size={16} /> {generando ? "Generando…" : "Generar informe"}</Button>
              {reporte && tablaExport && <>
                <Button variant="secondary" onClick={() => exportarPDF(tablaExport, `informe-${tipo}`)}><Download size={16} /> PDF</Button>
                <Button variant="secondary" onClick={() => exportarExcel(tablaExport, `informe-${tipo}`)}><FileSpreadsheet size={16} /> Excel</Button>
              </>}
            </div>
          </Card>

          {reporte && (
            <Card className="p-5">
              <CardHeader title={reporte.titulo} subtitle={`${reporte.filas.length} registro(s)`} />
              <div className="pt-4">
                <DataTable rows={reporte.filas.map((f: any, i: number) => ({ ...f, _id: i }))} keyField="_id" pageSize={12}
                  columns={reporte.columnas.map((c: any) => ({
                    key: c.key, header: c.label, align: c.money ? "right" as const : undefined,
                    render: (f: any) => c.money ? <span className="font-semibold tabular-nums">{bs(f[c.key])}</span> : String(f[c.key] ?? "—"),
                  }))} />
                {reporte.resumen && Object.keys(reporte.resumen).length > 0 && (
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {Object.entries(reporte.resumen).map(([k, v]) => (
                      <div key={k} className="rounded-xl bg-brand-50 px-4 py-3">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-brand-500">{k.replace(/_/g, " ")}</p>
                        <p className="text-lg font-black text-brand-800">{typeof v === "number" ? bs(v) : String(v)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>

      <Card className="mt-5 p-5">
        <CardHeader title="Historial de informes generados" subtitle="Queda registrado en la bitácora quién generó cada informe" />
        <div className="pt-4">
          <DataTable rows={historial} pageSize={8} searchable={false}
            columns={[
              { key: "fecha", header: "Fecha", render: (h) => fechaHora(h.fechaGeneracion) },
              { key: "tipo", header: "Tipo", render: (h) => <Badge tone="brand">{tipos[h.tipoInforme] ?? h.tipoInforme}</Badge> },
              { key: "descripcion", header: "Descripción" },
              { key: "usuario", header: "Generado por", render: (h) => h.usuario?.nombre ?? "—" },
            ]} />
        </div>
      </Card>
    </div>
  );
}