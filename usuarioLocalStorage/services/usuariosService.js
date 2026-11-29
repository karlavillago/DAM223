// services/usuariosService.js
import { guardar, obtener } from "../storage/localStorage";

const CLAVE = "usuarios";

export const validarUsuario = (nombre, edad) => {
  const nombreVacio = !nombre || nombre.trim() === "";
  const edadVacia = !edad || String(edad).trim() === "";

  if (nombreVacio || edadVacia) {
    return { ok: false, mensaje: "Los campos son obligatorios." };
  }
  if (isNaN(Number(edad)) || Number(edad) <= 0) {
    return { ok: false, mensaje: "La edad debe ser un número mayor a 0." };
  }
  return { ok: true, mensaje: "" };
};

export const obtenerUsuarios = async () => {
  const usuarios = await obtener(CLAVE);
  return usuarios || [];
};

export const agregarUsuario = async (nombre, edad) => {
  const validacion = validarUsuario(nombre, edad);
  if (!validacion.ok) return validacion;

  const usuarios = await obtenerUsuarios();
  usuarios.push({
    id: Date.now().toString(),
    nombre: nombre.trim(),
    edad: Number(edad),
  });
  await guardar(CLAVE, usuarios);
  return { ok: true, mensaje: "Usuario agregado correctamente." };
};

export const actualizarUsuario = async (id, nombre, edad) => {
  const validacion = validarUsuario(nombre, edad);
  if (!validacion.ok) return validacion;

  const usuarios = await obtenerUsuarios();
  const nuevos = usuarios.map((u) =>
    u.id === id ? { ...u, nombre: nombre.trim(), edad: Number(edad) } : u
  );
  await guardar(CLAVE, nuevos);
  return { ok: true, mensaje: "Usuario actualizado correctamente." };
};

export const eliminarUsuario = async (id) => {
  const usuarios = await obtenerUsuarios();
  const nuevos = usuarios.filter((u) => u.id !== id);
  await guardar(CLAVE, nuevos);
  return { ok: true, mensaje: "Usuario eliminado." };
};