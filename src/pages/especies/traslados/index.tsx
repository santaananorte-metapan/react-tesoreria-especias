import { PageMeta } from "@/components/shared/page-meta";
import { useAuth } from "@/contexts/auth-context";
import { api } from "@/lib/api";
import { ColaGuardado, type EstadoCola } from "@/lib/cola-guardado";
import type { Catalogos } from "@/lib/tipos";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import type { ColumnDefinition } from "tabulator-tables";
import { BarraGuardado } from "../comun/barra-guardado";
import GrillaEditable, { type FilaBase, type GrillaApi } from "../comun/grilla-editable";
import {
  columnaFecha, columnaLista, columnasRango, MESES, mesActual, PanelExistencias, primerDisponible, selectCls, useCatalogos,
  type ExistenciaEspecie,
} from "../comun/utiles";
import { Ayuda } from "../comun/ayuda";
import { AYUDA_TRASLADOS } from "../comun/textos-ayuda";

interface FilaTraslado extends FilaBase {
  fecha: string | null;
  origen_id: number | null;
  destino_id: number | null;
  especie_id: number | null;
  serie: string | null;
  del: number | null;
  al: number | null;
  nota: string | null;
}

interface Bodega { id: number; nombre: string; distrito_id: number | null; tipo: string }

// Traslados entre bodegas: de un distrito a otro, o desde/hacia la bodega general (solo el administrador).
export default function TrasladosPage() {
  const catalogos = useCatalogos();
  const [params, setParams] = useSearchParams();
  const [mesDef] = useState(mesActual);
  const mes = params.get("m") ?? mesDef;
  const [anio, m] = mes.split("-").map(Number);
  const [bodegas, setBodegas] = useState<Bodega[] | null>(null);

  useEffect(() => {
    void api<Bodega[]>("/poseedores").then((p) => setBodegas(p.filter((x) => x.tipo === "bodega")));
  }, []);

  if (!catalogos || !bodegas) return <p className="p-6 text-gray-500">Cargando…</p>;
  return (
    <div className="flex h-[calc(100vh-7.5rem)] flex-col gap-3">
      <PageMeta title="Traslados · Control de Especies" description="Traslados de especies entre bodegas" />
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs font-medium text-gray-500">
          Mes
          <input type="month" className={`${selectCls} block`} value={mes}
            onChange={(e) => e.target.value && setParams({ m: e.target.value }, { replace: true })} />
        </label>
        <h1 className="ms-auto text-lg font-semibold text-gray-800 dark:text-white/90">Traslados entre bodegas · {MESES[m - 1]} {anio}</h1>
        <Ayuda ayuda={AYUDA_TRASLADOS} />
      </div>
      <Traslados key={mes} catalogos={catalogos} bodegas={bodegas} anio={anio} mes={m} />
    </div>
  );
}

