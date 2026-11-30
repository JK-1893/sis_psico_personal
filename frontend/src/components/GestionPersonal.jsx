// Cuentas del personal: tutores, psicólogos y administradores
import { useState } from "react";
import { api } from "../api.js";
import { styles } from "../styles.js";

const ROLES = { ORIENTADOR: "Tutor / Psicólogo", ADMIN: "Administrador" };

export default function GestionPersonal({ personal, esAdmin, usuarioId, onCambio }) {
  const [form, setForm] = useState({ nombre: "", email: "", password: "", rol: "ORIENTADOR" });
  const [mensaje, setMensaje] = useState({ tipo: "", texto: "" });

  const campo = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const crear = async (e) => {
    e.preventDefault();
    try {
      await api("/panel/personal", { method: "POST", body: form });
      setMensaje({ tipo: "ok", texto: `Cuenta creada. ${form.nombre} ya puede iniciar sesión con su correo.` });
      setForm({ nombre: "", email: "", password: "", rol: "ORIENTADOR" });
      onCambio();
    } catch (ex) {
      setMensaje({ tipo: "error", texto: ex.message });
    }
  };

  const eliminar = async (p) => {
    if (!window.confirm(`¿Eliminar la cuenta de ${p.nombre}? Sus alumnos quedarán sin tutor asignado.`)) return;
    try {
      await api(`/panel/personal/${p.id}`, { method: "DELETE" });
      setMensaje({ tipo: "ok", texto: "Cuenta eliminada." });
      onCambio();
    } catch (ex) {
      setMensaje({ tipo: "error", texto: ex.message });
    }
  };

  return (
    <>
      {mensaje.texto && (
        <div style={mensaje.tipo === "ok" ? styles.okBox : styles.errorBox}>{mensaje.texto}</div>
      )}

      <div style={styles.actionCard}>
        <h2 style={{ ...styles.actionTitle, marginBottom: "1rem" }}>👥 Personal del departamento</h2>
        {personal.map((p) => (
          <div key={p.id} style={styles.itemLista}>
            <div>
              <strong style={{ color: "#4C1D95" }}>{p.nombre}</strong>
              {p.id === usuarioId && <small style={{ color: "#6B7280" }}> (tú)</small>}
              <p style={{ ...styles.statEtiqueta, marginTop: "0.15rem" }}>
                {p.email} · {ROLES[p.rol] || p.rol} · {p.alumnos_asignados} alumno(s) asignado(s)
              </p>
            </div>
            {esAdmin && p.id !== usuarioId && (
              <button onClick={() => eliminar(p)} style={styles.btnPeligro}>
                Eliminar
              </button>
            )}
          </div>
        ))}
      </div>

      {esAdmin ? (
        <div style={styles.actionCard}>
          <h3 style={styles.subtitulo}>➕ Crear cuenta</h3>
          <form onSubmit={crear} style={styles.form}>
            <div style={styles.dosColumnas}>
              <div style={styles.inputGroup}>
                <label style={styles.label}>Nombre completo</label>
                <input
                  style={styles.input}
                  value={form.nombre}
                  onChange={(e) => campo("nombre", e.target.value)}
                  placeholder="Ej. Dra. Elena Ramos"
                  minLength={3}
                  required
                />
              </div>
              <div style={styles.inputGroup}>
                <label style={styles.label}>Correo institucional</label>
                <input
                  type="email"
                  style={styles.input}
                  value={form.email}
                  onChange={(e) => campo("email", e.target.value)}
                  placeholder="nombre@tecnm.mx"
                  required
                />
              </div>
              <div style={styles.inputGroup}>
                <label style={styles.label}>Contraseña inicial (mínimo 8)</label>
                <input
                  type="text"
                  style={styles.input}
                  value={form.password}
                  onChange={(e) => campo("password", e.target.value)}
                  minLength={8}
                  required
                />
              </div>
              <div style={styles.inputGroup}>
                <label style={styles.label}>Rol</label>
                <select style={styles.input} value={form.rol} onChange={(e) => campo("rol", e.target.value)}>
                  <option value="ORIENTADOR">Tutor / Psicólogo</option>
                  <option value="ADMIN">Administrador (puede crear cuentas)</option>
                </select>
              </div>
            </div>
            <button type="submit" style={styles.btnPrimario}>
              Crear cuenta
            </button>
          </form>
        </div>
      ) : (
        <div style={styles.infoBox}>Solo un administrador puede crear o eliminar cuentas.</div>
      )}
    </>
  );
}
