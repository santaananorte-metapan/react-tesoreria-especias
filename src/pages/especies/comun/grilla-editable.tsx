import { useEffect, useRef, type RefObject } from "react";
import { TabulatorFull as Tabulator, type CellComponent, type ColumnDefinition, type RowComponent } from "tabulator-tables";
import "tabulator-tables/dist/css/tabulator_simple.min.css";
import "../hoja/hoja-grid.css";

// Grilla tipo hoja de cálculo reutilizable (Tabulator, MIT): escribir sobre una celda la edita, Enter baja,
// Tab avanza, Ctrl+C/V copia y pega bloques, Ctrl+Z deshace, Ctrl+Supr elimina filas. Siempre queda una
// fila vacía al final para seguir escribiendo, como en Excel. Cada fila editada se entrega a `onCambio`.

export interface FilaBase {
  uuid: string;
  estado: string;
  error?: string | null;
  version?: number | null;
  orden?: number | null;
  [campo: string]: unknown;
}

export interface GrillaApi<F extends FilaBase> {
  actualizar(uuid: string, cambios: Partial<F>): void;
  quitar(uuid: string): void;
  filas(): F[];
  reemplazar(filas: F[]): void;
}

interface Props<F extends FilaBase> {
  columnas: ColumnDefinition[];
  filas: F[];
  puedeEditar: boolean;
  filaNueva: () => Partial<F>;
  // `anterior`: valor que tenía la celda antes de editarla (solo al editar una celda)
  onCambio: (fila: F, campo: string | null, anterior?: unknown) => void;
  onEliminar?: (fila: F) => void;
  // completa valores al editar (p. ej. sugerir el número Del al elegir la especie)
  completar?: (fila: F, campo: string) => Partial<F> | null;
  apiRef: RefObject<GrillaApi<F> | null>;
  // sin columna de estado (grillas que se guardan con un botón, como la compra)
  local?: boolean;
  // editable, pero sin la fila vacía al final (las filas vienen dadas, p. ej. una por especie)
  sinFilaNueva?: boolean;
  alto?: string;
  // filas que se reordenan arrastrando la manija ⠿ (recibe las filas en el orden nuevo y la que se movió)
  onMover?: (filas: F[], movida: F) => void;
}

const columnaManija: ColumnDefinition = {
  title: "", field: "_mover", rowHandle: true, formatter: "handle", width: 30, minWidth: 30, hozAlign: "center",
  headerSort: false, resizable: false, editable: false, tooltip: () => "Arrastre para cambiar el orden",
};

const ESTADOS: Record<string, [string, string]> = {
  guardada: ["●", "Guardada"],
  pendiente: ["◌", "Guardando…"],
  borrador: ["○", "Borrador: incompleta, no afecta el inventario"],
  nueva: ["", "Fila nueva: escriba para agregar"],
  error: ["!", "Rechazada"],
  conflicto: ["⇄", "Conflicto: otro usuario la modificó"],
};

export const columnaEstado: ColumnDefinition = {
  title: "", field: "estado", width: 36, hozAlign: "center", editable: false,
  formatter: (c) => {
    const e = (c.getRow().getData() as FilaBase).estado;
    return `<span class="estado estado-${e}">${ESTADOS[e]?.[0] ?? ""}</span>`;
  },
  tooltip: (_e, c) => {
    const d = c.getRow().getData() as FilaBase;
    return d.error ?? ESTADOS[d.estado]?.[1] ?? "";
  },
};

const nuevaId = () => crypto.randomUUID();

