import { PageMeta } from "@/components/shared/page-meta";
import { api } from "@/lib/api";
import type { Catalogos } from "@/lib/tipos";
import { ColaGuardado, type EstadoCola } from "@/lib/cola-guardado";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import type { ColumnDefinition } from "tabulator-tables";
import GrillaEditable, { type FilaBase, type GrillaApi } from "../comun/grilla-editable";
import {
  columnaFecha, columnaLista, columnasRango, MESES, mesActual, PanelExistencias, primerDisponible, selectCls, tarjetaCls,
  useCatalogos, type ExistenciaEspecie,
} from "../comun/utiles";
import { BarraGuardado } from "../comun/barra-guardado";
import { Ayuda } from "../comun/ayuda";
import { AYUDA_ENTREGAS } from "../comun/textos-ayuda";

interface FilaEntrega extends FilaBase {
  tipo: "entrega" | "devolucion";
  fecha: string | null;
  receptor_id: number | null;
  especie_id: number | null;
  serie: string | null;
  del: number | null;
  al: number | null;
  acta_id: number | null;
  acta: string | null;
  nota: string | null;
  origen_id?: number | null;
  destino_id?: number | null;
}

interface Respuesta {
  fecha_defecto: string;
  puede_editar: boolean;
  cerrado?: boolean;
  filas: FilaEntrega[];
}

interface Acta { id: number; numero: number; anio: number; fecha: string; recibe_nombre: string; impresa_en: string | null; receptor: { nombre: string } }

// la grilla usa una sola columna "Caja / receptor": en una entrega es el destino; en una devolución, el origen
const aGrilla = (f: FilaEntrega): FilaEntrega => ({ ...f, receptor_id: (f.tipo === "devolucion" ? f.origen_id : f.destino_id) ?? f.receptor_id ?? null });

export default function EntregasPage() {
  const catalogos = useCatalogos();
  const [params, setParams] = useSearchParams();
  const distritoId = Number(params.get("d")) || catalogos?.distritos[0]?.id || 0;
  const [mesDef] = useState(mesActual);
  const mes = params.get("m") ?? mesDef;
  const cambiar = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    p.set(k, v);
    setParams(p, { replace: true });
  };

  if (!catalogos) return <p className="p-6 text-gray-500">Cargando…</p>;
  const [anio, m] = mes.split("-").map(Number);

  return (
    <div className="flex h-[calc(100vh-7.5rem)] flex-col gap-3">
      <PageMeta title="Entregas a cajas · Control de Especies" description="Entregas de bodega a cajas y receptores, con acta" />
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs font-medium text-gray-500">
          Distrito
          <select className={`${selectCls} block`} value={distritoId} onChange={(e) => cambiar("d", e.target.value)}>
            {catalogos.distritos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium text-gray-500">
          Mes
          <input type="month" className={`${selectCls} block`} value={mes} onChange={(e) => e.target.value && cambiar("m", e.target.value)} />
        </label>
        <h1 className="ms-auto text-lg font-semibold text-gray-800 dark:text-white/90">Entregas a cajas y receptores · {MESES[m - 1]} {anio}</h1>
        <Ayuda ayuda={AYUDA_ENTREGAS} />
      </div>
      {distritoId ? <Entregas key={`${distritoId}-${mes}`} catalogos={catalogos} distritoId={distritoId} anio={anio} mes={m} /> : null}
    </div>
  );
}

