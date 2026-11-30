// Reportes imprimibles. Se abren en una pestaña nueva con la ventana de impresión:
// ahí se elige "Guardar como PDF". No necesita librerías extra.
import {
  ESTADOS_CITA,
  fmtFecha,
  fmtFechaHora,
  nivelInfo,
  nombreSemestre,
  opcionesRespuesta,
  surveyQuestions,
} from "./datos.js";

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const CSS = `
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Roboto, sans-serif; color: #1F2937; margin: 32px; font-size: 13px; }
  h1 { color: #4C1D95; font-size: 20px; margin: 0 0 4px; }
  h2 { color: #6D28D9; font-size: 15px; margin: 22px 0 8px; border-bottom: 1px solid #E9D5FF; padding-bottom: 4px; }
  .sub { color: #6B7280; margin: 0 0 16px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; background: #FAF7FF; color: #4C1D95; font-size: 12px; }
  th, td { padding: 6px 8px; border-bottom: 1px solid #EDE9FE; vertical-align: top; }
  .tag { display: inline-block; padding: 2px 8px; border-radius: 10px; font-weight: 700; font-size: 11px; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  .box { border: 1px solid #E9D5FF; border-radius: 10px; padding: 10px; }
  .num { font-size: 20px; font-weight: 800; color: #4C1D95; }
  .nota { white-space: pre-wrap; }
  .pie { margin-top: 28px; color: #6B7280; font-size: 11px; border-top: 1px solid #E9D5FF; padding-top: 8px; }
  @media print { body { margin: 12mm; } }
`;

const tag = (nivel) => {
  const n = nivelInfo(nivel);
  return `<span class="tag" style="background:${n.bgEstado};color:${n.colorEstado}">${esc(n.estado)}</span>`;
};

// "ventana" permite abrir la pestaña antes de cargar los datos (si no, el navegador la bloquea)
export function abrirVentanaReporte() {
  return window.open("", "_blank");
}

