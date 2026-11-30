import { getDb } from '../database/database';

export const insertarUsuario = async ({ nombre, edad }) => {
  const db = await getDb();
  const r = await db.runAsync(
    'INSERT INTO usuarios (nombre, edad) VALUES (?, ?)',
    [nombre, edad]
  );
  return r.lastInsertRowId;
};

export const obtenerUsuarios = async () => {
  const db = await getDb();
  return await db.getAllAsync('SELECT * FROM usuarios ORDER BY id DESC');
};

export const obtenerUsuarioPorId = async (id) => {
  const db = await getDb();
  return await db.getFirstAsync('SELECT * FROM usuarios WHERE id = ?', [id]);
};

export const actualizarUsuario = async (id, { nombre, edad }) => {
  const db = await getDb();
  await db.runAsync(
    'UPDATE usuarios SET nombre = ?, edad = ? WHERE id = ?',
    [nombre, edad, id]
  );
};

export const eliminarUsuario = async (id) => {
  const db = await getDb();
  await db.runAsync('DELETE FROM usuarios WHERE id = ?', [id]);
};