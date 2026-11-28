import { ApiError, cabecerasAuth, SinConexion, sesionTerminada } from "@/lib/api";

// Descarga un archivo de la API con el token del usuario (PDF o Excel) y devuelve un enlace local.
export async function obtenerArchivo(ruta: string): Promise<{ url: string; nombre: string }> {
  let res: Response;
  try {
    res = await fetch(`/api${ruta}`, { headers: cabecerasAuth() });
  } catch {
    throw new SinConexion("Sin conexión con el servidor");
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) sesionTerminada(data);
    throw new ApiError(res.status, data);
  }
  const disposicion = res.headers.get("Content-Disposition") ?? "";
  const nombre = disposicion.match(/filename="([^"]+)"/)?.[1] ?? "documento";
  return { url: URL.createObjectURL(await res.blob()), nombre };
}

export async function descargar(ruta: string) {
  const { url, nombre } = await obtenerArchivo(ruta);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
