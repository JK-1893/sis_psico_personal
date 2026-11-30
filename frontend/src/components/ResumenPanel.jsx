// Inicio del panel: indicadores, alertas sin atender y riesgo por carrera
import { useEffect, useState } from "react";
import { api } from "../api.js";
import { styles } from "../styles.js";
import { NIVELES, fmtFecha, nombreSemestre } from "../datos.js";
import { NivelTag } from "./Etiquetas.jsx";

function Indicador({ numero, etiqueta, color }) {
  return (
    <div style={styles.statCard}>
      <p style={{ ...styles.statNumero, color: color || "#4C1D95" }}>{numero}</p>
      <p style={styles.statEtiqueta}>{etiqueta}</p>
    </div>
  );
}

export default function ResumenPanel({ onAbrirAlumno, onIrAgenda }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/panel/resumen")
      .then(setDatos)
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div style={styles.errorBox}>{error}</div>;
  if (!datos) return <p style={styles.vacio}>Cargando resumen...</p>;

  const pct = datos.total_alumnos ? Math.round((datos.evaluados / datos.total_alumnos) * 100) : 0;

  return (
    <>
      <div style={styles.statGrid}>
        <Indicador numero={datos.total_alumnos} etiqueta="Alumnos registrados" />
        <Indicador numero={`${pct}%`} etiqueta={`Evaluados (${datos.evaluados})`} />
        <Indicador
          numero={datos.por_nivel.CRITICO}
          etiqueta="En riesgo alto"
          color={NIVELES.CRITICO.colorEstado}
        />
        <Indicador
          numero={datos.por_nivel.MEDIO}
          etiqueta="En riesgo medio"
          color={NIVELES.MEDIO.colorEstado}
        />
        <div style={{ ...styles.statCard, cursor: "pointer" }} onClick={onIrAgenda}>
          <p style={styles.statNumero}>{datos.citas_hoy}</p>
          <p style={styles.statEtiqueta}>
            Citas hoy · {datos.citas_pendientes} pendientes →
          </p>
        </div>
      </div>

      <div style={styles.actionCard}>
        <div style={styles.actionHeader}>
          <h2 style={styles.actionTitle}>🚨 Atención prioritaria</h2>
          <span style={{ ...styles.badgeTag, backgroundColor: "#FEE2E2", color: "#DC2626" }}>
            {datos.alertas_sin_atender.length} sin cita
          </span>
        </div>
        <p style={styles.actionText}>
          Alumnos en riesgo alto o con alertas que todavía no tienen una cita agendada.
        </p>
        {datos.alertas_sin_atender.length === 0 ? (
          <div style={styles.okBox}>No hay alumnos pendientes de atención. 🎉</div>
        ) : (
          datos.alertas_sin_atender.map((a) => (
            <div
              key={a.id}
              style={{ ...styles.itemLista, cursor: "pointer" }}
              onClick={() => onAbrirAlumno(a.id)}
            >
              <div>
                <strong style={{ color: "#4C1D95" }}>{a.nombre}</strong>
                <p style={{ ...styles.statEtiqueta, marginTop: "0.15rem" }}>
                  {a.carrera} · {nombreSemestre(a.semestre)} · evaluado el{" "}
                  {fmtFecha(a.fecha_evaluacion)}
                </p>
                {a.alertas.map((t) => (
                  <p key={t} style={{ margin: "0.2rem 0 0 0", fontSize: "0.8rem", color: "#B91C1C" }}>
                    ⚠️ {t}
                  </p>
                ))}
              </div>
              <div style={styles.fila}>
                <NivelTag nivel={a.nivel_riesgo} />
                <span style={styles.btnChico}>Abrir expediente</span>
              </div>
            </div>
          ))
        )}
      </div>

      <div style={styles.actionCard}>
        <h3 style={styles.subtitulo}>📊 Riesgo por carrera</h3>
        {datos.por_carrera.length === 0 ? (
          <p style={styles.vacio}>Aún no hay alumnos registrados.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            {datos.por_carrera.map((c) => (
              <div key={c.carrera}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.3rem", gap: "1rem" }}>
                  <strong style={{ fontSize: "0.85rem", color: "#4C1D95" }}>{c.carrera}</strong>
                  <span style={{ fontSize: "0.75rem", color: "#6B7280", whiteSpace: "nowrap" }}>
                    {c.evaluados}/{c.alumnos} evaluados
                  </span>
                </div>
                {/* Barra apilada: alto, medio, estable y sin evaluar */}
                <div style={{ ...styles.barraFondo, display: "flex", height: "10px" }}>
                  {["CRITICO", "MEDIO", "BAJO"].map((n) => (
                    <div
                      key={n}
                      title={`${NIVELES[n].estado}: ${c[n]}`}
                      style={{ width: `${(c[n] / c.alumnos) * 100}%`, backgroundColor: NIVELES[n].barra }}
                    />
                  ))}
                </div>
              </div>
            ))}
            <div style={{ ...styles.fila, fontSize: "0.75rem", color: "#6B7280" }}>
              {["CRITICO", "MEDIO", "BAJO"].map((n) => (
                <span key={n}>
                  <span style={{ color: NIVELES[n].barra }}>■</span> {NIVELES[n].estado}
                </span>
              ))}
              <span>
                <span style={{ color: "#EDE9FE" }}>■</span> Sin evaluar
              </span>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
