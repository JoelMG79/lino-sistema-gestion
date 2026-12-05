import { useEffect, useState } from "react";
import { Plus, Pencil, UserCog, ShieldCheck, Store, PackageX } from "lucide-react";
import { api } from "../lib/api";
import { fecha, et } from "../lib/format";
import { PageHeader, Card, DataTable, Badge, Button, Modal, Field, Input, Select, Spinner, ConfirmModal } from "../components/ui";
import { useToast } from "../context/ToastContext";
import { useAuth } from "../context/AuthContext";

const VACIO = { nombre: "", correo: "", contrasena: "", rol: "VENDEDOR" };

const PERMISOS = [
  ["Dashboard", true, true],
  ["Productos (ver)", true, true],
  ["Productos (crear/editar)", true, false],
  ["Ventas · POS", true, true],
  ["Clientes", true, true],
  ["Boletos", true, true],
  ["Vehículos y aplicaciones", true, true],
  ["Inventario / compras / proveedores", true, false],
  ["Informes", true, false],
  ["Contabilidad completa", true, false],
  ["Usuarios y configuración", true, false],
  ["Anular ventas / compras", true, false],
];

export default function Usuarios() {
  const { notify } = useToast();
  const { usuario: yo } = useAuth();
  const [usuarios, setUsuarios] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<any>(VACIO);
  const [baja, setBaja] = useState<any>(null);
  const [verPermisos, setVerPermisos] = useState(false);

  const cargar = () => { setCargando(true); api.get("/usuarios").then(setUsuarios).finally(() => setCargando(false)); };
  useEffect(cargar, []);

  const guardar = async () => {
    if (form.nombre.trim().length < 2) { notify("Ingrese el nombre completo.", "error"); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.correo)) { notify("Correo electrónico inválido.", "error"); return; }
    if (!editId && form.contrasena.length < 6) { notify("La contraseña debe tener al menos 6 caracteres.", "error"); return; }
    if (editId && form.contrasena && form.contrasena.length < 6) { notify("La nueva contraseña debe tener al menos 6 caracteres.", "error"); return; }
    const body: any = { nombre: form.nombre, correo: form.correo, rol: form.rol };
    if (form.contrasena) body.contrasena = form.contrasena;
    try {
      if (editId) await api.put(`/usuarios/${editId}`, body); else await api.post("/usuarios", body);
      notify(editId ? "Usuario actualizado." : "Usuario creado. La contraseña se almacena cifrada (bcrypt).");
      setModal(false); cargar();
    } catch (e: any) { notify(e.message, "error"); }
  };

  const darBaja = async () => {
    try { await api.del(`/usuarios/${baja.id}`); notify("Usuario dado de baja."); setBaja(null); cargar(); }
    catch (e: any) { notify(e.message, "error"); }
  };

  if (cargando) return <Spinner />;
  return (
    <div>
      <PageHeader title="Usuarios y permisos" subtitle="Dos roles: ADMINISTRADOR (acceso total) y VENDEDOR (ventas, clientes, productos y boletos). Las contraseñas se guardan con hash bcrypt."
        actions={<>
          <Button variant="secondary" onClick={() => setVerPermisos(true)}><ShieldCheck size={16} /> Matriz de permisos</Button>
          <Button onClick={() => { setEditId(null); setForm(VACIO); setModal(true); }}><Plus size={16} /> Nuevo usuario</Button>
        </>} />
      <Card className="p-5">
        <DataTable rows={usuarios} searchKeys={["nombre", "correo"]}
          columns={[
            { key: "nombre", header: "Usuario", render: (u) => <div className="flex items-center gap-3"><div className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${u.rol === "ADMINISTRADOR" ? "bg-brand-50 text-brand-600" : "bg-cyan-50 text-cyan-600"}`}>{u.nombre.charAt(0)}</div><div><p className="font-semibold text-slate-800">{u.nombre} {u.id === yo?.id && <span className="text-xs text-slate-400">(usted)</span>}</p><p className="text-xs text-slate-400">{u.correo}</p></div></div> },
            { key: "rol", header: "Rol", render: (u) => <Badge tone={u.rol === "ADMINISTRADOR" ? "brand" : "cyan"}>{u.rol === "ADMINISTRADOR" ? <ShieldCheck size={11} className="mr-1 inline" /> : <Store size={11} className="mr-1 inline" />}{et(u.rol)}</Badge> },
            { key: "activo", header: "Estado", render: (u) => <Badge tone={u.activo ? "green" : "slate"}>{u.activo ? "Activo" : "Inactivo"}</Badge> },
            { key: "creado", header: "Creado", render: (u) => fecha(u.creadoEn) },
            { key: "acc", header: "", align: "right", render: (u) => (
              <div className="flex justify-end gap-1">
                <button title="Editar" onClick={() => { setEditId(u.id); setForm({ nombre: u.nombre, correo: u.correo, contrasena: "", rol: u.rol }); setModal(true); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Pencil size={16} /></button>
                {u.activo && u.id !== yo?.id && <button title="Dar de baja" onClick={() => setBaja(u)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><PackageX size={16} /></button>}
              </div>
            ) },
          ]} />
      </Card>

      <Modal open={modal} onClose={() => setModal(false)} title={editId ? "Editar usuario" : "Nuevo usuario"} size="sm"
        footer={<><Button variant="secondary" onClick={() => setModal(false)}>Cancelar</Button><Button onClick={guardar}>Guardar</Button></>}>
        <div className="space-y-4">
          <Field label="Nombre completo"><Input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></Field>
          <Field label="Correo electrónico"><Input type="email" value={form.correo} onChange={(e) => setForm({ ...form, correo: e.target.value })} /></Field>
          <Field label={editId ? "Nueva contraseña (opcional)" : "Contraseña"} hint="Mínimo 6 caracteres. Se almacena con hash bcrypt."><Input type="password" value={form.contrasena} onChange={(e) => setForm({ ...form, contrasena: e.target.value })} /></Field>
          <Field label="Rol">
            <Select value={form.rol} onChange={(e) => setForm({ ...form, rol: e.target.value })}>
              <option value="ADMINISTRADOR">Administrador — acceso total</option>
              <option value="VENDEDOR">Vendedor — ventas, clientes, productos, boletos</option>
            </Select>
          </Field>
        </div>
      </Modal>

      <Modal open={verPermisos} onClose={() => setVerPermisos(false)} title="Matriz de permisos por rol" size="md">
        <table className="w-full text-sm">
          <thead className="bg-slate-50"><tr><th className="th">Módulo / acción</th><th className="th text-center">Administrador</th><th className="th text-center">Vendedor</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {PERMISOS.map(([m, a, v]) => (
              <tr key={m as string}><td className="td">{m}</td><td className="td text-center">{a ? "✔" : "—"}</td><td className="td text-center">{v ? "✔" : <span className="text-red-400">✘</span>}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700">Los permisos se aplican en el backend (middleware de autenticación y rol): aunque el vendedor conozca la URL, la API responde 403.</p>
      </Modal>

      <ConfirmModal open={!!baja} onClose={() => setBaja(null)} onConfirm={darBaja} title="Dar de baja usuario"
        message={<>¿Dar de baja a <b>{baja?.nombre}</b>? No podrá iniciar sesión; su historial en bitácora se conserva.</>} confirmText="Dar de baja" />
    </div>
  );
}