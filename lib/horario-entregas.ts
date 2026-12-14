/**
 * Horarios de pedidos y entregas (hora de Argentina, UTC-3 todo el año).
 * Si cambian los horarios, se cambian acá y en la página de info.
 */
type DiaEntrega = { cierre: [number, number]; entrega: string };

// 0 = domingo, 1 = lunes, ... 6 = sábado
const DIAS: Record<number, DiaEntrega | null> = {
  0: null,
  1: null,
  2: { cierre: [17, 0], entrega: "19:30 y 22:30" },
  3: { cierre: [17, 0], entrega: "19:30 y 22:30" },
  4: { cierre: [17, 0], entrega: "19:30 y 22:30" },
  5: { cierre: [17, 0], entrega: "19:30 y 22:30" },
  6: { cierre: [14, 30], entrega: "17:00 y 20:00" },
};

const NOMBRES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

function horaTexto([h, m]: [number, number]) {
  return `${h}:${String(m).padStart(2, "0")}`;
}

export type Aviso = { texto: string; abierto: boolean };

export function avisoEntrega(ahora: Date = new Date()): Aviso {
  // Pasamos a hora argentina
  const ar = new Date(ahora.getTime() - 3 * 60 * 60 * 1000);
  const dia = ar.getUTCDay();
  const minutos = ar.getUTCHours() * 60 + ar.getUTCMinutes();

  const hoy = DIAS[dia];
  if (hoy && minutos < hoy.cierre[0] * 60 + hoy.cierre[1]) {
    return {
      abierto: true,
      texto: `Pedí hasta las ${horaTexto(hoy.cierre)} y lo recibís hoy entre las ${hoy.entrega}.`,
    };
  }

  // Buscar el próximo día de entrega
  for (let i = 1; i <= 7; i++) {
    const d = (dia + i) % 7;
    const prox = DIAS[d];
    if (!prox) continue;
    const cuando = i === 1 ? "mañana" : `el ${NOMBRES[d]}`;
    const inicio = hoy
      ? `Los pedidos de hoy ya cerraron (${horaTexto(hoy.cierre)}).`
      : "Hoy no hay entregas.";
    return {
      abierto: false,
      texto: `${inicio} Lo que pidas ahora llega ${cuando} entre las ${prox.entrega}.`,
    };
  }
  return { abierto: false, texto: "" };
}
