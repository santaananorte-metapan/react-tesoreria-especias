import { Button } from "@/components/ui/button";
import { useState, type ReactNode } from "react";
import { Modal } from "../seguridad/comun";

// Ventana para confirmar una acción que no se deshace (borrar). Mientras se ejecuta, los botones quedan bloqueados.
export function Confirmar({ abierto, titulo, children, textoBoton = "Sí, borrar", alConfirmar, alCancelar }: {
  abierto: boolean;
  titulo: string;
  children: ReactNode;
  textoBoton?: string;
  alConfirmar: () => unknown;
  alCancelar: () => void;
}) {
  const [trabajando, setTrabajando] = useState(false);
  const confirmar = async () => {
    setTrabajando(true);
    try {
      await alConfirmar();
    } finally {
      setTrabajando(false);
    }
  };
  return (
    <Modal abierto={abierto} alCerrar={() => !trabajando && alCancelar()} titulo={titulo}>
      <div className="space-y-4">
        <div className="text-sm text-gray-600 dark:text-gray-300">{children}</div>
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="outline" disabled={trabajando} onClick={alCancelar}>Cancelar</Button>
          <Button size="sm" disabled={trabajando} onClick={() => void confirmar()} className="bg-red-600 hover:bg-red-700">
            {trabajando ? "Borrando…" : textoBoton}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
