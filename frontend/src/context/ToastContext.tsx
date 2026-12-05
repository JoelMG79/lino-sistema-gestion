import { createContext, useContext, useState, ReactNode, useCallback } from "react";
import { CheckCircle2, XCircle, AlertTriangle, Info, X } from "lucide-react";

type Tipo = "success" | "error" | "warning" | "info";
interface Toast { id: number; tipo: Tipo; mensaje: string; }
const Ctx = createContext<{ notify: (mensaje: string, tipo?: Tipo) => void }>(null!);
export const useToast = () => useContext(Ctx);

const ICONS = { success: CheckCircle2, error: XCircle, warning: AlertTriangle, info: Info };
const COLORS = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  error: "border-red-200 bg-red-50 text-red-800",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  info: "border-brand-200 bg-brand-50 text-brand-800",
};
const ICON_COLOR = { success: "text-emerald-500", error: "text-red-500", warning: "text-amber-500", info: "text-brand-500" };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const notify = useCallback((mensaje: string, tipo: Tipo = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, tipo, mensaje }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  return (
    <Ctx.Provider value={{ notify }}>
      {children}
      <div className="fixed bottom-5 right-5 z-[100] flex w-80 flex-col gap-2">
        {toasts.map((t) => {
          const Icon = ICONS[t.tipo];
          return (
            <div key={t.id} className={`flex items-start gap-3 rounded-xl border px-4 py-3 shadow-lg ${COLORS[t.tipo]} animate-[slidein_.2s_ease]`}>
              <Icon size={18} className={`mt-0.5 shrink-0 ${ICON_COLOR[t.tipo]}`} />
              <p className="flex-1 text-sm font-medium">{t.mensaje}</p>
              <button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} className="opacity-50 hover:opacity-100"><X size={15} /></button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}
