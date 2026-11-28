import { api } from "@/lib/api";
import { clearAuth, getAuth, setAuth } from "@/lib/auth";
import type { Usuario } from "@/lib/tipos";
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router";

interface RespuestaLogin {
  success: boolean;
  message: string;
  status?: string;
  token?: string;
  token_type?: string;
  user?: Usuario;
}

interface AuthValor {
  usuario: Usuario | null;
  cargando: boolean;
  entrar: (usuario: string, password: string) => Promise<Usuario>;
  salir: () => Promise<void>;
  refrescar: () => Promise<void>;
  hasPermission: (permiso: string) => boolean;
  hasAnyPermission: (permisos: string[]) => boolean;
  hasRole: (rol: string) => boolean;
}

const AuthContext = createContext<AuthValor | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // se arranca con lo guardado: la pantalla no parpadea mientras se confirma con el servidor
  const [usuario, setUsuario] = useState<Usuario | null>(() => getAuth()?.user ?? null);
  const [cargando, setCargando] = useState(() => !!getAuth());

  // vuelve a pedir rol, permisos y distritos: un cambio en Roles y permisos se ve sin volver a entrar
  const refrescar = useCallback(async () => {
    const auth = getAuth();
    if (!auth) {
      setUsuario(null);
      return;
    }
    try {
      const u = await api<Usuario>("/me");
      setAuth(auth.token, auth.tokenType, u);
      setUsuario(u);
    } catch {
      // sin conexión se conservan los datos guardados; un 401 ya limpió la sesión (lib/api)
      if (!getAuth()) setUsuario(null);
    }
  }, []);

  useEffect(() => {
    void refrescar().finally(() => setCargando(false));
    const intervalo = window.setInterval(() => void refrescar(), 60_000);
    const alVolver = () => document.visibilityState === "visible" && void refrescar();
    // si se cierra la sesión en otra pestaña, esta también sale
    const alCambiarOtraPestana = (e: StorageEvent) => e.key === "auth" && setUsuario(getAuth()?.user ?? null);
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("storage", alCambiarOtraPestana);
    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("storage", alCambiarOtraPestana);
    };
  }, [refrescar]);

  const entrar = useCallback(async (usuario: string, password: string) => {
    const r = await api<RespuestaLogin>("/login", { method: "POST", body: { usuario, password, device_name: "web" } });
    if (!r.token || !r.user) throw new Error(r.message);
    setAuth(r.token, r.token_type ?? "Bearer", r.user);
    setUsuario(r.user);
    return r.user;
  }, []);

  const salir = useCallback(async () => {
    try {
      await api("/logout", { method: "POST" });
    } catch {
      // aunque el servidor no responda, la sesión se cierra en este navegador
    }
    clearAuth();
    // recarga limpia al inicio de sesión: sin «volver» a la pantalla de quien salió ni datos en memoria
    window.location.replace("/signin");
  }, []);

  const hasPermission = useCallback((p: string) => !!usuario?.permissions.includes(p), [usuario]);
  const hasAnyPermission = useCallback((ps: string[]) => ps.some((p) => usuario?.permissions.includes(p)), [usuario]);
  const hasRole = useCallback((r: string) => !!usuario?.roles.includes(r), [usuario]);

  return (
    <AuthContext value={{ usuario, cargando, entrar, salir, refrescar, hasPermission, hasAnyPermission, hasRole }}>
      {children}
    </AuthContext>
  );
}

export function useAuth(): AuthValor {
  const v = use(AuthContext);
  if (!v) throw new Error("useAuth fuera de AuthProvider");
  return v;
}

// protege las rutas de la aplicación: sin sesión, al inicio de sesión
export function RequiereSesion({ children }: { children: ReactNode }) {
  const { usuario, cargando } = useAuth();
  const { pathname, search } = useLocation();
  if (cargando && !usuario) return <div className="p-10 text-center text-gray-500">Cargando…</div>;
  if (!usuario) return <Navigate to={`/signin?volver=${encodeURIComponent(pathname + search)}`} replace />;
  return <>{children}</>;
}

// pantalla que pide un permiso (basta con uno de la lista); sin él, a la primera pantalla permitida
export function PermissionRoute({ permission, permissions, children }: { permission?: string; permissions?: string[]; children: ReactNode }) {
  const { hasAnyPermission } = useAuth();
  const lista = permissions ?? (permission ? [permission] : []);
  if (lista.length > 0 && !hasAnyPermission(lista)) return <SinPermiso />;
  return <>{children}</>;
}

// muestra su contenido solo con el permiso (o uno de la lista)
export function CanAccess({ permission, permissions, children, fallback = null }: {
  permission?: string; permissions?: string[]; children: ReactNode; fallback?: ReactNode;
}) {
  const { hasAnyPermission } = useAuth();
  const lista = permissions ?? (permission ? [permission] : []);
  return <>{lista.length === 0 || hasAnyPermission(lista) ? children : fallback}</>;
}

function SinPermiso() {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-xl border border-gray-200 bg-white p-8 text-center dark:border-gray-800 dark:bg-white/3">
      <h1 className="mb-2 text-lg font-semibold text-gray-800 dark:text-white/90">Sin acceso</h1>
      <p className="text-sm text-gray-500 dark:text-gray-400">Su rol no tiene permiso para esta pantalla. Si la necesita, pídale al administrador que se lo asigne en Roles y permisos.</p>
    </div>
  );
}
