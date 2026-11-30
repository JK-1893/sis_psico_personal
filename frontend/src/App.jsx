// Portal SanaMente: pantalla principal.
// Las pantallas grandes viven en /components; aquí se decide cuál mostrar.
import { useEffect, useRef, useState } from "react";
import { api, guardarToken, leerToken } from "./api.js";
import { styles } from "./styles.js";
import {
  carrerasLista,
  fmtFechaHora,
  nivelInfo,
  opcionesRespuesta,
  semestresLista,
  surveyQuestions,
} from "./datos.js";
import BrainIcon from "./components/BrainIcon.jsx";
import ResultadoEvaluacion from "./components/ResultadoEvaluacion.jsx";
import CitasAlumno from "./components/CitasAlumno.jsx";
import Recursos from "./components/Recursos.jsx";
import PerfilAlumno from "./components/PerfilAlumno.jsx";
import ResumenPanel from "./components/ResumenPanel.jsx";
import PanelCarreras from "./components/PanelCarreras.jsx";
import ExpedienteAlumno from "./components/ExpedienteAlumno.jsx";
import AgendaPersonal from "./components/AgendaPersonal.jsx";
import GestionPersonal from "./components/GestionPersonal.jsx";
import RespuestaConMano from "./components/RespuestaConMano.jsx";

const ahora = () => Date.now(); // marca de tiempo para el cronómetro por pregunta
const MITAD = 14; // micro-pausa después de la pregunta 14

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

const VISTAS_ALUMNO = [
  { clave: "inicio", texto: "🏠 Inicio" },
  { clave: "resultado", texto: "📊 Mi resultado" },
  { clave: "citas", texto: "📅 Mis citas" },
  { clave: "recursos", texto: "🌬️ Recursos" },
  { clave: "perfil", texto: "👤 Mis datos" },
];

