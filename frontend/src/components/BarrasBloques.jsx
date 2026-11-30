// Barras con el puntaje de cada bloque de la evaluación
import { styles } from "../styles.js";
import { nivelInfo } from "../datos.js";

export default function BarrasBloques({ bloques }) {
  if (!bloques?.length) {
    return <p style={styles.vacio}>Esta evaluación no tiene detalle por bloque.</p>;
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
      {bloques.map((b) => {
        const n = nivelInfo(b.nivel);
        const pct = Math.round((b.puntaje / b.maximo) * 100);
        return (
          <div key={b.clave}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.3rem" }}>
              <strong style={{ fontSize: "0.88rem", color: "#4C1D95" }}>{b.nombre}</strong>
              <span style={{ fontSize: "0.78rem", fontWeight: "700", color: n.colorEstado }}>
                {n.corto} · {b.puntaje}/{b.maximo}
              </span>
            </div>
            <div style={styles.barraFondo}>
              <div style={{ width: `${pct}%`, height: "100%", backgroundColor: n.barra }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
