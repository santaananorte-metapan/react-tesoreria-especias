// Cliente de la API Laravel. Cada petición lleva el token Bearer guardado al iniciar sesión.
import { clearAuth, getToken } from "./auth";

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;
  constructor(status: number, data: Record<string, unknown>) {
    super((data?.message as string) || `Error ${status}`);
    this.status = status;
    this.data = data;
  }
  get errores(): Record<string, string[]> {
    return (this.data?.errors as Record<string, string[]>) ?? {};
  }
}

// error de red: el servidor no respondió (sin conexión, servidor caído)
export class SinConexion extends Error {}

// mensaje legible de un error de la API (el primero de validación o el general)
export function mensajeError(e: unknown, porDefecto = "No hay conexión con el servidor."): string {
  if (e instanceof ApiError) return Object.values(e.errores)[0]?.[0] ?? e.message;
  if (e instanceof SinConexion) return e.message;
  return porDefecto;
}

export function cabecerasAuth(): Record<string, string> {
  const token = getToken();
  return {
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// Token revocado o usuario desactivado: se limpia la sesión y se vuelve al inicio de sesión con un aviso
export function sesionTerminada(data: Record<string, unknown>): void {
  if (!getToken()) return;
  sessionStorage.setItem(
    "aviso_login",
    data?.status === "USER_INACTIVE" && data.message ? String(data.message) : "Su sesión terminó. Inicie sesión de nuevo.",
  );
  clearAuth();
  window.location.replace("/signin");
}

type Opciones = { method?: string; body?: unknown; signal?: AbortSignal };

export async function api<T>(ruta: string, opciones: Opciones = {}): Promise<T> {
  const { method = "GET", body, signal } = opciones;
  const formulario = body instanceof FormData; // archivos: el navegador pone el Content-Type con su separador

  let res: Response;
  try {
    res = await fetch(`/api${ruta}`, {
      method,
      signal,
      headers: {
        ...cabecerasAuth(),
        ...(body !== undefined && !formulario ? { "Content-Type": "application/json" } : {}),
      },
      body: formulario ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new SinConexion("Sin conexión con el servidor");
  }

  // 502/503/504: el proxy no llegó a la API (servidor Laravel apagado o reiniciando)
  if (res.status >= 502 && res.status <= 504) throw new SinConexion("No hay conexión con el servidor. Verifique que la API esté encendida.");
  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && ruta !== "/login") sesionTerminada(data);
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}
