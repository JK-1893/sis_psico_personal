// Pantalla de resultado al terminar la evaluación (vista del alumno)
import { styles } from "../styles.js";
import { TELEFONO_CRISIS, fmtFecha, nivelInfo } from "../datos.js";
import BarrasBloques from "./BarrasBloques.jsx";

const MENSAJES = {
  BAJO: {
    icono: "🌱",
    titulo: "Tu bienestar se ve estable",
    texto:
      "Tus respuestas indican un buen nivel de bienestar en este momento. Sigue cuidando tus hábitos de descanso, convivencia y organización. Si en algún momento lo necesitas, el departamento de psicología está para ti.",
  },
  MEDIO: {
    icono: "🌤️",
    titulo: "Hay algunas áreas que conviene atender",
    texto:
      "Tus respuestas muestran señales de malestar en algunas áreas. Es algo común durante el semestre y se puede trabajar. Te recomendamos agendar una cita para platicar con el área de psicología o con tu tutor.",
  },
  CRITICO: {
    icono: "🤝",
    titulo: "Queremos acompañarte",
    texto:
      "Tus respuestas indican que estás pasando por un momento difícil. No tienes que enfrentarlo solo(a): el departamento de psicología quiere platicar contigo. Agenda tu cita; es confidencial y forma parte de tu acompañamiento.",
  },
};

export default function ResultadoEvaluacion({ resultado, tieneCita, onAgendar, onVolver }) {
  const m = MENSAJES[resultado.nivel_riesgo] || MENSAJES.MEDIO;
  const n = nivelInfo(resultado.nivel_riesgo);
  const recomendarCita = resultado.nivel_riesgo !== "BAJO" || resultado.pide_apoyo;

  return (
    <>
      <button onClick={onVolver} style={styles.volverBtn}>
        ← Volver al inicio
      </button>

      <div style={{ ...styles.actionCard, borderTop: `6px solid ${n.barra}` }}>
        <div style={styles.actionHeader}>
          <h2 style={styles.actionTitle}>
            {m.icono} {m.titulo}
          </h2>
          <span style={{ ...styles.badgeTag, backgroundColor: n.bgEstado, color: n.colorEstado }}>
            {n.estado}
          </span>
        </div>
        <p style={styles.actionText}>{m.texto}</p>
        <p style={{ ...styles.actionText, fontSize: "0.8rem" }}>
          Evaluación del {fmtFecha(resultado.fecha_evaluacion)}. Este resultado es un tamizaje para
          orientar tu acompañamiento, no es un diagnóstico.
        </p>

        {resultado.nivel_riesgo === "CRITICO" && (
          <div style={{ ...styles.crisisBox, marginBottom: "1rem" }}>
            <strong>¿Sientes que no puedes más o estás en peligro?</strong> No esperes a tu cita:
            llama ahora a la <strong>Línea de la Vida {TELEFONO_CRISIS}</strong> (gratuita, 24
            horas) o al <strong>911</strong>.
          </div>
        )}

        {recomendarCita &&
          (tieneCita ? (
            <div style={styles.okBox}>
              Ya tienes una cita agendada. Puedes verla en "Mis citas".
            </div>
          ) : (
            <button onClick={onAgendar} style={styles.startSurveyBtn}>
              {resultado.requiere_cita_obligatoria ? "Agendar mi cita (obligatoria)" : "Agendar una cita"}
            </button>
          ))}
      </div>

      <div style={styles.actionCard}>
        <h3 style={styles.subtitulo}>📊 Resultado por área</h3>
        <BarrasBloques bloques={resultado.bloques} />
      </div>
    </>
  );
}
