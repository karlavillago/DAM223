import * as SQLite from 'expo-sqlite';

let dbPromise = null;

export const getDb = () => {
  if (!dbPromise) dbPromise = SQLite.openDatabaseAsync('usuarios.db');
  return dbPromise;
};

export const initDatabase = async () => {
  const db = await getDb();
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      edad INTEGER NOT NULL
    );
  `);
};