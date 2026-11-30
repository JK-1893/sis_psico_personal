// Etiquetas de color reutilizables (nivel de riesgo y estado de cita)
import { styles } from "../styles.js";
import { ESTADOS_CITA, nivelInfo } from "../datos.js";

export function NivelTag({ nivel }) {
  const n = nivelInfo(nivel);
  return (
    <span style={{ ...styles.badgeTag, backgroundColor: n.bgEstado, color: n.colorEstado }}>
      {n.estado}
    </span>
  );
}

export function EstadoCitaTag({ estado }) {
  const e = ESTADOS_CITA[estado] || { texto: estado, color: "#6B7280", bg: "#F3F4F6" };
  return (
    <span style={{ ...styles.badgeTag, backgroundColor: e.bg, color: e.color }}>{e.texto}</span>
  );
}
