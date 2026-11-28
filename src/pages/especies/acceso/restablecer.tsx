import { EyeCloseIcon, EyeIcon } from "@/icons";
import { api, mensajeError } from "@/lib/api";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { botonAcceso, campoAcceso, MarcoAcceso } from "./marco";

// Enlace del correo: /restablecer?token=...&email=... → se revisa el enlace y se pone la contraseña nueva.
export default function RestablecerPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") ?? "";
  const email = params.get("email") ?? "";
  const [estado, setEstado] = useState<"revisando" | "valido" | "invalido">(token && email ? "revisando" : "invalido");
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [confirmacion, setConfirmacion] = useState("");
  const [ver, setVer] = useState(false);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!token || !email) return;
    api<{ usuario: string }>("/contrasena/validar", { method: "POST", body: { token, email } })
      .then((r) => { setUsuario(r.usuario); setEstado("valido"); })
      .catch(() => setEstado("invalido"));
  }, [token, email]);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 4) {
      setError("La contraseña debe tener al menos 4 caracteres.");
      return;
    }
    if (password !== confirmacion) {
      setError("La confirmación no coincide con la contraseña.");
      return;
    }
    setGuardando(true);
    setError("");
    try {
      const r = await api<{ message: string }>("/contrasena/restablecer", {
        method: "POST", body: { token, email, password, password_confirmation: confirmacion },
      });
      sessionStorage.setItem("aviso_login", r.message);
      void navigate("/signin", { replace: true });
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  };

  const volver = <Link to="/signin" className="hover:underline">← Volver a iniciar sesión</Link>;

  if (estado === "revisando") {
    return <MarcoAcceso titulo="Contraseña nueva" subtitulo="Revisando el enlace…" pie={volver}><p className="text-center text-sm text-gray-500">Un momento…</p></MarcoAcceso>;
  }

  if (estado === "invalido") {
    return (
      <MarcoAcceso titulo="Enlace no válido" subtitulo="El enlace ya se usó, venció o está incompleto" pie={volver}>
        <Link to="/recuperar" className={botonAcceso}>Pedir un enlace nuevo</Link>
      </MarcoAcceso>
    );
  }

  return (
    <MarcoAcceso titulo="Contraseña nueva" subtitulo={`Usuario: ${usuario}`} pie={volver}>
      <form onSubmit={(e) => void guardar(e)} className="space-y-5" noValidate>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-gray-700" htmlFor="password">Contraseña nueva *</label>
          <div className="relative">
            <input id="password" type={ver ? "text" : "password"} autoFocus autoComplete="new-password" value={password}
              className={`${campoAcceso(error)} pe-12`} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"}
              className="absolute inset-e-4 top-1/2 -translate-y-1/2 text-gray-500">
              {ver ? <EyeIcon className="size-5" /> : <EyeCloseIcon className="size-5" />}
            </button>
          </div>
          <p className="mt-1 text-xs text-gray-500">Mínimo 4 caracteres.</p>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-gray-700" htmlFor="confirmacion">Repita la contraseña *</label>
          <input id="confirmacion" type={ver ? "text" : "password"} autoComplete="new-password" value={confirmacion}
            className={campoAcceso(error)} onChange={(e) => setConfirmacion(e.target.value)} />
          {error && <p className="mt-1 text-sm text-red-500">{error}</p>}
        </div>
        <button type="submit" disabled={guardando} className={botonAcceso}>{guardando ? "Guardando..." : "Guardar contraseña"}</button>
      </form>
    </MarcoAcceso>
  );
}
