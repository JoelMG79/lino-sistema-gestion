import { useEffect, useState } from "react";
import { Plus, Pencil, Eye, Users, PackageX, Car } from "lucide-react";
import { api } from "../lib/api";
import { bs, fecha } from "../lib/format";
import { PageHeader, Card, DataTable, Badge, Button, Modal, Field, Input, Spinner, ConfirmModal } from "../components/ui";
import { useToast } from "../context/ToastContext";
import { useAuth } from "../context/AuthContext";

const VACIO = { nombre: "", nit: "", telefono: "", direccion: "" };

export default function Clientes() {
  const { esAdmin } = useAuth();
  const { notify } = useToast();
  const [clientes, setClientes] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(VACIO);
  const [detalle, setDetalle] = useState<any>(null);
  const [baja, setBaja] = useState<any>(null);

  const cargar = () => { setCargando(true); api.get("/clientes").then(setClientes).finally(() => setCargando(false)); };
  useEffect(cargar, []);

  const guardar = async () => {
    if (form.nombre.trim().length < 2) { notify("Ingrese el nombre del cliente.", "error"); return; }
    try {
      if (editId) await api.put(`/clientes/${editId}`, form); else await api.post("/clientes", form);
      notify(editId ? "Cliente actualizado." : "Cliente registrado.");
      setModal(false); cargar();
    } catch (e: any) { notify(e.message, "error"); }
  };

  const darBaja = async () => {
    try { await api.del(`/clientes/${baja.id}`); notify("Cliente dado de baja."); setBaja(null); cargar(); }
    catch (e: any) { notify(e.message, "error"); }
  };

  if (cargando) return <Spinner />;
  return (
    <div>
      <PageHeader title="Clientes" subtitle="Personas y empresas. «Consumidor Final» se usa para ventas sin identificación."
        actions={<Button onClick={() => { setEditId(null); setForm(VACIO); setModal(true); }}><Plus size={16} /> Nuevo cliente</Button>} />
      <Card className="p-5">
        <DataTable rows={clientes} searchKeys={["nombre", "nit", "telefono"]}
          columns={[
            { key: "nombre", header: "Cliente", render: (c) => <div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-600">{c.nombre.charAt(0)}</div><div><p className="font-semibold text-slate-800">{c.nombre}</p><p className="text-xs text-slate-400">{c.nit ? `NIT/CI: ${c.nit}` : "Sin NIT"}</p></div></div> },
            { key: "telefono", header: "Teléfono", render: (c) => c.telefono || "—" },
            { key: "direccion", header: "Dirección", render: (c) => <span className="text-slate-500">{c.direccion || "—"}</span> },
            { key: "ventas", header: "Compras", align: "center", render: (c) => <Badge tone="brand">{c._count.ventas}</Badge> },
            { key: "vehiculos", header: "Vehículos", align: "center", render: (c) => <span className="inline-flex items-center gap-1 text-slate-500"><Car size={13} />{c._count.vehiculos}</span> },
            { key: "acc", header: "", align: "right", render: (c) => (
              <div className="flex justify-end gap-1">
                <button title="Ver historial" onClick={async () => setDetalle(await api.get(`/clientes/${c.id}`))} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Eye size={16} /></button>
                <button title="Editar" onClick={() => { setEditId(c.id); setForm({ nombre: c.nombre, nit: c.nit, telefono: c.telefono, direccion: c.direccion }); setModal(true); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Pencil size={16} /></button>
                {esAdmin && <button title="Dar de baja" onClick={() => setBaja(c)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><PackageX size={16} /></button>}
              </div>
            ) },
          ]} />
      </Card>

      <Modal open={modal} onClose={() => setModal(false)} title={editId ? "Editar cliente" : "Nuevo cliente"} size="sm"
        footer={<><Button variant="secondary" onClick={() => setModal(false)}>Cancelar</Button><Button onClick={guardar}>Guardar</Button></>}>
        <div className="space-y-4">
          <Field label="Nombre / razón social"><Input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></Field>
          <Field label="NIT / CI"><Input value={form.nit} onChange={(e) => setForm({ ...form, nit: e.target.value })} /></Field>
          <Field label="Teléfono"><Input value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} /></Field>
          <Field label="Dirección"><Input value={form.direccion} onChange={(e) => setForm({ ...form, direccion: e.target.value })} /></Field>
        </div>
      </Modal>

      <Modal open={!!detalle} onClose={() => setDetalle(null)} title={detalle ? `Historial · ${detalle.nombre}` : ""} size="lg">
        {detalle && (
          <div>
            {detalle.vehiculos.length > 0 && (
              <div className="mb-4 flex flex-wrap gap-2">
                {detalle.vehiculos.map((v: any) => <Badge key={v.id} tone="cyan">{v.placa} · {v.marca} {v.modelo}</Badge>)}
              </div>
            )}
            <DataTable rows={detalle.ventas} pageSize={8} searchable={false} dense
              columns={[
                { key: "fecha", header: "Fecha", render: (v) => fecha(v.fecha) },
                { key: "boleto", header: "Boleto", render: (v) => v.boleto?.numeroComprobante ?? "—" },
                { key: "metodoPago", header: "Pago" },
                { key: "total", header: "Total", align: "right", render: (v) => <b className="tabular-nums">{bs(v.total)}</b> },
                { key: "estado", header: "Estado", render: (v) => <Badge tone={v.estado === "CONFIRMADA" ? "green" : "red"}>{v.estado}</Badge> },
              ]} />
          </div>
        )}
      </Modal>

      <ConfirmModal open={!!baja} onClose={() => setBaja(null)} onConfirm={darBaja} title="Dar de baja cliente"
        message={<>¿Dar de baja a <b>{baja?.nombre}</b>? Su historial de ventas se conserva.</>} confirmText="Dar de baja" />
    </div>
  );
}