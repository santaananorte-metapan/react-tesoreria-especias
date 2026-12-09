// Bitácora: quién hizo qué y cuándo. Solo lectura (permiso seguridad.gestionar).
// Los registros nunca se cambian ni se borran; se filtran por usuario, acción, módulo y fechas.
import { PageMeta } from "@/components/shared/page-meta";
import { api, mensajeError } from "@/lib/api";
import { cn } from "@/utils";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { btnAzulSuave, btnGris, Encabezado, inputCls, Modal } from "./comun";

type Valor = unknown;
interface Registro {
  id: number; fecha: string; accion: string; entidad: string; entidad_id: string | null;
  usuario: { id: number; nombre: string; usuario: string } | null;
  antes: Valor; despues: Valor; motivo: string | null; ip: string | null;
}
interface Pagina { data: Registro[]; total: number; current_page: number; last_page: number; from: number | null; to: number | null }
interface Opciones { usuarios: { id: number; nombre: string; usuario: string; estado: boolean }[]; acciones: string[]; entidades: string[] }

const ACCIONES: Record<string, string> = {
  crear: "Creó", editar: "Editó", eliminar: "Eliminó", anular: "Anuló", cerrar: "Cerró", reabrir: "Reabrió",
  guardar: "Guardó", login: "Inició sesión", logout: "Cerró sesión", login_fallido: "Contraseña equivocada",
  solicitar: "Pidió recuperar", restablecer: "Restableció", descargar: "Descargó",
};
const ENTIDADES: Record<string, string> = {
  fila: "Movimiento (hoja / entregas / traslados)", compra: "Compra", acta: "Acta de entrega", periodo: "Cierre de mes",
  usuario: "Usuario", contrasena: "Contraseña", rol: "Rol", permiso: "Permiso", especie: "Especie", denominacion: "Denominación",
  tarifa: "Tarifa", distrito_especie: "Configuración por distrito", poseedor: "Caja / receptor", reporte: "Reporte",
  carga_libros: "Carga de libros Excel", cargo_firma: "Cargo de firma", firmante: "Firmante", formato_firma: "Formato de firmas",
  firmas_documento: "Firmas del documento", orden_especies: "Orden de especies", orden_distrito_especie: "Orden por distrito",
  orden_tarifas: "Orden de tarifas",
};
const TIPOS: Record<string, string> = { realizacion: "Realización", nula: "Nula", entrega: "Entrega", devolucion: "Devolución", traslado: "Traslado", compra: "Compra" };
const COLOR: Record<string, string> = {
  eliminar: "bg-red-100 text-red-700", anular: "bg-red-100 text-red-700", login_fallido: "bg-red-100 text-red-700",
  crear: "bg-green-100 text-green-700", editar: "bg-amber-100 text-amber-800", reabrir: "bg-amber-100 text-amber-800",
};

const textoAccion = (a: string) => ACCIONES[a] ?? a;
const textoEntidad = (e: string) => ENTIDADES[e] ?? e.replace(/_/g, " ");
// "2026-12-09 10:26:03" → "09-12-2026 10:26:03"
const fechaHora = (v: string) => `${v.slice(8, 10)}-${v.slice(5, 7)}-${v.slice(0, 4)} ${v.slice(11, 19)}`;
const esObjeto = (v: Valor): v is Record<string, Valor> => typeof v === "object" && v !== null && !Array.isArray(v);

// resumen corto de lo que se tocó (columna «Detalle»)
function resumen(r: Registro): string {
  const v = r.despues ?? r.antes;
  if (Array.isArray(v) && v.length && esObjeto(v[0]) && "tipo" in v[0]) {
    return v.map((m) => {
      const o = m as Record<string, Valor>;
      const rango = o.del != null ? ` ${o.serie ? `${o.serie} ` : ""}${o.del}–${o.al}` : "";
      return `${TIPOS[String(o.tipo)] ?? o.tipo}${rango}${o.fecha ? ` (${String(o.fecha).slice(0, 10)})` : ""}`;
    }).join("; ");
  }
  if (esObjeto(v)) {
    const partes = ["nombre", "numero", "archivo", "distrito", "anio", "mes", "descripcion", "precio_venta", "usuario"]
      .filter((k) => v[k] != null && typeof v[k] !== "object").map((k) => `${k}: ${String(v[k])}`);
    if (partes.length) return partes.slice(0, 4).join(" · ");
  }
  return r.entidad_id ? `#${r.entidad_id}` : "";
}

const mostrar = (v: Valor) => (v === undefined ? "" : v === null ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v));

