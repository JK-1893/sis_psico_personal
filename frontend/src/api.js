// Conexión con el backend (FastAPI).
// La página llama a /api/...; Vite (desarrollo) o nginx (Docker) lo mandan al backend.
const TOKEN_KEY = "sanamente_token";

export const leerToken = () => {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const guardarToken = (t) => {
  try {
    if (t) sessionStorage.setItem(TOKEN_KEY, t);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* el navegador no permite guardar: la sesión dura mientras la pestaña esté abierta */
  }
};

export async function api(ruta, { method = "GET", body } = {}) {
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
  if (res.status === 204) return null;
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
