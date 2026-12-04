import { useAviso } from "../comun/utiles";
import { PageMeta } from "@/components/shared/page-meta";
import { api, mensajeError } from "@/lib/api";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { Aviso, btnAzulSuave, btnGris, btnRojoSuave, btnVerde, Encabezado, inputCls, Modal, normalizar } from "./comun";
import TablaDatos from "./tabla-datos";

interface Rol { id: number; nombre: string; usuarios: number; permisos: number | null }

// Roles: lista con buscador; «Editar» abre la matriz de permisos del rol
export default function RolesPage() {
  const navigate = useNavigate();
  const [roles, setRoles] = useState<Rol[] | null>(null);
  const [buscar, setBuscar] = useState("");
  const [aviso, setAviso] = useAviso();
  const [nuevo, setNuevo] = useState(false);
  const [nombre, setNombre] = useState("");
  const [borrando, setBorrando] = useState<Rol | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  const cargar = () => void api<Rol[]>("/admin/roles").then(setRoles).catch((e) => setAviso({ ok: false, texto: mensajeError(e) }));
  useEffect(cargar, []);

  const crear = async (e: FormEvent) => {
    e.preventDefault();
    setTrabajando(true);
    try {
      const r = await api<{ message: string; rol: { id: number } }>("/admin/roles", { method: "POST", body: { nombre: nombre.trim() } });
      setNuevo(false);
      setNombre("");
      void navigate(`/admin/roles/${r.rol.id}/permisos`);
    } catch (err) {
      setAviso({ ok: false, texto: mensajeError(err) });
      setNuevo(false);
    } finally {
      setTrabajando(false);
    }
  };

  const eliminar = async () => {
    if (!borrando) return;
    setTrabajando(true);
    try {
      const r = await api<{ message: string }>(`/admin/roles/${borrando.id}`, { method: "DELETE" });
      setAviso({ ok: true, texto: r.message });
      cargar();
    } catch (err) {
      setAviso({ ok: false, texto: mensajeError(err) });
    } finally {
      setTrabajando(false);
      setBorrando(null);
    }
  };

  const filtrados = (roles ?? []).filter((r) => normalizar(r.nombre).includes(normalizar(buscar)));

  return (
    <div className="p-2 sm:p-4">
      <PageMeta title="Roles · Control de Especies" description="Roles y permisos" />
      <div className="mb-4 flex flex-wrap gap-3">
        <button type="button" className={btnVerde} onClick={() => setNuevo(true)}>+ Nuevo rol</button>
        <button type="button" className={btnVerde} onClick={() => void navigate("/admin/permisos")}>Listado de permisos</button>
      </div>
      <Encabezado titulo="Roles" subtitulo={roles ? `${filtrados.length} roles en total` : "Cargando…"} />
      <Aviso aviso={aviso} />

      <div className="mb-4 flex justify-end">
        <input className={`${inputCls} sm:w-[300px]`} placeholder="Buscar..." value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      </div>

      <TablaDatos filas={filtrados} clave={(r) => r.id} columnas={[
        { titulo: "ID", ancho: "80px", orden: (r) => r.id, celda: (r) => r.id },
        { titulo: "Rol", orden: (r) => r.nombre, celda: (r) => r.nombre },
        { titulo: "Permisos", orden: (r) => r.permisos ?? 0, celda: (r) => r.permisos },
        { titulo: "Usuarios", orden: (r) => r.usuarios, celda: (r) => r.usuarios },
        { titulo: "Acciones", ancho: "260px", celda: (r) => (
          <div className="flex justify-center gap-2">
            <button type="button" className={btnAzulSuave} onClick={() => void navigate(`/admin/roles/${r.id}/permisos`)}>Editar</button>
            <button type="button" className={btnRojoSuave} disabled={r.nombre === "admin"} onClick={() => setBorrando(r)}>Eliminación global</button>
          </div>
        ) },
      ]} />

      <Modal abierto={nuevo} alCerrar={() => !trabajando && setNuevo(false)} titulo="Nuevo rol"
        descripcion="Use minúsculas, números y guion bajo. Después se eligen sus permisos.">
        <form onSubmit={(e) => void crear(e)} className="space-y-4">
          <input autoFocus className={inputCls} placeholder="por ejemplo: cajero_distrito" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} />
          <div className="flex justify-end gap-3">
            <button type="button" className={btnGris} onClick={() => setNuevo(false)} disabled={trabajando}>Cancelar</button>
            <button type="submit" className={btnVerde} disabled={trabajando || !nombre.trim()}>{trabajando ? "Creando..." : "Crear rol"}</button>
          </div>
        </form>
      </Modal>

      <Modal abierto={!!borrando} alCerrar={() => !trabajando && setBorrando(null)} titulo="Eliminar rol"
        descripcion={`Se eliminará el rol «${borrando?.nombre ?? ""}» con todos sus permisos. Solo se puede si ningún usuario lo tiene.`}>
        <div className="flex justify-end gap-3">
          <button type="button" className={btnGris} onClick={() => setBorrando(null)} disabled={trabajando}>Cancelar</button>
          <button type="button" className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            onClick={() => void eliminar()} disabled={trabajando}>{trabajando ? "Eliminando..." : "Eliminar"}</button>
        </div>
      </Modal>
    </div>
  );
}
