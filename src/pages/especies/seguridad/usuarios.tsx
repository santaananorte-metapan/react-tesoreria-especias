import { useAviso } from "../comun/utiles";
import { PageMeta } from "@/components/shared/page-meta";
import { api, mensajeError } from "@/lib/api";
import { cn } from "@/utils";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { Aviso, btnAzulSuave, btnGris, btnVerde, Encabezado, inputCls, Modal, normalizar } from "./comun";
import TablaDatos from "./tabla-datos";

interface Usuario { id: number; nombre: string; usuario: string; email: string | null; estado: boolean; rol: string | null; ultimo_acceso: string | null; distritos: number[] }
interface Rol { id: number; nombre: string }

// "2026-11-30 11:08" → "30-11-2026 11:08"
const fechaHora = (v: string | null) => (v ? `${v.slice(8, 10)}-${v.slice(5, 7)}-${v.slice(0, 4)} ${v.slice(11, 16)}` : "Nunca");

const vacio = { nombre: "", usuario: "", email: "", password: "", rol: "", estado: true, distritos: [] as number[] };

// Usuarios (tabla administradores): no se eliminan, se desactivan, para conservar quién hizo cada movimiento.
export default function UsuariosPage() {
  const [usuarios, setUsuarios] = useState<Usuario[] | null>(null);
  const [roles, setRoles] = useState<Rol[]>([]);
  const [buscar, setBuscar] = useState("");
  const [aviso, setAviso] = useAviso();
  const [editando, setEditando] = useState<Usuario | "nuevo" | null>(null);
  const [form, setForm] = useState(vacio);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = () => void api<Usuario[]>("/admin/usuarios").then(setUsuarios).catch((e) => setAviso({ ok: false, texto: mensajeError(e) }));
  useEffect(() => {
    cargar();
    void api<Rol[]>("/admin/roles").then(setRoles).catch(() => setRoles([]));
  }, []);

  const abrir = (u: Usuario | "nuevo") => {
    setEditando(u);
    setError(null);
    setForm(u === "nuevo" ? { ...vacio, rol: roles.find((r) => r.nombre === "editor")?.nombre ?? roles[0]?.nombre ?? "" }
      : { nombre: u.nombre, usuario: u.usuario, email: u.email ?? "", password: "", rol: u.rol ?? "", estado: u.estado, distritos: u.distritos });
  };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      const r = editando === "nuevo"
        ? await api<{ message: string }>("/admin/usuarios", { method: "POST", body: { ...form, email: form.email.trim() || null, estado: undefined } })
        : await api<{ message: string }>(`/admin/usuarios/${(editando as Usuario).id}`, { method: "PATCH", body: { ...form, email: form.email.trim() || null, password: form.password || null } });
      setAviso({ ok: true, texto: r.message });
      setEditando(null);
      cargar();
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  };

  const q = normalizar(buscar);
  const filtrados = (usuarios ?? []).filter((u) => [u.nombre, u.usuario, u.email ?? "", u.rol ?? ""].some((t) => normalizar(t).includes(q)));

  return (
    <div className="p-2 sm:p-4">
      <PageMeta title="Usuarios · Control de Especies" description="Usuarios y roles" />
      <div className="mb-6 flex items-center gap-3">
        <button type="button" className={btnVerde} onClick={() => abrir("nuevo")}>+ Crear usuario</button>
        <Encabezado titulo="Usuarios" subtitulo={usuarios ? `${filtrados.length} usuarios en total` : "Cargando…"} />
      </div>
      <Aviso aviso={aviso} />

      <div className="mb-4 flex justify-end">
        <input className={`${inputCls} sm:w-[300px]`} placeholder="Buscar..." value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      </div>

      <TablaDatos filas={filtrados} clave={(u) => u.id} atenuada={(u) => !u.estado} columnas={[
        { titulo: "ID", ancho: "70px", orden: (u) => u.id, celda: (u) => u.id },
        { titulo: "Nombre", orden: (u) => u.nombre, celda: (u) => u.nombre },
        { titulo: "Usuario", orden: (u) => u.usuario, celda: (u) => u.usuario },
        { titulo: "Rol", ancho: "130px", orden: (u) => u.rol ?? "", celda: (u) => u.rol ?? "Sin rol" },
        { titulo: "Correo", orden: (u) => u.email ?? "", celda: (u) => u.email ?? "—" },
        { titulo: "Estado", ancho: "110px", orden: (u) => (u.estado ? 1 : 0), celda: (u) => (
          <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", u.estado ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700")}>
            {u.estado ? "Activo" : "Inactivo"}
          </span>
        ) },
        { titulo: "Último acceso", ancho: "160px", orden: (u) => u.ultimo_acceso ?? "", celda: (u) => fechaHora(u.ultimo_acceso) },
        { titulo: "Acciones", ancho: "200px", celda: (u) => (
          <div className="flex gap-2">
            <button type="button" className={btnAzulSuave} onClick={() => abrir(u)}>Editar</button>
            <Link to={`/admin/bitacora?usuario=${u.id}`} className={btnAzulSuave}>Actividad</Link>
          </div>
        ) },
      ]} />

      <Modal abierto={editando !== null} alCerrar={() => !guardando && setEditando(null)}
        titulo={editando === "nuevo" ? "Crear usuario" : `Editar ${editando?.nombre ?? ""}`}>
        <form onSubmit={(e) => void guardar(e)} className="space-y-3">
          <label className="block text-xs text-gray-500">Nombre completo *
            <input className={inputCls} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} maxLength={150} />
          </label>
          <label className="block text-xs text-gray-500">Usuario * (con él inicia sesión: minúsculas, sin espacios)
            <input className={inputCls} value={form.usuario} autoCapitalize="none" spellCheck={false} maxLength={50}
              onChange={(e) => setForm({ ...form, usuario: e.target.value.toLowerCase().replace(/\s/g, "") })} />
          </label>
          <label className="block text-xs text-gray-500">Correo electrónico (opcional; sin correo no puede recuperar su contraseña)
            <input type="email" className={inputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} maxLength={100} />
          </label>
          <label className="block text-xs text-gray-500">
            {editando === "nuevo" ? "Contraseña *" : "Nueva contraseña (deje vacío para no cambiarla)"}
            <input type="password" autoComplete="new-password" className={inputCls} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <span className="text-[11px] text-gray-400">Mínimo 4 caracteres.</span>
          </label>
          <label className="block text-xs text-gray-500">Rol *
            <select className={inputCls} value={form.rol} onChange={(e) => setForm({ ...form, rol: e.target.value })}>
              {roles.map((r) => <option key={r.id} value={r.nombre}>{r.nombre}</option>)}
            </select>
          </label>
          {editando !== "nuevo" && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.checked })} /> Usuario activo
              <span className="text-xs text-gray-400">(desactivarlo cierra sus sesiones)</span>
            </label>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className={btnGris} onClick={() => setEditando(null)} disabled={guardando}>Cancelar</button>
            <button type="submit" className={btnVerde} disabled={guardando}>{guardando ? "Guardando..." : editando === "nuevo" ? "Crear usuario" : "Guardar cambios"}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
