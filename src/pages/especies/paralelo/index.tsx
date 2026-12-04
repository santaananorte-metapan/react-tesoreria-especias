import { PageMeta } from "@/components/shared/page-meta";
import { api, ApiError } from "@/lib/api";
import { num } from "@/lib/correlativos";
import { cn } from "@/utils";
import { Fragment, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { MESES, selectCls, tarjetaCls, useCatalogos } from "../comun/utiles";
import { Ayuda } from "../comun/ayuda";
import { AYUDA_PARALELO } from "../comun/textos-ayuda";

interface Diferencia { serie: string | null; solo_excel: string; cantidad_solo_excel: number; solo_sistema: string; cantidad_solo_sistema: number }
interface Seccion { tipo: string; nombre: string; excel: number; sistema: number; coincide: boolean; diferencias: Diferencia[] }
interface Resultado {
  archivo: string; hoja: string | null; error: string | null; coincide: boolean;
  secciones: Seccion[]; avisos: string[]; notas?: string[];
}
type Estado = { cargando: true } | { cargando: false; resultado?: Resultado; error?: string };

// el mes que normalmente se trabaja en paralelo: el anterior al actual
function mesAnterior(): string {
  const h = new Date();
  const d = new Date(h.getFullYear(), h.getMonth() - 1, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// Marcha en paralelo: durante los primeros cierres se lleva el mes en el sistema y en el Excel de siempre.
// Aquí se sube el libro Excel de cada especie y el sistema muestra, número por número, qué no coincide.
export default function ParaleloPage() {
  const catalogos = useCatalogos();
  const [params, setParams] = useSearchParams();
  const distritoId = Number(params.get("d")) || catalogos?.distritos[0]?.id || 0;
  const mesTexto = params.get("m") ?? mesAnterior();
  const [anio, mes] = mesTexto.split("-").map(Number);
  const [estados, setEstados] = useState<Record<string, Estado>>({});
  const [abierto, setAbierto] = useState<number | null>(null);

  const distrito = catalogos?.distritos.find((d) => d.id === distritoId);
  const especies = catalogos?.especies.filter((e) => distrito?.especies.includes(e.id)) ?? [];
  const clave = (especieId: number) => `${distritoId}-${mesTexto}-${especieId}`;

  const cambiar = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    p.set(k, v);
    setParams(p, { replace: true });
    setAbierto(null);
  };

  const subir = async (especieId: number, archivo: File) => {
    const k = clave(especieId);
    setEstados((s) => ({ ...s, [k]: { cargando: true } }));
    const datos = new FormData();
    datos.append("distrito_id", String(distritoId));
    datos.append("especie_id", String(especieId));
    datos.append("anio", String(anio));
    datos.append("mes", String(mes));
    datos.append("archivo", archivo);
    try {
      const resultado = await api<Resultado>("/paralelo/comparar", { method: "POST", body: datos });
      setEstados((s) => ({ ...s, [k]: { cargando: false, resultado } }));
      if (!resultado.coincide) setAbierto(especieId);
    } catch (e) {
      const texto = e instanceof ApiError ? Object.values(e.errores)[0]?.[0] ?? e.message : "Sin conexión con el servidor.";
      setEstados((s) => ({ ...s, [k]: { cargando: false, error: texto } }));
    }
  };

  const resultados = especies.map((e) => estados[clave(e.id)]).filter((x): x is { cargando: false; resultado: Resultado } => !!x && !x.cargando && !!x.resultado);
  const iguales = resultados.filter((x) => x.resultado.coincide).length;

  return (
    <div className="space-y-4">
      <PageMeta title="Marcha en paralelo · Control de Especies" description="Comparar el sistema con los libros de especies en Excel" />
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-lg font-semibold text-gray-800 dark:text-white/90">Marcha en paralelo</h1>
          <Ayuda ayuda={AYUDA_PARALELO} />
        </div>
        <p className="mt-1 max-w-3xl text-sm text-gray-500">
          Lleve el mes en el sistema y en su libro Excel de siempre. Al terminar, suba aquí el libro de cada especie: el sistema lee
          la hoja del mes y compara número por número cada sección del libro. El archivo solo se lee; no se guarda ni se modifica.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-gray-500">Distrito
          <select className={`${selectCls} block`} value={distritoId} onChange={(e) => cambiar("d", e.target.value)}>
            {catalogos?.distritos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
          </select>
        </label>
        <label className="text-xs text-gray-500">Mes
          <input type="month" className={`${selectCls} block`} value={mesTexto} onChange={(e) => e.target.value && cambiar("m", e.target.value)} />
        </label>
        {resultados.length > 0 && (
          <span className={cn("ms-auto pb-2 text-sm font-medium", iguales === especies.length ? "text-success-600" : "text-gray-600 dark:text-gray-300")}>
            {iguales} de {especies.length} libros coinciden
          </span>
        )}
      </div>

      <div className={cn(tarjetaCls, "overflow-x-auto p-0")}>
        <table className="w-full text-sm">
          <thead className="text-left text-gray-500">
            <tr className="border-b border-gray-100 dark:border-gray-800">
              <th className="p-3">Especie</th><th>Libro Excel de {MESES[mes - 1]} {anio}</th><th>Resultado</th><th />
            </tr>
          </thead>
          <tbody>
            {especies.map((e) => {
              const st = estados[clave(e.id)];
              const r = st && !st.cargando ? st.resultado : undefined;
              const difs = r?.secciones.filter((s) => !s.coincide).length ?? 0;
              return (
                <Fragment key={e.id}>
                  <tr className="border-b border-gray-100 align-middle dark:border-gray-800">
                    <td className="p-3 font-medium text-gray-800 dark:text-white/90">{e.nombre}</td>
                    <td className="py-2">
                      <label className="inline-flex cursor-pointer items-center rounded-lg border border-gray-300 px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5">
                        {r ? "Subir otro…" : "Subir libro…"}
                        <input type="file" accept=".xlsx,.xls" className="sr-only"
                          onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ""; if (f) void subir(e.id, f); }} />
                      </label>
                      {r && <span className="ms-2 text-xs text-gray-400">{r.archivo}{r.hoja ? ` · hoja "${r.hoja}"` : ""}</span>}
                    </td>
                    <td className="py-2">
                      {st?.cargando && <span className="text-gray-500">Comparando…</span>}
                      {st && !st.cargando && st.error && <span className="text-error-600">{st.error}</span>}
                      {r?.error && <span className="text-error-600">{r.error}</span>}
                      {r && !r.error && (r.coincide
                        ? <span className="font-medium text-success-600">✓ Coincide</span>
                        : <span className="font-medium text-error-600">✗ {difs} sección(es) con diferencias</span>)}
                      {r && !r.error && r.avisos.length > 0 && <span className="ms-2 text-xs text-warning-600">{r.avisos.length} aviso(s) del Excel</span>}
                    </td>
                    <td className="whitespace-nowrap py-2 pe-3 text-right">
                      {r && !r.error && (
                        <button className="text-xs text-brand-600 hover:underline" onClick={() => setAbierto(abierto === e.id ? null : e.id)}>
                          {abierto === e.id ? "Ocultar detalle" : "Ver detalle"}
                        </button>
                      )}
                    </td>
                  </tr>
                  {abierto === e.id && r && !r.error && (
                    <tr className="border-b border-gray-100 bg-gray-50 dark:border-gray-800 dark:bg-white/5">
                      <td colSpan={4} className="p-3"><Detalle r={r} enlace={`/hoja?d=${distritoId}&m=${mesTexto}&e=${e.id}`} /></td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500">
        Se compara todo el distrito (bodega y cajas juntas), como el libro. Las fechas dentro del mes no se comparan: el libro anota las
        realizaciones al cierre y el sistema el día en que ocurrieron. "Solo en Excel" es lo que falta registrar en el sistema (o sobra en el
        libro); "solo en el sistema" es lo contrario.
      </p>
    </div>
  );
}

function Detalle({ r, enlace }: { r: Resultado; enlace: string }) {
  return (
    <div className="space-y-3 text-xs">
      <table className="w-full">
        <thead className="text-left text-gray-500">
          <tr><th className="py-1">Sección</th><th className="text-right">Excel</th><th className="text-right">Sistema</th><th className="ps-4">Diferencias</th></tr>
        </thead>
        <tbody>
          {r.secciones.map((s) => (
            <tr key={s.tipo} className="border-t border-gray-200 align-top dark:border-gray-700">
              <td className="py-1.5">{s.coincide ? "✓" : "✗"} {s.nombre}</td>
              <td className="text-right tabular-nums">{num(s.excel)}</td>
              <td className="text-right tabular-nums">{num(s.sistema)}</td>
              <td className="ps-4">
                {s.diferencias.map((d, i) => (
                  <div key={i}>
                    {d.serie && <b>Serie {d.serie}: </b>}
                    {d.solo_excel && <span className="text-error-600">solo en Excel {d.solo_excel} ({num(d.cantidad_solo_excel)}). </span>}
                    {d.solo_sistema && <span className="text-warning-700">solo en el sistema {d.solo_sistema} ({num(d.cantidad_solo_sistema)}).</span>}
                  </div>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {r.avisos.length > 0 && (
        <div><b>Avisos sobre la hoja Excel</b>
          <ul className="ms-4 list-disc">{r.avisos.map((a, i) => <li key={i}>{a}</li>)}</ul>
        </div>
      )}
      {!!r.notas?.length && (
        <div><b>Notas escritas al margen del libro</b>
          <ul className="ms-4 list-disc text-gray-600 dark:text-gray-400">{r.notas.map((a, i) => <li key={i}>{a}</li>)}</ul>
        </div>
      )}
      <Link to={enlace} className="inline-block text-brand-600 hover:underline">Abrir la hoja de cuadre de este mes →</Link>
    </div>
  );
}
