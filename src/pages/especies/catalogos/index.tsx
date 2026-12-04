import { PageMeta } from "@/components/shared/page-meta";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/utils";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import type { ColumnDefinition } from "tabulator-tables";
import GrillaEditable, { type FilaBase, type GrillaApi } from "../comun/grilla-editable";
import { selectCls, tarjetaCls, useCatalogos, useAviso } from "../comun/utiles";
import { Ayuda, type TextoAyuda } from "../comun/ayuda";
import { Confirmar } from "../comun/confirmar";

const PESTANAS = [
  { id: "especies", nombre: "1. Especies y valores" },
  { id: "distritos", nombre: "2. Especies por distrito" },
  { id: "tarifas", nombre: "3. Tarifas (costo y venta)" },
];

const errorDe = (e: unknown) => (e instanceof ApiError ? Object.values(e.errores)[0]?.[0] ?? e.message : "Sin conexión con el servidor.");

// Catálogos (solo administrador). Cada cambio se guarda al salir de la celda y queda en la bitácora.
export default function CatalogosPage() {
  const [params, setParams] = useSearchParams();
  const pestana = params.get("p") ?? "especies";
  return (
    <div className="flex h-[calc(100vh-7.5rem)] flex-col gap-3">
      <PageMeta title="Catálogos y tarifas · Control de Especies" description="Especies, valores, configuración por distrito y tarifas" />
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-semibold text-gray-800 dark:text-white/90">Catálogos y tarifas</h1>
        <AyudaPestana pestana={pestana} />
      </div>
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

// Explicación de cada pestaña y de cada columna (botón «¿Cómo funciona?»)
const AYUDA: Record<string, TextoAyuda> = {
  especies: {
    titulo: "Especies y valores",
    intro: "El catálogo general, igual para todos los distritos: qué especies existen y de qué valores ($) se compran.",
    puntos: [
      ["Especie", "Nombre de la especie municipal. Para agregar una, escriba en la fila vacía del final."],
      ["Se lleva en unidades", "Marcado si se cuenta por unidades sin valor facial (por ejemplo carnés); sin marcar si tiene valores en dólares."],
      ["Activa", "Desmarque para dejar de usarla. Una especie con movimientos no se borra: se desactiva."],
      ["Borrar", "Solo aparece en especies que no se han usado en nada (sin compras, movimientos ni filas en la Hoja de cuadre). Borra la especie con sus valores, tarifas y configuración por distrito."],
      ["⠿ (arrastrar)", "Arrastre la fila para cambiar la posición de la especie en las listas del sistema. Se guarda al soltarla."],
      ["Valores", "Haga clic para ver sus valores a la derecha y agregar uno nuevo (por ejemplo $1.14). Un valor nuevo aparece luego en «Tarifas» de cada distrito para ponerle precio."],
    ],
  },
  distritos: {
    titulo: "Especies por distrito",
    intro: "Qué especies maneja cada distrito y cómo se titulan en sus libros y reportes.",
    puntos: [
      ["La maneja", "Marque las especies que el distrito usa: solo esas salen como pestañas en la Hoja de cuadre y en sus reportes."],
      ["⠿ (arrastrar)", "Arrastre la fila para cambiar la posición de la especie en las pestañas de la Hoja de cuadre y en los reportes del distrito. Las que maneja salen arriba."],
      ["Título en el libro", "Nombre de la hoja en el libro Excel del distrito (para la Marcha en paralelo)."],
      ["Título en Control de Saldos", "Encabezado de la especie en el reporte de Control de Saldos."],
      ["Título en Realizadas", "Encabezado en el reporte de Realizadas, si es distinto al de Control de Saldos."],
      ["Nulas en realizaciones", "Marcado si el libro del distrito suma las nulas al total de realizadas del mes."],
    ],
  },
  tarifas: {
    titulo: "Tarifas (costo y venta)",
    intro: "Precio de cada valor en el distrito elegido. Aquí salen todos los valores creados en «Especies y valores»; uno sin precio todavía tiene la celda de costo vacía.",
    puntos: [
      ["⠿ (arrastrar)", "Arrastre la fila para cambiar su posición dentro de su especie en los reportes. Solo se mueve dentro de la misma especie y no crea una versión nueva de la tarifa."],
      ["P. de costo", "Lo que cuesta cada especie al comprarla al Ministerio de Hacienda. Es obligatorio para poder usar el valor."],
      ["P. de venta", "Lo que paga el contribuyente. Vacío = «no se vende» (especies de control interno)."],
      ["Rótulo en reportes", "Texto que sale en los reportes, por ejemplo «DE 30 COLONES $3.43». Vacío = «DE $valor»."],
      ["Siempre en reportes", "Marcado: la fila sale en los reportes aunque ese mes no tenga movimientos. Sin marcar: solo sale cuando tiene datos."],
      ["Vigente desde", "Fecha desde la que rige el precio. Pase el cursor encima para ver el historial. Si la última versión se guardó con una fecha equivocada (p. ej. hoy y debía ser el 1 de noviembre), haga doble clic en la fecha y corríjala: no cambia los precios ni crea otra versión."],
      ["Los cambios rigen desde", "Cambiar un precio o rótulo crea una versión nueva desde esa fecha; los meses cerrados nunca cambian."],
      ["Recalcular", "Marcado: lo ya registrado desde esa fecha en meses abiertos se recalcula con el precio nuevo."],
    ],
  },
};

function AyudaPestana({ pestana }: { pestana: string }) {
  const a = AYUDA[pestana];
  return a ? <Ayuda ayuda={a} /> : null;
}

interface Especie extends FilaBase { id: number | null; nombre: string | null; unidades: boolean; activa: boolean; orden: number | null; denominaciones: Valor[]; usada?: boolean }
interface Valor { id: number; valor: string; descripcion: string | null; activa: boolean; usada?: boolean }

function Especies() {
  const [filas, setFilas] = useState<Especie[] | null>(null);
  const [elegida, setElegida] = useState<number | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [nuevoValor, setNuevoValor] = useState("");
  const [editando, setEditando] = useState<{ id: number; valor: string } | null>(null);
  const [borrando, setBorrando] = useState<number | null>(null);
  const [borrandoEspecie, setBorrandoEspecie] = useState<Especie | null>(null);
  const grilla = useRef<GrillaApi<Especie> | null>(null);

  const cargar = () => void api<Omit<Especie, "uuid" | "estado">[]>("/admin/especies").then((r) => {
    const nuevas = r.map((e) => ({ ...e, uuid: `e${String(e.id)}`, estado: "guardada" }) as Especie);
    setFilas(nuevas);
    // la celda «Valores» de la grilla se actualiza sin volver a montarla
    for (const e of nuevas) grilla.current?.actualizar(e.uuid, { denominaciones: e.denominaciones });
  });
  useEffect(cargar, []);

  if (!filas) return <p className="text-gray-500">Cargando…</p>;
  const especie = filas.find((e) => e.id === elegida);

  const guardar = async (f: Especie) => {
    setAviso(null);
    try {
      const body = { nombre: f.nombre, unidades: !!f.unidades, activa: !!f.activa, ...(f.id ? {} : { orden: f.orden ?? 0 }) };
      const r = f.id ? await api<Especie>(`/admin/especies/${f.id}`, { method: "PATCH", body }) : await api<Especie>("/admin/especies", { method: "POST", body });
      grilla.current?.actualizar(f.uuid, { id: r.id, estado: "guardada", error: null });
      if (!f.id) cargar();
    } catch (e) {
      grilla.current?.actualizar(f.uuid, { estado: "error", error: errorDe(e) });
      setAviso(errorDe(e));
    }
  };

  // el panel de valores: agregar (Enter o botón), activar/desactivar, cambiar y borrar los que aún no se usan
  const accionValor = async (accion: () => Promise<unknown>) => {
    setAviso(null);
    try {
      await accion();
      cargar();
      return true;
    } catch (e) {
      setAviso(errorDe(e));
      return false;
    }
  };
  const valorValido = (v: string) => v.trim() !== "" && !Number.isNaN(Number(v)) && Number(v) >= 0;
  const agregarValor = async () => {
    if (!valorValido(nuevoValor)) return setAviso("Escriba un valor en dólares, por ejemplo 0.25");
    if (await accionValor(() => api("/admin/denominaciones", { method: "POST", body: { especie_id: elegida, valor: Number(nuevoValor) } }))) setNuevoValor("");
  };
  const cambiarValor = (id: number, activa: boolean) => void accionValor(() => api(`/admin/denominaciones/${id}`, { method: "PATCH", body: { activa } }));
  const guardarEdicion = async () => {
    if (!editando) return;
    if (!valorValido(editando.valor)) return setAviso("Escriba un valor en dólares, por ejemplo 0.25");
    if (await accionValor(() => api(`/admin/denominaciones/${editando.id}`, { method: "PATCH", body: { valor: Number(editando.valor) } }))) setEditando(null);
  };
  const borrarValor = async (id: number) => {
    await accionValor(() => api(`/admin/denominaciones/${id}`, { method: "DELETE" }));
    setBorrando(null);
  };

  // borra una especie que no se ha usado en nada (sin compras ni movimientos); con ella sus valores y tarifas
  const borrarEspecie = async (f: Especie) => {
    setBorrandoEspecie(null);
    setAviso(null);
    try {
      await api(`/admin/especies/${String(f.id)}`, { method: "DELETE" });
      if (elegida === f.id) setElegida(null);
      cargar();
    } catch (e) {
      setAviso(errorDe(e));
    }
  };

  // orden general: se guarda la posición de todas las especies ya creadas
  const mover = async (orden: Especie[]) => {
    setAviso(null);
    const ids = orden.filter((e) => e.id).map((e) => e.id as number);
    try {
      await api("/admin/especies-orden", { method: "PUT", body: { ids } });
      orden.forEach((e, i) => grilla.current?.actualizar(e.uuid, { orden: i + 1 }));
    } catch (e) {
      setAviso(errorDe(e));
    }
  };

  const columnas: ColumnDefinition[] = [
    { title: "Especie", field: "nombre", editor: "input", minWidth: 240, widthGrow: 2 },
    { title: "Se lleva en unidades", field: "unidades", editor: "tickCross", formatter: "tickCross", hozAlign: "center", width: 150 },
    { title: "Activa", field: "activa", editor: "tickCross", formatter: "tickCross", hozAlign: "center", width: 90 },
    {
      title: "Valores", field: "denominaciones", width: 220, editable: false,
      formatter: (c) => ((c.getRow().getData() as Especie).denominaciones ?? []).map((d) => `$${Number(d.valor).toFixed(2)}`).join(" · "),
      cellClick: (_e, c) => setElegida((c.getRow().getData() as Especie).id),
    },
    {
      title: "", field: "usada", width: 80, editable: false, headerSort: false, hozAlign: "center",
      formatter: (c) => {
        const f = c.getRow().getData() as Especie;
        return f.id && f.usada === false ? '<span class="text-red-600 hover:underline cursor-pointer">Borrar</span>' : "";
      },
      cellClick: (_e, c) => {
        const f = c.getRow().getData() as Especie;
        if (f.id && f.usada === false) setBorrandoEspecie(f);
      },
    },
  ];

  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {aviso && <p className="text-sm text-error-600">{aviso}</p>}
        <Confirmar abierto={!!borrandoEspecie} titulo="Borrar especie" alCancelar={() => setBorrandoEspecie(null)}
          alConfirmar={() => borrandoEspecie && borrarEspecie(borrandoEspecie)}>
          ¿Borrar la especie <b>{borrandoEspecie?.nombre}</b>? También se borran sus valores, sus tarifas y su configuración en los distritos. No se puede deshacer.
        </Confirmar>
        <div className="min-h-0 flex-1">
          <GrillaEditable<Especie> key={filas.filter((f) => f.id).length} columnas={columnas} filas={filas} puedeEditar apiRef={grilla}
            filaNueva={() => ({ id: null, nombre: null, unidades: false, activa: true, orden: null, denominaciones: [] })}
            onCambio={(f) => (f.nombre ? void guardar(f) : grilla.current?.actualizar(f.uuid, { estado: "borrador" }))}
            onMover={(orden) => void mover(orden)} />
        </div>
        <p className="text-xs text-gray-400">Arrastre ⠿ para cambiar el orden. Haga clic en la columna «Valores» para ver y agregar los valores de una especie. «Borrar» aparece solo en especies que no se han usado en nada; una especie usada no se borra: se desactiva.</p>
      </div>
      <aside className={cn(tarjetaCls, "w-80 shrink-0 space-y-2 self-start")}>
        {!especie && <p className="text-sm text-gray-500">Elija una especie para ver sus valores.</p>}
        {especie && (
          <>
            <h3 className="font-semibold">{especie.nombre}</h3>
            {especie.denominaciones.map((d) => (
              <div key={d.id} className={cn("flex items-center gap-2 text-sm", !d.activa && "text-gray-400")}>
                {editando?.id === d.id ? (
                  <input autoFocus className="h-8 w-24 rounded-lg border border-brand-300 px-2 text-sm" inputMode="decimal" value={editando.valor}
                    onChange={(e) => setEditando({ id: d.id, valor: e.target.value })}
                    onKeyDown={(e) => { if (e.key === "Enter") void guardarEdicion(); if (e.key === "Escape") setEditando(null); }} />
                ) : (
                  <span className="min-w-0 flex-1">${Number(d.valor).toFixed(2)} {d.descripcion ?? ""}</span>
                )}
                {editando?.id === d.id ? (
                  <span className="ms-auto flex items-center gap-1 text-xs">
                    <button type="button" className="rounded bg-brand-500 px-2 py-0.5 text-white" onClick={() => void guardarEdicion()}>Guardar</button>
                    <button type="button" className="rounded bg-gray-100 px-2 py-0.5" onClick={() => setEditando(null)}>Cancelar</button>
                  </span>
                ) : (
                  <span className="ms-auto flex items-center gap-2 text-xs">
                    <label className="flex items-center gap-1"><input type="checkbox" checked={d.activa} onChange={(e) => cambiarValor(d.id, e.target.checked)} /> activo</label>
                    {!d.usada && (
                      <>
                        <button type="button" title="Cambiar el valor" className="text-blue-600 hover:underline" onClick={() => { setBorrando(null); setEditando({ id: d.id, valor: String(Number(d.valor)) }); }}>Editar</button>
                        <button type="button" title="Borrar el valor" className="text-red-600 hover:underline" onClick={() => { setEditando(null); setBorrando(d.id); }}>Borrar</button>
                      </>
                    )}
                  </span>
                )}
              </div>
            ))}
            <form className="flex gap-2 pt-2" onSubmit={(e) => { e.preventDefault(); void agregarValor(); }}>
              <input className="h-9 w-28 rounded-lg border border-gray-300 px-2 text-sm dark:border-gray-700 dark:bg-gray-900" placeholder="Valor $" inputMode="decimal"
                value={nuevoValor} onChange={(e) => setNuevoValor(e.target.value)} />
              <Button size="sm" type="submit" disabled={!nuevoValor}>Agregar valor</Button>
            </form>
            <p className="text-xs text-gray-400">Enter agrega el valor. Un valor con especies compradas no se cambia ni se borra: se desactiva.</p>
          </>
        )}
        <Confirmar abierto={borrando != null} titulo="Borrar valor" alCancelar={() => setBorrando(null)} alConfirmar={() => borrando != null && borrarValor(borrando)}>
          ¿Borrar el valor <b>${Number(especie?.denominaciones.find((x) => x.id === borrando)?.valor ?? 0).toFixed(2)}</b> de {especie?.nombre}? También se borran sus tarifas en todos los distritos. No se puede deshacer.
        </Confirmar>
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
  const [avisoOrden, setAvisoOrden] = useAviso();
  const d = distrito || catalogos?.distritos[0]?.id || 0;

  useEffect(() => {
    if (d) void api<Omit<ConfigFila, "uuid" | "estado">[]>(`/admin/distritos/${d}/configuracion`).then((r) =>
      setFilas(r.map((x) => ({ ...x, uuid: `c${String(x.especie_id)}`, estado: "guardada" }) as ConfigFila)));
  }, [d]);

  if (!catalogos || !filas) return <p className="text-gray-500">Cargando…</p>;
  const guardar = async (f: ConfigFila) => {
    try {
      await api(`/admin/distritos/${d}/configuracion/${f.especie_id}`, { method: "PUT", body: {
        activa: !!f.activa, titulo_libro: f.titulo_libro, titulo_reporte: f.titulo_reporte,
        titulo_realizaciones: f.titulo_realizaciones, nulas_en_realizaciones: !!f.nulas_en_realizaciones,
      } });
      grilla.current?.actualizar(f.uuid, { estado: "guardada", error: null });
    } catch (e) {
      grilla.current?.actualizar(f.uuid, { estado: "error", error: errorDe(e) });
    }
  };
  // posición de las especies en las pestañas de la Hoja de cuadre y en los reportes del distrito
  const mover = async (orden: ConfigFila[]) => {
    try {
      await api(`/admin/distritos/${d}/configuracion-orden`, { method: "PUT", body: { ids: orden.map((f) => f.especie_id) } });
      setAvisoOrden({ ok: true, texto: "Orden guardado." });
    } catch (e) {
      setAvisoOrden({ ok: false, texto: errorDe(e) });
    }
  };
  const columnas: ColumnDefinition[] = [
    { title: "Especie", field: "especie", editable: false, minWidth: 200 },
    { title: "La maneja", field: "activa", editor: "tickCross", formatter: "tickCross", hozAlign: "center", width: 100 },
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
      {avisoOrden && <p className={cn("text-sm", avisoOrden.ok ? "text-success-600" : "text-error-600")}>{avisoOrden.texto}</p>}
      <div className="min-h-0 flex-1">
        <GrillaEditable<ConfigFila> key={d} onMover={(orden) => void mover(orden)} columnas={columnas} filas={filas} puedeEditar sinFilaNueva apiRef={grilla} filaNueva={() => ({})}
          onCambio={(f) => void guardar(f)} />
      </div>
      <p className="text-xs text-gray-400">Arrastre ⠿ para ordenar las pestañas de la Hoja de cuadre y los reportes del distrito (arriba las que maneja). «Nulas en realizaciones»: el libro de ese distrito suma las nulas al total de realizaciones del mes.</p>
    </div>
  );
}

interface TarifaFila extends FilaBase {
  denominacion_id: number; especie: string; valor: number; activa: boolean; vigente_desde: string | null;
  especie_id: number; precio_costo: number | null; precio_venta: number | null; descripcion: string | null; orden: number | null; en_reporte: boolean;
  historial: { vigente_desde: string; precio_costo: number; precio_venta: number | null }[];
}

function Tarifas() {
  const catalogos = useCatalogos();
  const [distrito, setDistrito] = useState<number>(0);
  const [datos, setDatos] = useState<{ cerrado_hasta: string | null; filas: TarifaFila[] } | null>(null);
  const [desde, setDesde] = useState("");
  const [recalcular, setRecalcular] = useState(true);
  const [aviso, setAviso] = useAviso();
  const grilla = useRef<GrillaApi<TarifaFila> | null>(null);
  // último orden válido de la grilla (uuid de cada fila), para devolver un arrastre a otra especie
  const ordenValido = useRef<string[]>([]);
  const d = distrito || catalogos?.distritos[0]?.id || 0;

  useEffect(() => {
    if (!d) return;
    void api<{ cerrado_hasta: string | null; filas: Omit<TarifaFila, "uuid" | "estado">[] }>(`/admin/distritos/${d}/tarifas`).then((r) => {
      const filas = r.filas.map((x) => ({ ...x, uuid: `t${String(x.denominacion_id)}`, estado: "guardada" }) as TarifaFila);
      ordenValido.current = filas.map((f) => f.uuid);
      setDatos({ ...r, filas });
      // por defecto la vigencia empieza el día siguiente al último mes cerrado, o hoy
      const siguiente = r.cerrado_hasta ? new Date(new Date(r.cerrado_hasta + "T12:00:00").getTime() + 86400000).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
      setDesde((actual) => actual || siguiente);
    });
  }, [d]);

  if (!catalogos || !datos) return <p className="text-gray-500">Cargando…</p>;

  // posición 1..n de los valores de una especie según como quedaron en la grilla; no crea versiones de tarifa
  const guardarOrden = async (especieId: number) => {
    setAviso(null);
    const filas = (grilla.current?.filas() ?? []).filter((f) => f.especie_id === especieId);
    filas.forEach((f, i) => grilla.current?.actualizar(f.uuid, { orden: i + 1 }));
    const conTarifa = filas.map((f, i) => ({ f, orden: i + 1 })).filter(({ f }) => f.vigente_desde);
    if (!conTarifa.length) return;
    try {
      await api(`/admin/distritos/${d}/tarifas-orden`, { method: "PUT", body: {
        filas: conTarifa.map(({ f, orden }) => ({ denominacion_id: f.denominacion_id, orden, en_reporte: !!f.en_reporte })),
      } });
      for (const { f } of conTarifa) grilla.current?.actualizar(f.uuid, { estado: "guardada", error: null });
      setAviso({ ok: true, texto: `Orden de «${filas[0]?.especie ?? ""}» guardado.` });
    } catch (e) {
      setAviso({ ok: false, texto: errorDe(e) });
    }
  };

  // solo se puede mover dentro de la misma especie: si quedó entre otra especie se devuelve a su lugar
  const mover = (filas: TarifaFila[], movida: TarifaFila) => {
    const vistas = new Set<number>();
    const valido = filas.every((f, i) => {
      if (i > 0 && filas[i - 1].especie_id === f.especie_id) return true;
      if (vistas.has(f.especie_id)) return false;
      vistas.add(f.especie_id);
      return true;
    });
    if (!valido) {
      const pos = new Map(ordenValido.current.map((u, i) => [u, i]));
      grilla.current?.reemplazar([...filas].sort((a, b) => (pos.get(a.uuid) ?? 0) - (pos.get(b.uuid) ?? 0)));
      setAviso({ ok: false, texto: "Solo se puede mover dentro de la misma especie." });
      return;
    }
    ordenValido.current = filas.map((f) => f.uuid);
    void guardarOrden(movida.especie_id);
  };

  const guardar = async (f: TarifaFila) => {
    setAviso(null);
    if (f.precio_costo == null) {
      grilla.current?.actualizar(f.uuid, { estado: "borrador" });
      return;
    }
    try {
      const r = await api<{ recalculados: number }>(`/admin/distritos/${d}/tarifas/${f.denominacion_id}`, { method: "POST", body: {
        vigente_desde: desde, precio_costo: f.precio_costo, precio_venta: f.precio_venta, descripcion: f.descripcion, recalcular,
      } });
      grilla.current?.actualizar(f.uuid, { estado: "guardada", error: null, vigente_desde: desde });
      setAviso({ ok: true, texto: `Tarifa guardada desde ${desde.split("-").reverse().join("/")}${r.recalculados ? `; se recalcularon ${r.recalculados} registro(s) de meses abiertos` : ""}.` });
    } catch (e) {
      grilla.current?.actualizar(f.uuid, { estado: "error", error: errorDe(e) });
      setAviso({ ok: false, texto: errorDe(e) });
    }
  };
  // cambia la fecha desde la que rige la versión más reciente (sin crear otra versión ni cambiar precios)
  const moverVigencia = async (f: TarifaFila, anterior: string) => {
    setAviso(null);
    const nueva = f.vigente_desde as string;
    const fecha = (x: string) => x.split("-").reverse().join("/");
    try {
      const r = await api<{ recalculados: number; reemplazadas: number }>(`/admin/distritos/${d}/tarifas/${f.denominacion_id}/vigencia`, { method: "PATCH", body: {
        desde: anterior, nueva, recalcular,
      } });
      // las versiones que quedaron entre la fecha nueva y la anterior fueron reemplazadas por esta
      const historial = f.historial
        .filter((h) => h.vigente_desde === anterior || h.vigente_desde < nueva)
        .map((h) => (h.vigente_desde === anterior ? { ...h, vigente_desde: nueva } : h));
      grilla.current?.actualizar(f.uuid, { estado: "guardada", error: null, historial });
      setAviso({ ok: true, texto: `«${f.especie} $${Number(f.valor).toFixed(2)}» ahora rige desde ${fecha(nueva)}${r.reemplazadas ? ` y reemplaza ${r.reemplazadas} versión(es) anterior(es)` : ""}${r.recalculados ? `; se recalcularon ${r.recalculados} registro(s)` : ""}.` });
    } catch (e) {
      grilla.current?.actualizar(f.uuid, { estado: "guardada", error: null, vigente_desde: anterior });
      setAviso({ ok: false, texto: errorDe(e) });
    }
  };
  // solo se cambia la fecha de la versión más reciente (la primera del historial)
  const fechaEditable = (f: TarifaFila) => !!f.vigente_desde && f.historial[0]?.vigente_desde === f.vigente_desde;

  const numero = (v: unknown) => (v === "" || v == null ? null : Number(v));
  const columnas: ColumnDefinition[] = [
    { title: "Especie", field: "especie", editable: false, minWidth: 200 },
    { title: "Valor", field: "valor", editable: false, hozAlign: "right", width: 80, formatter: (c) => `$${Number(c.getValue()).toFixed(2)}` },
    { title: "P. de costo", field: "precio_costo", editor: "number", hozAlign: "right", width: 110, mutatorEdit: numero },
    { title: "P. de venta", field: "precio_venta", editor: "number", hozAlign: "right", width: 110, mutatorEdit: numero, formatter: (c) => (c.getValue() == null ? '<span class="tenue">no se vende</span>' : String(c.getValue())) },
    { title: "Rótulo en reportes", field: "descripcion", editor: "input", minWidth: 200, widthGrow: 1 },
    { title: "Siempre en reportes", field: "en_reporte", editor: "tickCross", formatter: "tickCross", hozAlign: "center", width: 150,
      editable: (c) => !!(c.getRow().getData() as TarifaFila).vigente_desde },
    {
      title: "Vigente desde", field: "vigente_desde", width: 130, editor: "date",
      editable: (c) => fechaEditable(c.getRow().getData() as TarifaFila),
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
      {/* el renglón del aviso siempre ocupa su lugar: así la tabla no cambia de alto al guardar */}
      <p className={cn("min-h-5 text-sm", aviso?.ok ? "text-success-600" : "text-error-600")}>{aviso?.texto}</p>
      <div className="min-h-0 flex-1">
        <GrillaEditable<TarifaFila> key={d} columnas={columnas} filas={datos.filas} puedeEditar sinFilaNueva apiRef={grilla} filaNueva={() => ({})}
          onCambio={(f, campo, anterior) => void (campo === "en_reporte" ? guardarOrden(f.especie_id)
            : campo === "vigente_desde" ? moverVigencia(f, anterior as string) : guardar(f))} onMover={mover} />
      </div>
      <p className="text-xs text-gray-400">
        Arrastre ⠿ para ordenar los valores dentro de su especie. Cambiar un precio crea una versión nueva de la tarifa desde la fecha indicada; los meses cerrados nunca cambian. Pase el cursor sobre «Vigente desde» para ver el historial; doble clic en ella corrige desde cuándo rige la versión más reciente.
      </p>
    </div>
  );
}
