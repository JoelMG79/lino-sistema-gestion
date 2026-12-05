import { ReactNode, useState, useMemo } from "react";
import { Dialog, DialogPanel, DialogTitle, Transition, TransitionChild } from "@headlessui/react";
import { Fragment } from "react";
import { Search, ChevronLeft, ChevronRight, Inbox, X, AlertTriangle } from "lucide-react";

/* ---------------- Botones ---------------- */
type Variant = "primary" | "secondary" | "danger" | "ghost" | "subtle" | "success";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-brand-600 text-white hover:bg-brand-700 focus:ring-brand-500 shadow-sm",
  secondary: "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 focus:ring-slate-400",
  danger: "bg-red-600 text-white hover:bg-red-700 focus:ring-red-500 shadow-sm",
  success: "bg-emerald-600 text-white hover:bg-emerald-700 focus:ring-emerald-500 shadow-sm",
  ghost: "text-slate-600 hover:bg-slate-100 focus:ring-slate-300",
  subtle: "bg-brand-50 text-brand-700 hover:bg-brand-100 focus:ring-brand-300",
};
export function Button({ variant = "primary", className = "", children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button className={`btn ${VARIANTS[variant]} ${className}`} {...props}>{children}</button>;
}

/* ---------------- Campos ---------------- */
export function Field({ label, error, children, hint }: { label: string; error?: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}
export const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`input ${p.className ?? ""}`} />;
export const Textarea = (p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={`input ${p.className ?? ""}`} />;
export function Select({ children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={`input ${p.className ?? ""}`}>{children}</select>;
}

/* ---------------- Contenedores ---------------- */
export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`card ${className}`}>{children}</div>;
}
export function CardHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
      <div>
        <h3 className="text-sm font-bold text-slate-800">{title}</h3>
        {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ---------------- StatCard ---------------- */
export function StatCard({ label, value, icon, tone = "brand", sub }: { label: string; value: ReactNode; icon?: ReactNode; tone?: string; sub?: string }) {
  const tones: Record<string, string> = {
    brand: "bg-brand-50 text-brand-600", green: "bg-emerald-50 text-emerald-600", red: "bg-red-50 text-red-600",
    amber: "bg-amber-50 text-amber-600", cyan: "bg-cyan-50 text-cyan-600", purple: "bg-purple-50 text-purple-600", slate: "bg-slate-100 text-slate-600",
  };
  return (
    <div className="card flex items-center gap-4 p-5">
      {icon && <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${tones[tone] ?? tones.brand}`}>{icon}</div>}
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
        <p className="mt-0.5 truncate text-xl font-bold text-slate-900">{value}</p>
        {sub && <p className="text-xs text-slate-400">{sub}</p>}
      </div>
    </div>
  );
}

/* ---------------- Badge ---------------- */
const BADGE: Record<string, string> = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/20", red: "bg-red-50 text-red-700 ring-red-600/20",
  amber: "bg-amber-50 text-amber-700 ring-amber-600/20", slate: "bg-slate-100 text-slate-600 ring-slate-500/20",
  brand: "bg-brand-50 text-brand-700 ring-brand-600/20", cyan: "bg-cyan-50 text-cyan-700 ring-cyan-600/20",
  purple: "bg-purple-50 text-purple-700 ring-purple-600/20",
};
export function Badge({ tone = "slate", children }: { tone?: string; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${BADGE[tone] ?? BADGE.slate}`}>{children}</span>;
}

/* ---------------- Modal ---------------- */
export function Modal({ open, onClose, title, children, footer, size = "md" }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; size?: "sm" | "md" | "lg" | "xl" }) {
  const sizes = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl", xl: "max-w-5xl" };
  return (
    <Transition show={open} as={Fragment}>
      <Dialog onClose={onClose} className="relative z-50">
        <TransitionChild as={Fragment} enter="ease-out duration-200" enterFrom="opacity-0" enterTo="opacity-100" leave="ease-in duration-150" leaveFrom="opacity-100" leaveTo="opacity-0">
          <div className="fixed inset-0 bg-navy-950/50 backdrop-blur-sm" />
        </TransitionChild>
        <div className="fixed inset-0 overflow-y-auto p-4">
          <div className="flex min-h-full items-center justify-center">
            <TransitionChild as={Fragment} enter="ease-out duration-200" enterFrom="opacity-0 scale-95" enterTo="opacity-100 scale-100" leave="ease-in duration-150" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95">
              <DialogPanel className={`w-full ${sizes[size]} card overflow-hidden`}>
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                  <DialogTitle className="text-base font-bold text-slate-900">{title}</DialogTitle>
                  <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><X size={18} /></button>
                </div>
                <div className="max-h-[70vh] overflow-y-auto px-6 py-5">{children}</div>
                {footer && <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4">{footer}</div>}
              </DialogPanel>
            </TransitionChild>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}

export function ConfirmModal({ open, onClose, onConfirm, title, message, confirmText = "Confirmar", danger = true, loading = false }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; message: ReactNode; confirmText?: string; danger?: boolean; loading?: boolean }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm"
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button variant={danger ? "danger" : "primary"} onClick={onConfirm} disabled={loading}>{loading ? "Procesando…" : confirmText}</Button></>}>
      <div className="flex gap-3">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${danger ? "bg-red-50 text-red-600" : "bg-brand-50 text-brand-600"}`}><AlertTriangle size={20} /></div>
        <div className="text-sm text-slate-600">{message}</div>
      </div>
    </Modal>
  );
}

/* ---------------- Tabla de datos ---------------- */
export interface Column<T> { key: string; header: string; render?: (row: T) => ReactNode; align?: "left" | "right" | "center"; className?: string; }
export function DataTable<T extends Record<string, any>>({ columns, rows, keyField = "id", searchKeys, pageSize = 10, empty = "Sin registros", searchable = true, footer, dense = false }: {
  columns: Column<T>[]; rows: T[]; keyField?: string; searchKeys?: string[]; pageSize?: number; empty?: string; searchable?: boolean; footer?: ReactNode; dense?: boolean;
}) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const filtered = useMemo(() => {
    if (!q.trim()) return rows;
    const keys = searchKeys ?? columns.map((c) => c.key);
    const t = q.toLowerCase();
    return rows.filter((r) => keys.some((k) => String(r[k] ?? "").toLowerCase().includes(t)));
  }, [q, rows, searchKeys, columns]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const cur = Math.min(page, pages - 1);
  const slice = filtered.slice(cur * pageSize, cur * pageSize + pageSize);
  const alignCls = (a?: string) => (a === "right" ? "text-right" : a === "center" ? "text-center" : "text-left");

  return (
    <div>
      {searchable && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="relative w-full max-w-xs">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Buscar en la tabla…" className="input pl-9" />
          </div>
          <span className="shrink-0 text-xs text-slate-400">{filtered.length} registro(s)</span>
        </div>
      )}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full border-collapse">
          <thead className="bg-slate-50">
            <tr>{columns.map((c) => <th key={c.key} className={`th ${alignCls(c.align)} ${c.className ?? ""}`}>{c.header}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {slice.length === 0 && <tr><td colSpan={columns.length} className="px-4 py-12 text-center"><Inbox size={28} className="mx-auto mb-2 text-slate-300" /><p className="text-sm text-slate-400">{empty}</p></td></tr>}
            {slice.map((row) => (
              <tr key={row[keyField]} className="hover:bg-brand-50/40 transition">
                {columns.map((c) => <td key={c.key} className={`${dense ? "px-4 py-2" : "td"} ${alignCls(c.align)} ${c.className ?? ""}`}>{c.render ? c.render(row) : String(row[c.key] ?? "—")}</td>)}
              </tr>
            ))}
          </tbody>
          {footer && <tfoot className="bg-slate-50 font-semibold">{footer}</tfoot>}
        </table>
      </div>
      {pages > 1 && (
        <div className="mt-3 flex items-center justify-between text-sm">
          <span className="text-xs text-slate-400">Página {cur + 1} de {pages}</span>
          <div className="flex gap-1">
            <button disabled={cur === 0} onClick={() => setPage(cur - 1)} className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"><ChevronLeft size={16} /></button>
            <button disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"><ChevronRight size={16} /></button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Varios ---------------- */
export function Spinner({ label = "Cargando…" }: { label?: string }) {
  return <div className="flex items-center justify-center gap-3 py-16 text-slate-400"><div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" /><span className="text-sm">{label}</span></div>;
}
export function Tabs({ tabs, active, onChange }: { tabs: { key: string; label: string; icon?: ReactNode }[]; active: string; onChange: (k: string) => void }) {
  return (
    <div className="mb-5 flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1">
      {tabs.map((t) => (
        <button key={t.key} onClick={() => onChange(t.key)}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${active === t.key ? "bg-brand-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"}`}>
          {t.icon}{t.label}
        </button>
      ))}
    </div>
  );
}
export function Money({ value, className = "" }: { value: any; className?: string }) {
  return <span className={`tabular-nums ${className}`}>Bs {Number(value ?? 0).toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>;
}
