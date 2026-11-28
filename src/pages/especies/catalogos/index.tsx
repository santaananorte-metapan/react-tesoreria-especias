import { PageMeta } from "@/components/shared/page-meta";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/utils";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import type { ColumnDefinition } from "tabulator-tables";
import GrillaEditable, { type FilaBase, type GrillaApi } from "../comun/grilla-editable";
import { selectCls, tarjetaCls, useCatalogos } from "../comun/utiles";

const PESTANAS = [
  { id: "especies", nombre: "Especies y valores" },
  { id: "distritos", nombre: "Especies por distrito" },
  { id: "tarifas", nombre: "Tarifas (costo y venta)" },
];

const errorDe = (e: unknown) => (e instanceof ApiError ? Object.values(e.errores)[0]?.[0] ?? e.message : "Sin conexión con el servidor.");

// Catálogos (solo administrador). Cada cambio se guarda al salir de la celda y queda en la bitácora.
export default function CatalogosPage() {
  const [params, setParams] = useSearchParams();
  const pestana = params.get("p") ?? "especies";
  return (
    <div className="flex h-[calc(100vh-7.5rem)] flex-col gap-3">
      <PageMeta title="Catálogos y tarifas · Control de Especies" description="Especies, valores, configuración por distrito y tarifas" />
      <h1 className="text-lg font-semibold text-gray-800 dark:text-white/90">Catálogos y tarifas</h1>
      <div className="flex gap-1 border-b border-gray-200 dark:border-gray-800">
        {PESTANAS.map((p) => (
          <button key={p.id} onClick={() => setParams({ p: p.id }, { replace: true })}
            className={cn("border-b-2 px-3 py-2 text-sm font-medium", pestana === p.id ? "border-brand-500 text-brand-600" : "border-transparent text-gray-500")}>
            {p.nombre}
          </button>
        ))}
      </div>
      {pestana === "especies" && <Especies />}
      {pestana === "distritos" && <PorDistrito />}
      {pestana === "tarifas" && <Tarifas />}
    </div>
  );
}

interface Especie extends FilaBase { id: number | null; nombre: string | null; unidades: boolean; activa: boolean; orden: number | null; denominaciones: { id: number; valor: string; descripcion: string | null; activa: boolean }[] }

