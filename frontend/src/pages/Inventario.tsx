import { useEffect, useMemo, useState } from "react";
import { Boxes, PackageX, AlertTriangle, CalendarClock, Download, FileSpreadsheet } from "lucide-react";
import { api } from "../lib/api";
import { bs, num, fecha } from "../lib/format";
import { PageHeader, Card, StatCard, DataTable, Badge, Button, Spinner, Select } from "../components/ui";
import { exportarPDF, exportarExcel } from "../lib/exports";

export default function Inventario() {
  const [productos, setProductos] = useState<any[]>([]);
  const [categorias, setCategorias] = useState<any[]>([]);
  const [cat, setCat] = useState("");
  const [estado, setEstado] = useState("");
  const [cargando, setCargando] = useState(true);

  const cargar = () => {
    setCargando(true);
    Promise.all([api.get("/productos"), api.get("/categorias")])
      .then(([p, c]) => { setProductos(p); setCategorias(c); })
      .finally(() => setCargando(false));
  };
  useEffect(cargar, []);

  const valorTotal = useMemo(() => productos.reduce((s, p) => s + p.stock * Number(p.costo), 0), [productos]);
  const valorVenta = useMemo(() => productos.reduce((s, p) => s + p.stock * Number(p.precio), 0), [productos]);
  const bajos = productos.filter((p) => p.stock > 0 && p.stock <= p.stockMinimo);
  const agotados = productos.filter((p) => p.stock === 0);
  const porVencer = productos.filter((p) => p.fechaVencimiento && new Date(p.fechaVencimiento).getTime() < Date.now() + 30 * 86400000);

  const filtrados = productos.filter((p) => {
    if (cat && p.idCategoria !== Number(cat)) return false;
    if (estado === "bajo" && !(p.stock > 0 && p.stock <= p.stockMinimo)) return false;
    if (estado === "agotado" && p.stock !== 0) return false;
    if (estado === "ok" && p.stock <= p.stockMinimo) return false;
    if (estado === "vencer" && !(p.fechaVencimiento && new Date(p.fechaVencimiento).getTime() < Date.now() + 30 * 86400000)) return false;
    return true;
  });

  const estadoStock = (p: any) => {
    if (p.stock === 0) return <Badge tone="red">Agotado</Badge>;
    if (p.stock <= p.stockMinimo) return <Badge tone="amber">Stock bajo</Badge>;
    if (p.stock >= p.stockMaximo) return <Badge tone="purple">Stock máximo</Badge>;
    return <Badge tone="green">Normal</Badge>;
  };

  const tabla = {
    titulo: "Inventario valorizado", subtitulo: `Existencias a costo promedio ponderado · ${filtrados.length} productos`,
    columnas: ["Código", "Producto", "Categoría", "Stock", "Mín.", "Máx.", "Costo prom. (Bs)", "Precio (Bs)", "Valor costo (Bs)", "Vence"],
    filas: filtrados.map((p) => [p.codigo, p.nombre, p.categoria.nombre, p.stock, p.stockMinimo, p.stockMaximo, Number(p.costo).toFixed(2), Number(p.precio).toFixed(2), (p.stock * Number(p.costo)).toFixed(2), fecha(p.fechaVencimiento)]),
    resumen: [["Valor total a costo", bs(valorTotal)], ["Valor potencial de venta", bs(valorVenta)], ["Productos con stock bajo", String(bajos.length)], ["Productos agotados", String(agotados.length)]] as [string, string][],
  };

  if (cargando) return <Spinner />;

  return (
    <div>
      <PageHeader title="Inventario" subtitle="Existencias valorizadas a costo promedio ponderado. El stock solo cambia mediante movimientos registrados."
        actions={<>
          <Button variant="secondary" onClick={() => exportarExcel(tabla, "inventario-lino")}><FileSpreadsheet size={16} /> Excel</Button>
          <Button onClick={() => exportarPDF(tabla, "inventario-lino")}><Download size={16} /> PDF</Button>
        </>} />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Valor del inventario" value={bs(valorTotal)} sub={`Venta potencial: ${bs(valorVenta)}`} icon={<Boxes size={22} />} tone="brand" />
        <StatCard label="Productos con stock bajo" value={num(bajos.length)} icon={<AlertTriangle size={22} />} tone="amber" />
        <StatCard label="Productos agotados" value={num(agotados.length)} icon={<PackageX size={22} />} tone="red" />
        <StatCard label="Próximos a vencer (30 días)" value={num(porVencer.length)} icon={<CalendarClock size={22} />} tone="purple" />
      </div>

      <Card className="p-5">
        <div className="mb-4 flex flex-wrap gap-3">
          <Select value={cat} onChange={(e) => setCat(e.target.value)} className="max-w-56">
            <option value="">Todas las categorías</option>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </Select>
          <Select value={estado} onChange={(e) => setEstado(e.target.value)} className="max-w-56">
            <option value="">Todos los estados</option>
            <option value="ok">Stock normal</option>
            <option value="bajo">Stock bajo</option>
            <option value="agotado">Agotados</option>
            <option value="vencer">Próximos a vencer</option>
          </Select>
        </div>
        <DataTable
          rows={filtrados}
          searchKeys={["codigo", "nombre", "marca"]}
          columns={[
            { key: "codigo", header: "Código", render: (p) => <span className="font-mono text-xs font-semibold text-slate-500">{p.codigo}</span> },
            { key: "nombre", header: "Producto", render: (p) => <div><p className="font-semibold text-slate-800">{p.nombre}</p><p className="text-xs text-slate-400">{p.marca} · {p.viscosidad}</p></div> },
            { key: "categoria", header: "Categoría", render: (p) => p.categoria.nombre },
            { key: "stock", header: "Stock", align: "center", render: (p) => (
              <div className="min-w-24">
                <p className="font-bold tabular-nums">{p.stock} <span className="text-xs font-normal text-slate-400">/ {p.stockMaximo}</span></p>
                <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100">
                  <div className={`h-1.5 rounded-full ${p.stock === 0 ? "bg-red-500" : p.stock <= p.stockMinimo ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${Math.min(100, (p.stock / Math.max(1, p.stockMaximo)) * 100)}%` }} />
                </div>
              </div>
            ) },
            { key: "estado", header: "Estado", render: estadoStock },
            { key: "costo", header: "Costo prom.", align: "right", render: (p) => <span className="tabular-nums">{bs(p.costo)}</span> },
            { key: "precio", header: "Precio venta", align: "right", render: (p) => <span className="font-semibold tabular-nums">{bs(p.precio)}</span> },
            { key: "valor", header: "Valor costo", align: "right", render: (p) => <span className="font-bold tabular-nums text-brand-700">{bs(p.stock * Number(p.costo))}</span> },
            { key: "venc", header: "Vencimiento", render: (p) => {
              if (!p.fechaVencimiento) return "—";
              const dias = Math.ceil((new Date(p.fechaVencimiento).getTime() - Date.now()) / 86400000);
              return <span className={dias < 30 ? "font-semibold text-red-600" : ""}>{fecha(p.fechaVencimiento)}{dias < 30 && ` (${dias}d)`}</span>;
            } },
          ]}
          footer={<tr><td className="td" colSpan={7}>Total valorizado a costo</td><td className="td text-right font-bold text-brand-700">{bs(filtrados.reduce((s, p) => s + p.stock * Number(p.costo), 0))}</td><td /></tr>}
        />
      </Card>
    </div>
  );
}