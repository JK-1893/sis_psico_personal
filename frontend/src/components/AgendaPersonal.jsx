// Agenda de citas del departamento (vista del personal)
import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { styles } from "../styles.js";
import { ORIGEN_CITA, fmtFecha, fmtHora, isoDia } from "../datos.js";
import { EstadoCitaTag, NivelTag } from "./Etiquetas.jsx";

const FILTROS = [
  { clave: "hoy", texto: "Hoy" },
  { clave: "proximas", texto: "Próximas" },
  { clave: "pendientes", texto: "Pendientes" },
  { clave: "todas", texto: "Todas" },
];

function rutaFiltro(filtro) {
  const hoy = isoDia(new Date());
  if (filtro === "hoy") return `/panel/citas?desde=${hoy}&hasta=${hoy}`;
  if (filtro === "proximas") return `/panel/citas?desde=${hoy}`;
  if (filtro === "pendientes") return "/panel/citas?estado=PENDIENTE";
  return "/panel/citas";
}

export default function AgendaPersonal({ onAbrirAlumno }) {
  const [filtro, setFiltro] = useState("proximas");
  const [citas, setCitas] = useState([]);
  const [error, setError] = useState("");
  const [observaciones, setObservaciones] = useState({});

  const cargar = useCallback(() => {
    api(rutaFiltro(filtro))
      .then((c) => {
        setCitas(c);
        setError("");
      })
      .catch((e) => setError(e.message));
  }, [filtro]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const cambiarEstado = async (cita, estado) => {
    if (estado === "CANCELADA" && !window.confirm("¿Cancelar esta cita?")) return;
    try {
      await api(`/panel/citas/${cita.id}`, {
        method: "PATCH",
        body: { estado, notas_confirmacion: observaciones[cita.id] ?? cita.notas_confirmacion ?? "" },
      });
      cargar();
    } catch (e) {
      setError(e.message);
    }
  };

  // Agrupar por día
  const porDia = {};
  citas.forEach((c) => {
    const dia = c.fecha_hora.slice(0, 10);
    (porDia[dia] = porDia[dia] || []).push(c);
  });

  return (
    <div style={styles.actionCard}>
      <div style={styles.actionHeader}>
        <h2 style={styles.actionTitle}>📅 Agenda de citas</h2>
        <div style={styles.fila}>
          {FILTROS.map((f) => (
            <button
              key={f.clave}
              onClick={() => setFiltro(f.clave)}
              style={{ ...styles.tabBtn, ...(filtro === f.clave ? styles.tabBtnActivo : {}) }}
            >
              {f.texto}
            </button>
          ))}
        </div>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      {citas.length === 0 ? (
        <p style={styles.vacio}>No hay citas con este filtro.</p>
      ) : (
        Object.entries(porDia).map(([dia, lista]) => (
          <div key={dia} style={{ marginBottom: "1.25rem" }}>
            <h4 style={{ margin: "0.5rem 0", color: "#6D28D9", textTransform: "capitalize" }}>
              {fmtFecha(`${dia}T12:00`)}
            </h4>
            {lista.map((c) => (
              <div key={c.id} style={{ ...styles.itemLista, alignItems: "flex-start" }}>
                <div style={{ flex: 1, minWidth: "220px" }}>
                  <div style={styles.fila}>
                    <strong style={{ color: "#4C1D95" }}>{fmtHora(c.fecha_hora)}</strong>
                    <button
                      onClick={() => onAbrirAlumno(c.estudiante_id)}
                      style={{ ...styles.toggleBtn, fontSize: "0.9rem" }}
                    >
                      {c.estudiante_nombre}
                    </button>
                    <NivelTag nivel={c.nivel_riesgo} />
                  </div>
                  <p style={{ ...styles.statEtiqueta, marginTop: "0.2rem" }}>
                    {c.estudiante_no_control} · {c.estudiante_carrera} · 📞{" "}
                    {c.estudiante_telefono || "—"}
                  </p>
                  <p style={{ ...styles.statEtiqueta, marginTop: "0.1rem" }}>
                    {ORIGEN_CITA[c.origen_cita] || c.origen_cita}
                    {c.orientador_nombre ? ` · Atiende: ${c.orientador_nombre}` : ""}
                  </p>
                  {c.motivo && (
                    <p style={{ margin: "0.3rem 0 0 0", fontSize: "0.82rem" }}>“{c.motivo}”</p>
                  )}
                  {c.estado === "PENDIENTE" ? (
                    <input
                      style={{ ...styles.input, marginTop: "0.5rem", width: "100%" }}
                      placeholder="Observaciones (opcional)"
                      value={observaciones[c.id] ?? c.notas_confirmacion ?? ""}
                      onChange={(e) =>
                        setObservaciones((o) => ({ ...o, [c.id]: e.target.value }))
                      }
                    />
                  ) : (
                    c.notas_confirmacion && (
                      <p style={{ margin: "0.3rem 0 0 0", fontSize: "0.8rem", color: "#6B7280" }}>
                        Obs.: {c.notas_confirmacion}
                      </p>
                    )
                  )}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem", alignItems: "flex-end" }}>
                  <EstadoCitaTag estado={c.estado} />
                  {c.estado === "PENDIENTE" && (
                    <div style={styles.fila}>
                      <button onClick={() => cambiarEstado(c, "ATENDIDA")} style={styles.btnChico}>
                        ✔ Atendida
                      </button>
                      <button onClick={() => cambiarEstado(c, "NO_ASISTIO")} style={styles.btnChico}>
                        No asistió
                      </button>
                      <button onClick={() => cambiarEstado(c, "CANCELADA")} style={styles.btnPeligro}>
                        Cancelar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ))
      )}
    </div>
  );
}
