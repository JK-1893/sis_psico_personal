// Datos fijos del sistema: preguntas, carreras, semestres, niveles y fechas

export const surveyQuestions = [
  {
    id: 1,
    block: "1. Bienestar Emocional",
    text: "Poco interés o placer en hacer las cosas que habitualmente disfrutaba.",
  },
  {
    id: 2,
    block: "1. Bienestar Emocional",
    text: "Sentirme desanimado(a), deprimido(a) o sin esperanza.",
  },
  {
    id: 3,
    block: "1. Bienestar Emocional",
    text: "Dificultad para conciliar el sueño, mantenerme dormido(a) o dormir demasiado.",
  },
  {
    id: 4,
    block: "1. Bienestar Emocional",
    text: "Sentirme cansado(a) o con poca energía la mayor parte del tiempo.",
  },
  {
    id: 5,
    block: "1. Bienestar Emocional",
    text: "Poco apetito o comer en exceso debido al malestar emocional.",
  },
  {
    id: 6,
    block: "1. Bienestar Emocional",
    text: "Sentir que he fallado o que he decepcionado a mi familia o a mí mismo(a).",
  },
  {
    id: 7,
    block: "1. Bienestar Emocional",
    text: "Dificultad para concentrarme en cosas cotidianas o lecturas.",
  },
  {
    id: 8,
    block: "2. Ansiedad y Tensión",
    text: "Sentirme nervioso(a), ansioso(a) o con los nervios de punta.",
  },
  {
    id: 9,
    block: "2. Ansiedad y Tensión",
    text: "No poder parar o controlar las preocupaciones constantes.",
  },
  {
    id: 10,
    block: "2. Ansiedad y Tensión",
    text: "Preocuparme demasiado por diferentes situaciones al mismo tiempo.",
  },
  {
    id: 11,
    block: "2. Ansiedad y Tensión",
    text: "Dificultad para relajarme o calmar la tensión corporal.",
  },
  {
    id: 12,
    block: "2. Ansiedad y Tensión",
    text: "Sentirme tan inquieto(a) que me resulta difícil permanecer sentado(a).",
  },
  {
    id: 13,
    block: "2. Ansiedad y Tensión",
    text: "Sentir temor o sensación de pánico como si algo malo fuera a suceder.",
  },
  {
    id: 14,
    block: "2. Ansiedad y Tensión",
    text: "Presentar palpitaciones, temblores o sequedad en la boca ante la presión.",
  },
  {
    id: 15,
    block: "3. Estrés Académico",
    text: "Siento que la carga de trabajo y tareas escolares rebasan mi capacidad.",
  },
  {
    id: 16,
    block: "3. Estrés Académico",
    text: "Me preocupa constantemente mi rendimiento y el riesgo de reprobar materias.",
  },
  {
    id: 17,
    block: "3. Estrés Académico",
    text: "Experimento agobio o bloqueo mental ante la proximidad de exámenes o proyectos.",
  },
  {
    id: 18,
    block: "3. Estrés Académico",
    text: "He considerado dar de baja materias o abandonar temporalmente la carrera.",
  },
  {
    id: 19,
    block: "3. Estrés Académico",
    text: "Siento que el tiempo no me rinde para cumplir con mis deberes escolares y personales.",
  },
  {
    id: 20,
    block: "3. Estrés Académico",
    text: "Me cuesta trabajo participar en clases o expresarme ante profesores o grupos.",
  },
  {
    id: 21,
    block: "3. Estrés Académico",
    text: "Siento que me cuesta trabajo adaptarme al ritmo del semestre actual.",
  },
  {
    id: 22,
    block: "4. Red de Apoyo y Hábitos",
    text: "Cuento con familiares o amigos cercanos con quienes hablar cuando tengo problemas.",
  },
  {
    id: 23,
    block: "4. Red de Apoyo y Hábitos",
    text: "Siento que mi entorno familiar apoya y respeta mis estudios universitarios.",
  },
  {
    id: 24,
    block: "4. Red de Apoyo y Hábitos",
    text: "Suelo aislarme de los demás cuando experimento malestar emocional o estrés.",
  },
  {
    id: 25,
    block: "4. Red de Apoyo y Hábitos",
    text: "Realizo actividades físicas, artísticas o de esparcimiento para liberar la presión.",
  },
  {
    id: 26,
    block: "4. Red de Apoyo y Hábitos",
    text: "Consumo tabaco, alcohol u otras sustancias para afrontar el estrés escolar.",
  },
  {
    id: 27,
    block: "4. Red de Apoyo y Hábitos",
    text: "Considero que mis hábitos de alimentación y descanso diario son adecuados.",
  },
  {
    id: 28,
    block: "4. Red de Apoyo y Hábitos",
    text: "Siento que me sería de gran ayuda recibir acompañamiento psicológico o tutoría.",
  },
];

