import { useEffect, useState } from "react";
import { Receipt, Download, Eye, Search } from "lucide-react";
import { api, qs } from "../lib/api";
import { bs, fechaHora, et } from "../lib/format";
import { PageHeader, Card, DataTable, Badge, Button, Input, Select, Spinner, Modal, StatCard } from "../components/ui";
import { boletoPDF, exportarPDF, exportarExcel } from "../lib/exports";

export default function Boletos() {
  const [boletos, setBoletos] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState("");
  const [detalle, setDetalle] = useState<any>(null);

  const cargar = () => {
    setCargando(true);
    api.get("/boletos" + qs({ q, estado })).then(setBoletos).finally(() => setCargando(false));
  };
  useEffect(cargar, [estado]);

  const ver = async (b: any) => setDetalle(await api.get(`/boletos/${b.id}`));
  const descargar = async (b: any) => boletoPDF(await api.get(`/boletos/${b.id}`));

  const emitidos = boletos.filter((b) => b.estado === "EMITIDO");
  const totalEmitido = emitidos.reduce((s, b) => s + Number(b.total), 0);

  const tabla = {
    titulo: "Boletos de venta", subtitulo: `${boletos.length} comprobantes`,
    columnas: ["N° comprobante", "Fecha emisión", "Cliente", "Vendedor", "Total (Bs)", "Estado"],
    filas: boletos.map((b) => [b.numeroComprobante, fechaHora(b.fechaEmision), b.venta.cliente?.nombre ?? "Consumidor Final", b.venta.usuario.nombre, Number(b.total).toFixed(2), et(b.estado)]),
    resumen: [["Boletos emitidos", String(emitidos.length)], ["Total emitido", bs(totalEmitido)]] as [string, string][],
  };

  if (cargando) return <Spinner />;
  return (
    <div>
      <PageHeader title="Boletos" subtitle="Comprobantes de venta numerados correlativamente. Se anulan junto con la venta, nunca se eliminan."
        actions={<>
          <Button variant="secondary" onClick={() => exportarExcel(tabla, "boletos-lino")}><Download size={16} /> Excel</Button>
          <Button variant="secondary" onClick={() => exportarPDF(tabla, "boletos-lino")}><Download size={16} /> PDF listado</Button>
        </>} />
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Boletos emitidos" value={emitidos.length} icon={<Receipt size={22} />} tone="brand" />
        <StatCard label="Total emitido" value={bs(totalEmitido)} tone="green" icon={<Receipt size={22} />} />
        <StatCard label="Anulados" value={boletos.filter((b) => b.estado === "ANULADO").length} tone="red" icon={<Receipt size={22} />} />
      </div>
      <Card className="p-5">
        <div className="mb-4 flex flex-wrap gap-3">
          <div className="relative w-full max-w-xs">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && cargar()} placeholder="Buscar por número…" className="pl-9" />
          </div>
          <Select value={estado} onChange={(e) => setEstado(e.target.value)} className="max-w-48">
            <option value="">Todos</option>
            <option value="EMITIDO">Emitidos</option>
            <option value="ANULADO">Anulados</option>
          </Select>
          <Button variant="secondary" onClick={cargar}>Buscar</Button>
        </div>
        <DataTable rows={boletos} pageSize={12} searchKeys={["numeroComprobante"]}
          columns={[
            { key: "numero", header: "N° comprobante", render: (b) => <span className="font-mono text-sm font-bold text-brand-700">{b.numeroComprobante}</span> },
            { key: "fecha", header: "Emisión", render: (b) => <span className="whitespace-nowrap text-xs">{fechaHora(b.fechaEmision)}</span> },
            { key: "cliente", header: "Cliente", render: (b) => b.venta.cliente?.nombre ?? "Consumidor Final" },
            { key: "vendedor", header: "Vendedor", render: (b) => <span className="text-xs">{b.venta.usuario.nombre}</span> },
            { key: "total", header: "Total", align: "right", render: (b) => <span className="font-bold tabular-nums">{bs(b.total)}</span> },
            { key: "estado", header: "Estado", render: (b) => <Badge tone={b.estado === "EMITIDO" ? "green" : "red"}>{et(b.estado)}</Badge> },
            { key: "acc", header: "", align: "right", render: (b) => (
              <div className="flex justify-end gap-1">
                <button title="Ver" onClick={() => ver(b)} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Eye size={16} /></button>
                <button title="Descargar PDF" onClick={() => descargar(b)} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Download size={16} /></button>
              </div>
            ) },
          ]} />
      </Card>

      <Modal open={!!detalle} onClose={() => setDetalle(null)} title={detalle ? `Boleto ${detalle.numeroComprobante}` : ""} size="md"
        footer={detalle && <Button onClick={() => boletoPDF(detalle)}><Download size={16} /> Descargar PDF</Button>}>
        {detalle && (
          <div>
            <div className="mb-4 rounded-xl bg-navy-900 p-4 text-center text-white">
              <p className="text-sm font-bold">{detalle.config?.nombreEmpresa ?? "Tienda de Lubricantes LINO"}</p>
              <p className="text-xs text-slate-400">{detalle.config?.direccion} · NIT {detalle.config?.nit}</p>
              <p className="mt-2 font-mono text-lg font-black">{detalle.numeroComprobante}</p>
              <Badge tone={detalle.estado === "EMITIDO" ? "green" : "red"}>{et(detalle.estado)}</Badge>
            </div>
            <div className="mb-3 grid grid-cols-2 gap-2 text-xs text-slate-500">
              <p><b>Fecha:</b> {fechaHora(detalle.venta.fecha)}</p>
              <p><b>Pago:</b> {et(detalle.venta.metodoPago)}</p>
              <p><b>Cliente:</b> {detalle.venta.cliente?.nombre ?? "Consumidor Final"}</p>
              <p><b>Vendedor:</b> {detalle.venta.usuario.nombre}</p>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-400"><tr><th className="px-3 py-2 text-left">Producto</th><th className="px-3 py-2 text-right">Cant.</th><th className="px-3 py-2 text-right">P.U.</th><th className="px-3 py-2 text-right">Subtotal</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {detalle.venta.detalles.map((d: any) => (
                  <tr key={d.id}><td className="px-3 py-2">{d.producto.nombre}</td><td className="px-3 py-2 text-right">{d.cantidad}</td><td className="px-3 py-2 text-right tabular-nums">{bs(d.precioUnitario)}</td><td className="px-3 py-2 text-right font-semibold tabular-nums">{bs(d.subtotal)}</td></tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t-2 border-slate-200"><td colSpan={3} className="px-3 py-2 font-bold">TOTAL</td><td className="px-3 py-2 text-right text-lg font-black tabular-nums text-brand-700">{bs(detalle.total)}</td></tr></tfoot>
            </table>
            <p className="mt-3 text-center text-xs text-slate-400">{detalle.config?.mensajeComprobante ?? "¡Gracias por su compra!"}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}