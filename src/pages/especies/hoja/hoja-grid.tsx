import { siguiente, usablesDeSerie, num, dinero, filasDesdeNulas, leerNumeros } from "@/lib/correlativos";
import type { Cuadre, Fila, Hoja, TipoFila } from "@/lib/tipos";
import { useEffect, useRef, type RefObject } from "react";
import {
  TabulatorFull as Tabulator,
  type CellComponent,
  type ColumnDefinition,
  type RowComponent,
} from "tabulator-tables";
import "tabulator-tables/dist/css/tabulator_simple.min.css";
import "./hoja-grid.css";

// Grilla tipo hoja de cálculo de la hoja de cuadre (Tabulator, licencia MIT).
// La grilla es dueña de sus datos; el componente padre se comunica por `apiRef` y por los eventos.

export interface GridApi {
  actualizar(uuid: string, cambios: Partial<Fila>): void;
  quitar(uuid: string): void;
  agregarAlFinal(filas: Partial<Fila>[]): void;
  filas(): Fila[];
}

interface Props {
  hoja: Hoja;
  cuadreRef: RefObject<Cuadre | null>;
  apiRef: RefObject<GridApi | null>;
  onCambio: (fila: Fila) => void;
  onEliminar: (fila: Fila) => void;
}

const TIPOS: Record<TipoFila, string> = { realizacion: "Realizada", nula: "Nula" };
const ESTADOS: Record<string, [string, string]> = {
  guardada: ["●", "Guardada"],
  guardando: ["◌", "Guardando…"],
  pendiente: ["◌", "Pendiente de guardar"],
  borrador: ["○", "Borrador: incompleta, no afecta el inventario"],
  sugerida: ["›", "Sugerida: Enter para confirmar o escriba otro valor"],
  error: ["!", "Rechazada"],
  conflicto: ["⇄", "Conflicto: otro usuario la modificó"],
};

const nuevaId = () => crypto.randomUUID();

function vacia(d: Fila) {
  return d.del == null && d.al == null && !d.serie && !d.nota;
}