export const semestresLista = [
  "1er Semestre",
  "2do Semestre",
  "3er Semestre",
  "4to Semestre",
  "5to Semestre",
  "6to Semestre",
  "7mo Semestre",
  "8vo Semestre",
  "9no Semestre +",
];

export const carrerasLista = [
  {
    id: "Ingeniería en Informática",
    nombre: "Ingeniería en Informática",
    icono: "🖨️",
  },
  {
    id: "Ingeniería en Sistemas Computacionales",
    nombre: "Ingeniería en Sistemas Computacionales",
    icono: "💻",
  },
  {
    id: "Licenciatura en Administración",
    nombre: "Licenciatura en Administración",
    icono: "📈",
  },
  {
    id: "Ingeniería en Desarrollo de Aplicaciones",
    nombre: "Ingeniería en Desarrollo de Aplicaciones",
    icono: "📱",
  },
  { id: "Ingeniería Civil", nombre: "Ingeniería Civil", icono: "🏗️" },
  {
    id: "Ingeniería en Electrónica",
    nombre: "Ingeniería en Electrónica",
    icono: "🔌",
  },
  {
    id: "Ingeniería en Electromecánica",
    nombre: "Ingeniería en Electromecánica",
    icono: "⚙️",
  },
  {
    id: "Licenciatura en Contador Público",
    nombre: "Licenciatura en Contador Público",
    icono: "📊",
  },
  {
    id: "Ingeniería en Gestión Empresarial",
    nombre: "Ingeniería en Gestión Empresarial",
    icono: "💼",
  },
  { id: "Arquitectura", nombre: "Arquitectura", icono: "🏛️" },
];

// Opciones de respuesta (el número es el valor que se guarda)
export const opcionesRespuesta = [
  "Nunca (0)",
  "A veces (1)",
  "Frecuentemente (2)",
  "Siempre (3)",
];

// Niveles que devuelve el backend, con la etiqueta y colores del sistema
export const NIVELES = {
  CRITICO: {
    estado: "Riesgo Alto",
    corto: "Alto",
    colorEstado: "#DC2626",
    bgEstado: "#FEE2E2",
    barra: "#EF4444",
  },
  MEDIO: {
    estado: "Riesgo Medio",
    corto: "Medio",
    colorEstado: "#D97706",
    bgEstado: "#FEF3C7",
    barra: "#F59E0B",
  },
  BAJO: {
    estado: "Estable",
    corto: "Bajo",
    colorEstado: "#059669",
    bgEstado: "#D1FAE5",
    barra: "#10B981",
  },
};
export const SIN_EVALUAR = {
  estado: "Sin evaluar",
  corto: null,
  colorEstado: "#6B7280",
  bgEstado: "#F3F4F6",
  barra: "#9CA3AF",
};
export const nivelInfo = (nivel) => NIVELES[nivel] || SIN_EVALUAR;

export const ESTADOS_CITA = {
  PENDIENTE: { texto: "Pendiente", color: "#6D28D9", bg: "#EDE9FE" },
  ATENDIDA: { texto: "Atendida", color: "#059669", bg: "#D1FAE5" },
  NO_ASISTIO: { texto: "No asistió", color: "#DC2626", bg: "#FEE2E2" },
  CANCELADA: { texto: "Cancelada", color: "#6B7280", bg: "#F3F4F6" },
};

export const ORIGEN_CITA = {
  RIGUROSA_RIESGO: "Por resultado de riesgo",
  OPCIONAL_BURBUJA: "Solicitada por el alumno",
  ASIGNADA_PERSONAL: "Agendada por el personal",
};

// Teléfono de crisis (Línea de la Vida). Confirma que siga vigente con tu institución.
export const TELEFONO_CRISIS = "800 911 2000";

export const nombreSemestre = (n) => semestresLista[(n || 1) - 1] || "Sin semestre";

// ---- Fechas ----
export const fmtFecha = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString("es-MX", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";
export const fmtHora = (iso) =>
  iso
    ? new Date(iso).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })
    : "";
export const fmtFechaHora = (iso) => (iso ? `${fmtFecha(iso)}, ${fmtHora(iso)}` : "—");

// Fecha en formato AAAA-MM-DD (para los campos de tipo fecha)
export const isoDia = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dia}`;
};
