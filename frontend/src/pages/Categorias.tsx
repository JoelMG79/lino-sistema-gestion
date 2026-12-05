import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Tags } from "lucide-react";
import { api } from "../lib/api";
import { PageHeader, Card, DataTable, Button, Modal, Field, Input, Textarea, Spinner, ConfirmModal } from "../components/ui";
import { useToast } from "../context/ToastContext";

export default function Categorias() {
  const { notify } = useToast();
  const [cats, setCats] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState({ nombre: "", descripcion: "" });
  const [eliminar, setEliminar] = useState<any>(null);

  const cargar = () => { setCargando(true); api.get("/categorias").then(setCats).finally(() => setCargando(false)); };
  useEffect(cargar, []);

  const guardar = async () => {
    if (form.nombre.trim().length < 2) { notify("El nombre debe tener al menos 2 caracteres.", "error"); return; }
    try {
      if (editId) await api.put(`/categorias/${editId}`, form); else await api.post("/categorias", form);
      notify(editId ? "Categoría actualizada." : "Categoría creada.");
      setModal(false); cargar();
    } catch (e: any) { notify(e.message, "error"); }
  };

  const borrar = async () => {
    try { await api.del(`/categorias/${eliminar.id}`); notify("Categoría eliminada."); setEliminar(null); cargar(); }
    catch (e: any) { notify(e.message, "error"); setEliminar(null); }
  };

  if (cargando) return <Spinner />;
  return (
    <div>
      <PageHeader title="Categorías" subtitle="Clasificación del catálogo de productos."
        actions={<Button onClick={() => { setEditId(null); setForm({ nombre: "", descripcion: "" }); setModal(true); }}><Plus size={16} /> Nueva categoría</Button>} />
      <Card className="p-5">
        <DataTable rows={cats} searchKeys={["nombre", "descripcion"]}
          columns={[
            { key: "nombre", header: "Categoría", render: (c) => <div className="flex items-center gap-2"><div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><Tags size={15} /></div><span className="font-semibold">{c.nombre}</span></div> },
            { key: "descripcion", header: "Descripción", render: (c) => <span className="text-slate-500">{c.descripcion || "—"}</span> },
            { key: "productos", header: "Productos", align: "center", render: (c) => <span className="font-bold tabular-nums">{c._count.productos}</span> },
            { key: "acc", header: "", align: "right", render: (c) => (
              <div className="flex justify-end gap-1">
                <button onClick={() => { setEditId(c.id); setForm({ nombre: c.nombre, descripcion: c.descripcion }); setModal(true); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Pencil size={16} /></button>
                <button onClick={() => setEliminar(c)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>
              </div>
            ) },
          ]} />
      </Card>
      <Modal open={modal} onClose={() => setModal(false)} title={editId ? "Editar categoría" : "Nueva categoría"} size="sm"
        footer={<><Button variant="secondary" onClick={() => setModal(false)}>Cancelar</Button><Button onClick={guardar}>Guardar</Button></>}>
        <div className="space-y-4">
          <Field label="Nombre"><Input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Aceites para motor" /></Field>
          <Field label="Descripción"><Textarea rows={3} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} /></Field>
        </div>
      </Modal>
      <ConfirmModal open={!!eliminar} onClose={() => setEliminar(null)} onConfirm={borrar} title="Eliminar categoría"
        message={<>¿Eliminar la categoría <b>{eliminar?.nombre}</b>? Solo es posible si no tiene productos asociados.</>} confirmText="Eliminar" />
    </div>
  );
}