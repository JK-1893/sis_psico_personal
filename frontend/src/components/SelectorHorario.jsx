// Elegir día y hora libres para una cita (lunes a viernes)
import { useEffect, useState } from "react";
import { api } from "../api.js";
import { styles } from "../styles.js";
import { isoDia } from "../datos.js";

export default function SelectorHorario({ valor, onCambio }) {
  const hoy = new Date();
  const maximo = new Date();
  maximo.setDate(hoy.getDate() + 60);

  const [dia, setDia] = useState("");
  const [horas, setHoras] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!dia) return;
    let vigente = true;
    api(`/citas/horarios?fecha=${dia}`)
      .then((h) => vigente && (setHoras(h), setError("")))
      .catch((e) => vigente && setError(e.message))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [dia]);

  const cambiarDia = (d) => {
    setDia(d);
    setHoras([]);
    setCargando(true);
    onCambio(null);
  };

  const finDeSemana = dia && [0, 6].includes(new Date(`${dia}T12:00`).getDay());

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      <div style={styles.inputGroup}>
        <label style={styles.label}>Día</label>
        <input
          type="date"
          style={styles.input}
          min={isoDia(hoy)}
          max={isoDia(maximo)}
          value={dia}
          onChange={(e) => cambiarDia(e.target.value)}
        />
      </div>
      {dia && (
        <div style={styles.inputGroup}>
          <label style={styles.label}>Hora disponible</label>
          {cargando ? (
            <p style={styles.actionText}>Buscando horarios...</p>
          ) : error ? (
            <div style={styles.errorBox}>{error}</div>
          ) : horas.length === 0 ? (
            <p style={styles.actionText}>
              {finDeSemana
                ? "Solo se atiende de lunes a viernes. Elige otro día."
                : "No quedan horarios libres ese día. Elige otro."}
            </p>
          ) : (
            <div style={styles.fila}>
              {horas.map((h) => {
                const fechaHora = `${dia}T${h}`;
                const activo = valor === fechaHora;
                return (
                  <button
                    type="button"
                    key={h}
                    onClick={() => onCambio(fechaHora)}
                    style={{ ...styles.horarioBtn, ...(activo ? styles.horarioBtnActivo : {}) }}
                  >
                    {h}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
