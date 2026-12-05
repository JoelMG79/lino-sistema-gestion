import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Download, FileSpreadsheet } from "lucide-react";
import { api, qs } from "../lib/api";
import { fechaHora, et } from "../lib/format";
import { PageHeader, Card, DataTable, Badge, Button, Select, Input, Spinner } from "../components/ui";
import { exportarPDF, exportarExcel } from "../lib/exports";

export default function Movimientos() {
  const [movs, setMovs] = useState<any[]>([]);
  const [productos, setProductos] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtros, setFiltros] = useState({ producto: "", tipo: "", desde: "", hasta: "" });

  const cargar = () => {
    setCargando(true);
    Promise.all([api.get("/movimientos" + qs(filtros)), api.get("/productos")])
      .then(([m, p]) => { setMovs(m); setProductos(p); })
      .finally(() => setCargando(false));
  };
  useEffect(cargar, []);

  const tabla = {
    titulo: "Movimientos de stock", subtitulo: `${movs.length} movimientos · toda variación de stock queda registrada`,
    columnas: ["Fecha", "Producto", "Tipo", "Dirección", "Cantidad", "Stock resultante", "Motivo", "Usuario"],
    filas: movs.map((m) => [fechaHora(m.fecha), m.producto.nombre, et(m.tipoMovimiento), m.direccion, m.cantidad, m.stockResultante, m.motivo, m.usuario?.nombre ?? "—"]),
  };

  if (cargando) return <Spinner />;
  return (
    <div>
      <PageHeader title="Movimientos de stock" subtitle="Kardex del sistema: entradas por compra, salidas por venta, ajustes, devoluciones y reversiones."
        actions={<>
          <Button variant="secondary" onClick={() => exportarExcel(tabla, "movimientos-stock")}><FileSpreadsheet size={16} /> Excel</Button>
          <Button onClick={() => exportarPDF(tabla, "movimientos-stock")}><Download size={16} /> PDF</Button>
        </>} />
      <Card className="p-5">
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select value={filtros.producto} onChange={(e) => setFiltros({ ...filtros, producto: e.target.value })}>
            <option value="">Todos los productos</option>
            {productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </Select>
          <Select value={filtros.tipo} onChange={(e) => setFiltros({ ...filtros, tipo: e.target.value })}>
            <option value="">Todos los tipos</option>
            {["ENTRADA_COMPRA", "SALIDA_VENTA", "AJUSTE", "DEVOLUCION", "REVERSION_VENTA", "REVERSION_COMPRA", "BAJA"].map((t) => <option key={t} value={t}>{et(t)}</option>)}
          </Select>
          <Input type="date" value={filtros.desde} onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })} title="Desde" />
          <Input type="date" value={filtros.hasta} onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })} title="Hasta" />
          <Button variant="secondary" onClick={cargar}>Aplicar filtros</Button>
        </div>
        <DataTable rows={movs} pageSize={15} searchKeys={["motivo"]}
          columns={[
            { key: "fecha", header: "Fecha", render: (m) => <span className="whitespace-nowrap text-xs">{fechaHora(m.fecha)}</span> },
            { key: "producto", header: "Producto", render: (m) => <div><p className="font-semibold">{m.producto.nombre}</p><p className="font-mono text-[10px] text-slate-400">{m.producto.codigo}</p></div> },
            { key: "tipo", header: "Tipo", render: (m) => et(m.tipoMovimiento) },
            { key: "direccion", header: "Dirección", render: (m) => (
              <span className={`inline-flex items-center gap-1 font-semibold ${m.direccion === "ENTRADA" ? "text-emerald-600" : "text-red-600"}`}>
                {m.direccion === "ENTRADA" ? <ArrowDownLeft size={14} /> : <ArrowUpRight size={14} />}{m.direccion}
              </span>
            ) },
            { key: "cantidad", header: "Cantidad", align: "right", render: (m) => <span className="font-bold tabular-nums">{m.direccion === "ENTRADA" ? "+" : "−"}{m.cantidad}</span> },
            { key: "stockResultante", header: "Stock result.", align: "right", render: (m) => <span className="tabular-nums">{m.stockResultante}</span> },
            { key: "motivo", header: "Motivo", render: (m) => <span className="text-xs text-slate-500">{m.motivo}</span> },
            { key: "usuario", header: "Usuario", render: (m) => <span className="text-xs">{m.usuario?.nombre ?? "Sistema"}</span> },
          ]} />
      </Card>
    </div>
  );
}