function Entregas({ catalogos, distritoId, anio, mes }: { catalogos: Catalogos; distritoId: number; anio: number; mes: number }) {
  const [datos, setDatos] = useState<Respuesta | null>(null);
  const [existencias, setExistencias] = useState<ExistenciaEspecie[] | null>(null);
  const [actas, setActas] = useState<Acta[]>([]);
  const [estado, setEstado] = useState<EstadoCola>({ pendientes: 0, enviando: false, sinConexion: false, ultimoGuardado: null });
  const [aviso, setAviso] = useState<string | null>(null);
  const grilla = useRef<GrillaApi<FilaEntrega> | null>(null);
  const cola = useRef<ColaGuardado<FilaEntrega> | null>(null);
  const existRef = useRef<ExistenciaEspecie[] | null>(null);

  const distrito = catalogos.distritos.find((d) => d.id === distritoId);
  const bodegaId = distrito?.poseedores.find((p) => p.tipo === "bodega")?.id;
  const bodegaNombre = distrito?.poseedores.find((p) => p.tipo === "bodega")?.nombre;
  const receptores = useMemo(() => distrito?.poseedores.filter((p) => p.tipo === "receptor") ?? [], [distrito]);

  const refrescar = useCallback(() => {
    if (bodegaId) void api<{ especies: ExistenciaEspecie[] }>(`/poseedores/${bodegaId}/existencias`).then((r) => {
      existRef.current = r.especies;
      setExistencias(r.especies);
    });
    void api<Acta[]>(`/actas?distrito_id=${distritoId}&anio=${anio}&mes=${mes}`).then(setActas);
  }, [bodegaId, distritoId, anio, mes]);

  useEffect(() => {
    const c = new ColaGuardado<FilaEntrega>(`/movimientos/entregas/${distritoId}/${anio}/${mes}`, {
      guardada: (uuid, fila) => {
        if (fila) grilla.current?.actualizar(uuid, aGrilla(fila));
        refrescar();
      },
      rechazada: (uuid, mensaje, fila) => {
        grilla.current?.actualizar(uuid, { ...(fila ? aGrilla(fila) : {}), estado: "error", error: mensaje });
        setAviso(mensaje);
      },
      conflicto: (uuid, mensaje) => grilla.current?.actualizar(uuid, { estado: "conflicto", error: mensaje }),
      eliminada: () => refrescar(),
      estado: setEstado,
    }, (uuid) => `/movimientos/${uuid}`);
    cola.current = c;
    void c.restaurar();
    void api<Respuesta>(`/movimientos?grupo=entregas&distrito_id=${distritoId}&anio=${anio}&mes=${mes}`).then((r) =>
      setDatos({ ...r, filas: r.filas.map(aGrilla) }),
    );
    refrescar();
    return () => c.detener();
  }, [distritoId, anio, mes, refrescar]);

  const onCambio = useCallback((f: FilaEntrega) => {
    setAviso(null);
    cola.current?.guardar(f.uuid, {
      grupo: "entregas", anio, mes, tipo: f.tipo ?? "entrega", distrito_id: distritoId, especie_id: f.especie_id,
      serie: f.serie, del: f.del, al: f.al, fecha: f.fecha, nota: f.nota, orden: f.orden, version: f.version,
      origen_id: f.tipo === "devolucion" ? f.receptor_id : null,
      destino_id: f.tipo === "devolucion" ? null : f.receptor_id,
    });
  }, [distritoId, anio, mes]);

  if (!datos || !distrito) return <p className="p-6 text-gray-500">Cargando entregas…</p>;

  const especies = catalogos.especies.filter((e) => distrito.especies.includes(e.id)).map((e) => ({ id: e.id, nombre: e.nombre }));
  const columnas: ColumnDefinition[] = [
    columnaFecha,
    {
      title: "Movimiento", field: "tipo", width: 116, editor: "list",
      editorParams: { values: { entrega: "Entrega", devolucion: "Devolución" }, autocomplete: true, listOnEmpty: true },
      formatter: (c) => (c.getValue() === "devolucion" ? "Devolución" : "Entrega"),
    },
    columnaLista("Caja / receptor", "receptor_id", receptores, { width: 150 }),
    columnaLista("Especie", "especie_id", especies, { minWidth: 200, widthGrow: 2 }),
    ...columnasRango(),
    {
      title: "Acta", field: "acta", width: 92, editable: false,
      formatter: (c) => {
        const d = c.getRow().getData() as FilaEntrega;
        return d.acta_id ? `<a href="/actas/${d.acta_id}" target="_blank" class="text-brand-600 underline">N° ${d.acta}</a>` : "";
      },
    },
    { title: "Nota", field: "nota", editor: "input", minWidth: 140, widthGrow: 1 },
  ];

  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <BarraGuardado estado={estado} aviso={aviso} soloLectura={datos.cerrado ? "Mes cerrado: solo lectura" : !datos.puede_editar} />
        {!receptores.length && (
          <p className="text-sm text-warning-600">
            Este distrito no tiene cajas ni receptores. <Link className="underline" to="/receptores">Agréguelos aquí</Link>.
          </p>
        )}
        <div className="min-h-0 flex-1">
          <GrillaEditable<FilaEntrega>
            columnas={columnas}
            filas={datos.filas}
            puedeEditar={datos.puede_editar}
            apiRef={grilla}
            filaNueva={() => ({ tipo: "entrega", fecha: datos.fecha_defecto, receptor_id: null, especie_id: null, serie: null, del: null, al: null, acta_id: null, acta: null, nota: null })}
            completar={(f, campo) => {
              // al elegir la especie se propone el primer número disponible en bodega
              if (campo === "especie_id" && f.del == null && f.tipo !== "devolucion") {
                // continúa desde la última entrega de la misma especie, si ese número sigue en bodega
                const previa = (grilla.current?.filas() ?? []).filter((x) => x.uuid !== f.uuid && x.especie_id === f.especie_id && x.al != null).pop();
                const rangos = existRef.current?.find((e) => e.especie_id === f.especie_id)?.rangos ?? [];
                const siguiente = previa?.al != null ? previa.al + 1 : null;
                const enBodega = siguiente != null && rangos.find((r) => r.serie === previa?.serie && siguiente >= r.del && siguiente <= r.al);
                if (enBodega) return { serie: enBodega.serie, del: siguiente };
                const r = primerDisponible(existRef.current, f.especie_id, f.serie);
                return r ? { serie: r.serie, del: r.del } : null;
              }
              return null;
            }}
            onCambio={onCambio}
            onEliminar={(f) => cola.current?.eliminar(f.uuid, f.version ?? null)}
          />
        </div>
        <p className="text-xs text-gray-400">
          Cada entrega del mismo día al mismo receptor forma una acta, que se numera sola. Al elegir la especie se propone el primer número en bodega.
        </p>
      </div>
      <aside className="w-80 shrink-0 space-y-4 overflow-y-auto">
        <div className={tarjetaCls}>
          <h3 className="mb-2 font-semibold text-gray-800 dark:text-white/90">Actas del mes</h3>
          {!actas.length && <p className="text-xs text-gray-400">Todavía no hay actas.</p>}
          {actas.map((a) => (
            <a key={a.id} href={`/actas/${a.id}`} target="_blank" rel="noreferrer" className="flex justify-between py-1 text-sm hover:text-brand-600">
              <span>N° {a.numero}/{a.anio} · {a.receptor.nombre}</span>
              <span className="text-xs text-gray-400">{a.fecha.slice(8, 10)}/{a.fecha.slice(5, 7)}{a.impresa_en ? " · impresa" : ""}</span>
            </a>
          ))}
        </div>
        <PanelExistencias titulo={`Existencias en ${bodegaNombre ?? "bodega"}`} especies={existencias} />
      </aside>
    </div>
  );
}