export default function GrillaEditable<F extends FilaBase>(props: Props<F>) {
  const contenedor = useRef<HTMLDivElement>(null);
  const actual = useRef(props);
  actual.current = props;

  useEffect(() => {
    const raiz = contenedor.current;
    if (!raiz) return;
    // cada montaje usa su propio elemento: en desarrollo React monta dos veces y Tabulator no debe reutilizar el DOM
    const el = document.createElement("div");
    el.className = "hoja-grid h-full";
    raiz.appendChild(el);
    const { puedeEditar, local } = actual.current;
    const conNueva = puedeEditar && !actual.current.sinFilaNueva;
    const vacia = (d: F) => d.estado === "nueva";
    const nueva = () => ({ uuid: nuevaId(), estado: "nueva", error: null, version: null, ...actual.current.filaNueva() }) as F;

    // las casillas ✓/✕ cambian con un solo clic (sin abrir el editor de casilla vacía)
    const conUnClic = (c: ColumnDefinition): ColumnDefinition => {
      if (c.editor !== "tickCross") return c;
      const permitido = c.editable;
      return {
        ...c, editor: undefined, editable: false, cssClass: `${c.cssClass ?? ""} celda-casilla`.trim(),
        cellClick: (_e, cell) => {
          if (!puedeEditar) return;
          if (typeof permitido === "function" && !permitido(cell)) return;
          void cell.setValue(!cell.getValue());
        },
      };
    };

    const tabla = new Tabulator(el, {
      data: [...actual.current.filas.map((f) => ({ ...f })), ...(conNueva ? [nueva()] : [])],
      index: "uuid",
      height: actual.current.alto ?? "100%",
      layout: "fitColumns",
      placeholder: "Sin filas",
      rowHeader: { formatter: "rownum", headerSort: false, hozAlign: "center", resizable: false, frozen: true, width: 46 },
      columnDefaults: { headerSort: false, resizable: true, editable: () => puedeEditar },
      columns: [...(actual.current.onMover ? [columnaManija] : []), ...(local ? [] : [columnaEstado]), ...actual.current.columnas.map(conUnClic)],
      movableRows: !!actual.current.onMover,
      selectableRange: 1,
      selectableRangeColumns: true,
      selectableRangeRows: true,
      selectableRangeClearCells: true,
      editTriggerEvent: "dblclick",
      clipboard: true,
      clipboardCopyStyled: false,
      clipboardCopyConfig: { rowHeaders: false, columnHeaders: false },
      clipboardCopyRowRange: "range",
      clipboardPasteParser: "range",
      clipboardPasteAction: "range",
      history: true,
      // Tab y Shift+Tab los maneja la grilla (confirma y avanza, como Excel)
      keybindings: { navNext: false, navPrev: false },
      // clic derecho sobre una fila: eliminarla (o todas las filas seleccionadas)
      rowContextMenu: (_e: MouseEvent, row: RowComponent) => {
        if (!puedeEditar || !actual.current.onEliminar) return false;
        const enRango: RowComponent[] = tabla.getRanges()[0]?.getRows() ?? [];
        const filas: RowComponent[] = (enRango.includes(row) ? enRango : [row]).filter((r) => !vacia(datos(r)));
        if (!filas.length) return false;
        return [{
          label: filas.length > 1 ? `🗑 Eliminar ${filas.length} filas` : "🗑 Eliminar fila",
          action: () => eliminarFilas(filas),
        }];
      },
      rowFormatter: (row) => {
        const d = row.getData() as F;
        row.getElement().classList.toggle("fila-error", d.estado === "error" || d.estado === "conflicto");
        row.getElement().classList.toggle("fila-sugerida", d.estado === "nueva");
      },
    });

    const datos = (r: RowComponent) => r.getData() as F;
    // marca el estado de la fila sin reconstruirla (reconstruir deja referencias a celdas viejas)
    const pintar = (row: RowComponent) => {
      const d = datos(row);
      row.getElement().classList.toggle("fila-error", d.estado === "error" || d.estado === "conflicto");
      row.getElement().classList.toggle("fila-sugerida", d.estado === "nueva");
    };
    // columnas calculadas (sin editor, con formato propio: Cantidad, Valor total…): se vuelven a dibujar cuando cambia
    // otra celda de la fila, porque Tabulator solo redibuja la celda cuyo valor cambió
    const refrescarCalculadas = (row: RowComponent) => {
      for (const c of row.getCells()) {
        const def = c.getColumn().getDefinition();
        if (!def.editor && typeof def.formatter === "function" && !def.rowHandle) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (c as any)._cell?.layoutElement?.();
        }
      }
    };
    const editando = (r?: RowComponent) => !!(r ? r.getElement() : el).querySelector(".tabulator-editing");

    // siempre una fila vacía al final
    const asegurarFinal = () => {
      if (!conNueva) return;
      const rows = tabla.getRows();
      const ultima = rows[rows.length - 1];
      if (!ultima || !vacia(datos(ultima))) void tabla.addRow(nueva());
    };

    const cambiar = (row: RowComponent, campo: string | null, anterior?: unknown) => {
      const d = datos(row);
      if (campo && actual.current.completar) {
        const extra = actual.current.completar(d, campo);
        if (extra) void row.update(extra);
      }
      const orden = d.orden ?? (row.getPosition() as number);
      void row.update({ estado: "pendiente", error: null, orden } as Partial<F>);
      pintar(row);
      refrescarCalculadas(row);
      actual.current.onCambio({ ...datos(row) }, campo, anterior);
      asegurarFinal();
    };

    tabla.on("rowMoved", (row: RowComponent) => {
      // la fila vacía para escribir queda siempre al final (después de que la grilla termina de mover)
      window.setTimeout(() => {
        const vaciaFila = tabla.getRows().find((r) => vacia(datos(r)));
        const ultima = tabla.getRows().at(-1);
        if (vaciaFila && ultima && vaciaFila !== ultima) vaciaFila.move(ultima, true);
      }, 0);
      if (vacia(datos(row))) return;
      actual.current.onMover?.((tabla.getData() as F[]).filter((f) => !vacia(f)), { ...datos(row) });
    });
    tabla.on("cellEdited", (cell: CellComponent) => cambiar(cell.getRow(), cell.getField(), cell.getOldValue()));
    tabla.on("historyUndo", (accion: string, comp: CellComponent | RowComponent) => {
      if (accion === "cellEdit") cambiar((comp as CellComponent).getRow(), (comp as CellComponent).getField());
    });
    tabla.on("historyRedo", (accion: string, comp: CellComponent | RowComponent) => {
      if (accion === "cellEdit") cambiar((comp as CellComponent).getRow(), (comp as CellComponent).getField());
    });
    tabla.on("clipboardPasted", (_t: string, _d: unknown, filas: unknown[]) => {
      for (const f of filas) {
        const row = ((f as { getComponent?: () => RowComponent }).getComponent?.() ?? f) as RowComponent;
        cambiar(row, null);
      }
    });

    const celdaActiva = (): CellComponent | null => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const interno = (tabla as any).modules?.selectRange?.getActiveCell?.();
      return interno ? interno.getComponent() : null;
    };

    // celda señalada por la marca de selección activa (se ubica por su posición en pantalla)
    const celdaMarcada = (): CellComponent | null => {
      const marca = el?.querySelector(".tabulator-range-cell-active");
      if (!marca) return null;
      const r = marca.getBoundingClientRect();
      for (const fila of tabla.getRows("visible")) {
        for (const c of fila.getCells()) {
          const b = c.getElement().getBoundingClientRect();
          if (Math.abs(b.left - r.left) < 2 && Math.abs(b.top - r.top) < 2) return c;
        }
      }
      return null;
    };

    // Tab dentro de una celda en edición: confirma y pasa a la celda siguiente (Shift+Tab, a la anterior), como en Excel
    let enEdicion: CellComponent | null = null;
    tabla.on("cellEditing", (cell: CellComponent) => {
      enEdicion = cell;
    });
    const tabEnEdicion = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return false;
      e.preventDefault();
      e.stopPropagation();
      const enCurso = editando();
      // se avanza desde la celda que marca la selección en pantalla
      const activa: CellComponent | null = celdaMarcada() ?? enEdicion;
      if (!activa) return true;
      const celdas = activa.getRow().getCells().filter((c) => c.getColumn().isVisible() && c.getColumn().getDefinition().editor);
      const i = celdas.indexOf(activa);
      const destino = celdas[i + (e.shiftKey ? -1 : 1)] ?? activa;
      if (enCurso) el?.querySelector<HTMLElement>(".tabulator-editing input, .tabulator-editing select")?.blur();
      tabla.addRange(destino, destino);
      el?.querySelector<HTMLElement>(".tabulator-tableholder")?.focus({ preventScroll: true });
      return true;
    };

    const eliminarFilas = (filas: RowComponent[]) => {
      for (const r of filas) {
        const d = { ...datos(r) };
        if (vacia(d)) continue;
        void r.delete();
        actual.current.onEliminar?.(d);
      }
      asegurarFinal();
    };

    const alTeclear = (e: KeyboardEvent) => {
      if (tabEnEdicion(e)) return;
      if (editando() || !puedeEditar) return;
      const cell = celdaActiva();
      if (!cell) return;
      if (e.key === "Delete" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        e.stopPropagation();
        const rango = tabla.getRanges()[0];
        eliminarFilas(rango ? rango.getRows() : [cell.getRow()]);
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const def = cell.getColumn().getDefinition();
        if (!def.editor || def.editor === "list" || def.editor === "date" || def.editor === "tickCross") return;
        // la tecla se cancela y se escribe en el editor: así no se pierde aunque el foco cambie
        e.preventDefault();
        e.stopPropagation();
        cell.edit(true);
        const input = el?.querySelector<HTMLInputElement>(".tabulator-editing input");
        if (input) {
          input.focus();
          input.value = e.key;
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }
    };
    el.addEventListener("keydown", alTeclear, true);

    // la fila vacía del final no se arrastra
    const alPresionar = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest(".tabulator-row-handle, [tabulator-field='_mover']") && t.closest(".fila-sugerida")) e.stopPropagation();
    };
    el.addEventListener("mousedown", alPresionar, true);

    // al pegar un bloque más largo que las filas que quedan, se agregan filas vacías antes
    const alPegar = (e: ClipboardEvent) => {
      if (!conNueva) return;
      const lineas = (e.clipboardData?.getData("text") ?? "").replace(/\r/g, "").replace(/\n$/, "").split("\n").length;
      const cell = celdaActiva();
      if (!cell) return;
      const faltan = (cell.getRow().getPosition() as number) + lineas - 1 - tabla.getRows().length;
      if (faltan > 0) void tabla.addData(Array.from({ length: faltan }, () => nueva()));
    };
    el.addEventListener("paste", alPegar, true);

    // al redibujarse por completo (cambio de tamaño, datos reemplazados) Tabulator vuelve arriba: se regresa a donde
    // estaba el usuario y se le devuelve el foco, para que guardar una fila de una lista larga no lo mande al inicio
    const holder = () => el.querySelector<HTMLElement>(".tabulator-tableholder");
    let ultimoTop = 0;
    tabla.on("scrollVertical", (top: number) => {
      ultimoTop = top;
    });
    tabla.on("renderComplete", () => {
      const h = holder();
      if (!h || ultimoTop === 0 || h.scrollTop === ultimoTop) return;
      const volver = ultimoTop;
      h.scrollTop = volver;
      window.requestAnimationFrame(() => {
        if (h.scrollTop !== volver) h.scrollTop = volver;
        if (document.activeElement === document.body) h.focus({ preventScroll: true });
      });
    });

    let iniciada = false;
    tabla.on("dataProcessed", () => {
      if (iniciada) return;
      iniciada = true;
      const rows = tabla.getRows();
      const ultima = rows[rows.length - 1];
      const primera = ultima?.getCells().find((c) => c.getColumn().getDefinition().editor);
      if (primera) {
        tabla.addRange(primera, primera);
        el.querySelector<HTMLElement>(".tabulator-tableholder")?.focus({ preventScroll: true });
      }
    });

    actual.current.apiRef.current = {
      actualizar(uuid, cambios) {
        const row = tabla.getRow(uuid);
        if (!row) return;
        void row.update(cambios);
        pintar(row);
        refrescarCalculadas(row);
      },
      quitar(uuid) {
        const row = tabla.getRow(uuid);
        if (row) void row.delete();
        asegurarFinal();
      },
      filas: () => (tabla.getData() as F[]).filter((f) => !vacia(f)),
      reemplazar(filas) {
        void tabla.replaceData([...filas, ...(conNueva ? [nueva()] : [])]);
      },
    };

    return () => {
      el.removeEventListener("keydown", alTeclear, true);
      el.removeEventListener("mousedown", alPresionar, true);
      el.removeEventListener("paste", alPegar, true);
      tabla.destroy();
      el.remove();
    };
    // la grilla se vuelve a montar (key) cuando cambia el contexto: distrito, mes…
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={contenedor} className="h-full" />;
}
