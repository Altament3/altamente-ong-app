/**
 * fetch con tiempo límite: si el servidor no responde en `ms` milisegundos,
 * corta la espera para poder mostrar un mensaje en vez de quedar colgado.
 */
export async function fetchConLimite(url: string, opciones: RequestInit = {}, ms = 20000) {
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), ms);
  try {
    return await fetch(url, { ...opciones, signal: control.signal });
  } finally {
    clearTimeout(temporizador);
  }
}

export const MENSAJE_SIN_RESPUESTA =
  "La conexión está tardando demasiado. Revisá tu señal o probá con WiFi, y volvé a intentar.";
