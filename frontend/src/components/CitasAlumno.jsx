// Agendar, ver y cancelar citas (vista del alumno)
import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { styles } from "../styles.js";
import { ORIGEN_CITA, fmtFechaHora } from "../datos.js";
import { EstadoCitaTag } from "./Etiquetas.jsx";
import SelectorHorario from "./SelectorHorario.jsx";

export default function CitasAlumno({ obligatoria, onCambio }) {
  const [citas, setCitas] = useState([]);
  const [fechaHora, setFechaHora] = useState(null);
  const [motivo, setMotivo] = useState("");
  const [mensaje, setMensaje] = useState({ tipo: "", texto: "" });
  const [ocupado, setOcupado] = useState(false);
  const [version, setVersion] = useState(0); // reinicia el selector después de agendar

  const cargar = useCallback(() => {
    api("/citas/mias")
      .then(setCitas)
      .catch((e) => setMensaje({ tipo: "error", texto: e.message }));
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const ahora = new Date();
  const pendiente = citas.find((c) => c.estado === "PENDIENTE" && new Date(c.fecha_hora) >= ahora);

  const agendar = async (e) => {
    e.preventDefault();
    if (!fechaHora) return;
    setOcupado(true);
    try {
      await api("/citas", { method: "POST", body: { fecha_hora: fechaHora, motivo } });
      setMensaje({ tipo: "ok", texto: "¡Listo! Tu cita quedó agendada." });
      setMotivo("");
      setFechaHora(null);
      setVersion((v) => v + 1);
      cargar();
      onCambio?.();
    } catch (ex) {
      setMensaje({ tipo: "error", texto: ex.message });
    } finally {
      setOcupado(false);
    }
  };

  const cancelar = async (id) => {
    if (!window.confirm("¿Seguro que quieres cancelar esta cita?")) return;
    try {
      await api(`/citas/${id}/cancelar`, { method: "PATCH" });
      setMensaje({ tipo: "ok", texto: "La cita se canceló. Puedes agendar otra cuando quieras." });
      cargar();
      onCambio?.();
    } catch (ex) {
      setMensaje({ tipo: "error", texto: ex.message });
    }
  };

  return (
    <>
      {mensaje.texto && (
        <div style={mensaje.tipo === "ok" ? styles.okBox : styles.errorBox}>{mensaje.texto}</div>
      )}

      <div style={styles.actionCard}>
        <div style={styles.actionHeader}>
          <h2 style={styles.actionTitle}>📅 Agendar una cita</h2>
          {obligatoria && !pendiente && (
            <span style={{ ...styles.badgeTag, backgroundColor: "#FEE2E2", color: "#DC2626" }}>
              Cita obligatoria
            </span>
          )}
        </div>

        {pendiente ? (
          <div style={styles.infoBox}>
            Tu próxima cita es el <strong>{fmtFechaHora(pendiente.fecha_hora)}</strong>. Si necesitas
            cambiarla, cancélala y agenda otra.
          </div>
        ) : (
          <form onSubmit={agendar} style={styles.form}>
            <p style={styles.actionText}>
              Atención de lunes a viernes. La cita es confidencial y dura aproximadamente 50 minutos.
            </p>
            <SelectorHorario key={version} valor={fechaHora} onCambio={setFechaHora} />
            <div style={styles.inputGroup}>
              <label style={styles.label}>¿De qué te gustaría platicar? (opcional)</label>
              <textarea
                style={styles.textarea}
                maxLength={500}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Puedes dejarlo en blanco"
              />
            </div>
            <button
              type="submit"
              style={{ ...styles.submitBtn, opacity: !fechaHora || ocupado ? 0.6 : 1 }}
              disabled={!fechaHora || ocupado}
            >
              {ocupado ? "Agendando..." : "Confirmar cita"}
            </button>
          </form>
        )}
      </div>

      <div style={styles.actionCard}>
        <h3 style={styles.subtitulo}>Mis citas</h3>
        {citas.length === 0 ? (
          <p style={styles.vacio}>Aún no tienes citas.</p>
        ) : (
          citas.map((c) => (
            <div key={c.id} style={styles.itemLista}>
              <div>
                <strong style={{ color: "#4C1D95" }}>{fmtFechaHora(c.fecha_hora)}</strong>
                <p style={{ ...styles.statEtiqueta, marginTop: "0.15rem" }}>
                  {ORIGEN_CITA[c.origen_cita] || c.origen_cita}
                  {c.orientador_nombre ? ` · ${c.orientador_nombre}` : ""}
                </p>
              </div>
              <div style={styles.fila}>
                <EstadoCitaTag estado={c.estado} />
                {c.estado === "PENDIENTE" && new Date(c.fecha_hora) >= ahora && (
                  <button onClick={() => cancelar(c.id)} style={styles.btnPeligro}>
                    Cancelar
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
