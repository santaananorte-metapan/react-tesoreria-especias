import { PageMeta } from "@/components/shared/page-meta";
import { useAuth } from "@/contexts/auth-context";
import { api, ApiError } from "@/lib/api";
import { useEffect, useRef, useState } from "react";
import type { ColumnDefinition } from "tabulator-tables";
import GrillaEditable, { type FilaBase, type GrillaApi } from "../comun/grilla-editable";
import { columnaLista, useCatalogos } from "../comun/utiles";
import { Ayuda } from "../comun/ayuda";
import { AYUDA_RECEPTORES } from "../comun/textos-ayuda";
import { Confirmar } from "../comun/confirmar";

interface FilaPoseedor extends FilaBase {
  id: number | null;
  distrito_id: number | null;
  tipo: string;
  nombre: string | null;
  responsable: string | null;
  cargo: string | null;
  activo: boolean;
  usado?: boolean;
}

// Bodegas, cajas y receptores. El responsable y el cargo se usan en las actas de entrega.
export default function ReceptoresPage() {
  const catalogos = useCatalogos();
  const { hasPermission } = useAuth();
  const [filas, setFilas] = useState<FilaPoseedor[] | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [borrando, setBorrando] = useState<FilaPoseedor | null>(null);
  const grilla = useRef<GrillaApi<FilaPoseedor> | null>(null);

  const cargar = () =>
    api<Omit<FilaPoseedor, "uuid" | "estado">[]>("/poseedores").then((p) =>
      setFilas(p.map((x) => ({ ...x, uuid: `p${String(x.id)}`, estado: "guardada" }) as FilaPoseedor)),
    );
  useEffect(() => {
    void cargar();
  }, []);

  if (!catalogos || !filas) return <p className="p-6 text-gray-500">Cargando…</p>;
  const puedeEditar = hasPermission("sistema.usar");

  const guardar = async (f: FilaPoseedor) => {
    setAviso(null);
    try {
      if (f.id) {
        await api(`/poseedores/${f.id}`, { method: "PATCH", body: { nombre: f.nombre, responsable: f.responsable, cargo: f.cargo, activo: !!f.activo } });
        grilla.current?.actualizar(f.uuid, { estado: "guardada", error: null });
      } else if (f.distrito_id && f.nombre) {
        const nuevo = await api<{ id: number }>("/poseedores", {
          method: "POST", body: { distrito_id: f.distrito_id, nombre: f.nombre, responsable: f.responsable, cargo: f.cargo },
        });
        grilla.current?.actualizar(f.uuid, { id: nuevo.id, tipo: "receptor", usado: false, estado: "guardada", error: null });
      } else {
        grilla.current?.actualizar(f.uuid, { estado: "borrador" });
      }
    } catch (e) {
      const msj = e instanceof ApiError ? e.message : "Sin conexión; vuelva a intentarlo.";
      grilla.current?.actualizar(f.uuid, { estado: "error", error: msj });
      setAviso(msj);
    }
  };

  // borra una caja o receptor sin uso (el botón solo aparece en esos)
  const borrar = async (f: FilaPoseedor) => {
    setBorrando(null);
    setAviso(null);
    try {
      await api(`/poseedores/${String(f.id)}`, { method: "DELETE" });
      await cargar(); // vuelve a leer la lista (incluye las filas agregadas desde que se abrió la pantalla)
    } catch (e) {
      setAviso(e instanceof ApiError ? Object.values(e.errores)[0]?.[0] ?? e.message : "Sin conexión; vuelva a intentarlo.");
    }
  };
  const borrable = (f: FilaPoseedor) => puedeEditar && !!f.id && f.tipo !== "bodega" && f.usado === false;

  const columnas: ColumnDefinition[] = [
    columnaLista("Distrito", "distrito_id", catalogos.distritos.map((d) => ({ id: d.id, nombre: d.nombre })), {
      width: 190, editable: (c) => !(c.getRow().getData() as FilaPoseedor).id,
      formatter: (c) => catalogos.distritos.find((d) => d.id === c.getValue())?.nombre ?? '<span class="tenue">General</span>',
    }),
    { title: "Tipo", field: "tipo", width: 100, editable: false, formatter: (c) => (c.getValue() === "bodega" ? "Bodega" : "Caja / receptor") },
    { title: "Nombre", field: "nombre", editor: "input", width: 190 },
    { title: "Responsable (recibe en el acta)", field: "responsable", editor: "input", minWidth: 220, widthGrow: 2 },
    { title: "Cargo", field: "cargo", editor: "input", minWidth: 240, widthGrow: 2 },
    { title: "Activo", field: "activo", width: 80, hozAlign: "center", editor: "tickCross", formatter: "tickCross" },
    {
      title: "", field: "usado", width: 80, editable: false, headerSort: false, hozAlign: "center",
      formatter: (c) => (borrable(c.getRow().getData() as FilaPoseedor) ? '<span class="text-red-600 hover:underline cursor-pointer">Borrar</span>' : ""),
      cellClick: (_e, c) => {
        const f = c.getRow().getData() as FilaPoseedor;
        if (borrable(f)) setBorrando(f);
      },
    },
  ];

  return (
    <div className="flex h-[calc(100vh-7.5rem)] flex-col gap-3">
      <PageMeta title="Cajas y receptores · Control de Especies" description="Bodegas, cajas y receptores de especies" />
      <div className="flex items-end justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-lg font-semibold text-gray-800 dark:text-white/90">Bodegas, cajas y receptores</h1>
          <Ayuda ayuda={AYUDA_RECEPTORES} />
        </div>
        {aviso && <span className="text-sm text-error-600">{aviso}</span>}
      </div>
      <Confirmar abierto={!!borrando} titulo="Borrar caja o receptor" alCancelar={() => setBorrando(null)} alConfirmar={() => borrando && borrar(borrando)}>
        ¿Borrar <b>{borrando?.nombre}</b>? No tiene entregas, actas ni movimientos. No se puede deshacer.
      </Confirmar>
      <div className="min-h-0 flex-1">
        <GrillaEditable<FilaPoseedor>
          key={filas.filter((f) => f.id).length}
          columnas={columnas}
          filas={filas}
          puedeEditar={puedeEditar}
          apiRef={grilla}
          filaNueva={() => ({ id: null, distrito_id: null, tipo: "receptor", nombre: null, responsable: null, cargo: null, activo: true })}
          onCambio={(f) => void guardar(f)}
        />
      </div>
      <p className="text-xs text-gray-400">
        Escriba en la última fila para agregar una caja o receptor (elija primero el distrito). Las bodegas se crean con el sistema.
        «Borrar» aparece solo en cajas o receptores sin entregas, actas ni movimientos; los que ya se usaron se desactivan.
        El cargo se imprime en el acta, por ejemplo «ENCARGADA DE CAJA N°2».
      </p>
    </div>
  );
}
