import { primeraPantalla } from "@/components/layout/app-layout/sidebar/data";
import { PageMeta } from "@/components/shared/page-meta";
import { useAuth } from "@/contexts/auth-context";
import { EyeCloseIcon, EyeIcon } from "@/icons";
import { mensajeError } from "@/lib/api";
import type { Usuario } from "@/lib/tipos";
import { cn } from "@/utils";
import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";

// Inicio de sesión con usuario y contraseña (mismo diseño que el panel de referencia).
export default function LoginPage() {
  const { usuario, entrar } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [login, setLogin] = useState("");
  const [loginError, setLoginError] = useState("");
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [verPassword, setVerPassword] = useState(false);
  const [enviando, setEnviando] = useState(false);
  // los campos empiezan en solo lectura y se habilitan al enfocarlos: así el navegador no los autocompleta
  const [editable, setEditable] = useState({ usuario: false, password: false });
  // un instante después de cargar (cuando el navegador ya intentó autocompletar) se habilita y enfoca el usuario
  useEffect(() => {
    const t = window.setTimeout(() => {
      setEditable((v) => ({ ...v, usuario: true }));
      document.getElementById("usuario")?.focus();
    }, 150);
    return () => window.clearTimeout(t);
  }, []);

  // aviso que deja lib/api al cerrar una sesión vencida o de un usuario desactivado
  const [aviso] = useState<string | null>(() => sessionStorage.getItem("aviso_login"));
  useEffect(() => sessionStorage.removeItem("aviso_login"), []);

  const destino = (u: Usuario) => params.get("volver") || primeraPantalla((ps) => ps.some((p) => u.permissions.includes(p)));
  if (usuario) return <Navigate to={destino(usuario)} replace />;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const usuarioOk = !!login.trim();
    setLoginError(usuarioOk ? "" : "El usuario es obligatorio");
    if (!password) {
      setPasswordError("La contraseña es obligatoria");
      return;
    }
    setPasswordError("");
    if (!usuarioOk) return;

    setEnviando(true);
    try {
      const u = await entrar(login.trim(), password);
      void navigate(destino(u), { replace: true });
    } catch (err) {
      // el servidor no dice si falló el usuario o la contraseña
      setPasswordError(mensajeError(err, "Error al conectar con el servidor"));
    } finally {
      setEnviando(false);
    }
  };

  const campo = (error: string) => cn(
    "h-11 w-full rounded-lg border bg-white px-4 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:outline-none focus:ring-3",
    error ? "border-red-500 focus:border-red-300 focus:ring-red-500/10" : "border-gray-300 focus:border-brand-300 focus:ring-brand-500/10",
  );

  return (
    <div className="flex min-h-screen flex-col items-center justify-start bg-[#1c2434] px-4 pt-10">
      <PageMeta title="Iniciar sesión · Control de Especies" description="Acceso al sistema de Control de Especies" />

      <img src="/images/logo/logoblanco.png" alt="Alcaldía Municipal de Santa Ana Norte" className="mb-4 h-40 w-auto sm:h-48" />
      <p className="mb-6 text-center text-sm text-gray-300">Control de Especies Municipales · Unidad de Tesorería</p>

      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-2xl">
        <div className="mb-6 text-center">
          <h1 className="mb-2 text-2xl font-semibold text-gray-800">Iniciar sesión</h1>
          <p className="text-sm text-gray-500">Ingrese su usuario y contraseña</p>
        </div>

        {aviso && <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{aviso}</div>}

        <form onSubmit={(e) => void enviar(e)} className="space-y-5" noValidate autoComplete="off">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700" htmlFor="usuario">Usuario *</label>
            <input id="usuario" name="campo-acceso-u" type="text" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={100}
              readOnly={!editable.usuario} onFocus={() => setEditable((v) => ({ ...v, usuario: true }))}
              value={login} className={campo(loginError)} onChange={(e) => { setLogin(e.target.value); if (loginError) setLoginError(""); }} />
            {loginError && <p className="mt-1 text-sm text-red-500">{loginError}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700" htmlFor="password">Contraseña *</label>
            <div className="relative">
              <input id="password" name="campo-acceso-p" type={verPassword ? "text" : "password"} autoComplete="one-time-code" value={password}
                readOnly={!editable.password} onFocus={() => setEditable((v) => ({ ...v, password: true }))}
                className={cn(campo(passwordError), "pe-12")} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" onClick={() => setVerPassword(!verPassword)} aria-label={verPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                className="absolute inset-e-4 top-1/2 -translate-y-1/2 text-gray-500">
                {verPassword ? <EyeIcon className="size-5" /> : <EyeCloseIcon className="size-5" />}
              </button>
            </div>
            {passwordError && <p className="mt-1 text-sm text-red-500">{passwordError}</p>}
          </div>

          <button type="submit" disabled={enviando}
            className="flex h-11 w-full items-center justify-center rounded-lg bg-brand-500 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600 disabled:opacity-60">
            {enviando ? "Iniciando sesión..." : "Iniciar sesión"}
          </button>
        </form>
      </div>
      <Link to="/recuperar" className="mt-6 text-sm text-gray-300 hover:underline">¿Olvidó su contraseña?</Link>
    </div>
  );
}
