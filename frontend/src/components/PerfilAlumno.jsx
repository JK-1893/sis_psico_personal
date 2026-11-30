// Datos del alumno e historial de evaluaciones
import { useEffect, useState } from "react";
import { api } from "../api.js";
import { styles } from "../styles.js";
import { fmtFecha, semestresLista } from "../datos.js";
import { NivelTag } from "./Etiquetas.jsx";

export default function PerfilAlumno({ alumno, onActualizado, onVerResultado }) {
  const [telefono, setTelefono] = useState(alumno.telefono || "");
  const [semestre, setSemestre] = useState(alumno.semestre || 1);
  const [historial, setHistorial] = useState([]);
  const [mensaje, setMensaje] = useState({ tipo: "", texto: "" });

  useEffect(() => {
    api("/encuesta/mi-historial")
      .then(setHistorial)
      .catch(() => {});
  }, []);

  const guardar = async (e) => {
    e.preventDefault();
    try {
      const u = await api("/usuarios/me", { method: "PUT", body: { telefono, semestre } });
      onActualizado(u);
      setMensaje({ tipo: "ok", texto: "Tus datos se guardaron." });
    } catch (ex) {
      setMensaje({ tipo: "error", texto: ex.message });
    }
  };

  return (
    <>
      <div style={styles.actionCard}>
        <h2 style={{ ...styles.actionTitle, marginBottom: "1rem" }}>👤 Mis datos</h2>
        {mensaje.texto && (
          <div style={mensaje.tipo === "ok" ? styles.okBox : styles.errorBox}>{mensaje.texto}</div>
        )}
        <div style={{ ...styles.infoBox, marginBottom: "1rem" }}>
          <strong>{alumno.nombre}</strong> · {alumno.no_control}
          <br />
          {alumno.carrera} · {alumno.email}
        </div>
        <form onSubmit={guardar} style={styles.form}>
          <div style={styles.dosColumnas}>
            <div style={styles.inputGroup}>
              <label style={styles.label}>Teléfono / WhatsApp</label>
              <input
                type="tel"
                style={styles.input}
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                minLength={7}
                required
              />
            </div>
            <div style={styles.inputGroup}>
              <label style={styles.label}>Semestre actual</label>
              <select
                style={styles.input}
                value={semestre}
                onChange={(e) => setSemestre(Number(e.target.value))}
              >
                {semestresLista.map((s, i) => (
                  <option key={s} value={i + 1}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button type="submit" style={styles.btnPrimario}>
            Guardar cambios
          </button>
        </form>
      </div>

      <div style={styles.actionCard}>
        <h3 style={styles.subtitulo}>🗂️ Mis evaluaciones</h3>
        {historial.length === 0 ? (
          <p style={styles.vacio}>Todavía no has contestado ninguna evaluación.</p>
        ) : (
          historial.map((r, i) => (
            <div key={r.id} style={styles.itemLista}>
              <div>
                <strong style={{ color: "#4C1D95" }}>{fmtFecha(r.fecha_evaluacion)}</strong>
                {i === 0 && <span style={{ ...styles.statEtiqueta, marginLeft: "0.5rem" }}>(más reciente)</span>}
              </div>
              <div style={styles.fila}>
                <NivelTag nivel={r.nivel_riesgo} />
                {i === 0 && (
                  <button onClick={onVerResultado} style={styles.btnChico}>
                    Ver detalle
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </>
  );
}
