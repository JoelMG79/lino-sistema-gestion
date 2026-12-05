import { useEffect, useState } from "react";
import { Plus, Wrench, Car } from "lucide-react";
import { api } from "../lib/api";
import { fecha, num, hoyISO, bs } from "../lib/format";
import { PageHeader, Card, DataTable, Badge, Button, Modal, Field, Input, Select, Textarea, Spinner } from "../components/ui";
import { useToast } from "../context/ToastContext";

export default function Aplicaciones() {
  const { notify } = useToast();
  const [aplicaciones, setAplicaciones] = useState<any[]>([]);
  const [vehiculos, setVehiculos] = useState<any[]>([]);
  const [ventas, setVentas] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<any>({ idVehiculo: "", idVenta: "", idDetalleVenta: "", fecha: hoyISO(), kilometraje: "", cantidadUtilizada: "", observaciones: "" });
  const [detallesVenta, setDetallesVenta] = useState<any[]>([]);
  const [guardando, setGuardando] = useState(false);

  const cargar = () => {
    setCargando(true);
    Promise.all([api.get("/aplicaciones"), api.get("/vehiculos"), api.get("/ventas?estado=CONFIRMADA")])
      .then(([a, v, vt]) => { setAplicaciones(a); setVehiculos(v); setVentas(vt); })
      .finally(() => setCargando(false));
  };
  useEffect(cargar, []);

  const elegirVenta = async (idVenta: string) => {
    setForm((f: any) => ({ ...f, idVenta, idDetalleVenta: "" }));
    setDetallesVenta([]);
    if (!idVenta) return;
    const v = await api.get(`/ventas/${idVenta}`);
    setDetallesVenta(v.detalles);
  };

  const elegirDetalle = (idDetalle: string) => {
    const d = detallesVenta.find((x) => String(x.id) === idDetalle);
    setForm((f: any) => ({ ...f, idDetalleVenta: idDetalle, cantidadUtilizada: d ? String(d.cantidad) : f.cantidadUtilizada }));
  };

  const guardar = async () => {
    if (!form.idVehiculo || !form.idDetalleVenta) { notify("Seleccione vehículo y el producto vendido a aplicar.", "error"); return; }
    if (!form.kilometraje || Number(form.kilometraje) < 0) { notify("Ingrese el kilometraje de la aplicación.", "error"); return; }
    if (!form.cantidadUtilizada || Number(form.cantidadUtilizada) <= 0) { notify("Ingrese la cantidad utilizada.", "error"); return; }
    setGuardando(true);
    try {
      await api.post("/aplicaciones", {
        idVehiculo: Number(form.idVehiculo), idDetalleVenta: Number(form.idDetalleVenta), fecha: form.fecha,
        kilometraje: Number(form.kilometraje), cantidadUtilizada: Number(form.cantidadUtilizada), observaciones: form.observaciones,
      });
      notify("Aplicación registrada. El kilometraje del vehículo se actualizó si corresponde.");
      setModal(false); cargar();
    } catch (e: any) { notify(e.message, "error"); }
    finally { setGuardando(false); }
  };

  if (cargando) return <Spinner />;
  return (
    <div>
      <PageHeader title="Aplicaciones de productos" subtitle="Trazabilidad: qué producto se aplicó a cada vehículo, en qué fecha y con qué kilometraje."
        actions={<Button onClick={() => { setForm({ idVehiculo: vehiculos[0]?.id ?? "", idVenta: "", idDetalleVenta: "", fecha: hoyISO(), kilometraje: "", cantidadUtilizada: "", observaciones: "" }); setDetallesVenta([]); setModal(true); }}><Plus size={16} /> Registrar aplicación</Button>} />
      <Card className="p-5">
        <DataTable rows={aplicaciones} pageSize={12} searchKeys={["observaciones"]}
          columns={[
            { key: "fecha", header: "Fecha", render: (a) => fecha(a.fecha) },
            { key: "vehiculo", header: "Vehículo", render: (a) => <div className="flex items-center gap-2"><Car size={15} className="text-cyan-600" /><div><p className="font-mono text-sm font-bold">{a.vehiculo.placa}</p><p className="text-xs text-slate-400">{a.vehiculo.marca} {a.vehiculo.modelo} · {a.vehiculo.cliente.nombre}</p></div></div> },
            { key: "producto", header: "Producto aplicado", render: (a) => <div><p className="font-semibold">{a.detalleVenta.producto.nombre}</p><p className="text-xs text-slate-400">Venta #{a.detalleVenta.idVenta} · {bs(a.detalleVenta.subtotal)}</p></div> },
            { key: "cantidad", header: "Cantidad", align: "right", render: (a) => <span className="font-bold tabular-nums">{a.cantidadUtilizada}</span> },
            { key: "km", header: "Kilometraje", align: "right", render: (a) => <span className="tabular-nums">{num(a.kilometraje)} km</span> },
            { key: "obs", header: "Observaciones", render: (a) => <span className="text-xs text-slate-500">{a.observaciones || "—"}</span> },
          ]} />
      </Card>

      <Modal open={modal} onClose={() => setModal(false)} title="Registrar aplicación de producto" size="md"
        footer={<><Button variant="secondary" onClick={() => setModal(false)}>Cancelar</Button><Button onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "Registrar"}</Button></>}>
        <div className="space-y-4">
          <Field label="Vehículo">
            <Select value={form.idVehiculo} onChange={(e) => setForm({ ...form, idVehiculo: e.target.value })}>
              <option value="">Seleccione…</option>
              {vehiculos.map((v) => <option key={v.id} value={v.id}>{v.placa} · {v.marca} {v.modelo} ({v.cliente.nombre})</option>)}
            </Select>
          </Field>
          <Field label="Venta confirmada" hint="Solo pueden aplicarse productos de ventas confirmadas.">
            <Select value={form.idVenta} onChange={(e) => elegirVenta(e.target.value)}>
              <option value="">Seleccione la venta…</option>
              {ventas.slice(0, 100).map((v) => <option key={v.id} value={v.id}>#{v.id} · {fecha(v.fecha)} · {v.cliente?.nombre ?? "Consumidor Final"} · {bs(v.total)}</option>)}
            </Select>
          </Field>
          <Field label="Producto vendido a aplicar">
            <Select value={form.idDetalleVenta} onChange={(e) => elegirDetalle(e.target.value)} disabled={detallesVenta.length === 0}>
              <option value="">{detallesVenta.length === 0 ? "Primero seleccione una venta" : "Seleccione el producto…"}</option>
              {detallesVenta.map((d) => <option key={d.id} value={d.id}>{d.producto.nombre} × {d.cantidad}</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Fecha de aplicación"><Input type="date" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} /></Field>
            <Field label="Kilometraje"><Input type="number" min="0" value={form.kilometraje} onChange={(e) => setForm({ ...form, kilometraje: e.target.value })} placeholder="69000" /></Field>
          </div>
          <Field label="Cantidad utilizada"><Input type="number" min="0.01" step="0.01" value={form.cantidadUtilizada} onChange={(e) => setForm({ ...form, cantidadUtilizada: e.target.value })} /></Field>
          <Field label="Observaciones"><Textarea rows={2} value={form.observaciones} onChange={(e) => setForm({ ...form, observaciones: e.target.value })} placeholder="Cambio de aceite y filtro…" /></Field>
        </div>
      </Modal>
    </div>
  );
}