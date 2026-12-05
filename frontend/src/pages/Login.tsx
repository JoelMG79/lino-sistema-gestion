import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Droplets, Mail, Lock, ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Button, Input } from "../components/ui";

export default function Login() {
  const { login, usuario } = useAuth();
  const navigate = useNavigate();
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  if (usuario) { navigate("/", { replace: true }); return null; }

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setCargando(true);
    try { await login(correo, contrasena); navigate("/", { replace: true }); }
    catch (err: any) { setError(err.message ?? "No se pudo iniciar sesión."); }
    finally { setCargando(false); }
  };

  return (
    <div className="flex min-h-screen">
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-navy-900 p-12 lg:flex">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-brand-600/20 blur-3xl" />
        <div className="absolute -bottom-40 -right-20 h-[28rem] w-[28rem] rounded-full bg-accent-500/10 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-500 shadow-xl">
            <Droplets size={26} className="text-white" />
          </div>
          <div>
            <p className="text-2xl font-black tracking-tight text-white">LINO</p>
            <p className="text-[11px] font-medium uppercase tracking-widest text-slate-400">Sistema Integral de Gestión Empresarial</p>
          </div>
        </div>
        <div className="relative">
          <h1 className="max-w-md text-4xl font-black leading-tight text-white">
            Inventario, ventas y <span className="bg-gradient-to-r from-brand-400 to-accent-400 bg-clip-text text-transparent">contabilidad</span> en un solo lugar.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
            Tienda de Lubricantes LINO · Santa Cruz de la Sierra, Bolivia. Partida doble automática,
            costo promedio ponderado, POS con boletos y reportes en PDF y Excel.
          </p>
          <div className="mt-8 grid max-w-md grid-cols-3 gap-3">
            {[["24", "módulos"], ["20", "reglas de negocio"], ["10", "escenarios probados"]].map(([n, t]) => (
              <div key={t} className="rounded-xl border border-white/10 bg-white/5 p-4 text-center">
                <p className="text-2xl font-black text-white">{n}</p>
                <p className="text-[11px] uppercase tracking-wide text-slate-400">{t}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-slate-500">© {new Date().getFullYear()} LINO · SQL Server 2025 · React + Node.js</p>
      </div>

      <div className="flex w-full items-center justify-center bg-slate-100 p-6 lg:w-1/2">
        <div className="w-full max-w-sm">
          <div className="mb-8 text-center lg:hidden">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-500 shadow-lg"><Droplets size={28} className="text-white" /></div>
            <p className="text-2xl font-black text-slate-900">LINO</p>
          </div>
          <h2 className="text-xl font-bold text-slate-900">Iniciar sesión</h2>
          <p className="mb-6 mt-1 text-sm text-slate-500">Ingrese sus credenciales para acceder al sistema.</p>
          <form onSubmit={enviar} className="space-y-4">
            <div>
              <label className="label">Correo electrónico</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input type="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="usuario@lino.com" className="pl-9" />
              </div>
            </div>
            <div>
              <label className="label">Contraseña</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input type="password" required value={contrasena} onChange={(e) => setContrasena(e.target.value)} placeholder="••••••••" className="pl-9" />
              </div>
            </div>
            {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</div>}
            <Button type="submit" disabled={cargando} className="w-full">
              {cargando ? "Verificando…" : <>Entrar al sistema <ArrowRight size={16} /></>}
            </Button>
          </form>
          <p className="mt-8 text-center text-[11px] text-slate-400">Acceso restringido al personal autorizado de Tienda de Lubricantes LINO.</p>
        </div>
      </div>
    </div>
  );
}