function Especies() {
  const [filas, setFilas] = useState<Especie[] | null>(null);
  const [elegida, setElegida] = useState<number | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [nuevoValor, setNuevoValor] = useState("");
  const grilla = useRef<GrillaApi<Especie> | null>(null);

  const cargar = () => void api<Omit<Especie, "uuid" | "estado">[]>("/admin/especies").then((r) =>
    setFilas(r.map((e) => ({ ...e, uuid: `e${String(e.id)}`, estado: "guardada" }) as Especie)));
  useEffect(cargar, []);

  if (!filas) return <p className="text-gray-500">Cargando…</p>;
  const especie = filas.find((e) => e.id === elegida);

  const guardar = async (f: Especie) => {
    setAviso(null);
    try {
      const body = { nombre: f.nombre, unidades: !!f.unidades, activa: !!f.activa, orden: f.orden ?? 0 };
      const r = f.id ? await api<Especie>(`/admin/especies/${f.id}`, { method: "PATCH", body }) : await api<Especie>("/admin/especies", { method: "POST", body });
      grilla.current?.actualizar(f.uuid, { id: r.id, estado: "guardada", error: null });
      if (!f.id) cargar();
    } catch (e) {
      grilla.current?.actualizar(f.uuid, { estado: "error", error: errorDe(e) });
      setAviso(errorDe(e));
    }
  };

  const agregarValor = async () => {
    try {
      await api("/admin/denominaciones", { method: "POST", body: { especie_id: elegida, valor: Number(nuevoValor) } });
      setNuevoValor("");
      cargar();
    } catch (e) {
      setAviso(errorDe(e));
    }
  };
  const cambiarValor = async (id: number, activa: boolean) => {
    await api(`/admin/denominaciones/${id}`, { method: "PATCH", body: { activa } });
    cargar();
  };

  const columnas: ColumnDefinition[] = [
    { title: "Especie", field: "nombre", editor: "input", minWidth: 240, widthGrow: 2 },
    { title: "Se lleva en unidades", field: "unidades", editor: "tickCross", formatter: "tickCross", hozAlign: "center", width: 150 },
    { title: "Activa", field: "activa", editor: "tickCross", formatter: "tickCross", hozAlign: "center", width: 90 },
    { title: "Orden", field: "orden", editor: "number", hozAlign: "right", width: 90 },
    {
      title: "Valores", field: "valores", width: 220, editable: false,
      formatter: (c) => ((c.getRow().getData() as Especie).denominaciones ?? []).map((d) => `$${Number(d.valor).toFixed(2)}`).join(" · "),
      cellClick: (_e, c) => setElegida((c.getRow().getData() as Especie).id),
    },
  ];

  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {aviso && <p className="text-sm text-error-600">{aviso}</p>}
        <div className="min-h-0 flex-1">
          <GrillaEditable<Especie> key={filas.length} columnas={columnas} filas={filas} puedeEditar apiRef={grilla}
            filaNueva={() => ({ id: null, nombre: null, unidades: false, activa: true, orden: null, denominaciones: [] })}
            onCambio={(f) => (f.nombre ? void guardar(f) : grilla.current?.actualizar(f.uuid, { estado: "borrador" }))} />
        </div>
        <p className="text-xs text-gray-400">Haga clic en la columna «Valores» para ver y agregar los valores de una especie. Una especie usada no se borra: se desactiva.</p>
      </div>
      <aside className={cn(tarjetaCls, "w-80 shrink-0 space-y-2 self-start")}>
        {!especie && <p className="text-sm text-gray-500">Elija una especie para ver sus valores.</p>}
        {especie && (
          <>
            <h3 className="font-semibold">{especie.nombre}</h3>
            {especie.denominaciones.map((d) => (
              <label key={d.id} className={cn("flex items-center justify-between text-sm", !d.activa && "text-gray-400")}>
                <span>${Number(d.valor).toFixed(2)} {d.descripcion ?? ""}</span>
                <span className="flex items-center gap-1 text-xs"><input type="checkbox" checked={d.activa} onChange={(e) => void cambiarValor(d.id, e.target.checked)} /> activo</span>
              </label>
            ))}
            <div className="flex gap-2 pt-2">
              <input className="h-9 w-28 rounded-lg border border-gray-300 px-2 text-sm dark:border-gray-700 dark:bg-gray-900" placeholder="Valor $" inputMode="decimal"
                value={nuevoValor} onChange={(e) => setNuevoValor(e.target.value)} />
              <Button size="sm" disabled={!nuevoValor} onClick={() => void agregarValor()}>Agregar valor</Button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

interface ConfigFila extends FilaBase { especie_id: number; especie: string; activa: boolean; orden: number | null; titulo_libro: string | null; titulo_reporte: string | null; titulo_realizaciones: string | null; nulas_en_realizaciones: boolean }

function PorDistrito() {
  const catalogos = useCatalogos();
  const [distrito, setDistrito] = useState<number>(0);
  const [filas, setFilas] = useState<ConfigFila[] | null>(null);
  const grilla = useRef<GrillaApi<ConfigFila> | null>(null);
  const d = distrito || catalogos?.distritos[0]?.id || 0;

  useEffect(() => {
    if (d) void api<Omit<ConfigFila, "uuid" | "estado">[]>(`/admin/distritos/${d}/configuracion`).then((r) =>
      setFilas(r.map((x) => ({ ...x, uuid: `c${String(x.especie_id)}`, estado: "guardada" }) as ConfigFila)));
  }, [d]);

  if (!catalogos || !filas) return <p className="text-gray-500">Cargando…</p>;
  const guardar = async (f: ConfigFila) => {
    try {
      await api(`/admin/distritos/${d}/configuracion/${f.especie_id}`, { method: "PUT", body: {
        activa: !!f.activa, orden: f.orden, titulo_libro: f.titulo_libro, titulo_reporte: f.titulo_reporte,
        titulo_realizaciones: f.titulo_realizaciones, nulas_en_realizaciones: !!f.nulas_en_realizaciones,
      } });
      grilla.current?.actualizar(f.uuid, { estado: "guardada", error: null });
    } catch (e) {
      grilla.current?.actualizar(f.uuid, { estado: "error", error: errorDe(e) });
    }
  };
  const columnas: ColumnDefinition[] = [
    { title: "Especie", field: "especie", editable: false, minWidth: 200 },
    { title: "La maneja", field: "activa", editor: "tickCross", formatter: "tickCross", hozAlign: "center", width: 100 },
    { title: "Orden", field: "orden", editor: "number", hozAlign: "right", width: 80 },
    { title: "Título en el libro", field: "titulo_libro", editor: "input", minWidth: 200, widthGrow: 1 },
    { title: "Título en Control de Saldos", field: "titulo_reporte", editor: "input", minWidth: 200, widthGrow: 1 },
    { title: "Título en Realizadas", field: "titulo_realizaciones", editor: "input", minWidth: 200, widthGrow: 1 },
    { title: "Nulas en realizaciones", field: "nulas_en_realizaciones", editor: "tickCross", formatter: "tickCross", hozAlign: "center", width: 150 },
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <select className={`${selectCls} w-60`} value={d} onChange={(e) => setDistrito(Number(e.target.value))}>
        {catalogos.distritos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
      </select>
      <div className="min-h-0 flex-1">
        <GrillaEditable<ConfigFila> key={d} columnas={columnas} filas={filas} puedeEditar sinFilaNueva apiRef={grilla} filaNueva={() => ({})}
          onCambio={(f) => void guardar(f)} />
      </div>
      <p className="text-xs text-gray-400">«Nulas en realizaciones»: el libro de ese distrito suma las nulas al total de realizaciones del mes.</p>
    </div>
  );
}

interface TarifaFila extends FilaBase {
  denominacion_id: number; especie: string; valor: number; activa: boolean; vigente_desde: string | null;
  precio_costo: number | null; precio_venta: number | null; descripcion: string | null; orden: number | null;
  historial: { vigente_desde: string; precio_costo: number; precio_venta: number | null }[];
}

function Tarifas() {
  const catalogos = useCatalogos();
  const [distrito, setDistrito] = useState<number>(0);
  const [datos, setDatos] = useState<{ cerrado_hasta: string | null; filas: TarifaFila[] } | null>(null);
  const [desde, setDesde] = useState("");
  const [recalcular, setRecalcular] = useState(true);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const grilla = useRef<GrillaApi<TarifaFila> | null>(null);
  const d = distrito || catalogos?.distritos[0]?.id || 0;

  useEffect(() => {
    if (!d) return;
    void api<{ cerrado_hasta: string | null; filas: Omit<TarifaFila, "uuid" | "estado">[] }>(`/admin/distritos/${d}/tarifas`).then((r) => {
      setDatos({ ...r, filas: r.filas.map((x) => ({ ...x, uuid: `t${String(x.denominacion_id)}`, estado: "guardada" }) as TarifaFila) });
      // por defecto la vigencia empieza el día siguiente al último mes cerrado, o hoy
      const siguiente = r.cerrado_hasta ? new Date(new Date(r.cerrado_hasta + "T12:00:00").getTime() + 86400000).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
      setDesde((actual) => actual || siguiente);
    });
  }, [d]);

  if (!catalogos || !datos) return <p className="text-gray-500">Cargando…</p>;
  const guardar = async (f: TarifaFila) => {
    setAviso(null);
    if (f.precio_costo == null) {
      grilla.current?.actualizar(f.uuid, { estado: "borrador" });
      return;
    }
    try {
      const r = await api<{ recalculados: number }>(`/admin/distritos/${d}/tarifas/${f.denominacion_id}`, { method: "POST", body: {
        vigente_desde: desde, precio_costo: f.precio_costo, precio_venta: f.precio_venta, descripcion: f.descripcion, orden: f.orden, recalcular,
      } });
      grilla.current?.actualizar(f.uuid, { estado: "guardada", error: null, vigente_desde: desde });
      setAviso({ ok: true, texto: `Tarifa guardada desde ${desde.split("-").reverse().join("/")}${r.recalculados ? `; se recalcularon ${r.recalculados} registro(s) de meses abiertos` : ""}.` });
    } catch (e) {
      grilla.current?.actualizar(f.uuid, { estado: "error", error: errorDe(e) });
      setAviso({ ok: false, texto: errorDe(e) });
    }
  };
  const numero = (v: unknown) => (v === "" || v == null ? null : Number(v));
  const columnas: ColumnDefinition[] = [
    { title: "Especie", field: "especie", editable: false, minWidth: 200 },
    { title: "Valor", field: "valor", editable: false, hozAlign: "right", width: 80, formatter: (c) => `$${Number(c.getValue()).toFixed(2)}` },
    { title: "P. de costo", field: "precio_costo", editor: "number", hozAlign: "right", width: 110, mutatorEdit: numero },
    { title: "P. de venta", field: "precio_venta", editor: "number", hozAlign: "right", width: 110, mutatorEdit: numero, formatter: (c) => (c.getValue() == null ? '<span class="tenue">no se vende</span>' : String(c.getValue())) },
    { title: "Rótulo en reportes", field: "descripcion", editor: "input", minWidth: 200, widthGrow: 1 },
    { title: "Orden", field: "orden", editor: "number", hozAlign: "right", width: 80 },
    {
      title: "Vigente desde", field: "vigente_desde", editable: false, width: 120,
      formatter: (c) => ((c.getValue() as string | null) ?? "").split("-").reverse().join("/"),
      tooltip: (_e, c) => (c.getRow().getData() as TarifaFila).historial.map((h) => `${h.vigente_desde.split("-").reverse().join("/")}: costo ${h.precio_costo}, venta ${h.precio_venta ?? "—"}`).join("\n"),
    },
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-end gap-3">
        <select className={`${selectCls} w-60`} value={d} onChange={(e) => setDistrito(Number(e.target.value))}>
          {catalogos.distritos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
        </select>
        <label className="text-xs text-gray-500">
          Los cambios rigen desde
          <input type="date" className={`${selectCls} block`} value={desde} min={datos.cerrado_hasta ?? undefined} onChange={(e) => setDesde(e.target.value)} />
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input type="checkbox" checked={recalcular} onChange={(e) => setRecalcular(e.target.checked)} />
          Recalcular lo ya registrado desde esa fecha (solo meses abiertos)
        </label>
        {datos.cerrado_hasta && <span className="pb-2 text-xs text-gray-400">Cerrado hasta {datos.cerrado_hasta.split("-").reverse().join("/")}</span>}
      </div>
      {aviso && <p className={cn("text-sm", aviso.ok ? "text-success-600" : "text-error-600")}>{aviso.texto}</p>}
      <div className="min-h-0 flex-1">
        <GrillaEditable<TarifaFila> key={d} columnas={columnas} filas={datos.filas} puedeEditar sinFilaNueva apiRef={grilla} filaNueva={() => ({})}
          onCambio={(f) => void guardar(f)} />
      </div>
      <p className="text-xs text-gray-400">
        Cambiar un precio crea una versión nueva de la tarifa desde la fecha indicada; los meses cerrados nunca cambian. Pase el cursor sobre «Vigente desde» para ver el historial.
      </p>
    </div>
  );
}
