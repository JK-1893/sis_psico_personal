// Recursos de apoyo: respiración guiada, consejos y contactos
import { useEffect, useState } from "react";
import { styles } from "../styles.js";
import { TELEFONO_CRISIS } from "../datos.js";

// Respiración 4-4-6: inhala 4 s, sostén 4 s, exhala 6 s
const FASES = [
  { texto: "Inhala", segundos: 4, escala: 1.35 },
  { texto: "Sostén", segundos: 4, escala: 1.35 },
  { texto: "Exhala", segundos: 6, escala: 1 },
];

function Respiracion() {
  const [activo, setActivo] = useState(false);
  const [fase, setFase] = useState(0);
  const [ciclos, setCiclos] = useState(0);

  useEffect(() => {
    if (!activo) return;
    const t = setTimeout(() => {
      if (fase === FASES.length - 1) setCiclos((c) => c + 1);
      setFase((f) => (f + 1) % FASES.length);
    }, FASES[fase].segundos * 1000);
    return () => clearTimeout(t);
  }, [activo, fase]);

  const alternar = () => {
    if (!activo) {
      setFase(0);
      setCiclos(0);
    }
    setActivo(!activo);
  };

  const f = FASES[fase];
  return (
    <div style={{ textAlign: "center" }}>
      <div
        style={{
          ...styles.respiraCirculo,
          transform: `scale(${activo ? f.escala : 1})`,
          transitionDuration: `${f.segundos}s`,
        }}
      >
        {activo ? f.texto : "Listo"}
      </div>
      <p style={styles.actionText}>
        {activo ? `Ciclos completados: ${ciclos}` : "Haz al menos 4 ciclos para notar el cambio."}
      </p>
      <button onClick={alternar} style={activo ? styles.btnSecundario : styles.btnPrimario}>
        {activo ? "Detener" : "Comenzar respiración"}
      </button>
    </div>
  );
}

const CONSEJOS = [
  { icono: "😴", titulo: "Descanso", texto: "Intenta dormir 7-8 horas y a la misma hora. Evita pantallas 30 minutos antes de dormir." },
  { icono: "🗓️", titulo: "Organización", texto: "Divide los proyectos grandes en tareas pequeñas con fecha. Empieza por la más corta." },
  { icono: "🚶", titulo: "Movimiento", texto: "Caminar 20 minutos al día reduce la tensión y mejora la concentración." },
  { icono: "💬", titulo: "Habla con alguien", texto: "Platicar con una persona de confianza ayuda a ordenar lo que sientes." },
  { icono: "📵", titulo: "Pausas", texto: "Cada 50 minutos de estudio, toma 10 de descanso lejos del celular." },
  { icono: "🥗", titulo: "Alimentación", texto: "No te saltes comidas en temporada de exámenes; el cerebro necesita energía." },
];

export default function Recursos() {
  return (
    <>
      <div style={styles.actionCard}>
        <h2 style={{ ...styles.actionTitle, textAlign: "center" }}>🌬️ Respiración guiada</h2>
        <p style={{ ...styles.actionText, textAlign: "center" }}>
          Sigue el círculo: inhala mientras crece, sostén y exhala lento mientras se hace pequeño.
        </p>
        <Respiracion />
      </div>

      <div style={styles.actionCard}>
        <h3 style={styles.subtitulo}>💡 Consejos para el semestre</h3>
        <div style={styles.dosColumnas}>
          {CONSEJOS.map((c) => (
            <div key={c.titulo} style={styles.infoBox}>
              <strong>
                {c.icono} {c.titulo}
              </strong>
              <p style={{ margin: "0.3rem 0 0 0", color: "#6B7280" }}>{c.texto}</p>
            </div>
          ))}
        </div>
      </div>

      <div style={styles.actionCard}>
        <h3 style={styles.subtitulo}>📞 ¿Necesitas ayuda ahora?</h3>
        <div style={styles.crisisBox}>
          <p style={{ margin: "0 0 0.4rem 0" }}>
            <strong>Línea de la Vida: {TELEFONO_CRISIS}</strong> · gratuita, 24 horas, todos los días.
          </p>
          <p style={{ margin: "0 0 0.4rem 0" }}>
            <strong>Emergencias: 911</strong>
          </p>
          <p style={{ margin: 0 }}>
            También puedes acudir al Departamento de Psicología o con tu tutor en horario escolar.
          </p>
        </div>
      </div>
    </>
  );
}
