// Visión por computadora: contar dedos a partir de los 21 puntos de la mano que
// detecta la red neuronal de MediaPipe (Hand Landmarker).
//
// Puntos que usamos (numeración de MediaPipe):
//   0 = muñeca
//   índice: 6 (articulación media) y 8 (punta)
//   medio:  10 y 12   ·   anular: 14 y 16   ·   meñique: 18 y 20
// El pulgar no se cuenta: así 0 dedos (puño) = "Nunca" ... 3 dedos = "Siempre".

const DEDOS = [
  [8, 6], // índice
  [12, 10], // medio
  [16, 14], // anular
  [20, 18], // meñique
];

// Un dedo está estirado si su punta queda más lejos de la muñeca que su articulación media.
// Comparar distancias (y no solo "arriba/abajo") funciona aunque la mano esté inclinada.
const MARGEN = 1.15;

const distancia = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function contarDedos(puntos) {
  const muneca = puntos[0];
  return DEDOS.filter(
    ([punta, media]) => distancia(puntos[punta], muneca) > distancia(puntos[media], muneca) * MARGEN,
  ).length;
}

// ---- Confirmación del gesto ----
// Para no elegir por accidente, el mismo número de dedos se debe sostener SOSTENER_MS.
// Después de elegir, hay que bajar la mano (o cambiar el gesto) antes de la siguiente respuesta.
export const SOSTENER_MS = 1200;
const SIN_MANO_MS = 300; // tiempo sin mano para "liberar" la siguiente respuesta

export const estadoInicial = { conteo: null, desde: 0, bloqueado: false, sinManoDesde: null };

/**
 * Avanza la máquina de estados con cada cuadro de video.
 * conteo: número de dedos (o null si no hay mano). t: tiempo en ms.
 * Devuelve { estado, progreso (0-1), seleccion (0-3 o null) }.
 */
export function paso(estado, conteo, t) {
  let e = { ...estado };

  if (conteo === null) {
    if (e.sinManoDesde === null) e.sinManoDesde = t;
    if (t - e.sinManoDesde >= SIN_MANO_MS) e = { ...estadoInicial, sinManoDesde: e.sinManoDesde };
    return { estado: e, progreso: 0, seleccion: null };
  }
  e.sinManoDesde = null;

  if (conteo !== e.conteo) {
    // Cambió el gesto: se reinicia el conteo y se libera el bloqueo
    e = { ...e, conteo, desde: t, bloqueado: false };
  }

  if (e.bloqueado || conteo > 3) return { estado: e, progreso: 0, seleccion: null };

  const progreso = Math.min(1, (t - e.desde) / SOSTENER_MS);
  if (progreso >= 1) {
    return { estado: { ...e, bloqueado: true }, progreso: 1, seleccion: conteo };
  }
  return { estado: e, progreso, seleccion: null };
}
