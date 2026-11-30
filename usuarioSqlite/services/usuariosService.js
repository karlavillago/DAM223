import * as repo from '../repositories/usuariosRepository';

const validar = ({ nombre, edad }) => {
  if (!nombre?.trim()) throw new Error('El nombre es obligatorio');
  const e = String(edad ?? '').trim();
  if (!/^\d+$/.test(e)) throw new Error('La edad debe ser un número entero');
  if (Number(e) < 1 || Number(e) > 120)
    throw new Error('La edad debe estar entre 1 y 120');
};

const limpiar = (u) => ({
  nombre: u.nombre.trim(),
  edad: Number(String(u.edad).trim()),
});

export const crearUsuario = async (u) => {
  validar(u);
  return await repo.insertarUsuario(limpiar(u));
};

export const listarUsuarios = () => repo.obtenerUsuarios();
export const buscarUsuario = (id) => repo.obtenerUsuarioPorId(id);

export const editarUsuario = async (id, u) => {
  validar(u);
  await repo.actualizarUsuario(id, limpiar(u));
};

export const borrarUsuario = (id) => repo.eliminarUsuario(id);