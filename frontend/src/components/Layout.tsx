import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Package, Boxes, Tags, Truck, ShoppingCart, Users, Store, Receipt, Car,
  Wrench, ArrowLeftRight, BellRing, FileBarChart, Calculator, BookOpen, CalendarRange,
  NotebookPen, Library, Scale, FileSpreadsheet, UserCog, Settings, Search, LogOut, Droplets,
  ChevronDown, Wallet, Menu, X, ShieldCheck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import { Badge } from "./ui";
import { et } from "../lib/format";

interface Item { ruta: string; label: string; icon: any; admin?: boolean; }
interface Grupo { titulo: string; items: Item[]; }

const GRUPOS: Grupo[] = [
  { titulo: "Principal", items: [{ ruta: "/", label: "Dashboard", icon: LayoutDashboard }] },
  {
    titulo: "Inventario y compras", items: [
      { ruta: "/inventario", label: "Inventario", icon: Boxes, admin: true },
      { ruta: "/productos", label: "Productos", icon: Package },
      { ruta: "/categorias", label: "Categorías", icon: Tags, admin: true },
      { ruta: "/proveedores", label: "Proveedores", icon: Truck, admin: true },
      { ruta: "/compras", label: "Compras", icon: ShoppingCart, admin: true },
      { ruta: "/movimientos", label: "Movimientos de stock", icon: ArrowLeftRight, admin: true },
      { ruta: "/alertas", label: "Alertas de stock", icon: BellRing, admin: true },
    ],
  },
  {
    titulo: "Ventas y clientes", items: [
      { ruta: "/ventas", label: "Ventas · POS", icon: Store },
      { ruta: "/clientes", label: "Clientes", icon: Users },
      { ruta: "/boletos", label: "Boletos", icon: Receipt },
      { ruta: "/vehiculos", label: "Vehículos", icon: Car },
      { ruta: "/aplicaciones", label: "Aplicaciones de productos", icon: Wrench },
    ],
  },
  { titulo: "Análisis", items: [{ ruta: "/informes", label: "Informes", icon: FileBarChart, admin: true }] },
  {
    titulo: "Contabilidad", items: [
      { ruta: "/contabilidad", label: "Panel contable", icon: Calculator, admin: true },
      { ruta: "/contabilidad/plan", label: "Plan de cuentas", icon: BookOpen, admin: true },
      { ruta: "/contabilidad/periodos", label: "Periodos contables", icon: CalendarRange, admin: true },
      { ruta: "/contabilidad/asientos", label: "Asientos contables", icon: NotebookPen, admin: true },
      { ruta: "/contabilidad/diario", label: "Libro diario", icon: NotebookPen, admin: true },
      { ruta: "/contabilidad/mayor", label: "Libro mayor", icon: Library, admin: true },
      { ruta: "/contabilidad/balance", label: "Balance de comprobación", icon: Scale, admin: true },
      { ruta: "/contabilidad/estados", label: "Estados financieros", icon: FileSpreadsheet, admin: true },
    ],
  },
  {
    titulo: "Administración", items: [
      { ruta: "/usuarios", label: "Usuarios y permisos", icon: UserCog, admin: true },
      { ruta: "/configuracion", label: "Configuración", icon: Settings, admin: true },
    ],
  },
];

function Logo() {
  return (
    <div className="flex items-center gap-3 px-5 py-5">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-500 shadow-lg shadow-brand-900/40">
        <Droplets size={22} className="text-white" />
      </div>
      <div>
        <p className="text-lg font-black tracking-tight text-white leading-none">LINO</p>
        <p className="text-[10px] font-medium uppercase tracking-widest text-slate-400">Gestión Empresarial</p>
      </div>
    </div>
  );
}

