import React, { useState, useEffect, useRef } from "react";

// ---- Conexión con el backend (FastAPI) ----
// La página llama a /api/...; Vite (desarrollo) o nginx (Docker) lo mandan al backend.
const TOKEN_KEY = "sanamente_token";
const leerToken = () => {
  try { return sessionStorage.getItem(TOKEN_KEY); } catch { return null; }
};
const guardarToken = (t) => {
  try { t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY); } catch { /* sin almacenamiento */ }
};

async function api(ruta, { method = "GET", body } = {}) {
  const token = leerToken();
  let res;
  try {
    res = await fetch(`/api${ruta}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("No se pudo conectar con el servidor. ¿Está corriendo el backend?");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    let msg = data?.detail;
    if (Array.isArray(msg)) msg = "Revisa los datos: " + msg.map((e) => e.msg).join("; ");
    const err = new Error(msg || `Error ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// Traduce el nivel del backend a la etiqueta y colores que ya usa el panel
const ESTADOS = {
  CRITICO: { estado: "Riesgo Alto", colorEstado: "#DC2626", bgEstado: "#FEE2E2", nivel: "Alto" },
  MEDIO: { estado: "Riesgo Medio", colorEstado: "#D97706", bgEstado: "#FEF3C7", nivel: "Medio" },
  BAJO: { estado: "Estable", colorEstado: "#059669", bgEstado: "#D1FAE5", nivel: "Bajo" },
};
const ahora = () => Date.now(); // marca de tiempo para el cronómetro por pregunta

const SIN_EVALUAR = { estado: "Sin evaluar", colorEstado: "#6B7280", bgEstado: "#F3F4F6", nivel: null };

const surveyQuestions = [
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

const semestresLista = [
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

const carrerasLista = [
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

export default function App() {
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [isRegister, setIsRegister] = useState(false);

  const [currentScreen, setCurrentScreen] = useState("auth");
  const [userRole, setUserRole] = useState("student");

  const [studentData, setStudentData] = useState({
    nombre: "",
    matricula: "",
    carrera: "Ingeniería en Sistemas Computacionales",
    semestre: "1er Semestre",
    email: "",
    telefono: "",
  });

  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [miResultado, setMiResultado] = useState(null);
  const [panelError, setPanelError] = useState("");
  const tiempos = useRef({}); // segundos por pregunta
  const inicioPregunta = useRef(0);

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [showMicroPause, setShowMicroPause] = useState(false);

  const [activeSlide, setActiveSlide] = useState(0);
  const slides = [
    {
      title: "Tu espacio, tu ritmo",
      desc: "Tus respuestas son confidenciales y sirven para brindarte apoyo académico y emocional.",
      icon: "🌸",
    },
    {
      title: "Sin respuestas incorrectas",
      desc: "Responde con total sinceridad. La evaluación busca entender tu estado actual.",
      icon: "🕊️",
    },
    {
      title: "Atención Universitaria",
      desc: "Tu bienestar es clave para tu rendimiento y desarrollo profesional.",
      icon: "🌱",
    },
  ];

  const [carreraSeleccionada, setCarreraSeleccionada] = useState(null);
  const [busquedaGlobal, setBusquedaGlobal] = useState("");

  // Expedientes reales: se cargan del backend al entrar al panel
  const [expedientes, setExpedientes] = useState([]);

  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          setTimeout(() => setLoading(false), 400);
          return 100;
        }
        return prev + 1;
      });
    }, 35);
    return () => clearInterval(timer);
  }, []);

  // Lleva a cada quien a su pantalla según el rol que guarda el backend
  const entrarComo = (u) => {
    if (u.rol === "ESTUDIANTE") {
      setStudentData((prev) => ({
        ...prev,
        nombre: u.nombre,
        matricula: u.no_control,
        carrera: u.carrera || prev.carrera,
        semestre: semestresLista[(u.semestre || 1) - 1],
        email: u.email || "",
        telefono: u.telefono || "",
      }));
      api("/encuesta/mi-resultado").then(setMiResultado).catch(() => {});
      setCurrentScreen("student");
    } else {
      setCurrentScreen("admin");
    }
  };

  const cerrarSesion = () => {
    guardarToken(null);
    setMiResultado(null);
    setExpedientes([]);
    setPassword("");
    setAuthError("");
    setIsRegister(false);
    setCurrentScreen("auth");
  };

  // Si había una sesión abierta (por ejemplo, al recargar la página), se recupera
  useEffect(() => {
    if (!leerToken()) return;
    api("/usuarios/me")
      .then((u) => entrarComo(u))
      .catch(() => guardarToken(null));
  }, []);

  // El panel carga los expedientes reales cada vez que se abre
  useEffect(() => {
    if (currentScreen !== "admin") return;
    api("/panel/expedientes")
      .then((lista) => {
        setPanelError("");
        setExpedientes(
          lista.map((a) => ({
            ...(ESTADOS[a.nivel_riesgo] || SIN_EVALUAR),
            id: a.id,
            nombre: a.nombre,
            matricula: a.no_control,
            carrera: a.carrera,
            semestre: semestresLista[(a.semestre || 1) - 1],
            telefono: a.telefono || "Sin teléfono",
            email: a.email,
            tutor: "Por asignar",
          })),
        );
      })
      .catch((e) => {
        if (e.status === 401) cerrarSesion();
        else setPanelError(e.message);
      });
  }, [currentScreen]);

  useEffect(() => {
    let interval;
    if (currentScreen === "survey" && !showMicroPause) {
      interval = setInterval(() => setTimerSeconds((s) => s + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [currentScreen, showMicroPause]);

  useEffect(() => {
    if (currentScreen === "student") {
      const slideTimer = setInterval(() => {
        setActiveSlide((prev) => (prev + 1) % slides.length);
      }, 4500);
      return () => clearInterval(slideTimer);
    }
  }, [currentScreen]);

  const BrainIcon = ({ size = 64, color = "#6D28D9" }) => (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z" />
      <path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z" />
      <path d="M12 5v13" />
    </svg>
  );

  const handleInputChange = (field, value) => {
    setStudentData((prev) => ({ ...prev, [field]: value }));
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");
    if (isRegister && userRole === "admin") {
      setAuthError(
        "Las cuentas de tutores y psicólogos las crea el administrador del sistema.",
      );
      return;
    }
    setAuthBusy(true);
    try {
      const r = isRegister
        ? await api("/usuarios/registro", {
            method: "POST",
            body: {
              nombre: studentData.nombre,
              no_control: studentData.matricula,
              email: studentData.email,
              telefono: studentData.telefono,
              carrera: studentData.carrera,
              semestre: semestresLista.indexOf(studentData.semestre) + 1,
              password,
            },
          })
        : await api("/auth/login", {
            method: "POST",
            body: { email: studentData.email, password },
          });
      guardarToken(r.access_token);
      setPassword("");
      entrarComo(r.usuario);
    } catch (ex) {
      setAuthError(ex.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const comenzarEvaluacion = () => {
    setAnswers({});
    tiempos.current = {};
    setTimerSeconds(0);
    setShowMicroPause(false);
    setCurrentQuestionIndex(0);
    inicioPregunta.current = ahora();
    setCurrentScreen("survey");
  };

  const enviarEvaluacion = async (respuestasFinales) => {
    try {
      const r = await api("/encuesta/responder", {
        method: "POST",
        body: {
          respuestas: surveyQuestions.map((q, i) => ({
            pregunta_id: q.id,
            respuesta: String(respuestasFinales[i]),
            tiempo_segundos: tiempos.current[i] || 0,
          })),
        },
      });
      setMiResultado(r);
      alert(
        "¡Evaluación completada exitosamente! Tu expediente y datos de contacto han sido guardados de manera confidencial.",
      );
      setCurrentScreen("student");
    } catch (ex) {
      if (ex.status === 401) {
        alert("Tu sesión expiró. Inicia sesión de nuevo para enviar la evaluación.");
        cerrarSesion();
      } else {
        alert(`No se pudo guardar la evaluación: ${ex.message}. Intenta de nuevo.`);
      }
    }
  };

  const handleOptionSelect = (value) => {
    // Segundos que tardó en esta pregunta (sin contar la micro-pausa)
    tiempos.current[currentQuestionIndex] = Math.round(
      (ahora() - inicioPregunta.current) / 1000,
    );
    inicioPregunta.current = ahora();
    const nuevas = { ...answers, [currentQuestionIndex]: value };
    setAnswers(nuevas);

    if (currentQuestionIndex === 13 && !showMicroPause) {
      setShowMicroPause(true);
      return;
    }

    if (currentQuestionIndex < surveyQuestions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
    } else {
      enviarEvaluacion(nuevas);
    }
  };

  const handleResumeFromPause = () => {
    setShowMicroPause(false);
    inicioPregunta.current = ahora();
    setCurrentQuestionIndex(14);
  };

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins}:${s < 10 ? "0" : ""}${s}`;
  };

  const expedientesFiltrados = expedientes.filter((exp) => {
    const nombreVal = exp.nombre || exp.name || "";
    const matVal = exp.matricula || "";
    const carVal = exp.carrera || "";
    const semVal = exp.semestre || "";
    const query = busquedaGlobal.toLowerCase();

    return (
      nombreVal.toLowerCase().includes(query) ||
      matVal.toLowerCase().includes(query) ||
      carVal.toLowerCase().includes(query) ||
      semVal.toLowerCase().includes(query)
    );
  });

  if (loading) {
    return (
      <div style={styles.splashContainer}>
        <div style={styles.brainPulse}>
          <BrainIcon size={72} color="#6D28D9" />
        </div>
        <h2 style={styles.splashPercentage}>{progress}%</h2>
        <div style={styles.progressBarTrack}>
          <div
            style={{ ...styles.progressBarFill, width: `${progress}%` }}
          ></div>
        </div>
        <p style={styles.splashSubtext}>
          Cuidando de tu bienestar, un paso a la vez...
        </p>
      </div>
    );
  }

  // 1. AUTENTICACIÓN
  if (currentScreen === "auth") {
    return (
      <div style={styles.fullScreenWrapper}>
        <div style={styles.card}>
          {isRegister && (
            <button
              onClick={() => {
                setIsRegister(false);
                setAuthError("");
              }}
              style={styles.backBtn}
            >
              <span style={styles.backBtnText}>← Regresar al login</span>
            </button>
          )}

          <div style={styles.header}>
            <div style={styles.iconBadge}>
              <BrainIcon size={32} color="#6D28D9" />
            </div>
            <h1 style={styles.title}>Portal SanaMente</h1>
            <p style={styles.subtitle}>
              {isRegister
                ? "Registro de Expediente Institucional"
                : "Sistema de Salud Mental y Tutorías"}
            </p>
          </div>

          <div style={styles.roleSelector}>
            <button
              style={{
                ...styles.roleBtn,
                backgroundColor: userRole === "student" ? "#6D28D9" : "#FAF7FF",
                color: userRole === "student" ? "#FFF" : "#6D28D9",
              }}
              onClick={() => setUserRole("student")}
            >
              Alumno
            </button>
            <button
              style={{
                ...styles.roleBtn,
                backgroundColor: userRole === "admin" ? "#6D28D9" : "#FAF7FF",
                color: userRole === "admin" ? "#FFF" : "#6D28D9",
              }}
              onClick={() => setUserRole("admin")}
            >
              Tutor / Psicólogo
            </button>
          </div>

          <form style={styles.form} onSubmit={handleAuthSubmit}>
            {isRegister && (
              <>
                <div style={styles.inputGroup}>
                  <label style={styles.label}>Nombre completo</label>
                  <input
                    type="text"
                    placeholder="Ej. Ana María López"
                    style={styles.input}
                    value={studentData.nombre}
                    onChange={(e) =>
                      handleInputChange("nombre", e.target.value)
                    }
                    required
                  />
                </div>

                {userRole === "student" && (
                  <>
                    <div style={styles.inputGroup}>
                      <label style={styles.label}>
                        Matrícula / N° de Control
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. 21600123"
                        style={styles.input}
                        value={studentData.matricula}
                        onChange={(e) =>
                          handleInputChange("matricula", e.target.value)
                        }
                        required
                      />
                    </div>

                    <div style={styles.inputGroup}>
                      <label style={styles.label}>Carrera</label>
                      <select
                        style={styles.input}
                        value={studentData.carrera}
                        onChange={(e) =>
                          handleInputChange("carrera", e.target.value)
                        }
                      >
                        {carrerasLista.map((c, i) => (
                          <option key={i} value={c.nombre}>
                            {c.nombre}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div style={styles.inputGroup}>
                      <label style={styles.label}>Semestre actual</label>
                      <select
                        style={styles.input}
                        value={studentData.semestre}
                        onChange={(e) =>
                          handleInputChange("semestre", e.target.value)
                        }
                      >
                        {semestresLista.map((s, i) => (
                          <option key={i} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div style={styles.inputGroup}>
                      <label style={styles.label}>
                        Teléfono / WhatsApp de contacto
                      </label>
                      <input
                        type="tel"
                        placeholder="Ej. 287 123 4567"
                        style={styles.input}
                        value={studentData.telefono}
                        onChange={(e) =>
                          handleInputChange("telefono", e.target.value)
                        }
                        required
                      />
                    </div>
                  </>
                )}
              </>
            )}

            <div style={styles.inputGroup}>
              <label style={styles.label}>Correo institucional</label>
              <input
                type="email"
                placeholder="usuario@tecnm.mx"
                style={styles.input}
                value={studentData.email}
                onChange={(e) => handleInputChange("email", e.target.value)}
                required
              />
            </div>

            <div style={styles.inputGroup}>
              <label style={styles.label}>Contraseña</label>
              <input
                type="password"
                placeholder="••••••••"
                style={styles.input}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={isRegister ? 8 : undefined}
                required
              />
            </div>

            {authError && <div style={styles.errorBox}>{authError}</div>}

            <button
              type="submit"
              style={{ ...styles.submitBtn, opacity: authBusy ? 0.7 : 1 }}
              disabled={authBusy}
            >
              {authBusy
                ? "Un momento..."
                : isRegister
                  ? "Completar Registro de Expediente"
                  : "Iniciar Sesión"}
            </button>
          </form>

          <div style={styles.toggleSection}>
            <p style={styles.toggleText}>
              {isRegister
                ? "¿Ya tienes una cuenta?"
                : "¿Aún no tienes expediente?"}
              <button
                onClick={() => {
                  setIsRegister(!isRegister);
                  setAuthError("");
                }}
                style={styles.toggleBtn}
              >
                {isRegister ? " Inicia sesión" : " Regístrate aquí"}
              </button>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 2. DASHBOARD ESTUDIANTE
  if (currentScreen === "student") {
    return (
      <div style={styles.dashboardContainer}>
        <header style={styles.navbar}>
          <div style={styles.navBrand}>
            <BrainIcon size={28} color="#6D28D9" />
            <span style={styles.navTitle}>Portal SanaMente</span>
          </div>
          <div style={styles.navUser}>
            <span style={styles.userName}>
              Hola, {studentData.nombre || studentData.email || "Estudiante"} (
              {studentData.semestre})
            </span>
            <button
              onClick={cerrarSesion}
              style={styles.logoutBtn}
            >
              Cerrar Sesión
            </button>
          </div>
        </header>

        <main style={styles.mainContent}>
          <div style={styles.carouselContainer}>
            <div style={styles.slideCard}>
              <span style={styles.slideIcon}>{slides[activeSlide].icon}</span>
              <div>
                <h3 style={styles.slideTitle}>{slides[activeSlide].title}</h3>
                <p style={styles.slideDesc}>{slides[activeSlide].desc}</p>
              </div>
            </div>
          </div>

          <div style={styles.actionCard}>
            <div style={styles.actionHeader}>
              <h2 style={styles.actionTitle}>
                Evaluación Psicológica de Salud Mental 2026
              </h2>
              <span
                style={{
                  ...styles.badgeTag,
                  ...(miResultado
                    ? { backgroundColor: "#D1FAE5", color: "#059669" }
                    : {}),
                }}
              >
                {miResultado ? "Completada" : "Pendiente"}
              </span>
            </div>
            <p style={styles.actionText}>
              Este instrumento de 28 reactivos evalúa de forma confidencial tus
              niveles de bienestar, ansiedad, estrés académico y red de apoyo.
            </p>
            <div style={styles.metaRow}>
              <span>⏱️ Tiempo est.: 6-8 min</span>
              <span>📝 28 Reactivos Estandarizados</span>
            </div>
            <button onClick={comenzarEvaluacion} style={styles.startSurveyBtn}>
              {miResultado ? "Volver a Contestar" : "Comenzar Evaluación"}
            </button>
          </div>
        </main>
      </div>
    );
  }

  // 3. ENCUESTA INTERACTIVA
  if (currentScreen === "survey") {
    const q = surveyQuestions[currentQuestionIndex];
    const progressPercent = Math.round(
      ((currentQuestionIndex + 1) / surveyQuestions.length) * 100,
    );

    return (
      <div style={styles.dashboardContainer}>
        <header style={styles.navbar}>
          <span style={styles.navTitle}>
            Evaluación Psicológica en Progreso
          </span>
          <span style={styles.timerBadge}>
            ⏱️ Tiempo: {formatTime(timerSeconds)}
          </span>
        </header>

        <main style={styles.mainContent}>
          {showMicroPause ? (
            <div style={styles.actionCard}>
              <h2 style={{ ...styles.actionTitle, textAlign: "center" }}>
                🌸 Micro-pausa de Bienestar
              </h2>
              <p style={{ ...styles.actionText, textAlign: "center" }}>
                Llevas la mitad de la evaluación (14 de 28 preguntas). Tómate
                unos segundos para inhalar profundamente por la nariz y exhalar
                lentamente por la boca...
              </p>
              <button
                onClick={handleResumeFromPause}
                style={styles.startSurveyBtn}
              >
                Continuar con la Evaluación
              </button>
            </div>
          ) : (
            <div style={styles.actionCard}>
              <div style={styles.surveyProgressHeader}>
                <span style={styles.blockTag}>{q.block}</span>
                <span
                  style={{
                    fontSize: "0.85rem",
                    color: "#6D28D9",
                    fontWeight: "600",
                  }}
                >
                  Reactivo {currentQuestionIndex + 1} de{" "}
                  {surveyQuestions.length} ({progressPercent}%)
                </span>
              </div>

              <div style={styles.progressBarTrack}>
                <div
                  style={{
                    ...styles.progressBarFill,
                    width: `${progressPercent}%`,
                  }}
                ></div>
              </div>

              <h3 style={styles.questionText}>{q.text}</h3>

              <div style={styles.optionsGrid}>
                {[
                  "Nunca (0)",
                  "A veces (1)",
                  "Frecuentemente (2)",
                  "Siempre (3)",
                ].map((opt, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleOptionSelect(idx)}
                    style={styles.optionBtn}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  // 4. PANEL DE ADMINISTRADOR / TUTOR PSICÓLOGO
  return (
    <div style={styles.dashboardContainer}>
      <header style={styles.navbar}>
        <div style={styles.navBrand}>
          <BrainIcon size={28} color="#6D28D9" />
          <span style={styles.navTitle}>
            Portal SanaMente - Panel Clínico de Tutorías
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <input
            type="text"
            placeholder="🔍 Buscar alumno, matrícula o carrera..."
            style={styles.searchBarHeader}
            value={busquedaGlobal}
            onChange={(e) => setBusquedaGlobal(e.target.value)}
          />
          <button
            onClick={cerrarSesion}
            style={styles.logoutBtn}
          >
            Cerrar Sesión
          </button>
        </div>
      </header>

      <main style={styles.mainContent}>
        <div style={styles.actionCard}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "1rem",
            }}
          >
            <div>
              <h2 style={styles.actionTitle}>
                Monitoreo de Carreras, Semestres y Expedientes
              </h2>
              <p style={styles.actionText}>
                Selecciona una carrera para desplegar su estado académico, barra
                de progreso y listas de alumnos:
              </p>
            </div>
          </div>

          {panelError && <div style={styles.errorBox}>{panelError}</div>}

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
                        alert(
                          `Generando reporte PDF institucional para ${carrera.nombre}...`,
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
                          const delSemestre = expedientes.filter(
                            (exp) =>
                              exp.carrera === carrera.id && exp.semestre === sem,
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
                                <tr key={exp.id}>
                                  <td style={styles.td}>
                                    <strong>{exp.nombre || exp.name}</strong>
                                    <br />
                                    <small style={{ color: "#7C3AED" }}>
                                      {exp.matricula}
                                    </small>
                                  </td>
                                  <td style={styles.td}>{exp.semestre}</td>
                                  <td style={styles.td}>
                                    {exp.telefono}
                                    <br />
                                    <small>{exp.email}</small>
                                  </td>
                                  <td style={styles.td}>{exp.tutor}</td>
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
                                      onClick={() =>
                                        alert(
                                          `Descargando expediente clínico en PDF para ${exp.nombre || exp.name} (${exp.matricula})...`,
                                        )
                                      }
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
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}

const styles = {
  errorBox: {
    backgroundColor: "#FEE2E2",
    color: "#991B1B",
    border: "1px solid #FECACA",
    borderRadius: "10px",
    padding: "0.7rem 0.9rem",
    fontSize: "0.85rem",
    marginBottom: "0.75rem",
  },
  splashContainer: {
    height: "100vh",
    width: "100vw",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FAF7FF",
    fontFamily: "'Segoe UI', Roboto, sans-serif",
    position: "fixed",
    top: 0,
    left: 0,
    zIndex: 9999,
  },
  brainPulse: { marginBottom: "1rem" },
  splashPercentage: {
    fontSize: "2.5rem",
    color: "#6D28D9",
    margin: "0.5rem 0",
    fontWeight: "600",
  },
  progressBarTrack: {
    width: "220px",
    height: "6px",
    backgroundColor: "#E9D5FF",
    borderRadius: "10px",
    overflow: "hidden",
    marginBottom: "1rem",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#6D28D9",
    transition: "width 0.15s ease",
  },
  splashSubtext: { color: "#7C3AED", fontSize: "0.85rem", opacity: 0.85 },
  fullScreenWrapper: {
    minHeight: "100vh",
    width: "100vw",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FAF7FF",
    fontFamily: "'Segoe UI', Roboto, sans-serif",
    padding: "1.5rem",
    boxSizing: "border-box",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: "24px",
    padding: "2.25rem",
    width: "100%",
    maxWidth: "440px",
    boxShadow: "0 20px 40px -15px rgba(109, 40, 217, 0.12)",
    border: "1px solid #F3E8FF",
  },
  backBtn: {
    background: "none",
    border: "none",
    cursor: "pointer",
    marginBottom: "0.5rem",
  },
  backBtnText: { fontSize: "0.85rem", color: "#6D28D9", fontWeight: "600" },
  header: { textAlign: "center", marginBottom: "1.25rem" },
  iconBadge: {
    width: "56px",
    height: "56px",
    backgroundColor: "#FAF7FF",
    borderRadius: "18px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    margin: "0 auto 0.75rem auto",
    border: "1px solid #E9D5FF",
  },
  title: {
    fontSize: "1.6rem",
    color: "#4C1D95",
    margin: "0 0 0.3rem 0",
    fontWeight: "700",
  },
  subtitle: { fontSize: "0.85rem", color: "#6B7280", margin: 0 },
  roleSelector: {
    display: "flex",
    gap: "0.5rem",
    marginBottom: "1rem",
    backgroundColor: "#FAF7FF",
    padding: "0.3rem",
    borderRadius: "12px",
    border: "1px solid #E9D5FF",
  },
  roleBtn: {
    flex: 1,
    padding: "0.5rem",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
    fontWeight: "600",
    fontSize: "0.85rem",
  },
  form: { display: "flex", flexDirection: "column", gap: "0.85rem" },
  inputGroup: { display: "flex", flexDirection: "column", gap: "0.25rem" },
  label: { fontSize: "0.78rem", fontWeight: "600", color: "#4C1D95" },
  input: {
    padding: "0.7rem 0.9rem",
    borderRadius: "10px",
    border: "1px solid #DDD6FE",
    backgroundColor: "#FAF7FF",
    fontSize: "0.88rem",
    outline: "none",
  },
  submitBtn: {
    marginTop: "0.5rem",
    padding: "0.85rem",
    backgroundColor: "#6D28D9",
    color: "#FFFFFF",
    border: "none",
    borderRadius: "12px",
    fontSize: "0.95rem",
    fontWeight: "600",
    cursor: "pointer",
  },
  toggleSection: { marginTop: "1rem", textAlign: "center" },
  toggleText: { fontSize: "0.85rem", color: "#6B7280", margin: 0 },
  toggleBtn: {
    background: "none",
    border: "none",
    color: "#6D28D9",
    fontWeight: "600",
    cursor: "pointer",
  },
  dashboardContainer: {
    minHeight: "100vh",
    width: "100vw",
    backgroundColor: "#FAF7FF",
    fontFamily: "'Segoe UI', Roboto, sans-serif",
    boxSizing: "border-box",
  },
  navbar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "1rem 2rem",
    backgroundColor: "#FFFFFF",
    borderBottom: "1px solid #F3E8FF",
  },
  navBrand: { display: "flex", alignItems: "center", gap: "0.75rem" },
  navTitle: { fontSize: "1.2rem", fontWeight: "700", color: "#4C1D95" },
  navUser: { display: "flex", alignItems: "center", gap: "1rem" },
  userName: { fontSize: "0.875rem", color: "#6B7280" },
  logoutBtn: {
    padding: "0.4rem 0.85rem",
    backgroundColor: "#FAF7FF",
    border: "1px solid #DDD6FE",
    borderRadius: "8px",
    color: "#6D28D9",
    fontSize: "0.85rem",
    cursor: "pointer",
    fontWeight: "600",
  },
  mainContent: {
    maxWidth: "950px",
    margin: "2rem auto",
    padding: "0 1rem",
    display: "flex",
    flexDirection: "column",
    gap: "1.5rem",
  },
  carouselContainer: {
    backgroundColor: "#F3E8FF",
    borderRadius: "20px",
    padding: "1.5rem",
    border: "1px solid #E9D5FF",
  },
  slideCard: { display: "flex", alignItems: "flex-start", gap: "1rem" },
  slideIcon: { fontSize: "2rem" },
  slideTitle: { margin: "0 0 0.3rem 0", color: "#4C1D95", fontSize: "1.1rem" },
  slideDesc: { margin: 0, color: "#6B7280", fontSize: "0.9rem" },
  actionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: "20px",
    padding: "2rem",
    border: "1px solid #F3E8FF",
    boxShadow: "0 10px 25px -5px rgba(109, 40, 217, 0.05)",
  },
  actionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "0.75rem",
  },
  actionTitle: { margin: 0, color: "#4C1D95", fontSize: "1.25rem" },
  badgeTag: {
    backgroundColor: "#FEF3C7",
    color: "#D97706",
    padding: "0.25rem 0.65rem",
    borderRadius: "12px",
    fontSize: "0.75rem",
    fontWeight: "700",
  },
  actionText: {
    color: "#6B7280",
    fontSize: "0.9rem",
    lineHeight: "1.4",
    marginBottom: "1rem",
  },
  metaRow: {
    display: "flex",
    gap: "1.5rem",
    fontSize: "0.85rem",
    color: "#7C3AED",
    fontWeight: "600",
    marginBottom: "1.5rem",
  },
  startSurveyBtn: {
    width: "100%",
    padding: "0.9rem",
    backgroundColor: "#6D28D9",
    color: "#FFFFFF",
    border: "none",
    borderRadius: "12px",
    fontSize: "1rem",
    fontWeight: "600",
    cursor: "pointer",
  },
  timerBadge: {
    backgroundColor: "#F3E8FF",
    color: "#6D28D9",
    padding: "0.35rem 0.75rem",
    borderRadius: "10px",
    fontSize: "0.85rem",
    fontWeight: "600",
  },
  surveyProgressHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "0.75rem",
  },
  blockTag: {
    backgroundColor: "#FAF7FF",
    color: "#6D28D9",
    padding: "0.2rem 0.6rem",
    borderRadius: "8px",
    fontSize: "0.75rem",
    fontWeight: "700",
    border: "1px solid #E9D5FF",
  },
  questionText: {
    fontSize: "1.15rem",
    color: "#4C1D95",
    margin: "1.25rem 0 1.25rem 0",
    lineHeight: "1.4",
  },
  optionsGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "0.75rem",
  },
  optionBtn: {
    padding: "0.9rem",
    backgroundColor: "#FAF7FF",
    border: "1px solid #DDD6FE",
    borderRadius: "12px",
    color: "#4C1D95",
    fontWeight: "600",
    cursor: "pointer",
    textAlign: "center",
  },
  carrerasGrid: {
    display: "flex",
    flexDirection: "column",
    gap: "0.75rem",
    marginTop: "0.5rem",
  },
  globoCarrera: {
    display: "flex",
    alignItems: "center",
    gap: "1rem",
    padding: "1rem 1.25rem",
    borderRadius: "16px",
    border: "1.5px solid #E9D5FF",
    cursor: "pointer",
    transition: "all 0.2s ease",
  },
  desplegableSemestres: {
    backgroundColor: "#FAF7FF",
    padding: "1.25rem",
    borderRadius: "14px",
    border: "1px solid #DDD6FE",
    marginTop: "0.5rem",
  },
  semesterGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: "0.75rem",
  },
  semesterCard: {
    backgroundColor: "#FFFFFF",
    padding: "0.6rem 0.8rem",
    borderRadius: "10px",
    border: "1px solid #E9D5FF",
  },
  searchBarHeader: {
    padding: "0.5rem 0.9rem",
    borderRadius: "10px",
    border: "1px solid #DDD6FE",
    backgroundColor: "#FAF7FF",
    fontSize: "0.85rem",
    outline: "none",
    width: "260px",
  },
  pdfBtn: {
    padding: "0.4rem 0.75rem",
    backgroundColor: "#7C3AED",
    color: "#FFF",
    border: "none",
    borderRadius: "8px",
    fontSize: "0.78rem",
    fontWeight: "600",
    cursor: "pointer",
  },
  pdfExpBtn: {
    padding: "0.3rem 0.6rem",
    backgroundColor: "#6D28D9",
    color: "#FFF",
    border: "none",
    borderRadius: "6px",
    fontSize: "0.72rem",
    fontWeight: "600",
    cursor: "pointer",
  },
  table: { width: "100%", borderCollapse: "collapse", marginTop: "0.5rem" },
  th: { padding: "0.65rem", fontSize: "0.8rem", color: "#4C1D95" },
  td: {
    padding: "0.65rem",
    fontSize: "0.82rem",
    borderBottom: "1px solid #F3E8FF",
    color: "#6B7280",
  },
};
