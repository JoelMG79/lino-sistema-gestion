import { useEffect, useState } from "react";
import { Plus, Pencil, Eye, Truck, PackageX, Phone, MapPin, Building2 } from "lucide-react";
import { api } from "../lib/api";
import { bs, fecha } from "../lib/format";
import { PageHeader, Card, DataTable, Button, Modal, Field, Input, Spinner, ConfirmModal, Badge } from "../components/ui";
import { useToast } from "../context/ToastContext";

const VACIO = { nombre: "", empresa: "", telefono: "", direccion: "" };

export default function Proveedores() {
  const { notify } = useToast();
  const [provs, setProvs] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(VACIO);
  const [detalle, setDetalle] = useState<any>(null);
  const [baja, setBaja] = useState<any>(null);

  const cargar = () => { setCargando(true); api.get("/proveedores").then(setProvs).finally(() => setCargando(false)); };
  useEffect(cargar, []);

  const guardar = async () => {
    if (form.nombre.trim().length < 2) { notify("Ingrese el nombre del proveedor.", "error"); return; }
    try {
      if (editId) await api.put(`/proveedores/${editId}`, form); else await api.post("/proveedores", form);
      notify(editId ? "Proveedor actualizado." : "Proveedor creado.");
      setModal(false); cargar();
    } catch (e: any) { notify(e.message, "error"); }
  };

  const darBaja = async () => {
    try { await api.del(`/proveedores/${baja.id}`); notify("Proveedor dado de baja."); setBaja(null); cargar(); }
    catch (e: any) { notify(e.message, "error"); }
  };

  if (cargando) return <Spinner />;
  return (
    <div>
      <PageHeader title="Proveedores" subtitle="Distribuidoras e importadoras de lubricantes y repuestos."
        actions={<Button onClick={() => { setEditId(null); setForm(VACIO); setModal(true); }}><Plus size={16} /> Nuevo proveedor</Button>} />
      <Card className="p-5">
        <DataTable rows={provs} searchKeys={["nombre", "empresa", "telefono"]}
          columns={[
            { key: "nombre", header: "Proveedor", render: (p) => <div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-50 text-cyan-600"><Truck size={16} /></div><div><p className="font-semibold text-slate-800">{p.nombre}</p><p className="text-xs text-slate-400">{p.empresa}</p></div></div> },
            { key: "telefono", header: "Teléfono", render: (p) => p.telefono || "—" },
            { key: "direccion", header: "Dirección", render: (p) => <span className="text-slate-500">{p.direccion || "—"}</span> },
            { key: "compras", header: "Compras", align: "center", render: (p) => <Badge tone="brand">{p._count.compras}</Badge> },
            { key: "acc", header: "", align: "right", render: (p) => (
              <div className="flex justify-end gap-1">
                <button title="Ver compras" onClick={async () => setDetalle(await api.get(`/proveedores/${p.id}`))} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Eye size={16} /></button>
                <button title="Editar" onClick={() => { setEditId(p.id); setForm({ nombre: p.nombre, empresa: p.empresa, telefono: p.telefono, direccion: p.direccion }); setModal(true); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Pencil size={16} /></button>
                <button title="Dar de baja" onClick={() => setBaja(p)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><PackageX size={16} /></button>
              </div>
            ) },
          ]} />
      </Card>

      <Modal open={modal} onClose={() => setModal(false)} title={editId ? "Editar proveedor" : "Nuevo proveedor"} size="sm"
        footer={<><Button variant="secondary" onClick={() => setModal(false)}>Cancelar</Button><Button onClick={guardar}>Guardar</Button></>}>
        <div className="space-y-4">
          <Field label="Nombre comercial"><Input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Distribuidora YPF Santa Cruz" /></Field>
          <Field label="Razón social / empresa"><Input value={form.empresa} onChange={(e) => setForm({ ...form, empresa: e.target.value })} /></Field>
          <Field label="Teléfono"><Input value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} placeholder="+591 3-…" /></Field>
          <Field label="Dirección"><Input value={form.direccion} onChange={(e) => setForm({ ...form, direccion: e.target.value })} /></Field>
        </div>
      </Modal>

      <Modal open={!!detalle} onClose={() => setDetalle(null)} title={detalle?.nombre ?? ""} size="lg">
        {detalle && (
          <div>
            <div className="mb-4 flex flex-wrap gap-4 text-sm text-slate-500">
              {detalle.empresa && <span className="flex items-center gap-1"><Building2 size={14} />{detalle.empresa}</span>}
              {detalle.telefono && <span className="flex items-center gap-1"><Phone size={14} />{detalle.telefono}</span>}
              {detalle.direccion && <span className="flex items-center gap-1"><MapPin size={14} />{detalle.direccion}</span>}
            </div>
            <DataTable rows={detalle.compras} pageSize={8} searchable={false} dense
              columns={[
                { key: "id", header: "N°", render: (c) => `#${c.id}` },
                { key: "fecha", header: "Fecha", render: (c) => fecha(c.fecha) },
                { key: "formaPago", header: "Forma de pago" },
                { key: "total", header: "Total", align: "right", render: (c) => <span className="font-bold tabular-nums">{bs(c.total)}</span> },
                { key: "estado", header: "Estado", render: (c) => <Badge tone={c.estado === "CONFIRMADA" ? "green" : "red"}>{c.estado}</Badge> },
              ]} />
          </div>
        )}
      </Modal>

      <ConfirmModal open={!!baja} onClose={() => setBaja(null)} onConfirm={darBaja} title="Dar de baja proveedor"
        message={<>¿Dar de baja a <b>{baja?.nombre}</b>? Su historial de compras se conserva.</>} confirmText="Dar de baja" />
    </div>
  );
}