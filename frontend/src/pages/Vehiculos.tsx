import { useEffect, useState } from "react";
import { Plus, Pencil, Eye, Car, Trash2, Gauge } from "lucide-react";
import { api } from "../lib/api";
import { fecha, num, et } from "../lib/format";
import { PageHeader, Card, DataTable, Badge, Button, Modal, Field, Input, Select, Spinner, ConfirmModal } from "../components/ui";
import { useToast } from "../context/ToastContext";
import { useAuth } from "../context/AuthContext";

const VACIO = { placa: "", marca: "", modelo: "", anio: String(new Date().getFullYear()), tipoMotor: "", kilometrajeActual: "0", idCliente: "" };

export default function Vehiculos() {
  const { esAdmin } = useAuth();
  const { notify } = useToast();
  const [vehiculos, setVehiculos] = useState<any[]>([]);
  const [clientes, setClientes] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<any>(VACIO);
  const [detalle, setDetalle] = useState<any>(null);
  const [eliminar, setEliminar] = useState<any>(null);

  const cargar = () => {
    setCargando(true);
    Promise.all([api.get("/vehiculos"), api.get("/clientes")])
      .then(([v, c]) => { setVehiculos(v); setClientes(c); })
      .finally(() => setCargando(false));
  };
  useEffect(cargar, []);

  const guardar = async () => {
    if (form.placa.trim().length < 3) { notify("Ingrese una placa válida.", "error"); return; }
    if (!form.idCliente) { notify("Seleccione el cliente propietario.", "error"); return; }
    const anio = Number(form.anio);
    if (!anio || anio < 1950 || anio > 2100) { notify("Año inválido.", "error"); return; }
    const body = { placa: form.placa, marca: form.marca, modelo: form.modelo, anio, tipoMotor: form.tipoMotor, kilometrajeActual: Number(form.kilometrajeActual || 0), idCliente: Number(form.idCliente) };
    try {
      if (editId) await api.put(`/vehiculos/${editId}`, body); else await api.post("/vehiculos", body);
      notify(editId ? "Vehículo actualizado." : "Vehículo registrado.");
      setModal(false); cargar();
    } catch (e: any) { notify(e.message, "error"); }
  };

  const borrar = async () => {
    try { await api.del(`/vehiculos/${eliminar.id}`); notify("Vehículo eliminado."); setEliminar(null); cargar(); }
    catch (e: any) { notify(e.message, "error"); setEliminar(null); }
  };

  const set = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value });

  if (cargando) return <Spinner />;
  return (
    <div>
      <PageHeader title="Vehículos" subtitle="Flota de clientes: permite registrar qué lubricante se aplicó, cuándo y con qué kilometraje."
        actions={<Button onClick={() => { setEditId(null); setForm({ ...VACIO, idCliente: clientes[0]?.id ?? "" }); setModal(true); }}><Plus size={16} /> Nuevo vehículo</Button>} />
      <Card className="p-5">
        <DataTable rows={vehiculos} searchKeys={["placa", "marca", "modelo"]}
          columns={[
            { key: "placa", header: "Placa", render: (v) => <div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-50 text-cyan-600"><Car size={16} /></div><span className="font-mono text-sm font-bold text-slate-800">{v.placa}</span></div> },
            { key: "vehiculo", header: "Vehículo", render: (v) => <div><p className="font-semibold">{v.marca} {v.modelo}</p><p className="text-xs text-slate-400">{v.anio} · {v.tipoMotor}</p></div> },
            { key: "cliente", header: "Propietario", render: (v) => v.cliente.nombre },
            { key: "km", header: "Kilometraje", align: "right", render: (v) => <span className="inline-flex items-center gap-1 tabular-nums"><Gauge size={13} className="text-slate-400" />{num(v.kilometrajeActual)} km</span> },
            { key: "aplicaciones", header: "Aplicaciones", align: "center", render: (v) => <Badge tone="brand">{v._count.aplicaciones}</Badge> },
            { key: "acc", header: "", align: "right", render: (v) => (
              <div className="flex justify-end gap-1">
                <button title="Ver historial" onClick={async () => setDetalle(await api.get(`/vehiculos/${v.id}`))} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Eye size={16} /></button>
                <button title="Editar" onClick={() => { setEditId(v.id); setForm({ placa: v.placa, marca: v.marca, modelo: v.modelo, anio: String(v.anio), tipoMotor: v.tipoMotor, kilometrajeActual: String(v.kilometrajeActual), idCliente: String(v.idCliente) }); setModal(true); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Pencil size={16} /></button>
                {esAdmin && <button title="Eliminar" onClick={() => setEliminar(v)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>}
              </div>
            ) },
          ]} />
      </Card>

      <Modal open={modal} onClose={() => setModal(false)} title={editId ? "Editar vehículo" : "Nuevo vehículo"} size="md"
        footer={<><Button variant="secondary" onClick={() => setModal(false)}>Cancelar</Button><Button onClick={guardar}>Guardar</Button></>}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Placa"><Input value={form.placa} onChange={set("placa")} placeholder="4521-ABC" className="font-mono uppercase" /></Field>
          <Field label="Propietario">
            <Select value={form.idCliente} onChange={set("idCliente")}>
              <option value="">Seleccione…</option>
              {clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </Select>
          </Field>
          <Field label="Marca"><Input value={form.marca} onChange={set("marca")} placeholder="Toyota" /></Field>
          <Field label="Modelo"><Input value={form.modelo} onChange={set("modelo")} placeholder="Hilux" /></Field>
          <Field label="Año"><Input type="number" value={form.anio} onChange={set("anio")} /></Field>
          <Field label="Tipo de motor"><Input value={form.tipoMotor} onChange={set("tipoMotor")} placeholder="Diésel 2.8 / Gasolina 1.8" /></Field>
          <div className="sm:col-span-2"><Field label="Kilometraje actual"><Input type="number" min="0" value={form.kilometrajeActual} onChange={set("kilometrajeActual")} /></Field></div>
        </div>
      </Modal>

      <Modal open={!!detalle} onClose={() => setDetalle(null)} title={detalle ? `${detalle.placa} · ${detalle.marca} ${detalle.modelo}` : ""} size="lg">
        {detalle && (
          <div>
            <div className="mb-4 flex flex-wrap gap-3 text-sm text-slate-500">
              <Badge tone="cyan">{detalle.anio} · {detalle.tipoMotor}</Badge>
              <span>Propietario: <b>{detalle.cliente.nombre}</b></span>
              <span>Kilometraje: <b>{num(detalle.kilometrajeActual)} km</b></span>
            </div>
            <p className="label">Aplicaciones de productos</p>
            <DataTable rows={detalle.aplicaciones} pageSize={8} searchable={false} dense
              columns={[
                { key: "fecha", header: "Fecha", render: (a) => fecha(a.fecha) },
                { key: "producto", header: "Producto", render: (a) => a.detalleVenta.producto.nombre },
                { key: "cantidad", header: "Cantidad", align: "right", render: (a) => a.cantidadUtilizada },
                { key: "km", header: "Kilometraje", align: "right", render: (a) => `${num(a.kilometraje)} km` },
                { key: "obs", header: "Observaciones", render: (a) => <span className="text-xs text-slate-500">{a.observaciones || "—"}</span> },
              ]} />
          </div>
        )}
      </Modal>

      <ConfirmModal open={!!eliminar} onClose={() => setEliminar(null)} onConfirm={borrar} title="Eliminar vehículo"
        message={<>¿Eliminar el vehículo <b>{eliminar?.placa}</b>? Solo es posible si no tiene aplicaciones de productos registradas.</>} confirmText="Eliminar" />
    </div>
  );
}