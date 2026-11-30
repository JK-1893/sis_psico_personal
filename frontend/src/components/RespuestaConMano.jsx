// Responder la encuesta con la mano (visión por computadora).
// La cámara se procesa DENTRO del navegador con la red neuronal Hand Landmarker de MediaPipe:
// no se envía ni se guarda ninguna imagen, solo el número de dedos elegido.
import { useEffect, useRef, useState } from "react";
import { styles } from "../styles.js";
import { opcionesRespuesta } from "../datos.js";
import { SOSTENER_MS, contarDedos, estadoInicial, paso } from "../gestos.js";

const VERSION = "0.10.14";
const CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}`;
const MODELO =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

// Líneas entre los 21 puntos para dibujar el "esqueleto" de la mano
const CONEXIONES = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];
const PUNTAS = [8, 12, 16, 20];

// El modelo se carga una sola vez aunque se apague y prenda la cámara
let modeloCompartido = null;
async function cargarModelo() {
  if (!modeloCompartido) {
    modeloCompartido = (async () => {
      const { FilesetResolver, HandLandmarker } = await import(
        /* @vite-ignore */ `${CDN}/vision_bundle.mjs`
      );
      const vision = await FilesetResolver.forVisionTasks(`${CDN}/wasm`);
      const opciones = (delegate) => ({
        baseOptions: { modelAssetPath: MODELO, delegate },
        runningMode: "VIDEO",
        numHands: 1,
      });
      try {
        return await HandLandmarker.createFromOptions(vision, opciones("GPU"));
      } catch {
        return await HandLandmarker.createFromOptions(vision, opciones("CPU"));
      }
    })().catch((e) => {
      modeloCompartido = null; // permite reintentar
      throw e;
    });
  }
  return modeloCompartido;
}

function dibujar(ctx, ancho, alto, puntos, conteo) {
  ctx.clearRect(0, 0, ancho, alto);
  if (!puntos) return;
  const px = (p) => [p.x * ancho, p.y * alto];
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(196, 181, 253, 0.95)";
  CONEXIONES.forEach(([a, b]) => {
    const [x1, y1] = px(puntos[a]);
    const [x2, y2] = px(puntos[b]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  });
  puntos.forEach((p, i) => {
    const [x, y] = px(p);
    ctx.beginPath();
    ctx.arc(x, y, PUNTAS.includes(i) ? 6 : 4, 0, Math.PI * 2);
    ctx.fillStyle = PUNTAS.includes(i) ? "#6D28D9" : "#FFFFFF";
    ctx.fill();
  });
  // Número de dedos junto a la muñeca
  const [mx, my] = px(puntos[0]);
  ctx.save();
  ctx.scale(-1, 1); // el video está en espejo; el texto no
  ctx.font = "bold 28px sans-serif";
  ctx.fillStyle = conteo > 3 ? "#DC2626" : "#6D28D9";
  ctx.fillText(String(conteo), -mx - 10, my + 34);
  ctx.restore();
}

export default function RespuestaConMano({ onRespuesta, deshabilitado }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const onRespuestaRef = useRef(onRespuesta);
  const deshabilitadoRef = useRef(deshabilitado);
  const [estado, setEstado] = useState("cargando"); // cargando | listo | error
  const [error, setError] = useState("");
  const [conteo, setConteo] = useState(null);
  const [progreso, setProgreso] = useState(0);

  useEffect(() => {
    onRespuestaRef.current = onRespuesta;
    deshabilitadoRef.current = deshabilitado;
  });

  useEffect(() => {
    let vivo = true;
    let stream = null;
    let frame = 0;
    let ultimoTiempoVideo = -1;
    let maquina = estadoInicial;

    const ciclo = (modelo) => {
      if (!vivo) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState >= 2 && video.currentTime !== ultimoTiempoVideo) {
        ultimoTiempoVideo = video.currentTime;
        const t = performance.now();
        const resultado = modelo.detectForVideo(video, t);
        const puntos = resultado.landmarks?.[0] || null;
        const n = puntos ? contarDedos(puntos) : null;

        if (canvas.width !== video.videoWidth) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
        dibujar(canvas.getContext("2d"), canvas.width, canvas.height, puntos, n);

        const r = paso(maquina, deshabilitadoRef.current ? null : n, t);
        maquina = r.estado;
        setConteo(n);
        setProgreso(r.progreso);
        if (r.seleccion !== null) onRespuestaRef.current(r.seleccion);
      }
      frame = requestAnimationFrame(() => ciclo(modelo));
    };

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Este navegador no permite usar la cámara (abre la página en localhost o con https).");
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: "user" },
          audio: false,
        });
        if (!vivo) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        const modelo = await cargarModelo();
        if (!vivo) return;
        setEstado("listo");
        ciclo(modelo);
      } catch (e) {
        if (!vivo) return;
        setEstado("error");
        setError(
          e?.name === "NotAllowedError"
            ? "No diste permiso para usar la cámara. Puedes seguir contestando con los botones."
            : e?.message?.includes("fetch") || e?.message?.includes("import")
              ? "No se pudo descargar el modelo de detección. Revisa tu conexión a internet."
              : e?.message || "No se pudo iniciar la cámara.",
        );
      }
    })();

    // Al salir: se apaga la cámara
    return () => {
      vivo = false;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const invalido = conteo !== null && conteo > 3;

  return (
    <div style={{ ...styles.infoBox, marginTop: "1rem" }}>
      <div style={{ position: "relative", width: "100%", maxWidth: "420px", margin: "0 auto" }}>
        <video
          ref={videoRef}
          playsInline
          muted
          style={{ width: "100%", borderRadius: "12px", transform: "scaleX(-1)", backgroundColor: "#1F2937" }}
        />
        <canvas
          ref={canvasRef}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            transform: "scaleX(-1)",
            pointerEvents: "none",
          }}
        />
        {estado === "cargando" && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#FFFFFF",
              fontWeight: "600",
            }}
          >
            Cargando red neuronal...
          </div>
        )}
      </div>

      {estado === "error" ? (
        <div style={{ ...styles.errorBox, marginTop: "0.75rem", marginBottom: 0 }}>{error}</div>
      ) : (
        <>
          <p style={{ margin: "0.75rem 0 0.4rem 0", textAlign: "center", fontWeight: "600" }}>
            {conteo === null
              ? "Muestra tu mano a la cámara"
              : invalido
                ? "Muestra de 0 a 3 dedos (el pulgar no cuenta)"
                : `${conteo} ${conteo === 1 ? "dedo" : "dedos"}: ${opcionesRespuesta[conteo]}`}
          </p>
          <div style={styles.barraFondo}>
            <div
              style={{
                width: `${progreso * 100}%`,
                height: "100%",
                backgroundColor: "#6D28D9",
                transition: "width 0.1s linear",
              }}
            />
          </div>
          <p style={{ ...styles.statEtiqueta, textAlign: "center", marginTop: "0.5rem" }}>
            ✊ 0 = Nunca · ☝️ 1 = A veces · ✌️ 2 = Frecuentemente · 3 dedos = Siempre. Sostén el
            gesto {SOSTENER_MS / 1000} s y baja la mano antes de la siguiente pregunta. La imagen no
            sale de tu computadora.
          </p>
        </>
      )}
    </div>
  );
}