export default function Layout() {
  const { usuario, logout, esAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [abierto, setAbierto] = useState(false);
  const [colapsados, setColapsados] = useState<Record<string, boolean>>({});
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState<any>(null);
  const [alertas, setAlertas] = useState(0);
  const [caja, setCaja] = useState<any>(null);

  useEffect(() => { setAbierto(false); }, [location.pathname]);
  useEffect(() => {
    if (esAdmin) {
      api.get("/alertas?estado=ACTIVA").then((a) => setAlertas(a.length)).catch(() => {});
      api.get("/caja/estado").then((c) => setCaja(c.abierta)).catch(() => {});
    }
  }, [esAdmin, location.pathname]);

  useEffect(() => {
    if (busqueda.trim().length < 2) { setResultados(null); return; }
    const t = setTimeout(() => api.get(`/buscar?q=${encodeURIComponent(busqueda)}`).then(setResultados).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [busqueda]);

  const grupos = GRUPOS.map((g) => ({ ...g, items: g.items.filter((i) => esAdmin || !i.admin) })).filter((g) => g.items.length > 0);

  const ir = (ruta: string) => { setBusqueda(""); setResultados(null); navigate(ruta); };

  const sidebar = (
    <div className="flex h-full flex-col bg-navy-900">
      <Logo />
      <nav className="sidebar-scroll flex-1 overflow-y-auto px-3 pb-6">
        {grupos.map((g) => (
          <div key={g.titulo} className="mb-1">
            <button onClick={() => setColapsados((c) => ({ ...c, [g.titulo]: !c[g.titulo] }))}
              className="flex w-full items-center justify-between px-2 pb-1 pt-4 text-[10px] font-bold uppercase tracking-widest text-slate-500 hover:text-slate-300">
              {g.titulo}
              <ChevronDown size={12} className={`transition-transform ${colapsados[g.titulo] ? "-rotate-90" : ""}`} />
            </button>
            {!colapsados[g.titulo] && g.items.map((i) => (
              <NavLink key={i.ruta} to={i.ruta} end={i.ruta === "/" || i.ruta === "/contabilidad"}
                className={({ isActive }) => `group mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition ${isActive ? "bg-brand-600 text-white shadow-md shadow-brand-900/50" : "text-slate-300 hover:bg-white/5 hover:text-white"}`}>
                <i.icon size={16} className="shrink-0 opacity-80" />
                <span className="truncate">{i.label}</span>
                {i.ruta === "/alertas" && alertas > 0 && <span className="ml-auto rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">{alertas}</span>}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600/30 text-sm font-bold text-brand-300">
            {usuario?.nombre?.charAt(0) ?? "?"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{usuario?.nombre}</p>
            <p className="flex items-center gap-1 text-[11px] text-slate-400"><ShieldCheck size={11} />{et(usuario?.rol ?? "")}</p>
          </div>
          <button onClick={async () => { await logout(); navigate("/login"); }} title="Cerrar sesión" className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-red-400">
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="hidden w-64 shrink-0 lg:block">{sidebar}</aside>
      {abierto && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/60" onClick={() => setAbierto(false)} />
          <aside className="absolute left-0 top-0 h-full w-64">{sidebar}</aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-4 border-b border-slate-200 bg-white px-4 lg:px-6">
          <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" onClick={() => setAbierto(true)}><Menu size={20} /></button>
          <div className="relative w-full max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar productos, clientes, placas…"
              className="input pl-9 bg-slate-50 border-transparent focus:bg-white" />
            {resultados && (
              <div className="absolute left-0 right-0 top-11 z-50 max-h-96 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                {(["productos", "clientes", "proveedores", "vehiculos"] as const).map((grupo) =>
                  resultados[grupo]?.length > 0 && (
                    <div key={grupo} className="mb-1">
                      <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">{grupo}</p>
                      {resultados[grupo].map((r: any) => (
                        <button key={r.id} onClick={() => ir(grupo === "productos" ? "/productos" : grupo === "clientes" ? "/clientes" : grupo === "proveedores" ? "/proveedores" : "/vehiculos")}
                          className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm text-slate-700 hover:bg-brand-50">
                          <span>{r.nombre ?? r.placa}</span>
                          <span className="text-xs text-slate-400">{r.codigo ?? r.marca ?? ""}</span>
                        </button>
                      ))}
                    </div>
                  )
                )}
                {Object.values(resultados).every((v: any) => v.length === 0) && <p className="px-3 py-4 text-sm text-slate-400">Sin resultados para «{busqueda}».</p>}
              </div>
            )}
          </div>
          <div className="ml-auto flex items-center gap-2">
            {esAdmin && caja && (
              <button onClick={() => navigate("/ventas")} className="hidden items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 md:flex" title="Caja abierta">
                <Wallet size={14} /> Caja abierta
              </button>
            )}
            {esAdmin && (
              <button onClick={() => navigate("/alertas")} className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100" title="Alertas de stock">
                <BellRing size={18} />
                {alertas > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">{alertas}</span>}
              </button>
            )}
            <div className="hidden items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 md:flex">
              <Badge tone={esAdmin ? "brand" : "cyan"}>{et(usuario?.rol ?? "")}</Badge>
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}