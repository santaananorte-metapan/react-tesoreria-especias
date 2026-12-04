import { useAviso } from "../comun/utiles";
import { PageMeta } from "@/components/shared/page-meta";
import { useAuth } from "@/contexts/auth-context";
import { api, mensajeError } from "@/lib/api";
import { cn } from "@/utils";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { Aviso, btnGris, btnVerde, inputCls, Interruptor, normalizar } from "./comun";

interface Permiso { nombre: string; descripcion: string; ayuda: string | null; asignado: boolean }
interface Matriz {
  rol: { id: number; nombre: string; es_admin: boolean; usuarios: number };
  modulos: { modulo: string; permisos: Permiso[] }[];
}

// Permisos de un rol: un interruptor por módulo (enciende o apaga todo) y uno por acción
export default function RolPermisosPage() {
  const { id } = useParams();
  const { refrescar } = useAuth();
  const [matriz, setMatriz] = useState<Matriz | null>(null);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [original, setOriginal] = useState<Set<string>>(new Set());
  const [buscar, setBuscar] = useState("");
  const [conAyuda, setConAyuda] = useState<Set<string>>(new Set());
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useAviso();

  useEffect(() => {
    api<Matriz>(`/admin/roles/${id}/matriz`).then((m) => {
      const asignados = new Set(m.modulos.flatMap((g) => g.permisos.filter((p) => p.asignado).map((p) => p.nombre)));
      setMatriz(m);
      setMarcados(asignados);
      setOriginal(asignados);
    }).catch((e) => setAviso({ ok: false, texto: mensajeError(e, "No se pudo cargar el rol") }));
  }, [id]);

  const cambios = useMemo(() => {
    const agregados = [...marcados].filter((p) => !original.has(p));
    const quitados = [...original].filter((p) => !marcados.has(p));
    return { agregados, quitados, total: agregados.length + quitados.length };
  }, [marcados, original]);

  const alternar = (nombre: string) => setMarcados((m) => {
    const n = new Set(m);
    if (n.has(nombre)) n.delete(nombre); else n.add(nombre);
    return n;
  });
  // el rol admin no puede perder la sección de seguridad (nadie podría volver a dar permisos)
  const bloqueado = (nombre: string) => !!matriz?.rol.es_admin && nombre === "seguridad.gestionar";
  const alternarModulo = (permisos: string[], todos: boolean) => setMarcados((m) => {
    const n = new Set(m);
    permisos.forEach((p) => (todos ? !bloqueado(p) && n.delete(p) : n.add(p)));
    return n;
  });
  const verAyuda = (nombre: string) => setConAyuda((s) => {
    const n = new Set(s);
    if (n.has(nombre)) n.delete(nombre); else n.add(nombre);
    return n;
  });

  const guardar = async () => {
    if (!matriz) return;
    setGuardando(true);
    try {
      const r = await api<{ message: string }>(`/admin/roles/${matriz.rol.id}/permisos`, { method: "PUT", body: { permisos: [...marcados] } });
      setAviso({ ok: true, texto: r.message });
      setOriginal(new Set(marcados));
      void refrescar(); // si es el rol de quien edita, su menú cambia de inmediato
    } catch (e) {
      setAviso({ ok: false, texto: mensajeError(e, "No se pudieron guardar los permisos") });
    } finally {
      setGuardando(false);
    }
  };

  if (!matriz) return <div className="p-6"><Aviso aviso={aviso} />{!aviso && <p className="text-gray-500">Cargando…</p>}</div>;

  const texto = normalizar(buscar.trim());
  const modulos = matriz.modulos
    .map((g) => ({ ...g, permisos: g.permisos.filter((p) => !texto || normalizar(p.descripcion).includes(texto) || normalizar(p.ayuda ?? "").includes(texto) || p.nombre.includes(texto) || normalizar(g.modulo).includes(texto)) }))
    .filter((g) => g.permisos.length > 0);

  return (
    <div className="p-2 sm:p-4">
      <PageMeta title={`Permisos de ${matriz.rol.nombre} · Control de Especies`} description="Permisos del rol" />
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/admin/roles" className="text-sm text-blue-600 hover:underline">← Roles</Link>
          <h1 className="text-2xl font-semibold text-gray-800 dark:text-white/90">Permisos del rol «{matriz.rol.nombre}»</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">{marcados.size} permiso(s) · {matriz.rol.usuarios} usuario(s) con este rol</p>
        </div>
        {(
          <div className="flex gap-3">
            {cambios.total > 0 && <button type="button" className={btnGris} onClick={() => setMarcados(new Set(original))} disabled={guardando}>Descartar</button>}
            <button type="button" className={btnVerde} onClick={() => void guardar()} disabled={guardando || cambios.total === 0}>
              {guardando ? "Guardando..." : cambios.total > 0 ? `Guardar ${cambios.total} cambio(s)` : "Sin cambios"}
            </button>
          </div>
        )}
      </div>

      <Aviso aviso={aviso} />
      {matriz.rol.es_admin && (
        <p className="mb-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-800 dark:bg-blue-500/10 dark:text-blue-300">
          El rol admin maneja la sección Usuarios y seguridad; ese permiso no se le puede quitar. El trabajo diario del sistema lo hace el rol editor.
        </p>
      )}
      {cambios.total > 0 && (
        <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          {cambios.agregados.length > 0 && <>Se agregan: <strong>{cambios.agregados.join(", ")}</strong>. </>}
          {cambios.quitados.length > 0 && <>Se quitan: <strong>{cambios.quitados.join(", ")}</strong>. </>}
          Los usuarios con este rol lo verán en menos de un minuto, sin volver a entrar.
        </p>
      )}
      {(
        <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
          Encienda un módulo para darle todas sus acciones, o encienda solo las que necesite. Lo que esté apagado no le aparece en el menú
          y el sistema lo rechaza aunque intente entrar.
        </p>
      )}

      <input className={`${inputCls} mb-4 max-w-sm`} placeholder="Buscar permiso o módulo" value={buscar} onChange={(e) => setBuscar(e.target.value)} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {modulos.map((g) => {
          const nombres = g.permisos.map((p) => p.nombre);
          const activos = nombres.filter((n) => marcados.has(n)).length;
          const todos = activos === nombres.length;
          return (
            <section key={g.modulo} className={cn("rounded-xl border bg-white dark:bg-white/[0.03]", activos > 0 ? "border-green-200 dark:border-green-500/30" : "border-gray-200 dark:border-gray-800")}>
              <header className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-3 dark:border-gray-800">
                <div>
                  <h2 className="font-semibold text-gray-800 dark:text-white/90">{g.modulo}</h2>
                  <p className="text-xs text-gray-500">{activos === 0 ? "Sin acceso" : todos ? "Acceso completo" : `${activos} de ${nombres.length} acciones`}</p>
                </div>
                <Interruptor encendido={todos} parcial={activos > 0 && !todos} etiqueta={`Todo el módulo ${g.modulo}`} onCambiar={() => alternarModulo(nombres, todos)} />
              </header>
              <ul className="divide-y divide-gray-50 dark:divide-gray-800">
                {g.permisos.map((p) => (
                  <li key={p.nombre} className="px-4 py-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-start gap-2">
                        <span className="min-w-0">
                          <span className="block text-sm text-gray-800 dark:text-white/90">{p.descripcion}</span>
                          <span className="block text-xs text-gray-400">{p.nombre}</span>
                        </span>
                        {p.ayuda && (
                          <button type="button" onClick={() => verAyuda(p.nombre)} aria-expanded={conAyuda.has(p.nombre)}
                            aria-label={`Qué hace: ${p.descripcion}`} title="¿Qué hace este permiso?"
                            className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold",
                              conAyuda.has(p.nombre) ? "border-blue-600 bg-blue-600 text-white" : "border-gray-300 text-gray-500 hover:border-blue-500 hover:text-blue-600")}>?</button>
                        )}
                      </span>
                      <Interruptor encendido={marcados.has(p.nombre)} deshabilitado={bloqueado(p.nombre)} etiqueta={p.descripcion} onCambiar={() => alternar(p.nombre)} />
                    </div>
                    {p.ayuda && conAyuda.has(p.nombre) && (
                      <p className="mt-2 rounded-lg bg-blue-50 px-3 py-2 text-xs leading-relaxed text-blue-900 dark:bg-blue-500/10 dark:text-blue-200">{p.ayuda}</p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
