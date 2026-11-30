import { api, mensajeError } from "@/lib/api";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { botonAcceso, campoAcceso, MarcoAcceso } from "./marco";

// ¿Olvidó su contraseña?: se escribe el usuario o el correo y llega un enlace al correo registrado.
export default function RecuperarPage() {
  const [dato, setDato] = useState("");
  const [error, setError] = useState("");
  const [enviado, setEnviado] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!dato.trim()) {
      setError("Escriba su usuario o su correo");
      return;
    }
    setEnviando(true);
    setError("");
    try {
      const r = await api<{ message: string }>("/contrasena/olvido", { method: "POST", body: { usuario: dato.trim() } });
      setEnviado(r.message);
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <MarcoAcceso titulo="Recuperar contraseña" subtitulo="Le enviaremos un enlace al correo registrado en su usuario"
      pie={<Link to="/signin" className="hover:underline">← Volver a iniciar sesión</Link>}>
      {enviado ? (
        <div className="space-y-5">
          <p className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{enviado}</p>
          <Link to="/signin" className={botonAcceso}>Volver a iniciar sesión</Link>
        </div>
      ) : (
        <form onSubmit={(e) => void enviar(e)} className="space-y-5" noValidate autoComplete="off">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700" htmlFor="dato">Usuario o correo *</label>
            <input id="dato" name="campo-recuperar" type="text" autoFocus autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={100}
              value={dato} className={campoAcceso(error)} onChange={(e) => { setDato(e.target.value); if (error) setError(""); }} />
            {error && <p className="mt-1 text-sm text-red-500">{error}</p>}
          </div>
          <p className="text-xs text-gray-500">Si su usuario no tiene correo registrado, pídale al administrador que le asigne una contraseña nueva.</p>
          <button type="submit" disabled={enviando} className={botonAcceso}>{enviando ? "Enviando..." : "Enviar enlace"}</button>
        </form>
      )}
    </MarcoAcceso>
  );
}
