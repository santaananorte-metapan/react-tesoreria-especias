// Sesión guardada en el navegador: token Bearer de Sanctum y datos del usuario (rol, permisos, distritos).
import type { Usuario } from "./tipos";

export interface AuthData {
  token: string;
  tokenType: string;
  user: Usuario;
}

const CLAVE = "auth";

export function getAuth(): AuthData | null {
  try {
    const raw = localStorage.getItem(CLAVE);
    return raw ? (JSON.parse(raw) as AuthData) : null;
  } catch {
    return null;
  }
}

export function setAuth(token: string, tokenType: string, user: Usuario): void {
  localStorage.setItem(CLAVE, JSON.stringify({ token, tokenType, user }));
}

export function clearAuth(): void {
  localStorage.removeItem(CLAVE);
}

export const getToken = (): string | null => getAuth()?.token ?? null;
