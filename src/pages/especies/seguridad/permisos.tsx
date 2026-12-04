import { useAviso } from "../comun/utiles";
import { PageMeta } from "@/components/shared/page-meta";
import { api, mensajeError } from "@/lib/api";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { Aviso, btnGris, btnRojoSuave, btnVerde, Encabezado, inputCls, Modal, normalizar } from "./comun";
import TablaDatos from "./tabla-datos";

interface Permiso { id: number; nombre: string; descripcion: string | null; del_sistema: boolean; roles: number }

// Catálogo de permisos. Los del sistema no se borran; los extra (creados aquí) salen en «Otros» en la matriz.
export default function PermisosPage() {
  const [permisos, setPermisos] = useState<Permiso[] | null>(null);
  const [buscar, setBuscar] = useState("");
  const [aviso, setAviso] = useAviso();
  const [nuevo, setNuevo] = useState(false);
  const [form, setForm] = useState({ nombre: "", descripcion: "" });
  const [borrando, setBorrando] = useState<Permiso | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  const cargar = () => void api<Permiso[]>("/admin/permisos").then(setPermisos).catch((e) => setAviso({ ok: false, texto: mensajeError(e) }));
  useEffect(cargar, []);

  const crear = async (e: FormEvent) => {
    e.preventDefault();
    setTrabajando(true);
    try {
      const r = await api<{ message: string }>("/admin/permisos", { method: "POST", body: { nombre: form.nombre.trim(), descripcion: form.descripcion.trim() || null } });
      setAviso({ ok: true, texto: r.message });
      setForm({ nombre: "", descripcion: "" });
      cargar();
    } catch (err) {
      setAviso({ ok: false, texto: mensajeError(err) });
    } finally {
      setTrabajando(false);
      setNuevo(false);
    }
  };

  const eliminar = async () => {
    if (!borrando) return;
    setTrabajando(true);
    try {
      const r = await api<{ message: string }>(`/admin/permisos/${borrando.id}`, { method: "DELETE" });
      setAviso({ ok: true, texto: r.message });
      cargar();
    } catch (err) {
      setAviso({ ok: false, texto: mensajeError(err) });
    } finally {
      setTrabajando(false);
      setBorrando(null);
    }
  };

  const q = normalizar(buscar);
  const filtrados = (permisos ?? []).filter((p) => normalizar(p.nombre).includes(q) || normalizar(p.descripcion ?? "").includes(q));

  return (
    <div className="p-2 sm:p-4">
      <PageMeta title="Permisos · Control de Especies" description="Listado de permisos" />
      <Link to="/admin/roles" className="text-sm text-blue-600 hover:underline">← Roles</Link>
      <Encabezado titulo="Permisos" subtitulo={permisos ? `${filtrados.length} permisos en total` : "Cargando…"}
        acciones={<button type="button" className={btnVerde} onClick={() => setNuevo(true)}>+ Agregar permiso</button>} />
      <Aviso aviso={aviso} />

      <div className="mb-4 flex justify-end">
        <input className={`${inputCls} sm:w-[300px]`} placeholder="Buscar permiso..." value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      </div>

      <TablaDatos filas={filtrados} clave={(p) => p.id} columnas={[
        { titulo: "ID", ancho: "80px", orden: (p) => p.id, celda: (p) => p.id },
        { titulo: "Permiso", orden: (p) => p.nombre, celda: (p) => p.nombre },
        { titulo: "Descripción", orden: (p) => p.descripcion ?? "", celda: (p) => p.descripcion ?? "—" },
        { titulo: "Roles", ancho: "90px", orden: (p) => p.roles, celda: (p) => p.roles },
        { titulo: "Acciones", ancho: "170px", celda: (p) => (p.del_sistema
          ? <span className="text-xs text-gray-400">Del sistema</span>
          : <button type="button" className={btnRojoSuave} onClick={() => setBorrando(p)}>Eliminar global</button>) },
      ]} />

      <Modal abierto={nuevo} alCerrar={() => !trabajando && setNuevo(false)} titulo="Agregar permiso"
        descripcion="Formato modulo.accion en minúsculas. Un permiso nuevo no hace nada en el sistema hasta que una pantalla lo use; aparece en «Otros» en la matriz de cada rol.">
        <form onSubmit={(e) => void crear(e)} className="space-y-3">
          <input autoFocus className={inputCls} placeholder="por ejemplo: reportes.exportar" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} maxLength={100} />
          <input className={inputCls} placeholder="Descripción (opcional)" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} maxLength={200} />
          <div className="flex justify-end gap-3">
            <button type="button" className={btnGris} onClick={() => setNuevo(false)} disabled={trabajando}>Cancelar</button>
            <button type="submit" className={btnVerde} disabled={trabajando || !form.nombre.trim()}>{trabajando ? "Guardando..." : "Agregar"}</button>
          </div>
        </form>
      </Modal>

      <Modal abierto={!!borrando} alCerrar={() => !trabajando && setBorrando(null)} titulo="Eliminar permiso"
        descripcion={`Se eliminará el permiso «${borrando?.nombre ?? ""}» y se quitará de todos los roles.`}>
        <div className="flex justify-end gap-3">
          <button type="button" className={btnGris} onClick={() => setBorrando(null)} disabled={trabajando}>Cancelar</button>
          <button type="button" className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            onClick={() => void eliminar()} disabled={trabajando}>{trabajando ? "Eliminando..." : "Eliminar"}</button>
        </div>
      </Modal>
    </div>
  );
}
