import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { api, setToken, clearToken, getToken } from "../lib/api";

export interface Usuario { id: number; nombre: string; correo: string; rol: string; }
interface AuthCtx {
  usuario: Usuario | null;
  cargando: boolean;
  login: (correo: string, contrasena: string) => Promise<void>;
  logout: () => Promise<void>;
  esAdmin: boolean;
}
const Ctx = createContext<AuthCtx>(null!);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    if (!getToken()) { setCargando(false); return; }
    api.get("/auth/me").then((d) => setUsuario(d.usuario)).catch(() => clearToken()).finally(() => setCargando(false));
  }, []);

  const login = async (correo: string, contrasena: string) => {
    const d = await api.post("/auth/login", { correo, contrasena });
    setToken(d.token);
    setUsuario(d.usuario);
  };
  const logout = async () => {
    await api.post("/auth/logout").catch(() => {});
    clearToken();
    setUsuario(null);
  };

  return <Ctx.Provider value={{ usuario, cargando, login, logout, esAdmin: usuario?.rol === "ADMINISTRADOR" }}>{children}</Ctx.Provider>;
}