// tabla antes / después: resalta lo que cambió
function Cambios({ r }: { r: Registro }) {
  const a = r.antes, d = r.despues;
  if (esObjeto(a) || esObjeto(d)) {
    const A = esObjeto(a) ? a : {}, D = esObjeto(d) ? d : {};
    const claves = [...new Set([...Object.keys(A), ...Object.keys(D)])];
    return (
      <table className="w-full text-xs">
        <thead><tr className="border-b text-left text-gray-500"><th className="py-1.5 pe-2">Campo</th><th className="pe-2">Antes</th><th>Después</th></tr></thead>
        <tbody>
          {claves.map((k) => {
            const cambio = mostrar(A[k]) !== mostrar(D[k]);
            return (
              <tr key={k} className={cn("border-b border-gray-100 align-top", cambio && "bg-amber-50")}>
                <td className="py-1.5 pe-2 font-medium text-gray-700">{k}</td>
                <td className={cn("break-all pe-2", cambio && "text-red-700")}>{r.antes == null ? "" : mostrar(A[k])}</td>
                <td className={cn("break-all", cambio && "text-green-700")}>{r.despues == null ? "" : mostrar(D[k])}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {(["antes", "despues"] as const).map((k) => (
        <div key={k}>
          <p className="mb-1 text-xs font-medium text-gray-500">{k === "antes" ? "Antes" : "Después"}</p>
          <pre className="max-h-72 overflow-auto rounded bg-gray-50 p-2 text-[11px] whitespace-pre-wrap break-all">{r[k] == null ? "—" : JSON.stringify(r[k], null, 2)}</pre>
        </div>
      ))}
    </div>
  );
}

export default function BitacoraPage() {
  const [params] = useSearchParams();
  const [filtros, setFiltros] = useState({ user_id: params.get("usuario") ?? "", accion: "", entidad: "", desde: "", hasta: "", buscar: "" });
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(25);
  const [datos, setDatos] = useState<Pagina | null>(null);
  const [opciones, setOpciones] = useState<Opciones | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<Registro | null>(null);

  useEffect(() => { void api<Opciones>("/admin/bitacora/opciones").then(setOpciones).catch(() => setOpciones(null)); }, []);

  useEffect(() => {
    const q = new URLSearchParams({ page: String(pagina), por_pagina: String(porPagina) });
    Object.entries(filtros).forEach(([k, v]) => v && q.set(k, v));
    const t = setTimeout(() => {
      void api<Pagina>(`/admin/bitacora?${q}`).then((p) => { setDatos(p); setError(null); }).catch((e) => setError(mensajeError(e)));
    }, filtros.buscar ? 300 : 0);
    return () => clearTimeout(t);
  }, [filtros, pagina, porPagina]);

  const cambiar = (k: keyof typeof filtros, v: string) => { setFiltros((f) => ({ ...f, [k]: v })); setPagina(1); };
  const flecha = "flex size-8 items-center justify-center rounded text-gray-500 hover:bg-gray-100 disabled:text-gray-300 disabled:hover:bg-transparent";
  const etiqueta = "block text-xs text-gray-500";

  return (
    <div className="p-2 sm:p-4">
      <PageMeta title="Bitácora · Control de Especies" description="Quién hizo qué y cuándo" />
      <Encabezado titulo="Bitácora" subtitulo={datos ? `${datos.total} registros · quién hizo qué y cuándo (no se pueden cambiar ni borrar)` : "Cargando…"} />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <label className={etiqueta}>Usuario
          <select className={inputCls} value={filtros.user_id} onChange={(e) => cambiar("user_id", e.target.value)}>
            <option value="">Todos</option>
            {opciones?.usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre} ({u.usuario}){u.estado ? "" : " · inactivo"}</option>)}
          </select>
        </label>
        <label className={etiqueta}>Acción
          <select className={inputCls} value={filtros.accion} onChange={(e) => cambiar("accion", e.target.value)}>
            <option value="">Todas</option>
            {opciones?.acciones.map((a) => <option key={a} value={a}>{textoAccion(a)}</option>)}
          </select>
        </label>
        <label className={etiqueta}>Qué se tocó
          <select className={inputCls} value={filtros.entidad} onChange={(e) => cambiar("entidad", e.target.value)}>
            <option value="">Todo</option>
            {opciones?.entidades.map((e) => <option key={e} value={e}>{textoEntidad(e)}</option>)}
          </select>
        </label>
        <label className={etiqueta}>Desde
          <input type="date" className={inputCls} value={filtros.desde} onChange={(e) => cambiar("desde", e.target.value)} />
        </label>
        <label className={etiqueta}>Hasta
          <input type="date" className={inputCls} value={filtros.hasta} onChange={(e) => cambiar("hasta", e.target.value)} />
        </label>
        <label className={etiqueta}>Buscar (número, motivo, IP…)
          <input className={inputCls} value={filtros.buscar} onChange={(e) => cambiar("buscar", e.target.value)} placeholder="Buscar..." />
        </label>
      </div>
      {Object.values(filtros).some(Boolean) && (
        <div className="mb-4 flex justify-end">
          <button type="button" className={btnGris} onClick={() => { setFiltros({ user_id: "", accion: "", entidad: "", desde: "", hasta: "", buscar: "" }); setPagina(1); }}>Quitar filtros</button>
        </div>
      )}
      {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="overflow-hidden rounded-md border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] text-gray-700">
            <thead>
              <tr className="border-b border-gray-200 text-start text-xs font-medium text-gray-800">
                {["Fecha y hora", "Usuario", "Acción", "Qué se tocó", "Detalle", "IP", ""].map((t, i) => (
                  <th key={i} className="border-e border-gray-200 px-3.5 py-3.5 text-start last:border-e-0">{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {datos?.data.map((r, i) => (
                <tr key={r.id} className={cn("border-b border-gray-100 hover:bg-gray-100/70", i % 2 === 1 && "bg-gray-50")}>
                  <td className="whitespace-nowrap px-3.5 py-2.5">{fechaHora(r.fecha)}</td>
                  <td className="whitespace-nowrap px-3.5 py-2.5">{r.usuario ? <>{r.usuario.nombre} <span className="text-gray-400">({r.usuario.usuario})</span></> : <span className="text-gray-400">Sistema</span>}</td>
                  <td className="whitespace-nowrap px-3.5 py-2.5">
                    <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", COLOR[r.accion] ?? "bg-gray-100 text-gray-700")}>{textoAccion(r.accion)}</span>
                  </td>
                  <td className="px-3.5 py-2.5">{textoEntidad(r.entidad)}</td>
                  <td className="max-w-[420px] px-3.5 py-2.5">
                    <span className="line-clamp-2">{resumen(r)}</span>
                    {r.motivo && <span className="block text-xs text-gray-500">Motivo: {r.motivo}</span>}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-2.5 text-xs text-gray-500">{r.ip ?? "—"}</td>
                  <td className="px-3.5 py-2.5">
                    {(r.antes != null || r.despues != null) && <button type="button" className={btnAzulSuave} onClick={() => setDetalle(r)}>Ver</button>}
                  </td>
                </tr>
              ))}
              {datos && datos.data.length === 0 && (
                <tr><td colSpan={7} className="py-6 text-center text-sm text-gray-500">No hay registros con estos filtros</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {datos && (
          <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-2 border-t border-gray-100 px-4 py-2.5 text-xs text-gray-500">
            <label className="flex items-center gap-2">Filas por página
              <select value={porPagina} onChange={(e) => { setPorPagina(Number(e.target.value)); setPagina(1); }}
                className="h-8 rounded border border-gray-300 bg-white px-2 text-xs text-gray-700">
                {[25, 50, 100, 200].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <span>{datos.from ?? 0}-{datos.to ?? 0} de {datos.total}</span>
            <div className="flex items-center">
              <button type="button" className={flecha} disabled={datos.current_page <= 1} onClick={() => setPagina(1)} aria-label="Primera página">|‹</button>
              <button type="button" className={flecha} disabled={datos.current_page <= 1} onClick={() => setPagina(datos.current_page - 1)} aria-label="Página anterior">‹</button>
              <button type="button" className={flecha} disabled={datos.current_page >= datos.last_page} onClick={() => setPagina(datos.current_page + 1)} aria-label="Página siguiente">›</button>
              <button type="button" className={flecha} disabled={datos.current_page >= datos.last_page} onClick={() => setPagina(datos.last_page)} aria-label="Última página">›|</button>
            </div>
          </div>
        )}
      </div>

      <Modal abierto={detalle !== null} alCerrar={() => setDetalle(null)}
        titulo={detalle ? `${textoAccion(detalle.accion)} · ${textoEntidad(detalle.entidad)}` : ""}
        descripcion={detalle ? `${fechaHora(detalle.fecha)} · ${detalle.usuario?.nombre ?? "Sistema"}${detalle.entidad_id ? ` · #${detalle.entidad_id}` : ""}` : undefined}>
        {detalle && (
          <div className="max-h-[65vh] overflow-auto">
            {detalle.motivo && <p className="mb-3 text-sm"><b>Motivo:</b> {detalle.motivo}</p>}
            <Cambios r={detalle} />
          </div>
        )}
      </Modal>
    </div>
  );
}
