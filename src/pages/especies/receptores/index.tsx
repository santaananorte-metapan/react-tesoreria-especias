import { PageMeta } from "@/components/shared/page-meta";
import { useAuth } from "@/contexts/auth-context";
import { api, ApiError } from "@/lib/api";
import { useEffect, useRef, useState } from "react";
import type { ColumnDefinition } from "tabulator-tables";
import GrillaEditable, { type FilaBase, type GrillaApi } from "../comun/grilla-editable";
import { columnaLista, useCatalogos } from "../comun/utiles";

interface FilaPoseedor extends FilaBase {
  id: number | null;
  distrito_id: number | null;
  tipo: string;
  nombre: string | null;
  responsable: string | null;
  cargo: string | null;
  activo: boolean;
}

// Bodegas, cajas y receptores. El responsable y el cargo se usan en las actas de entrega.
export default function ReceptoresPage() {
  const catalogos = useCatalogos();
  const { hasPermission } = useAuth();
  const [filas, setFilas] = useState<FilaPoseedor[] | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const grilla = useRef<GrillaApi<FilaPoseedor> | null>(null);

  useEffect(() => {
    void api<Omit<FilaPoseedor, "uuid" | "estado">[]>("/poseedores").then((p) =>
      setFilas(p.map((x) => ({ ...x, uuid: `p${String(x.id)}`, estado: "guardada" }) as FilaPoseedor)),
    );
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
        grilla.current?.actualizar(f.uuid, { id: nuevo.id, tipo: "receptor", estado: "guardada", error: null });
      } else {
        grilla.current?.actualizar(f.uuid, { estado: "borrador" });
      }
    } catch (e) {
      const msj = e instanceof ApiError ? e.message : "Sin conexión; vuelva a intentarlo.";
      grilla.current?.actualizar(f.uuid, { estado: "error", error: msj });
      setAviso(msj);
    }
  };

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
  ];

  return (
    <div className="flex h-[calc(100vh-7.5rem)] flex-col gap-3">
      <PageMeta title="Cajas y receptores · Control de Especies" description="Bodegas, cajas y receptores de especies" />
      <div className="flex items-end justify-between">
        <h1 className="text-lg font-semibold text-gray-800 dark:text-white/90">Bodegas, cajas y receptores</h1>
        {aviso && <span className="text-sm text-error-600">{aviso}</span>}
      </div>
      <div className="min-h-0 flex-1">
        <GrillaEditable<FilaPoseedor>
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
        El cargo se imprime en el acta, por ejemplo «ENCARGADA DE CAJA N°2».
      </p>
    </div>
  );
}