function Traslados({ catalogos, bodegas, anio, mes }: { catalogos: Catalogos; bodegas: Bodega[]; anio: number; mes: number }) {
  const { hasPermission } = useAuth();
  const [datos, setDatos] = useState<{ fecha_defecto: string; puede_editar: boolean; filas: FilaTraslado[] } | null>(null);
  const [estado, setEstado] = useState<EstadoCola>({ pendientes: 0, enviando: false, sinConexion: false, ultimoGuardado: null });
  const [aviso, setAviso] = useState<string | null>(null);
  const [vista, setVista] = useState<number>(bodegas.find((b) => b.distrito_id)?.id ?? bodegas[0]?.id ?? 0);
  const [existencias, setExistencias] = useState<ExistenciaEspecie[] | null>(null);
  const cache = useRef(new Map<number, ExistenciaEspecie[]>());
  const grilla = useRef<GrillaApi<FilaTraslado> | null>(null);
  const cola = useRef<ColaGuardado<FilaTraslado> | null>(null);

  const cargarExistencias = useCallback(async (id: number) => {
    const r = await api<{ especies: ExistenciaEspecie[] }>(`/poseedores/${id}/existencias`);
    cache.current.set(id, r.especies);
    return r.especies;
  }, []);

  useEffect(() => {
    void cargarExistencias(vista).then(setExistencias);
  }, [vista, cargarExistencias]);

  useEffect(() => {
    const c = new ColaGuardado<FilaTraslado>(`/movimientos/traslados/${anio}/${mes}`, {
      guardada: (uuid, fila) => {
        if (fila) grilla.current?.actualizar(uuid, fila);
        cache.current.clear();
        void cargarExistencias(vista).then(setExistencias);
      },
      rechazada: (uuid, mensaje, fila) => {
        grilla.current?.actualizar(uuid, { ...(fila ?? {}), estado: "error", error: mensaje });
        setAviso(mensaje);
      },
      conflicto: (uuid, mensaje) => grilla.current?.actualizar(uuid, { estado: "conflicto", error: mensaje }),
      eliminada: () => void cargarExistencias(vista).then(setExistencias),
      estado: setEstado,
    }, (uuid) => `/movimientos/${uuid}`);
    cola.current = c;
    void c.restaurar();
    void api<{ fecha_defecto: string; puede_editar: boolean; filas: FilaTraslado[] }>(`/movimientos?grupo=traslados&anio=${anio}&mes=${mes}`).then(setDatos);
    return () => c.detener();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anio, mes]);

  const onCambio = useCallback((f: FilaTraslado) => {
    setAviso(null);
    cola.current?.guardar(f.uuid, {
      grupo: "traslados", anio, mes, tipo: "traslado", especie_id: f.especie_id, serie: f.serie, del: f.del, al: f.al,
      fecha: f.fecha, origen_id: f.origen_id, destino_id: f.destino_id, nota: f.nota, orden: f.orden, version: f.version,
    });
  }, [anio, mes]);

  if (!datos) return <p className="p-6 text-gray-500">Cargando traslados…</p>;

  const esAdmin = hasPermission("sistema.usar");
  const opcionesBodega = bodegas.filter((b) => esAdmin || b.distrito_id).map((b) => ({ id: b.id, nombre: b.nombre }));
  const columnas: ColumnDefinition[] = [
    columnaFecha,
    columnaLista("Bodega origen", "origen_id", opcionesBodega, { minWidth: 170 }),
    columnaLista("Bodega destino", "destino_id", opcionesBodega, { minWidth: 170 }),
    columnaLista("Especie", "especie_id", catalogos.especies.map((e) => ({ id: e.id, nombre: e.nombre })), { minWidth: 200, widthGrow: 2 }),
    ...columnasRango(),
    { title: "Nota", field: "nota", editor: "input", minWidth: 140, widthGrow: 1 },
  ];

  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <BarraGuardado estado={estado} aviso={aviso} soloLectura={!datos.puede_editar} />
        <div className="min-h-0 flex-1">
          <GrillaEditable<FilaTraslado>
            columnas={columnas}
            filas={datos.filas}
            puedeEditar={datos.puede_editar}
            apiRef={grilla}
            filaNueva={() => ({ fecha: datos.fecha_defecto, origen_id: null, destino_id: null, especie_id: null, serie: null, del: null, al: null, nota: null })}
            completar={(f, campo) => {
              if ((campo === "especie_id" || campo === "origen_id") && f.del == null && f.origen_id && f.especie_id) {
                const r = primerDisponible(cache.current.get(f.origen_id) ?? null, f.especie_id, f.serie);
                if (!cache.current.has(f.origen_id)) void cargarExistencias(f.origen_id);
                return r ? { serie: r.serie, del: r.del } : null;
              }
              return null;
            }}
            onCambio={onCambio}
            onEliminar={(f) => cola.current?.eliminar(f.uuid, f.version ?? null)}
          />
        </div>
        <p className="text-xs text-gray-400">
          Los movimientos desde o hacia la bodega general solo los registra el administrador.
        </p>
      </div>
      <aside className="w-80 shrink-0 space-y-3 overflow-y-auto">
        <select className={`${selectCls} w-full`} value={vista} onChange={(e) => setVista(Number(e.target.value))}>
          {bodegas.map((b) => <option key={b.id} value={b.id}>{b.nombre}</option>)}
        </select>
        <PanelExistencias titulo="Existencias a hoy" especies={existencias} />
      </aside>
    </div>
  );
}
