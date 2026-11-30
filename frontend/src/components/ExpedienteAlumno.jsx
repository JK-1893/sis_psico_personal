// Expediente individual del alumno (vista del psicólogo / tutor)
import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { styles } from "../styles.js";
import {
  ORIGEN_CITA,
  fmtFecha,
  fmtFechaHora,
  nombreSemestre,
  opcionesRespuesta,
  surveyQuestions,
} from "../datos.js";
import { imprimirExpediente } from "../reportes.js";
import BarrasBloques from "./BarrasBloques.jsx";
import { EstadoCitaTag, NivelTag } from "./Etiquetas.jsx";
import SelectorHorario from "./SelectorHorario.jsx";

const RESPUESTA_RAPIDA = 2; // segundos: una respuesta más rápida puede indicar que no leyó la pregunta

export default function ExpedienteAlumno({ alumnoId, personal, onVolver, onCambio }) {
  const [exp, setExp] = useState(null);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState({ tipo: "", texto: "" });
  const [nota, setNota] = useState("");
  const [nivelNota, setNivelNota] = useState("MEDIO");
  const [fechaCita, setFechaCita] = useState(null);
  const [motivoCita, setMotivoCita] = useState("");
  const [versionSelector, setVersionSelector] = useState(0);
  const [verRespuestas, setVerRespuestas] = useState(false);

  const cargar = useCallback(() => {
    api(`/panel/alumno/${alumnoId}`)
      .then((d) => {
        setExp(d);
        if (d.resultados[0]) setNivelNota(d.resultados[0].nivel_riesgo);
      })
      .catch((e) => setError(e.message));
  }, [alumnoId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const aviso = (tipo, texto) => setMensaje({ tipo, texto });

  const cambiarTutor = async (valor) => {
    try {
      await api(`/panel/alumno/${alumnoId}/tutor`, {
        method: "PUT",
        body: { tutor_id: valor ? Number(valor) : null },
      });
      aviso("ok", "Tutor actualizado.");
      cargar();
      onCambio?.();
    } catch (e) {
      aviso("error", e.message);
    }
  };

  const guardarNota = async (e) => {
    e.preventDefault();
    try {
      await api(`/panel/alumno/${alumnoId}/notas`, {
        method: "POST",
        body: { nota_clinica: nota, nivel_riesgo_actual: nivelNota },
      });
      setNota("");
      aviso("ok", "Nota guardada en el expediente.");
      cargar();
    } catch (ex) {
      aviso("error", ex.message);
    }
  };

  const agendar = async (e) => {
    e.preventDefault();
    if (!fechaCita) return;
    try {
      await api(`/panel/alumno/${alumnoId}/citas`, {
        method: "POST",
        body: { fecha_hora: fechaCita, motivo: motivoCita },
      });
      setFechaCita(null);
      setMotivoCita("");
      setVersionSelector((v) => v + 1);
      aviso("ok", "Cita agendada.");
      cargar();
      onCambio?.();
    } catch (ex) {
      aviso("error", ex.message);
    }
  };

  if (error) {
    return (
      <>
        <button onClick={onVolver} style={styles.volverBtn}>
          ← Volver
        </button>
        <div style={styles.errorBox}>{error}</div>
      </>
    );
  }
  if (!exp) return <p style={styles.vacio}>Cargando expediente...</p>;

  const a = exp.alumno;
  const ultimo = exp.resultados[0];

  return (
    <>
      <button onClick={onVolver} style={styles.volverBtn}>
        ← Volver
      </button>

      {mensaje.texto && (
        <div style={mensaje.tipo === "ok" ? styles.okBox : styles.errorBox}>{mensaje.texto}</div>
      )}

      {/* Datos generales */}
      <div style={styles.actionCard}>
        <div style={styles.actionHeader}>
          <div>
            <h2 style={styles.actionTitle}>📂 {a.nombre}</h2>
            <p style={{ ...styles.statEtiqueta, marginTop: "0.25rem" }}>
              {a.no_control} · {a.carrera} · {nombreSemestre(a.semestre)}
            </p>
          </div>
          <div style={styles.fila}>
            <NivelTag nivel={a.nivel_riesgo} />
            <button onClick={() => imprimirExpediente(exp)} style={styles.pdfExpBtn}>
              📥 PDF Expediente
            </button>
          </div>
        </div>
        <div style={styles.dosColumnas}>
          <div style={styles.infoBox}>
            📞 {a.telefono || "Sin teléfono"}
            <br />
            ✉️ {a.email}
          </div>
          <div style={styles.inputGroup}>
            <label style={styles.label}>Tutor / psicólogo asignado</label>
            <select
              style={styles.input}
              value={a.tutor_id || ""}
              onChange={(e) => cambiarTutor(e.target.value)}
            >
              <option value="">Por asignar</option>
              {personal.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Evaluaciones */}
      <div style={styles.dosColumnas}>
        <div style={styles.actionCard}>
          <h3 style={styles.subtitulo}>
            📊 Última evaluación {ultimo ? `· ${fmtFecha(ultimo.fecha_evaluacion)}` : ""}
          </h3>
          {ultimo ? (
            <>
              <BarrasBloques bloques={ultimo.bloques} />
              {ultimo.alertas.length > 0 && (
                <div style={{ ...styles.crisisBox, marginTop: "1rem" }}>
                  {ultimo.alertas.map((t) => (
                    <div key={t}>⚠️ {t}</div>
                  ))}
                </div>
              )}
              {ultimo.pide_apoyo && (
                <div style={{ ...styles.infoBox, marginTop: "0.75rem" }}>
                  🙋 El alumno indicó que le gustaría recibir acompañamiento.
                </div>
              )}
            </>
          ) : (
            <p style={styles.vacio}>Aún no contesta la evaluación.</p>
          )}
        </div>

        <div style={styles.actionCard}>
          <h3 style={styles.subtitulo}>🗂️ Historial</h3>
          {exp.resultados.length === 0 ? (
            <p style={styles.vacio}>Sin evaluaciones.</p>
          ) : (
            exp.resultados.map((r) => (
              <div key={r.id} style={styles.itemLista}>
                <span style={{ color: "#4C1D95", fontSize: "0.88rem" }}>
                  {fmtFecha(r.fecha_evaluacion)}
                  <small style={{ color: "#6B7280" }}>
                    {" "}
                    · {r.puntaje_total}/{r.puntaje_maximo}
                  </small>
                </span>
                <NivelTag nivel={r.nivel_riesgo} />
              </div>
            ))
          )}
        </div>
      </div>

      {/* Respuestas con el tiempo de cada una */}
      {exp.ultimas_respuestas.length > 0 && (
        <div style={styles.actionCard}>
          <div style={styles.actionHeader}>
            <h3 style={{ ...styles.subtitulo, margin: 0 }}>⏱️ Respuestas y tiempos</h3>
            <button onClick={() => setVerRespuestas(!verRespuestas)} style={styles.btnChico}>
              {verRespuestas ? "Ocultar" : "Ver respuestas"}
            </button>
          </div>
          {verRespuestas && (
            <div style={styles.tablaScroll}>
              <table style={styles.table}>
                <thead>
                  <tr style={{ textAlign: "left", borderBottom: "1px solid #E9D5FF" }}>
                    <th style={styles.th}>#</th>
                    <th style={styles.th}>Reactivo</th>
                    <th style={styles.th}>Respuesta</th>
                    <th style={styles.th}>Tiempo</th>
                  </tr>
                </thead>
                <tbody>
                  {exp.ultimas_respuestas.map((r) => {
                    const q = surveyQuestions.find((s) => s.id === r.pregunta_id);
                    const rapida = r.tiempo_segundos < RESPUESTA_RAPIDA;
                    return (
                      <tr key={r.pregunta_id}>
                        <td style={styles.td}>{r.pregunta_id}</td>
                        <td style={styles.td}>{q?.text}</td>
                        <td style={styles.td}>{opcionesRespuesta[r.respuesta]}</td>
                        <td style={{ ...styles.td, color: rapida ? "#D97706" : undefined }}>
                          {r.tiempo_segundos} s{rapida ? " ⚡" : ""}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p style={{ ...styles.statEtiqueta, marginTop: "0.5rem" }}>
                ⚡ Respuesta en menos de {RESPUESTA_RAPIDA} segundos: puede indicar que no leyó la
                pregunta con atención.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Notas de evolución */}
      <div style={styles.actionCard}>
        <h3 style={styles.subtitulo}>📝 Notas de evolución</h3>
        <form onSubmit={guardarNota} style={styles.form}>
          <textarea
            style={styles.textarea}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            placeholder="Observaciones de la sesión, acuerdos, seguimiento..."
            minLength={3}
            required
          />
          <div style={styles.fila}>
            <select
              style={styles.input}
              value={nivelNota}
              onChange={(e) => setNivelNota(e.target.value)}
            >
              <option value="BAJO">Nivel actual: Estable</option>
              <option value="MEDIO">Nivel actual: Riesgo medio</option>
              <option value="CRITICO">Nivel actual: Riesgo alto</option>
            </select>
            <button type="submit" style={styles.btnPrimario}>
              Guardar nota
            </button>
          </div>
        </form>
        <div style={{ marginTop: "1rem" }}>
          {exp.notas.length === 0 ? (
            <p style={styles.vacio}>Sin notas todavía.</p>
          ) : (
            exp.notas.map((n) => (
              <div key={n.id} style={{ ...styles.itemLista, alignItems: "flex-start" }}>
                <div style={{ flex: 1 }}>
                  <p style={{ ...styles.statEtiqueta, margin: "0 0 0.3rem 0" }}>
                    {fmtFechaHora(n.fecha_registro)} · {n.orientador_nombre || "Personal"}
                  </p>
                  <p style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: "0.88rem" }}>
                    {n.nota_clinica}
                  </p>
                </div>
                <NivelTag nivel={n.nivel_riesgo_actual} />
              </div>
            ))
          )}
        </div>
      </div>

      {/* Citas */}
      <div style={styles.dosColumnas}>
        <div style={styles.actionCard}>
          <h3 style={styles.subtitulo}>📅 Citas</h3>
          {exp.citas.length === 0 ? (
            <p style={styles.vacio}>Sin citas.</p>
          ) : (
            exp.citas.map((c) => (
              <div key={c.id} style={styles.itemLista}>
                <div>
                  <strong style={{ color: "#4C1D95", fontSize: "0.88rem" }}>
                    {fmtFechaHora(c.fecha_hora)}
                  </strong>
                  <p style={{ ...styles.statEtiqueta, marginTop: "0.15rem" }}>
                    {ORIGEN_CITA[c.origen_cita] || c.origen_cita}
                  </p>
                  {c.motivo && (
                    <p style={{ margin: "0.2rem 0 0 0", fontSize: "0.8rem" }}>“{c.motivo}”</p>
                  )}
                </div>
                <EstadoCitaTag estado={c.estado} />
              </div>
            ))
          )}
        </div>

        <div style={styles.actionCard}>
          <h3 style={styles.subtitulo}>➕ Agendarle una cita</h3>
          <form onSubmit={agendar} style={styles.form}>
            <SelectorHorario key={versionSelector} valor={fechaCita} onCambio={setFechaCita} />
            <input
              style={styles.input}
              placeholder="Motivo (opcional)"
              maxLength={500}
              value={motivoCita}
              onChange={(e) => setMotivoCita(e.target.value)}
            />
            <button
              type="submit"
              style={{ ...styles.btnPrimario, opacity: fechaCita ? 1 : 0.6 }}
              disabled={!fechaCita}
            >
              Agendar cita
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
