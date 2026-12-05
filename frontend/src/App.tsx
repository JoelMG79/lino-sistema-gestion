import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Layout from "./components/Layout";
import { Spinner } from "./components/ui";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Inventario from "./pages/Inventario";
import Productos from "./pages/Productos";
import Categorias from "./pages/Categorias";
import Proveedores from "./pages/Proveedores";
import Compras from "./pages/Compras";
import Clientes from "./pages/Clientes";
import Ventas from "./pages/Ventas";
import Boletos from "./pages/Boletos";
import Vehiculos from "./pages/Vehiculos";
import Aplicaciones from "./pages/Aplicaciones";
import Movimientos from "./pages/Movimientos";
import Alertas from "./pages/Alertas";
import Informes from "./pages/Informes";
import PanelContable from "./pages/contabilidad/Panel";
import PlanCuentas from "./pages/contabilidad/Plan";
import Periodos from "./pages/contabilidad/Periodos";
import Asientos from "./pages/contabilidad/Asientos";
import Diario from "./pages/contabilidad/Diario";
import Mayor from "./pages/contabilidad/Mayor";
import Balance from "./pages/contabilidad/Balance";
import Estados from "./pages/contabilidad/Estados";
import Usuarios from "./pages/Usuarios";
import Configuracion from "./pages/Configuracion";

function Protegida({ children, admin = false }: { children: JSX.Element; admin?: boolean }) {
  const { usuario, cargando, esAdmin } = useAuth();
  const location = useLocation();
  if (cargando) return <div className="flex h-screen items-center justify-center bg-slate-100"><Spinner label="Iniciando LINO…" /></div>;
  if (!usuario) return <Navigate to="/login" state={{ from: location }} replace />;
  if (admin && !esAdmin) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Protegida><Layout /></Protegida>}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/inventario" element={<Protegida admin><Inventario /></Protegida>} />
        <Route path="/productos" element={<Productos />} />
        <Route path="/categorias" element={<Protegida admin><Categorias /></Protegida>} />
        <Route path="/proveedores" element={<Protegida admin><Proveedores /></Protegida>} />
        <Route path="/compras" element={<Protegida admin><Compras /></Protegida>} />
        <Route path="/clientes" element={<Clientes />} />
        <Route path="/ventas" element={<Ventas />} />
        <Route path="/boletos" element={<Boletos />} />
        <Route path="/vehiculos" element={<Vehiculos />} />
        <Route path="/aplicaciones" element={<Aplicaciones />} />
        <Route path="/movimientos" element={<Protegida admin><Movimientos /></Protegida>} />
        <Route path="/alertas" element={<Protegida admin><Alertas /></Protegida>} />
        <Route path="/informes" element={<Protegida admin><Informes /></Protegida>} />
        <Route path="/contabilidad" element={<Protegida admin><PanelContable /></Protegida>} />
        <Route path="/contabilidad/plan" element={<Protegida admin><PlanCuentas /></Protegida>} />
        <Route path="/contabilidad/periodos" element={<Protegida admin><Periodos /></Protegida>} />
        <Route path="/contabilidad/asientos" element={<Protegida admin><Asientos /></Protegida>} />
        <Route path="/contabilidad/diario" element={<Protegida admin><Diario /></Protegida>} />
        <Route path="/contabilidad/mayor" element={<Protegida admin><Mayor /></Protegida>} />
        <Route path="/contabilidad/balance" element={<Protegida admin><Balance /></Protegida>} />
        <Route path="/contabilidad/estados" element={<Protegida admin><Estados /></Protegida>} />
        <Route path="/usuarios" element={<Protegida admin><Usuarios /></Protegida>} />
        <Route path="/configuracion" element={<Protegida admin><Configuracion /></Protegida>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}