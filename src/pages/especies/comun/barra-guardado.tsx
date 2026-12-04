import type { EstadoCola } from "@/lib/cola-guardado";
import { cn } from "@/utils";

// indicador de guardado automático: guardado, guardando, sin conexión
export function BarraGuardado({ estado, aviso, soloLectura }: { estado: EstadoCola; aviso?: string | null; soloLectura?: boolean | string }) {
  let texto = "Todo guardado";
  let color = "text-success-600";
  if (estado.sinConexion) {
    texto = `Sin conexión: ${estado.pendientes} cambio(s) pendiente(s), se reintentará`;
    color = "text-error-600";
  } else if (estado.pendientes || estado.enviando) {
    texto = `Guardando ${estado.pendientes}…`;
    color = "text-gray-500";
  } else if (estado.ultimoGuardado) {
    texto = `Guardado ${estado.ultimoGuardado.toLocaleTimeString("es-SV", { hour: "2-digit", minute: "2-digit" })}`;
  }
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <span className={cn("font-medium", color)}>● {texto}</span>
      {soloLectura && <span className="rounded bg-gray-100 px-2 py-0.5 text-gray-600 dark:bg-gray-800 dark:text-gray-400">{typeof soloLectura === "string" ? soloLectura : "Solo lectura"}</span>}
      {aviso && <span className="text-error-600">{aviso}</span>}
    </div>
  );
}