export default function HojaGrid({ hoja, cuadreRef, apiRef, onCambio, onEliminar }: Props) {
  const contenedor = useRef<HTMLDivElement>(null);
  const eventos = useRef({ onCambio, onEliminar });
  eventos.current = { onCambio, onEliminar };

  useEffect(() => {
    const raiz = contenedor.current;
    if (!raiz) return;
    // cada montaje usa su propio elemento: en desarrollo React monta dos veces y Tabulator no debe reutilizar el DOM
    const el = document.createElement("div");
    el.className = "hoja-grid h-full";
    raiz.appendChild(el);
    const editable = () => hoja.puede_editar;
    const receptores = hoja.poseedores.filter((p) => p.tipo === "receptor");
    const nombrePoseedor = (id: number | null) => hoja.poseedores.find((p) => p.id === id)?.nombre;
    const entero = (v: unknown) => (v === "" || v == null || Number.isNaN(Number(v)) ? null : Math.trunc(Number(v)));

    const columnas: ColumnDefinition[] = [
      {
        title: "", field: "estado", width: 36, hozAlign: "center", editable: false, cssClass: "col-estado",
        formatter: (c) => {
          const d = c.getRow().getData() as Fila;
          const [icono] = ESTADOS[d.estado] ?? ["", ""];
          return `<span class="estado estado-${d.estado}">${icono}</span>`;
        },
        tooltip: (_e, c) => {
          const d = c.getRow().getData() as Fila;
          return d.error ?? ESTADOS[d.estado]?.[1] ?? "";
        },
      },
      {
        title: "Tipo", field: "tipo", width: 112, editable, editor: "list",
        editorParams: { values: TIPOS, autocomplete: true, allowEmpty: false, listOnEmpty: true },
        formatter: (c) => `<span class="tipo-${c.getValue()}">${TIPOS[c.getValue() as TipoFila] ?? ""}</span>`,
      },
      {
        title: "Serie", field: "serie", width: 74, editable, editor: "input", hozAlign: "center",
        mutatorEdit: (v) => (v == null || String(v).trim() === "" ? null : String(v).trim().toUpperCase()),
      },
      {
        title: "Del", field: "del", width: 118, editable, editor: "number", hozAlign: "right", mutatorEdit: entero,
        formatter: (c) => num(c.getValue()),
      },
      {
        title: "Al", field: "al", width: 118, editable, editor: "number", hozAlign: "right", mutatorEdit: entero,
        formatter: (c) => num(c.getValue()),
      },
      {
        // como la columna de anuladas del Excel: las nulas dentro del tramo vendido; al confirmar, el tramo se separa solo
        title: "Nulas", field: "nulas", width: 150, editor: "input",
        editable: (c) => hoja.puede_editar && (c.getRow().getData() as Fila).tipo === "realizacion",
        formatter: (c) => {
          const d = c.getRow().getData() as Fila;
          if (d.nulas) return d.nulas;
          return d.tipo === "realizacion" && d.estado === "sugerida" ? '<span class="tenue">p. ej. 33700, 33750-33751</span>' : "";
        },
        tooltip: () => "Nulas dentro de este tramo (sueltas o rangos, separadas por coma). Al confirmar, el tramo se divide en realizadas y nulas.",
      },
      {
        title: "Cantidad", field: "cantidad", width: 96, hozAlign: "right", editable: false,
        formatter: (c) => {
          const d = c.getRow().getData() as Fila;
          return d.del != null && d.al != null && d.al >= d.del ? num(d.al - d.del + 1) : "";
        },
      },
      {
        title: "Caja / receptor", field: "origen_id", width: 150, editable, editor: "list", visible: receptores.length > 0,
        editorParams: {
          values: [{ label: "(automático)", value: "" }, ...hoja.poseedores.map((p) => ({ label: p.nombre, value: String(p.id) }))],
          allowEmpty: true, listOnEmpty: true,
        },
        mutatorEdit: entero,
        formatter: (c) => {
          const d = c.getRow().getData() as Fila;
          return nombrePoseedor(d.origen_id) ?? (d.origen ? `<span class="tenue">${d.origen}</span>` : `<span class="tenue">automático</span>`);
        },
      },
      {
        title: "Fecha", field: "fecha", width: 124, editable, editor: "date",
        formatter: (c) => {
          const v = c.getValue() as string | null;
          return v ? v.split("-").reverse().join("/") : "";
        },
      },
      {
        title: hoja.especie.unidades ? "Venta" : "Venta ($)", field: "monto_venta", width: 110, hozAlign: "right",
        editable: false, formatter: (c) => dinero(c.getValue()),
      },
      { title: "Descargo", field: "monto_costo", width: 104, hozAlign: "right", editable: false, formatter: (c) => dinero(c.getValue()) },
      { title: "Nota", field: "nota", minWidth: 160, widthGrow: 1, editable, editor: "input" },
    ];

    const tabla = new Tabulator(el, {
      data: hoja.filas.map((f) => ({ ...f })),
      index: "uuid",
      height: "100%",
      layout: "fitColumns",
      placeholder: "Sin filas",
      rowHeader: { formatter: "rownum", headerSort: false, hozAlign: "center", resizable: false, frozen: true, width: 46 },
      columnDefaults: { headerSort: false, resizable: true },
      columns: columnas,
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
        if (!hoja.puede_editar) return false;
        const filas: RowComponent[] = filasDelMenu(row);
        if (!filas.length) return false;
        return [{
          label: filas.length > 1 ? `🗑 Eliminar ${filas.length} filas` : "🗑 Eliminar fila",
          action: () => eliminarFilas(filas),
        }];
      },
      rowFormatter: (row) => {
        const d = row.getData() as Fila;
        const el = row.getElement();
        el.classList.toggle("fila-sugerida", d.estado === "sugerida");
        el.classList.toggle("fila-error", d.estado === "error" || d.estado === "conflicto");
        el.classList.toggle("fila-salto", !!d.salto);
      },
    });

    // ---------- lógica de hoja ----------
    const datos = (r: RowComponent) => r.getData() as Fila;
    // marca el estado de la fila sin reconstruirla (reconstruir deja referencias a celdas viejas)
    const pintar = (row: RowComponent) => {
      const d = datos(row);
      const el = row.getElement();
      el.classList.toggle("fila-sugerida", d.estado === "sugerida");
      el.classList.toggle("fila-error", d.estado === "error" || d.estado === "conflicto");
      el.classList.toggle("fila-salto", !!d.salto);
      // la pista gris de «Nulas» solo va en la fila propuesta: se vuelve a dibujar al cambiar de estado
      // (después del evento en curso y nunca mientras se está escribiendo en esa celda)
      window.setTimeout(() => {
        const celda = row.getCell("nulas");
        if (!celda || celda.getElement().classList.contains("tabulator-editing")) return;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (celda as any)._cell?.layoutElement?.();
      }, 0);
    };
    const siguienteOrden = (r: RowComponent | false) => {
      const actual = r ? datos(r).orden ?? r.getPosition() : 0;
      const next = r ? r.getNextRow() : false;
      const proximo = next ? datos(next).orden : null;
      return proximo != null && proximo > (actual as number) ? ((actual as number) + proximo) / 2 : (actual as number) + 1;
    };

    // equivalente a =anterior+1: propone el tramo siguiente. Siempre como Realizada: las nulas de un tramo se
    // anotan en su columna «Nulas» (si de verdad sigue una nula suelta, se cambia el Tipo de la propuesta)
    const proponerSiguiente = (row: RowComponent): RowComponent | null => {
      const d = datos(row);
      if (d.al == null || d.del == null || d.al < d.del || !hoja.puede_editar) return null;
      const next = row.getNextRow();
      if (next && (datos(next).estado !== "sugerida" && !vacia(datos(next)))) return null;
      const s = siguiente(d.al, usablesDeSerie(cuadreRef.current, d.serie));
      if (!s) return null;
      const propuesta: Partial<Fila> = {
        estado: "sugerida", error: null, tipo: "realizacion", serie: d.serie, del: s.del, al: null,
        fecha: d.fecha, origen_id: d.origen_id, nota: null, nulas: null, salto: s.salto, version: null,
        monto_venta: null, monto_costo: null, cantidad: null, orden: siguienteOrden(row),
      };
      if (next) {
        void next.update(propuesta);
        pintar(next);
        return next;
      }
      void tabla.addRow({ uuid: nuevaId(), ...propuesta }, false, row);
      return row.getNextRow() || null;
    };

    // la cantidad se calcula en el formateador: se vuelve a dibujar cuando cambian Del o Al
    const refrescarCantidad = (row: RowComponent) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (row.getCell("cantidad") as any)?._cell?.layoutElement?.();
    };

    const enviar = (row: RowComponent) => {
      const d = datos(row);
      if (vacia(d) && d.version == null) return;
      void row.update({ estado: "pendiente", error: null, salto: false, orden: d.orden ?? siguienteOrden(row.getPrevRow()) });
      pintar(row);
      eventos.current.onCambio({ ...datos(row) });
    };

    // separa un tramo realizado con nulas escritas en su columna: la fila queda con el primer tramo y debajo se
    // insertan los demás (realizadas y nulas), cada uno guardado aparte, como en el Excel de dos columnas
    const dividir = async (row: RowComponent): Promise<boolean> => {
      const d = datos(row);
      if (d.tipo !== "realizacion" || !d.nulas?.trim()) return false;
      if (d.del == null || d.al == null) return true; // espera a que el tramo esté completo
      let partes: ReturnType<typeof filasDesdeNulas>;
      try {
        partes = filasDesdeNulas(d.del, d.al, leerNumeros(d.nulas));
      } catch (e) {
        void row.update({ estado: "error", error: `Nulas: ${(e as Error).message}` });
        pintar(row);
        return true;
      }
      const [primera, ...resto] = partes;
      if (!primera) return true;
      void row.update({ tipo: primera.tipo, del: primera.del, al: primera.al, nulas: null });
      refrescarCantidad(row);
      enviar(row);
      // los demás tramos van debajo; si abajo hay una fila propuesta, se aprovecha (no se borra: puede tener la marca de selección)
      let anterior = row;
      for (const p of resto) {
        const datosParte: Partial<Fila> = {
          estado: "pendiente", error: null, tipo: p.tipo, serie: d.serie, del: p.del, al: p.al, fecha: d.fecha,
          origen_id: d.origen_id, nota: null, nulas: null, salto: false, monto_venta: null, monto_costo: null, cantidad: null,
        };
        const abajo = anterior.getNextRow();
        let fila: RowComponent;
        if (abajo && datos(abajo).estado === "sugerida") {
          await abajo.update({ ...datosParte, version: null, orden: siguienteOrden(anterior) });
          fila = abajo;
        } else {
          fila = await tabla.addRow({ uuid: nuevaId(), ...datosParte, version: null, orden: siguienteOrden(anterior) }, false, anterior);
        }
        pintar(fila);
        refrescarCantidad(fila);
        enviar(fila);
        anterior = fila;
      }
      activar(proponerSiguiente(anterior) ?? anterior, "al");
      return true;
    };

    // elimina filas (en el servidor quedan como revertidas en la bitácora); Ctrl+Z las recupera
    const eliminarFilas = (filas: RowComponent[]) => {
      const primera = filas[0] ? { ...datos(filas[0]) } : null;
      for (const r of filas) {
        const fd = { ...datos(r) };
        void r.delete();
        if (fd.estado !== "sugerida") eventos.current.onEliminar(fd);
      }
      // siempre queda una fila propuesta al final para seguir escribiendo
      const restantes = tabla.getRows();
      const ultima = restantes[restantes.length - 1];
      if (ultima && hoja.puede_editar && datos(ultima).estado !== "sugerida") {
        activar(proponerSiguiente(ultima) ?? ultima, "al");
        return;
      }
      // si la hoja quedó vacía, se deja una fila propuesta para seguir escribiendo (desde el primer número liberado)
      if (restantes.length === 0 && hoja.puede_editar) {
        void tabla.addRow({
          uuid: nuevaId(), estado: "sugerida", tipo: "realizacion", serie: primera?.serie ?? null, del: primera?.del ?? null, al: null,
          fecha: primera?.fecha ?? hoja.fecha_defecto, origen_id: null, nota: null, orden: 1, version: null, error: null,
        }).then((row) => activar(row, "al"));
      }
    };
    // si la fila del clic derecho está dentro de la selección, se toman todas las seleccionadas
    const filasDelMenu = (row: RowComponent): RowComponent[] => {
      const enRango: RowComponent[] = tabla.getRanges()[0]?.getRows() ?? [];
      const filas: RowComponent[] = enRango.includes(row) ? enRango : [row];
      return filas.filter((r) => !vacia(datos(r)) || datos(r).version != null);
    };

    const activar = (row: RowComponent | null, campo: string) => {
      if (!row) return;
      const cell = row.getCell(campo);
      if (!cell) return;
      tabla.addRange(cell, cell);
      // el teclado queda en la grilla, listo para escribir
      el.querySelector<HTMLElement>(".tabulator-tableholder")?.focus({ preventScroll: true });
    };

    tabla.on("cellEdited", (cell: CellComponent) => {
      const row = cell.getRow();
      const campo = cell.getField();
      const d = datos(row);
      if (campo === "del" && d.tipo === "nula" && d.al == null && d.del != null) void row.update({ al: d.del });
      if (campo === "tipo" && d.tipo === "nula" && d.al == null && d.del != null) void row.update({ al: d.del });
      refrescarCantidad(row);
      // la fila propuesta de abajo hereda la fecha corregida
      const siguienteFila = row.getNextRow();
      if (campo === "fecha" && siguienteFila && datos(siguienteFila).estado === "sugerida") void siguienteFila.update({ fecha: d.fecha });
      if (campo === "tipo" && d.tipo !== "realizacion" && d.nulas) void row.update({ nulas: null });
      // con nulas escritas en la fila, el tramo se divide en vez de guardarse entero
      if (["nulas", "del", "al"].includes(campo) && datos(row).nulas?.trim()) {
        // se separa al terminar la edición (no dentro del evento de la celda que se está cerrando)
        window.setTimeout(() => {
          dividir(row).catch((e: unknown) => {
            void row.update({ estado: "error", error: `No se pudo separar el tramo: ${(e as Error).message}` });
            pintar(row);
          });
        }, 0);
        return;
      }
      // se borró el texto de Nulas: si la fila estaba en rojo por eso, vuelve a quedar como estaba (se guarda el tramo entero)
      if (campo === "nulas") {
        if (d.estado === "error" && d.error?.startsWith("Nulas:")) enviar(row);
        return;
      }
      enviar(row);
      if (campo === "al") proponerSiguiente(row);
    });

    // deshacer / rehacer de Tabulator: se vuelve a guardar lo que cambió
    const alDeshacer = (accion: string, componente: CellComponent | RowComponent) => {
      if (accion === "cellEdit") enviar((componente as CellComponent).getRow());
      if (accion === "rowDelete") enviar(componente as RowComponent);
      if (accion === "rowAdd") eventos.current.onEliminar({ ...datos(componente as RowComponent) });
    };
    tabla.on("historyUndo", alDeshacer);
    tabla.on("historyRedo", (accion: string, componente: CellComponent | RowComponent) => {
      if (accion === "cellEdit") enviar((componente as CellComponent).getRow());
      if (accion === "rowDelete") eventos.current.onEliminar({ ...datos(componente as RowComponent) });
      if (accion === "rowAdd") enviar(componente as RowComponent);
    });

    // pegado desde Excel o la liquidación: cada fila tocada se guarda
    tabla.on("clipboardPasted", (_texto: string, _datos: unknown, filas: unknown[]) => {
      for (const f of filas) {
        const row = ((f as { getComponent?: () => RowComponent }).getComponent?.() ?? f) as RowComponent;
        const d = datos(row);
        if (d.tipo !== "realizacion" && d.tipo !== "nula") void row.update({ tipo: "realizacion" });
        if (!d.fecha) void row.update({ fecha: hoja.fecha_defecto });
        enviar(row);
      }
    });

    // ---------- teclado ----------
    const celdaActiva = (): CellComponent | null => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const interno = (tabla as any).modules?.selectRange?.getActiveCell?.();
      return interno ? interno.getComponent() : null;
    };
    const editando = () => !!el.querySelector(".tabulator-editing");

    // celda señalada por la marca de selección activa (se ubica por su posición en pantalla)
    const celdaMarcada = (): CellComponent | null => {
      const marca = el.querySelector(".tabulator-range-cell-active");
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
      if (enCurso) el.querySelector<HTMLElement>(".tabulator-editing input, .tabulator-editing select")?.blur();
      tabla.addRange(destino, destino);
      el.querySelector<HTMLElement>(".tabulator-tableholder")?.focus({ preventScroll: true });
      return true;
    };

    const alTeclear = (e: KeyboardEvent) => {
      if (tabEnEdicion(e)) return;
      if (editando() || !hoja.puede_editar) return;
      const cell = celdaActiva();
      if (!cell) return;
      const row = cell.getRow();
      const d = datos(row);

      // Enter sobre una fila sugerida completa: se confirma tal cual y se propone la siguiente
      if (e.key === "Enter" && !e.shiftKey && d.estado === "sugerida" && d.del != null && d.al != null) {
        e.preventDefault();
        e.stopPropagation();
        enviar(row);
        activar(proponerSiguiente(row) ?? (row.getNextRow() || row), "al");
        return;
      }
      // Ctrl+Supr: elimina las filas seleccionadas (en el servidor quedan como revertidas en la bitácora)
      if (e.key === "Delete" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        e.stopPropagation();
        const rango = tabla.getRanges()[0];
        eliminarFilas(rango ? rango.getRows() : [row]);
        return;
      }
      // escribir sobre una celda empieza a editarla, como en Excel
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const def = cell.getColumn().getDefinition();
        if (!def.editor || def.editor === "list" || def.editor === "date") return;
        // se abre el editor sin cancelar la tecla: el navegador la escribe en el campo recién enfocado
        // la tecla se cancela y se escribe en el editor: así no se pierde aunque el foco cambie
        e.preventDefault();
        e.stopPropagation();
        cell.edit(true);
        const input = el.querySelector<HTMLInputElement>(".tabulator-editing input");
        if (input) {
          input.focus();
          input.value = e.key;
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }
    };
    el.addEventListener("keydown", alTeclear, true);

    // antes de pegar se agregan las filas que falten para que todo el bloque entre
    const alPegar = (e: ClipboardEvent) => {
      if (!hoja.puede_editar) return;
      const lineas = (e.clipboardData?.getData("text") ?? "").replace(/\r/g, "").replace(/\n$/, "").split("\n").length;
      const cell = celdaActiva();
      if (!cell) return;
      const desde = cell.getRow().getPosition() as number;
      const total = tabla.getRows().length;
      const faltan = desde + lineas - 1 - total;
      if (faltan > 0) {
        const ultima = tabla.getRows()[total - 1];
        const base = ultima ? datos(ultima).orden ?? total : 0;
        void tabla.addData(
          Array.from({ length: faltan }, (_, i) => ({
            uuid: nuevaId(), estado: "borrador", tipo: "realizacion", serie: null, del: null, al: null,
            fecha: hoja.fecha_defecto, origen_id: null, nota: null, orden: base + i + 1, version: null, error: null,
          })),
        );
      }
    };
    el.addEventListener("paste", alPegar, true);

    // fila inicial sugerida: el primer correlativo vivo del saldo anterior
    let iniciada = false;
    tabla.on("dataProcessed", () => {
      if (iniciada || !hoja.puede_editar) return;
      iniciada = true;
      if (hoja.filas.length === 0) {
        const c = cuadreRef.current;
        // primer número disponible: lo que sigue del mes, o el saldo anterior, o lo que entró este mes (compra o traslado)
        const r = c?.continuar ?? c?.saldo_anterior.rangos[0] ?? c?.saldo_final.rangos[0];
        void tabla.addRow({
          uuid: nuevaId(), estado: "sugerida", tipo: "realizacion", serie: r?.serie ?? null, del: r?.del ?? null, al: null,
          fecha: hoja.fecha_defecto, origen_id: null, nota: null, orden: 1, version: null, error: null,
        }).then((row) => activar(row, "al"));
      } else {
        const rows = tabla.getRows();
        const ultima = rows[rows.length - 1];
        if (!ultima) return;
        const propuesta = proponerSiguiente(ultima);
        activar(propuesta ?? ultima, "al");
      }
    });

    apiRef.current = {
      actualizar(uuid, cambios) {
        const row = tabla.getRow(uuid);
        if (!row) return;
        void row.update(cambios);
        // si la fila tiene nulas escritas que no caben en su tramo, el aviso rojo se mantiene aunque llegue
        // la confirmación de un guardado anterior
        const d = datos(row);
        if (cambios.estado === "guardada" && d.tipo === "realizacion" && d.nulas?.trim() && d.del != null && d.al != null) {
          try {
            filasDesdeNulas(d.del, d.al, leerNumeros(d.nulas));
          } catch (e) {
            void row.update({ estado: "error", error: `Nulas: ${(e as Error).message}` });
          }
        }
        pintar(row);
        refrescarCantidad(row);
      },
      quitar(uuid) {
        const row = tabla.getRow(uuid);
        if (row) void row.delete();
      },
      agregarAlFinal(filas) {
        const rows = tabla.getRows();
        // quita una sugerencia vacía al final antes de agregar
        const ultima = rows[rows.length - 1];
        if (ultima && datos(ultima).estado === "sugerida") void ultima.delete();
        const base = rows.length ? Math.max(...rows.map((r) => datos(r).orden ?? 0)) : 0;
        void tabla
          .addData(filas.map((f, i) => ({ uuid: nuevaId(), orden: base + i + 1, version: null, error: null, ...f })))
          .then((nuevas) => {
            nuevas.forEach((r) => enviar(r));
            const ultimaNueva = nuevas[nuevas.length - 1];
            if (ultimaNueva) activar(proponerSiguiente(ultimaNueva) ?? ultimaNueva, "al");
          });
      },
      filas: () => tabla.getData() as Fila[],
    };

    return () => {
      el.removeEventListener("keydown", alTeclear, true);
      el.removeEventListener("paste", alPegar, true);
      apiRef.current = null;
      tabla.destroy();
      el.remove();
    };
    // la hoja se monta de nuevo (key) cuando cambia distrito, mes o especie
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={contenedor} className="h-full" />;
}