function abrir(titulo, cuerpo, ventana) {
  const w = ventana || window.open("", "_blank");
  if (!w) {
    alert("Tu navegador bloqueó la ventana del reporte. Permite las ventanas emergentes para este sitio.");
    return;
  }
  w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
    <style>${CSS}</style></head><body>${cuerpo}
    <p class="pie">Documento confidencial. Generado el ${esc(new Date().toLocaleString("es-MX"))} por Portal SanaMente.
    El resultado de la evaluación es un tamizaje para priorizar la atención, no un diagnóstico.</p>
    <script>window.onload = () => window.print();</script></body></html>`);
  w.document.close();
}

// Reporte de una carrera: resumen y lista de alumnos
export function imprimirReporteCarrera(carrera, alumnos, ventana) {
  const cuenta = { CRITICO: 0, MEDIO: 0, BAJO: 0 };
  alumnos.forEach((a) => a.nivel_riesgo && (cuenta[a.nivel_riesgo] += 1));
  const evaluados = cuenta.CRITICO + cuenta.MEDIO + cuenta.BAJO;
  const filas = alumnos
    .map(
      (a) => `<tr><td><strong>${esc(a.nombre)}</strong><br>${esc(a.no_control)}</td>
        <td>${esc(nombreSemestre(a.semestre))}</td>
        <td>${esc(a.telefono || "")}<br>${esc(a.email || "")}</td>
        <td>${esc(a.tutor_nombre || "Por asignar")}</td>
        <td>${tag(a.nivel_riesgo)}</td>
        <td>${a.fecha_evaluacion ? esc(fmtFecha(a.fecha_evaluacion)) : "—"}</td></tr>`,
    )
    .join("");
  abrir(
    `Reporte ${carrera}`,
    `<h1>Reporte de bienestar · ${esc(carrera)}</h1>
     <p class="sub">Departamento de Psicología y Tutorías</p>
     <div class="grid">
       <div class="box"><div class="num">${alumnos.length}</div>Alumnos registrados</div>
       <div class="box"><div class="num">${evaluados}</div>Evaluados</div>
       <div class="box"><div class="num">${cuenta.CRITICO}</div>Riesgo alto</div>
       <div class="box"><div class="num">${cuenta.MEDIO}</div>Riesgo medio</div>
     </div>
     <h2>Alumnos</h2>
     <table><thead><tr><th>Alumno</th><th>Semestre</th><th>Contacto</th><th>Tutor</th><th>Estado</th><th>Evaluación</th></tr></thead>
     <tbody>${filas || '<tr><td colspan="6">Sin alumnos registrados.</td></tr>'}</tbody></table>`,
    ventana,
  );
}

// Expediente completo de un alumno
export function imprimirExpediente(exp, ventana) {
  const a = exp.alumno;
  const r = exp.resultados[0];
  const bloques = r?.bloques?.length
    ? `<table><thead><tr><th>Bloque</th><th>Puntaje</th><th>Nivel</th></tr></thead><tbody>${r.bloques
        .map((b) => `<tr><td>${esc(b.nombre)}</td><td>${b.puntaje} / ${b.maximo}</td><td>${tag(b.nivel)}</td></tr>`)
        .join("")}</tbody></table>`
    : "<p>Sin evaluación registrada.</p>";
  const alertas = r?.alertas?.length
    ? `<p><strong>Alertas:</strong> ${r.alertas.map(esc).join("; ")}</p>`
    : "";
  const respuestas = exp.ultimas_respuestas
    .map((x) => {
      const q = surveyQuestions.find((s) => s.id === x.pregunta_id);
      return `<tr><td>${x.pregunta_id}</td><td>${esc(q?.text || "")}</td><td>${esc(opcionesRespuesta[x.respuesta] || x.respuesta)}</td><td>${x.tiempo_segundos} s</td></tr>`;
    })
    .join("");
  const historial = exp.resultados
    .map((x) => `<tr><td>${esc(fmtFecha(x.fecha_evaluacion))}</td><td>${x.puntaje_total} / ${x.puntaje_maximo}</td><td>${tag(x.nivel_riesgo)}</td></tr>`)
    .join("");
  const citas = exp.citas
    .map(
      (c) => `<tr><td>${esc(fmtFechaHora(c.fecha_hora))}</td><td>${esc(ESTADOS_CITA[c.estado]?.texto || c.estado)}</td>
        <td>${esc(c.motivo || "")}</td><td>${esc(c.notas_confirmacion || "")}</td></tr>`,
    )
    .join("");
  const notas = exp.notas
    .map(
      (n) => `<tr><td>${esc(fmtFechaHora(n.fecha_registro))}<br>${esc(n.orientador_nombre || "")}</td>
        <td>${tag(n.nivel_riesgo_actual)}</td><td class="nota">${esc(n.nota_clinica)}</td></tr>`,
    )
    .join("");

  abrir(
    `Expediente ${a.nombre}`,
    `<h1>Expediente · ${esc(a.nombre)}</h1>
     <p class="sub">${esc(a.no_control)} · ${esc(a.carrera || "")} · ${esc(nombreSemestre(a.semestre))}</p>
     <table><tbody>
       <tr><th>Correo</th><td>${esc(a.email || "")}</td><th>Teléfono</th><td>${esc(a.telefono || "")}</td></tr>
       <tr><th>Tutor asignado</th><td>${esc(a.tutor_nombre || "Por asignar")}</td><th>Estado actual</th><td>${tag(a.nivel_riesgo)}</td></tr>
     </tbody></table>
     <h2>Última evaluación ${r ? "· " + esc(fmtFecha(r.fecha_evaluacion)) : ""}</h2>
     ${bloques}${alertas}
     <h2>Historial de evaluaciones</h2>
     <table><thead><tr><th>Fecha</th><th>Puntaje</th><th>Nivel</th></tr></thead><tbody>${historial || '<tr><td colspan="3">Sin evaluaciones.</td></tr>'}</tbody></table>
     <h2>Notas de evolución</h2>
     <table><thead><tr><th>Fecha</th><th>Nivel</th><th>Nota</th></tr></thead><tbody>${notas || '<tr><td colspan="3">Sin notas.</td></tr>'}</tbody></table>
     <h2>Citas</h2>
     <table><thead><tr><th>Fecha</th><th>Estado</th><th>Motivo</th><th>Observaciones</th></tr></thead><tbody>${citas || '<tr><td colspan="4">Sin citas.</td></tr>'}</tbody></table>
     <h2>Respuestas de la última evaluación</h2>
     <table><thead><tr><th>#</th><th>Reactivo</th><th>Respuesta</th><th>Tiempo</th></tr></thead><tbody>${respuestas || '<tr><td colspan="4">Sin respuestas.</td></tr>'}</tbody></table>`,
    ventana,
  );
}
