// Monitoreo por carrera: globos de carrera, barras por semestre y tabla de expedientes
// (diseño original; ahora con datos reales del backend)
import { useState } from "react";
import { api } from "../api.js";
import { styles } from "../styles.js";
import {
  carrerasLista,
  fmtFechaHora,
  nivelInfo,
  nombreSemestre,
  semestresLista,
} from "../datos.js";
import {
  abrirVentanaReporte,
  imprimirExpediente,
  imprimirReporteCarrera,
} from "../reportes.js";

export default function PanelCarreras({ alumnos, busquedaGlobal, error, onAbrirAlumno }) {
  const [carreraSeleccionada, setCarreraSeleccionada] = useState(null);
  const [filtroNivel, setFiltroNivel] = useState("TODOS");

  // Se agregan los datos que usa el diseño (etiqueta, colores, semestre en texto)
  const lista = alumnos.map((a) => {
    const n = nivelInfo(a.nivel_riesgo);
    return {
      ...a,
      ...n,
      nivel: n.corto,
      matricula: a.no_control,
      semestreTxt: nombreSemestre(a.semestre),
      telefono: a.telefono || "Sin teléfono",
      tutor: a.tutor_nombre || "Por asignar",
    };
  });

  const query = busquedaGlobal.toLowerCase();
  const expedientesFiltrados = lista.filter((exp) => {
    const coincideNivel =
      filtroNivel === "TODOS" ||
      (filtroNivel === "SIN" ? !exp.nivel_riesgo : exp.nivel_riesgo === filtroNivel);
    const texto = `${exp.nombre} ${exp.matricula} ${exp.carrera || ""} ${exp.semestreTxt}`.toLowerCase();
    return coincideNivel && texto.includes(query);
  });

  // La pestaña del reporte se abre antes de pedir los datos para que el navegador no la bloquee
  const descargarExpediente = (id) => {
    const ventana = abrirVentanaReporte();
    api(`/panel/alumno/${id}`)
      .then((exp) => imprimirExpediente(exp, ventana))
      .catch((e) => {
        ventana?.close();
        alert(e.message);
      });
  };

  return (
    <div style={styles.actionCard}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "1rem",
          flexWrap: "wrap",
          marginBottom: "1rem",
        }}
      >
        <div>
          <h2 style={styles.actionTitle}>Monitoreo de Carreras, Semestres y Expedientes</h2>
          <p style={styles.actionText}>
            Selecciona una carrera para desplegar su estado académico, barra de progreso y listas de
            alumnos. Da clic en un alumno para abrir su expediente.
          </p>
        </div>
        <select
          style={styles.input}
          value={filtroNivel}
          onChange={(e) => setFiltroNivel(e.target.value)}
        >
          <option value="TODOS">Todos los niveles</option>
          <option value="CRITICO">Riesgo alto</option>
          <option value="MEDIO">Riesgo medio</option>
          <option value="BAJO">Estable</option>
          <option value="SIN">Sin evaluar</option>
        </select>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      <div style={styles.carrerasGrid}>
        {carrerasLista.map((carrera) => {
          const isSelected = carreraSeleccionada === carrera.id;
          const alumnosDeCarrera = expedientesFiltrados.filter(
            (exp) => exp.carrera === carrera.id,
          );

          return (
            <div key={carrera.id}>
              <div
                onClick={() =>
                  setCarreraSeleccionada(isSelected ? null : carrera.id)
                }
                style={{
                  ...styles.globoCarrera,
                  backgroundColor: isSelected ? "#EDE9FE" : "#FAF7FF",
                  borderColor: isSelected ? "#7C3AED" : "#E9D5FF",
                  boxShadow: isSelected
                    ? "0 4px 12px rgba(109, 40, 217, 0.15)"
                    : "none",
                }}
              >
                <span style={{ fontSize: "1.5rem" }}>{carrera.icono}</span>
                <div style={{ flex: 1 }}>
                  <strong style={{ fontSize: "0.95rem", color: "#4C1D95" }}>
                    {carrera.nombre}
                  </strong>
                  <p
                    style={{
                      fontSize: "0.78rem",
                      color: "#6B7280",
                      margin: "0.2rem 0 0 0",
                    }}
                  >
                    {isSelected
                      ? "Ocultar detalles ▲"
                      : "Ver semestres, progreso y expedientes de alumnos ▼"}
                  </p>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    imprimirReporteCarrera(
                      carrera.nombre,
                      lista.filter((a) => a.carrera === carrera.id),
                    );
                  }}
                  style={styles.pdfBtn}
                  title="Descargar Reporte PDF de Carrera"
                >
                  📄 PDF Carrera
                </button>
              </div>

              {isSelected && (
                <div style={styles.desplegableSemestres}>
                  <h4
                    style={{
                      margin: "0 0 0.75rem 0",
                      color: "#6D28D9",
                      fontSize: "0.95rem",
                    }}
                  >
                    📊 Semestres y Barras de Progreso General -{" "}
                    {carrera.nombre}
                  </h4>
                  <div style={styles.semesterGrid}>
                    {semestresLista.map((sem, idx) => {
                      // Datos reales: alumnos del semestre y cuántos ya se evaluaron
                      const delSemestre = lista.filter(
                        (exp) =>
                          exp.carrera === carrera.id && exp.semestreTxt === sem,
                      );
                      const evaluados = delSemestre.filter((exp) => exp.nivel);
                      const porcentajeProgreso = delSemestre.length
                        ? Math.round((evaluados.length / delSemestre.length) * 100)
                        : 0;
                      // Se muestra el nivel más alto presente, para priorizar la atención
                      const riskLevel = evaluados.some((x) => x.nivel === "Alto")
                        ? "Alto"
                        : evaluados.some((x) => x.nivel === "Medio")
                          ? "Medio"
                          : evaluados.length
                            ? "Bajo"
                            : "Sin datos";
                      const color =
                        riskLevel === "Alto"
                          ? "#EF4444"
                          : riskLevel === "Medio"
                            ? "#F59E0B"
                            : riskLevel === "Bajo"
                              ? "#10B981"
                              : "#9CA3AF";
                      return (
                        <div key={idx} style={styles.semesterCard}>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              marginBottom: "0.2rem",
                            }}
                          >
                            <strong
                              style={{
                                fontSize: "0.78rem",
                                color: "#4C1D95",
                              }}
                            >
                              {sem}
                            </strong>
                            <span
                              style={{
                                fontSize: "0.7rem",
                                fontWeight: "700",
                                color: color,
                              }}
                            >
                              {riskLevel}
                            </span>
                          </div>
                          <div
                            style={{
                              fontSize: "0.68rem",
                              color: "#6B7280",
                              marginBottom: "0.3rem",
                            }}
                          >
                            Progreso: {porcentajeProgreso}% evaluado (
                            {evaluados.length}/{delSemestre.length})
                          </div>
                          <div
                            style={{
                              width: "100%",
                              height: "6px",
                              backgroundColor: "#E9D5FF",
                              borderRadius: "4px",
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                width: `${porcentajeProgreso}%`,
                                backgroundColor: color,
                                height: "100%",
                              }}
                            ></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div
                    style={{
                      marginTop: "1.5rem",
                      borderTop: "1px solid #DDD6FE",
                      paddingTop: "1rem",
                    }}
                  >
                    <h4
                      style={{
                        margin: "0 0 0.5rem 0",
                        color: "#4C1D95",
                        fontSize: "0.95rem",
                      }}
                    >
                      📂 Expedientes de Alumnos Registrados
                    </h4>
                    <div style={styles.tablaScroll}>
                    <table style={styles.table}>
                      <thead>
                        <tr
                          style={{
                            textAlign: "left",
                            borderBottom: "1px solid #E9D5FF",
                          }}
                        >
                          <th style={styles.th}>Alumno / Matrícula</th>
                          <th style={styles.th}>Semestre</th>
                          <th style={styles.th}>Contacto</th>
                          <th style={styles.th}>Tutor Asignado</th>
                          <th style={styles.th}>Estado</th>
                          <th style={styles.th}>Acción PDF</th>
                        </tr>
                      </thead>
                      <tbody>
                        {alumnosDeCarrera.length > 0 ? (
                          alumnosDeCarrera.map((exp) => (
                            <tr
                              key={exp.id}
                              style={styles.filaClick}
                              onClick={() => onAbrirAlumno(exp.id)}
                              title="Abrir expediente"
                            >
                              <td style={styles.td}>
                                <strong>{exp.nombre}</strong>
                                <br />
                                <small style={{ color: "#7C3AED" }}>
                                  {exp.matricula}
                                </small>
                              </td>
                              <td style={styles.td}>{exp.semestreTxt}</td>
                              <td style={styles.td}>
                                {exp.telefono}
                                <br />
                                <small>{exp.email}</small>
                              </td>
                              <td style={styles.td}>
                                {exp.tutor}
                                {exp.cita_pendiente && (
                                  <>
                                    <br />
                                    <small style={{ color: "#6D28D9" }}>
                                      📅 {fmtFechaHora(exp.cita_pendiente)}
                                    </small>
                                  </>
                                )}
                              </td>
                              <td style={styles.td}>
                                <span
                                  style={{
                                    ...styles.badgeTag,
                                    backgroundColor:
                                      exp.bgEstado || "#FEF3C7",
                                    color: exp.colorEstado || "#D97706",
                                  }}
                                >
                                  {exp.estado}
                                </span>
                              </td>
                              <td style={styles.td}>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    descargarExpediente(exp.id);
                                  }}
                                  style={styles.pdfExpBtn}
                                  title="Descargar PDF de este Expediente"
                                >
                                  📥 PDF Alumno
                                </button>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td
                              colSpan="6"
                              style={{
                                textAlign: "center",
                                padding: "1rem",
                                color: "#6B7280",
                                fontSize: "0.85rem",
                              }}
                            >
                              No hay alumnos registrados en esta carrera con
                              los filtros actuales.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