const VISTAS_PANEL = [
  { clave: "resumen", texto: "🏠 Resumen" },
  { clave: "carreras", texto: "🎓 Carreras y expedientes" },
  { clave: "agenda", texto: "📅 Agenda" },
  { clave: "personal", texto: "👥 Personal" },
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
  const [usuario, setUsuario] = useState(null);

  // Alumno
  const [vistaAlumno, setVistaAlumno] = useState("inicio");
  const [miResultado, setMiResultado] = useState(null);
  const [citaPendiente, setCitaPendiente] = useState(null);

  // Evaluación
  const [aceptoAviso, setAceptoAviso] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [showMicroPause, setShowMicroPause] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [usarMano, setUsarMano] = useState(false); // responder con gestos de la mano (cámara)
  const tiempos = useRef({}); // segundos por pregunta
  const inicioPregunta = useRef(0);

  const [activeSlide, setActiveSlide] = useState(0);

  // Panel del personal
  const [vistaPanel, setVistaPanel] = useState("resumen");
  const [busquedaGlobal, setBusquedaGlobal] = useState("");
  const [alumnos, setAlumnos] = useState([]);
  const [personal, setPersonal] = useState([]);
  const [panelError, setPanelError] = useState("");
  const [alumnoAbierto, setAlumnoAbierto] = useState(null);
  const [versionPanel, setVersionPanel] = useState(0); // sube para recargar datos

  // ---------- Sesión ----------

  const cargarCitaPendiente = () => {
    api("/citas/mias")
      .then((citas) => {
        const limite = ahora();
        const prox = citas
          .filter((c) => c.estado === "PENDIENTE" && new Date(c.fecha_hora).getTime() >= limite)
          .sort((a, b) => a.fecha_hora.localeCompare(b.fecha_hora))[0];
        setCitaPendiente(prox || null);
      })
      .catch(() => {});
  };

  // Lleva a cada quien a su pantalla según el rol que guarda el backend
  const entrarComo = (u) => {
    setUsuario(u);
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
      cargarCitaPendiente();
      setVistaAlumno("inicio");
      setCurrentScreen("student");
    } else {
      setVistaPanel("resumen");
      setAlumnoAbierto(null);
      setCurrentScreen("admin");
    }
  };

  const cerrarSesion = () => {
    guardarToken(null);
    setUsuario(null);
    setMiResultado(null);
    setCitaPendiente(null);
    setAlumnos([]);
    setPersonal([]);
    setAlumnoAbierto(null);
    setBusquedaGlobal("");
    setPassword("");
    setAuthError("");
    setIsRegister(false);
    setCurrentScreen("auth");
  };

  // Si había una sesión abierta (por ejemplo, al recargar la página), se recupera
  useEffect(() => {
    if (!leerToken()) return;
    api("/usuarios/me")
      .then(entrarComo)
      .catch(() => guardarToken(null));
    // Solo una vez, al abrir la página
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Datos del panel: alumnos y personal
  useEffect(() => {
    if (currentScreen !== "admin") return;
    Promise.all([api("/panel/expedientes"), api("/panel/personal")])
      .then(([lista, equipo]) => {
        setAlumnos(lista);
        setPersonal(equipo);
        setPanelError("");
      })
      .catch((e) => {
        if (e.status === 401) cerrarSesion();
        else setPanelError(e.message);
      });
  }, [currentScreen, versionPanel]);

  const recargarPanel = () => setVersionPanel((v) => v + 1);

  // ---------- Animaciones y cronómetro (igual que el diseño original) ----------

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

  useEffect(() => {
    let interval;
    if (currentScreen === "survey" && aceptoAviso && !showMicroPause) {
      interval = setInterval(() => setTimerSeconds((s) => s + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [currentScreen, aceptoAviso, showMicroPause]);

  useEffect(() => {
    if (currentScreen === "student" && vistaAlumno === "inicio") {
      const slideTimer = setInterval(() => {
        setActiveSlide((prev) => (prev + 1) % slides.length);
      }, 4500);
      return () => clearInterval(slideTimer);
    }
  }, [currentScreen, vistaAlumno]);

  // ---------- Formulario de acceso ----------

  const handleInputChange = (field, value) => {
    setStudentData((prev) => ({ ...prev, [field]: value }));
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");
    if (isRegister && userRole === "admin") {
      setAuthError(
        "Las cuentas de tutores y psicólogos las crea el administrador del sistema. Si ya tienes una, inicia sesión.",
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

  // ---------- Evaluación ----------

  const comenzarEvaluacion = () => {
    setAceptoAviso(false);
    setAnswers({});
    tiempos.current = {};
    setTimerSeconds(0);
    setShowMicroPause(false);
    setCurrentQuestionIndex(0);
    setCurrentScreen("survey");
  };

  const aceptarAviso = () => {
    inicioPregunta.current = ahora();
    setAceptoAviso(true);
  };

  const salirDeEvaluacion = () => {
    if (window.confirm("¿Salir de la evaluación? Tus respuestas de esta vez no se guardarán.")) {
      setCurrentScreen("student");
    }
  };

  const enviarEvaluacion = async (respuestasFinales) => {
    setEnviando(true);
    try {
      const r = await api("/encuesta/responder", {
        method: "POST",
        body: {
          respuestas: surveyQuestions.map((q, i) => ({
            pregunta_id: q.id,
            respuesta: respuestasFinales[i],
            tiempo_segundos: tiempos.current[i] || 0,
          })),
        },
      });
      setMiResultado(r);
      setVistaAlumno("resultado");
      setCurrentScreen("student");
    } catch (ex) {
      if (ex.status === 401) {
        alert("Tu sesión expiró. Inicia sesión de nuevo y vuelve a contestar.");
        cerrarSesion();
      } else {
        alert(`No se pudo guardar la evaluación: ${ex.message}. Intenta de nuevo.`);
      }
    } finally {
      setEnviando(false);
    }
  };

  const handleOptionSelect = (value) => {
    if (enviando) return;
    // Segundos que tardó en esta pregunta (si regresa, se suma)
    tiempos.current[currentQuestionIndex] =
      (tiempos.current[currentQuestionIndex] || 0) +
      Math.round((ahora() - inicioPregunta.current) / 1000);
    inicioPregunta.current = ahora();
    const nuevas = { ...answers, [currentQuestionIndex]: value };
    setAnswers(nuevas);

    if (currentQuestionIndex === MITAD - 1 && answers[MITAD] === undefined) {
      setShowMicroPause(true);
      return;
    }

    if (currentQuestionIndex < surveyQuestions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
    } else {
      enviarEvaluacion(nuevas);
    }
  };

  const preguntaAnterior = () => {
    if (currentQuestionIndex === 0) return;
    tiempos.current[currentQuestionIndex] =
      (tiempos.current[currentQuestionIndex] || 0) +
      Math.round((ahora() - inicioPregunta.current) / 1000);
    inicioPregunta.current = ahora();
    setCurrentQuestionIndex((prev) => prev - 1);
  };

  const handleResumeFromPause = () => {
    setShowMicroPause(false);
    inicioPregunta.current = ahora();
    setCurrentQuestionIndex(MITAD);
  };

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins}:${s < 10 ? "0" : ""}${s}`;
  };

  const abrirAlumno = (id) => {
    setAlumnoAbierto(id);
    window.scrollTo(0, 0);
  };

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

  // 2. PORTAL DEL ALUMNO
  if (currentScreen === "student") {
    const obligatoria = miResultado?.requiere_cita_obligatoria && !citaPendiente;
    const n = nivelInfo(miResultado?.nivel_riesgo);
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
            <button onClick={cerrarSesion} style={styles.logoutBtn}>
              Cerrar Sesión
            </button>
          </div>
        </header>

        <nav style={styles.tabsBar}>
          {VISTAS_ALUMNO.filter((v) => v.clave !== "resultado" || miResultado).map((v) => (
            <button
              key={v.clave}
              onClick={() => setVistaAlumno(v.clave)}
              style={{ ...styles.tabBtn, ...(vistaAlumno === v.clave ? styles.tabBtnActivo : {}) }}
            >
              {v.texto}
              {v.clave === "citas" && obligatoria && <span style={styles.tabContador}>!</span>}
            </button>
          ))}
        </nav>

        <main style={styles.mainContent}>
          {vistaAlumno === "inicio" && (
            <>
              <div style={styles.carouselContainer}>
                <div style={styles.slideCard}>
                  <span style={styles.slideIcon}>{slides[activeSlide].icon}</span>
                  <div>
                    <h3 style={styles.slideTitle}>{slides[activeSlide].title}</h3>
                    <p style={styles.slideDesc}>{slides[activeSlide].desc}</p>
                  </div>
                </div>
              </div>

              {obligatoria && (
                <div style={styles.crisisBox}>
                  <strong>Tienes una cita pendiente por agendar.</strong> Según tu última evaluación,
                  el departamento de psicología quiere platicar contigo.{" "}
                  <button onClick={() => setVistaAlumno("citas")} style={styles.toggleBtn}>
                    Agendar ahora →
                  </button>
                </div>
              )}

              {citaPendiente && (
                <div style={styles.infoBox}>
                  📅 Tu próxima cita: <strong>{fmtFechaHora(citaPendiente.fecha_hora)}</strong>
                </div>
              )}

              <div style={styles.actionCard}>
                <div style={styles.actionHeader}>
                  <h2 style={styles.actionTitle}>Evaluación Psicológica de Salud Mental 2026</h2>
                  <span
                    style={{
                      ...styles.badgeTag,
                      ...(miResultado ? { backgroundColor: "#D1FAE5", color: "#059669" } : {}),
                    }}
                  >
                    {miResultado ? "Completada" : "Pendiente"}
                  </span>
                </div>
                <p style={styles.actionText}>
                  Este instrumento de 28 reactivos evalúa de forma confidencial tus niveles de
                  bienestar, ansiedad, estrés académico y red de apoyo.
                </p>
                <div style={styles.metaRow}>
                  <span>⏱️ Tiempo est.: 6-8 min</span>
                  <span>📝 28 Reactivos Estandarizados</span>
                </div>
                {miResultado && (
                  <div style={{ ...styles.infoBox, marginBottom: "1rem" }}>
                    Tu último resultado:{" "}
                    <strong style={{ color: n.colorEstado }}>{n.estado}</strong>.{" "}
                    <button onClick={() => setVistaAlumno("resultado")} style={styles.toggleBtn}>
                      Ver detalle
                    </button>
                  </div>
                )}
                <button onClick={comenzarEvaluacion} style={styles.startSurveyBtn}>
                  {miResultado ? "Volver a Contestar" : "Comenzar Evaluación"}
                </button>
              </div>
            </>
          )}

          {vistaAlumno === "resultado" && miResultado && (
            <ResultadoEvaluacion
              resultado={miResultado}
              tieneCita={!!citaPendiente}
              onAgendar={() => setVistaAlumno("citas")}
              onVolver={() => setVistaAlumno("inicio")}
            />
          )}

          {vistaAlumno === "citas" && (
            <CitasAlumno
              obligatoria={miResultado?.requiere_cita_obligatoria}
              onCambio={cargarCitaPendiente}
            />
          )}

          {vistaAlumno === "recursos" && <Recursos />}

          {vistaAlumno === "perfil" && usuario && (
            <PerfilAlumno
              alumno={usuario}
              onActualizado={(u) => {
                setUsuario(u);
                setStudentData((prev) => ({
                  ...prev,
                  telefono: u.telefono || "",
                  semestre: semestresLista[(u.semestre || 1) - 1],
                }));
              }}
              onVerResultado={() => setVistaAlumno("resultado")}
            />
          )}
        </main>
      </div>
    );
  }

  // 3. ENCUESTA INTERACTIVA
  if (currentScreen === "survey") {
    // Aviso de privacidad antes de empezar
    if (!aceptoAviso) {
      return (
        <div style={styles.dashboardContainer}>
          <header style={styles.navbar}>
            <span style={styles.navTitle}>Evaluación Psicológica</span>
            <button onClick={() => setCurrentScreen("student")} style={styles.logoutBtn}>
              Volver
            </button>
          </header>
          <main style={styles.mainContent}>
            <div style={styles.actionCard}>
              <h2 style={{ ...styles.actionTitle, marginBottom: "0.75rem" }}>
                🔒 Antes de comenzar
              </h2>
              <p style={styles.actionText}>
                Esta evaluación es <strong>confidencial</strong>. Tus respuestas solo las consulta el
                personal de psicología y tutorías de tu institución, para ofrecerte acompañamiento.
                No forma parte de tus calificaciones.
              </p>
              <p style={styles.actionText}>
                El resultado es un tamizaje para orientar tu atención; no es un diagnóstico. Responde
                pensando en las <strong>últimas dos semanas</strong>. No hay respuestas correctas ni
                incorrectas, y puedes regresar a la pregunta anterior si te equivocas.
              </p>
              <button onClick={aceptarAviso} style={styles.startSurveyBtn}>
                Acepto y quiero comenzar
              </button>
            </div>
          </main>
        </div>
      );
    }

    const q = surveyQuestions[currentQuestionIndex];
    const progressPercent = Math.round(
      ((currentQuestionIndex + 1) / surveyQuestions.length) * 100,
    );

    return (
      <div style={styles.dashboardContainer}>
        <header style={styles.navbar}>
          <span style={styles.navTitle}>Evaluación Psicológica en Progreso</span>
          <div style={styles.navUser}>
            <span style={styles.timerBadge}>⏱️ Tiempo: {formatTime(timerSeconds)}</span>
            <button onClick={salirDeEvaluacion} style={styles.logoutBtn}>
              Salir
            </button>
          </div>
        </header>

        <main style={styles.mainContent}>
          {showMicroPause ? (
            <div style={styles.actionCard}>
              <h2 style={{ ...styles.actionTitle, textAlign: "center" }}>
                🌸 Micro-pausa de Bienestar
              </h2>
              <p style={{ ...styles.actionText, textAlign: "center" }}>
                Llevas la mitad de la evaluación ({MITAD} de {surveyQuestions.length} preguntas).
                Tómate unos segundos para inhalar profundamente por la nariz y exhalar lentamente
                por la boca...
              </p>
              <button onClick={handleResumeFromPause} style={styles.startSurveyBtn}>
                Continuar con la Evaluación
              </button>
            </div>
          ) : (
            <div style={styles.actionCard}>
              <div style={styles.surveyProgressHeader}>
                <span style={styles.blockTag}>{q.block}</span>
                <span style={{ fontSize: "0.85rem", color: "#6D28D9", fontWeight: "600" }}>
                  Reactivo {currentQuestionIndex + 1} de {surveyQuestions.length} (
                  {progressPercent}%)
                </span>
              </div>

              <div style={styles.progressBarTrack}>
                <div style={{ ...styles.progressBarFill, width: `${progressPercent}%` }}></div>
              </div>

              <h3 style={styles.questionText}>{q.text}</h3>

              <div style={styles.optionsGrid}>
                {opcionesRespuesta.map((opt, idx) => {
                  const elegida = answers[currentQuestionIndex] === idx;
                  return (
                    <button
                      key={idx}
                      onClick={() => handleOptionSelect(idx)}
                      disabled={enviando}
                      style={{
                        ...styles.optionBtn,
                        ...(elegida
                          ? { backgroundColor: "#6D28D9", color: "#FFFFFF", borderColor: "#6D28D9" }
                          : {}),
                      }}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              <div style={{ ...styles.fila, justifyContent: "space-between", marginTop: "1rem" }}>
                <button
                  onClick={preguntaAnterior}
                  style={{ ...styles.btnSecundario, visibility: currentQuestionIndex ? "visible" : "hidden" }}
                >
                  ← Anterior
                </button>
                {enviando && <span style={styles.actionText}>Guardando tus respuestas...</span>}
                <button
                  onClick={() => setUsarMano(!usarMano)}
                  style={usarMano ? styles.btnPrimario : styles.btnSecundario}
                >
                  {usarMano ? "✋ Apagar cámara" : "✋ Responder con la mano"}
                </button>
              </div>

              {/* Visión por computadora: el número de dedos elige la respuesta */}
              {usarMano && (
                <RespuestaConMano onRespuesta={handleOptionSelect} deshabilitado={enviando} />
              )}
            </div>
          )}
        </main>
      </div>
    );
  }

  // 4. PANEL DE ADMINISTRADOR / TUTOR PSICÓLOGO
  const esAdmin = usuario?.rol === "ADMIN";
  return (
    <div style={styles.dashboardContainer}>
      <header style={styles.navbar}>
        <div style={styles.navBrand}>
          <BrainIcon size={28} color="#6D28D9" />
          <span style={styles.navTitle}>Portal SanaMente - Panel Clínico de Tutorías</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
          <input
            type="text"
            placeholder="🔍 Buscar alumno, matrícula o carrera..."
            style={styles.searchBarHeader}
            value={busquedaGlobal}
            onChange={(e) => {
              setBusquedaGlobal(e.target.value);
              setAlumnoAbierto(null);
              setVistaPanel("carreras");
            }}
          />
          <span style={styles.userName}>{usuario?.nombre}</span>
          <button onClick={cerrarSesion} style={styles.logoutBtn}>
            Cerrar Sesión
          </button>
        </div>
      </header>

      <nav style={styles.tabsBar}>
        {VISTAS_PANEL.map((v) => (
          <button
            key={v.clave}
            onClick={() => {
              setVistaPanel(v.clave);
              setAlumnoAbierto(null);
            }}
            style={{
              ...styles.tabBtn,
              ...(vistaPanel === v.clave && !alumnoAbierto ? styles.tabBtnActivo : {}),
            }}
          >
            {v.texto}
          </button>
        ))}
      </nav>

      <main style={styles.mainContent}>
        {alumnoAbierto ? (
          <ExpedienteAlumno
            key={alumnoAbierto}
            alumnoId={alumnoAbierto}
            personal={personal}
            onVolver={() => setAlumnoAbierto(null)}
            onCambio={recargarPanel}
          />
        ) : vistaPanel === "resumen" ? (
          <ResumenPanel
            key={versionPanel}
            onAbrirAlumno={abrirAlumno}
            onIrAgenda={() => setVistaPanel("agenda")}
          />
        ) : vistaPanel === "carreras" ? (
          <PanelCarreras
            alumnos={alumnos}
            busquedaGlobal={busquedaGlobal}
            error={panelError}
            onAbrirAlumno={abrirAlumno}
          />
        ) : vistaPanel === "agenda" ? (
          <AgendaPersonal onAbrirAlumno={abrirAlumno} />
        ) : (
          <GestionPersonal
            personal={personal}
            esAdmin={esAdmin}
            usuarioId={usuario?.id}
            onCambio={recargarPanel}
          />
        )}
      </main>
    </div>
  );
}
