import AppLayout from "@/components/layout/app-layout";
import { primeraPantalla } from "@/components/layout/app-layout/sidebar/data";
import { PermissionRoute, RequiereSesion, useAuth } from "@/contexts/auth-context";
import { Error404Page } from "@/pages/main/pages";
import ActaPage from "@/pages/especies/actas/acta";
import BuscarPage from "@/pages/especies/buscar";
import CatalogosPage from "@/pages/especies/catalogos";
import ComprasPage from "@/pages/especies/compras";
import EntregasPage from "@/pages/especies/entregas";
import ReceptoresPage from "@/pages/especies/receptores";
import TrasladosPage from "@/pages/especies/traslados";
import HojaCuadrePage from "@/pages/especies/hoja";
import ManualPage from "@/pages/especies/manual";
import ParaleloPage from "@/pages/especies/paralelo";
import PeriodosPage from "@/pages/especies/periodos";
import ReportesPage from "@/pages/especies/reportes";
import LoginPage from "@/pages/especies/login";
import RecuperarPage from "@/pages/especies/acceso/recuperar";
import RestablecerPage from "@/pages/especies/acceso/restablecer";
import BitacoraPage from "@/pages/especies/seguridad/bitacora";
import PermisosPage from "@/pages/especies/seguridad/permisos";
import RolPermisosPage from "@/pages/especies/seguridad/rol-permisos";
import RolesPage from "@/pages/especies/seguridad/roles";
import UsuariosPage from "@/pages/especies/seguridad/usuarios";
import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router";

// pantalla protegida por permiso (basta con uno de la lista)
const con = (permisos: string[], pagina: ReactNode) => <PermissionRoute permissions={permisos}>{pagina}</PermissionRoute>;

// inicio: la primera pantalla del menú a la que el usuario tiene acceso
function Inicio() {
  const { hasAnyPermission } = useAuth();
  return <Navigate to={primeraPantalla(hasAnyPermission)} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route
        element={
          <RequiereSesion>
            <AppLayout />
          </RequiereSesion>
        }
      >
        <Route index element={<Inicio />} />
        <Route path="/hoja" element={con(["sistema.usar"], <HojaCuadrePage />)} />
        <Route path="/entregas" element={con(["sistema.usar"], <EntregasPage />)} />
        <Route path="/traslados" element={con(["sistema.usar"], <TrasladosPage />)} />
        <Route path="/compras" element={con(["sistema.usar"], <ComprasPage />)} />
        <Route path="/receptores" element={con(["sistema.usar"], <ReceptoresPage />)} />
        <Route path="/reportes" element={con(["sistema.usar"], <ReportesPage />)} />
        <Route path="/periodos" element={con(["sistema.usar"], <PeriodosPage />)} />
        <Route path="/paralelo" element={con(["sistema.usar"], <ParaleloPage />)} />
        <Route path="/catalogos" element={con(["sistema.usar"], <CatalogosPage />)} />
        <Route path="/buscar" element={con(["sistema.usar"], <BuscarPage />)} />
        <Route path="/manual" element={<ManualPage />} />

        {/* usuarios y seguridad */}
        <Route path="/admin/roles" element={con(["seguridad.gestionar"], <RolesPage />)} />
        <Route path="/admin/roles/:id/permisos" element={con(["seguridad.gestionar"], <RolPermisosPage />)} />
        <Route path="/admin/permisos" element={con(["seguridad.gestionar"], <PermisosPage />)} />
        <Route path="/admin/usuarios" element={con(["seguridad.gestionar"], <UsuariosPage />)} />
        <Route path="/admin/bitacora" element={con(["seguridad.gestionar"], <BitacoraPage />)} />
        <Route path="/usuarios" element={<Navigate to="/admin/usuarios" replace />} />
        <Route path="/sin-acceso" element={con(["__ninguno__"], null)} />
      </Route>

      {/* acta imprimible: página completa, sin menú */}
      <Route
        path="/actas/:id"
        element={
          <RequiereSesion>
            {con(["sistema.usar"], <ActaPage />)}
          </RequiereSesion>
        }
      />

      <Route path="/signin" element={<LoginPage />} />
      <Route path="/recuperar" element={<RecuperarPage />} />
      <Route path="/restablecer" element={<RestablecerPage />} />

      <Route path="*" element={<Error404Page />} />
    </Routes>
  );
}
