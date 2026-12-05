export async function seedCatalogos(db) {
  await db.execAsync(`
    INSERT OR IGNORE INTO rol (nombre, descripcion) VALUES
      ('Estudiante',    'Usuario que ofrece y solicita servicios'),
      ('Administrador', 'Usuario que modera servicios y reportes');

    INSERT OR IGNORE INTO nivel_habilidad (nombre) VALUES
      ('Básico'), ('Intermedio'), ('Avanzado'), ('Experto');

    INSERT OR IGNORE INTO categoria (nombre, descripcion) VALUES
      ('Idiomas',      'Clases y práctica de idiomas'),
      ('Programación', 'Asesorías de código y desarrollo'),
      ('Matemáticas',  'Apoyo en cálculo, álgebra y estadística'),
      ('Diseño',       'Diseño gráfico, UI/UX, edición'),
      ('Música',       'Instrumentos, teoría musical'),
      ('Otros',        'Otros servicios en línea');
  `);
}


export async function registrarUsuario(
  db,
  { nombre, edad, carrera, correo, passwordHash, descripcion = null }
) {
  const r = await db.runAsync(
    `INSERT INTO usuario (id_rol, nombre, edad, carrera, correo, password_hash, descripcion_sobre_mi)
     VALUES ((SELECT id_rol FROM rol WHERE nombre = 'Estudiante'), ?, ?, ?, ?, ?, ?)`,
    [nombre, edad, carrera, correo, passwordHash, descripcion]
  );
  return r.lastInsertRowId;
}

export async function correoExiste(db, correo) {
  const row = await db.getFirstAsync(`SELECT 1 AS existe FROM usuario WHERE correo = ?`, [correo]);
  return !!row;
}

// Devuelve el usuario con password_hash; compara el hash en la app.
export function getUsuarioPorCorreo(db, correo) {
  return db.getFirstAsync(
    `SELECT u.id_usuario, u.nombre, u.correo, u.password_hash, u.credito, r.nombre AS rol
     FROM usuario u
     JOIN rol r ON r.id_rol = u.id_rol
     WHERE u.correo = ?`,
    [correo]
  );
}

export function getPerfil(db, idUsuario) {
  return db.getFirstAsync(
    `SELECT u.id_usuario, u.nombre, u.edad, u.carrera, u.correo,
            u.descripcion_sobre_mi, u.credito, u.fecha_registro,
            r.nombre AS rol,
            ROUND(AVG(rs.puntuacion), 2) AS promedio_calificacion,
            COUNT(rs.id_resena)          AS total_resenas
     FROM usuario u
     JOIN rol r ON r.id_rol = u.id_rol
     LEFT JOIN resena rs ON rs.id_usuario_receptor = u.id_usuario
     WHERE u.id_usuario = ?
     GROUP BY u.id_usuario`,
    [idUsuario]
  );
}

export function actualizarPerfil(db, idUsuario, { nombre, edad, carrera, descripcion }) {
  return db.runAsync(
    `UPDATE usuario
     SET nombre = ?, edad = ?, carrera = ?, descripcion_sobre_mi = ?
     WHERE id_usuario = ?`,
    [nombre, edad, carrera, descripcion, idUsuario]
  );
}

export function cambiarPassword(db, idUsuario, passwordHash) {
  return db.runAsync(`UPDATE usuario SET password_hash = ? WHERE id_usuario = ?`, [
    passwordHash,
    idUsuario,
  ]);
}


export function crearRecuperacion(db, idUsuario, tokenHash, vencimiento) {
  return db.runAsync(
    `INSERT INTO recuperacion_contrasena (id_usuario, token_hash, vencimiento) VALUES (?, ?, ?)`,
    [idUsuario, tokenHash, vencimiento]
  );
}

export function validarTokenRecuperacion(db, tokenHash) {
  return db.getFirstAsync(
    `SELECT id_recuperacion, id_usuario
     FROM recuperacion_contrasena
     WHERE token_hash = ? AND fecha_uso IS NULL AND vencimiento > CURRENT_TIMESTAMP`,
    [tokenHash]
  );
}

export function marcarTokenUsado(db, idRecuperacion) {
  return db.runAsync(
    `UPDATE recuperacion_contrasena SET fecha_uso = CURRENT_TIMESTAMP WHERE id_recuperacion = ?`,
    [idRecuperacion]
  );
}

export function limpiarTokens(db) {
  return db.runAsync(
    `DELETE FROM recuperacion_contrasena
     WHERE vencimiento < CURRENT_TIMESTAMP OR fecha_uso IS NOT NULL`
  );
}

// ---------------------------------------------------------------------
// 4. HABILIDADES
// ---------------------------------------------------------------------
export const getHabilidades = (db) =>
  db.getAllAsync(`SELECT id_habilidad, nombre, descripcion FROM habilidad ORDER BY nombre`);

export const getNiveles = (db) =>
  db.getAllAsync(`SELECT id_nivel, nombre FROM nivel_habilidad ORDER BY id_nivel`);

export const getCategorias = (db) =>
  db.getAllAsync(`SELECT id_categoria, nombre, descripcion FROM categoria ORDER BY nombre`);

export const crearHabilidad = (db, nombre, descripcion = null) =>
  db.runAsync(`INSERT OR IGNORE INTO habilidad (nombre, descripcion) VALUES (?, ?)`, [
    nombre,
    descripcion,
  ]);

export const asignarHabilidad = (db, idUsuario, idHabilidad, idNivel) =>
  db.runAsync(
    `INSERT INTO usuario_habilidad (id_usuario, id_habilidad, id_nivel)
     VALUES (?, ?, ?)
     ON CONFLICT (id_usuario, id_habilidad) DO UPDATE SET id_nivel = excluded.id_nivel`,
    [idUsuario, idHabilidad, idNivel]
  );

export const getHabilidadesUsuario = (db, idUsuario) =>
  db.getAllAsync(
    `SELECT h.id_habilidad, h.nombre AS habilidad, n.nombre AS nivel
     FROM usuario_habilidad uh
     JOIN habilidad h       ON h.id_habilidad = uh.id_habilidad
     JOIN nivel_habilidad n ON n.id_nivel     = uh.id_nivel
     WHERE uh.id_usuario = ?
     ORDER BY h.nombre`,
    [idUsuario]
  );

export const quitarHabilidad = (db, idUsuario, idHabilidad) =>
  db.runAsync(`DELETE FROM usuario_habilidad WHERE id_usuario = ? AND id_habilidad = ?`, [
    idUsuario,
    idHabilidad,
  ]);

export const buscarUsuariosPorHabilidad = (db, idHabilidad) =>
  db.getAllAsync(
    `SELECT u.id_usuario, u.nombre, u.carrera, n.nombre AS nivel
     FROM usuario_habilidad uh
     JOIN usuario u         ON u.id_usuario = uh.id_usuario
     JOIN nivel_habilidad n ON n.id_nivel   = uh.id_nivel
     WHERE uh.id_habilidad = ?`,
    [idHabilidad]
  );


export async function publicarServicio(
  db,
  { idUsuario, idCategoria, titulo, descripcion, fecha, hora }
) {
  const r = await db.runAsync(
    `INSERT INTO servicio (id_usuario, id_categoria, titulo, descripcion,
                           fecha_disponibilidad, hora_disponibilidad)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [idUsuario, idCategoria, titulo, descripcion, fecha, hora]
  );
  return r.lastInsertRowId;
}


export function getServiciosActivos(db, idUsuarioActual, { idCategoria = null, texto = null } = {}) {
  const params = [idUsuarioActual];
  let filtros = "";
  if (idCategoria) {
    filtros += " AND s.id_categoria = ?";
    params.push(idCategoria);
  }
  if (texto) {
    filtros += " AND (s.titulo LIKE ? OR s.descripcion LIKE ?)";
    params.push(`%${texto}%`, `%${texto}%`);
  }
  return db.getAllAsync(
    `SELECT s.id_servicio, s.titulo, s.descripcion,
            s.fecha_disponibilidad, s.hora_disponibilidad,
            s.duracion_horas, s.modalidad,
            c.nombre AS categoria,
            u.id_usuario, u.nombre AS ofertante,
            ROUND((SELECT AVG(puntuacion) FROM resena
                   WHERE id_usuario_receptor = u.id_usuario), 2) AS calificacion
     FROM servicio s
     JOIN categoria c ON c.id_categoria = s.id_categoria
     JOIN usuario u   ON u.id_usuario   = s.id_usuario
     WHERE s.estado = 'Activo' AND s.id_usuario <> ?${filtros}
     ORDER BY s.fecha_disponibilidad, s.hora_disponibilidad`,
    params
  );
}

export const getServicio = (db, idServicio) =>
  db.getFirstAsync(
    `SELECT s.*, c.nombre AS categoria, u.nombre AS ofertante, u.carrera,
            u.descripcion_sobre_mi
     FROM servicio s
     JOIN categoria c ON c.id_categoria = s.id_categoria
     JOIN usuario u   ON u.id_usuario   = s.id_usuario
     WHERE s.id_servicio = ?`,
    [idServicio]
  );

export const getMisServicios = (db, idUsuario) =>
  db.getAllAsync(
    `SELECT s.id_servicio, s.titulo, s.estado, s.fecha_disponibilidad,
            s.hora_disponibilidad, c.nombre AS categoria
     FROM servicio s
     JOIN categoria c ON c.id_categoria = s.id_categoria
     WHERE s.id_usuario = ?
     ORDER BY s.fecha_disponibilidad DESC`,
    [idUsuario]
  );

export const editarServicio = (
  db,
  idServicio,
  idUsuario,
  { idCategoria, titulo, descripcion, fecha, hora }
) =>
  db.runAsync(
    `UPDATE servicio
     SET id_categoria = ?, titulo = ?, descripcion = ?,
         fecha_disponibilidad = ?, hora_disponibilidad = ?
     WHERE id_servicio = ? AND id_usuario = ?`,
    [idCategoria, titulo, descripcion, fecha, hora, idServicio, idUsuario]
  );

// estado: 'Activo' | 'Suspendido'
export const cambiarEstadoServicio = (db, idServicio, idUsuario, estado) =>
  db.runAsync(`UPDATE servicio SET estado = ? WHERE id_servicio = ? AND id_usuario = ?`, [
    estado,
    idServicio,
    idUsuario,
  ]);

export const eliminarServicio = (db, idServicio, idUsuario) =>
  db.runAsync(`DELETE FROM servicio WHERE id_servicio = ? AND id_usuario = ?`, [
    idServicio,
    idUsuario,
  ]);


export const agregarFavorito = (db, idUsuario, idServicio) =>
  db.runAsync(`INSERT OR IGNORE INTO favorito (id_usuario, id_servicio) VALUES (?, ?)`, [
    idUsuario,
    idServicio,
  ]);

export const quitarFavorito = (db, idUsuario, idServicio) =>
  db.runAsync(`DELETE FROM favorito WHERE id_usuario = ? AND id_servicio = ?`, [
    idUsuario,
    idServicio,
  ]);

export async function esFavorito(db, idUsuario, idServicio) {
  const row = await db.getFirstAsync(
    `SELECT 1 AS existe FROM favorito WHERE id_usuario = ? AND id_servicio = ?`,
    [idUsuario, idServicio]
  );
  return !!row;
}

export const getFavoritos = (db, idUsuario) =>
  db.getAllAsync(
    `SELECT s.id_servicio, s.titulo, s.estado, s.fecha_disponibilidad,
            s.hora_disponibilidad, c.nombre AS categoria, u.nombre AS ofertante,
            f.fecha_creacion AS fecha_favorito
     FROM favorito f
     JOIN servicio s  ON s.id_servicio  = f.id_servicio
     JOIN categoria c ON c.id_categoria = s.id_categoria
     JOIN usuario u   ON u.id_usuario   = s.id_usuario
     WHERE f.id_usuario = ?
     ORDER BY f.fecha_creacion DESC`,
    [idUsuario]
  );


export async function crearSolicitud(db, idSolicitante, idServicioDeseado, idServicioOfrecido) {
  const dup = await db.getFirstAsync(
    `SELECT 1 AS existe FROM solicitud
     WHERE id_usuario_solicitante = ? AND id_servicio_deseado = ? AND estado = 'Pendiente'`,
    [idSolicitante, idServicioDeseado]
  );
  if (dup) throw new Error("Ya tienes una solicitud pendiente para este servicio.");

  const r = await db.runAsync(
    `INSERT INTO solicitud (id_usuario_solicitante, id_servicio_deseado, id_servicio_ofrecido)
     VALUES (?, ?, ?)`,
    [idSolicitante, idServicioDeseado, idServicioOfrecido]
  );
  return r.lastInsertRowId;
}

export const getSolicitudesRecibidas = (db, idUsuario) =>
  db.getAllAsync(
    `SELECT sol.id_solicitud, sol.estado, sol.fecha_creacion,
            us.id_usuario AS id_solicitante, us.nombre AS solicitante,
            sd.titulo AS servicio_deseado, so.titulo AS servicio_ofrecido
     FROM solicitud sol
     JOIN servicio sd ON sd.id_servicio = sol.id_servicio_deseado
     JOIN servicio so ON so.id_servicio = sol.id_servicio_ofrecido
     JOIN usuario us  ON us.id_usuario  = sol.id_usuario_solicitante
     WHERE sd.id_usuario = ?
     ORDER BY sol.fecha_creacion DESC`,
    [idUsuario]
  );

export const getSolicitudesEnviadas = (db, idUsuario) =>
  db.getAllAsync(
    `SELECT sol.id_solicitud, sol.estado, sol.fecha_creacion,
            sd.titulo AS servicio_deseado, ud.nombre AS ofertante,
            so.titulo AS servicio_ofrecido
     FROM solicitud sol
     JOIN servicio sd ON sd.id_servicio = sol.id_servicio_deseado
     JOIN usuario ud  ON ud.id_usuario  = sd.id_usuario
     JOIN servicio so ON so.id_servicio = sol.id_servicio_ofrecido
     WHERE sol.id_usuario_solicitante = ?
     ORDER BY sol.fecha_creacion DESC`,
    [idUsuario]
  );


export async function aceptarSolicitud(db, idSolicitud, idUsuario) {
  let idIntercambio = null;
  await db.withTransactionAsync(async () => {
    const r = await db.runAsync(
      `UPDATE solicitud SET estado = 'Aceptada'
       WHERE id_solicitud = ? AND estado = 'Pendiente'
         AND id_servicio_deseado IN (SELECT id_servicio FROM servicio WHERE id_usuario = ?)`,
      [idSolicitud, idUsuario]
    );
    if (r.changes === 0) throw new Error("No se pudo aceptar la solicitud.");
    const i = await db.runAsync(`INSERT INTO intercambio (id_solicitud) VALUES (?)`, [idSolicitud]);
    idIntercambio = i.lastInsertRowId;
  });
  return idIntercambio;
}

export const rechazarSolicitud = (db, idSolicitud, idUsuario) =>
  db.runAsync(
    `UPDATE solicitud SET estado = 'Rechazada'
     WHERE id_solicitud = ? AND estado = 'Pendiente'
       AND id_servicio_deseado IN (SELECT id_servicio FROM servicio WHERE id_usuario = ?)`,
    [idSolicitud, idUsuario]
  );

export const cancelarSolicitud = (db, idSolicitud, idSolicitante) =>
  db.runAsync(
    `UPDATE solicitud SET estado = 'Cancelada'
     WHERE id_solicitud = ? AND id_usuario_solicitante = ? AND estado = 'Pendiente'`,
    [idSolicitud, idSolicitante]
  );


export const getMisIntercambios = (db, idUsuario) =>
  db.getAllAsync(
    `SELECT i.id_intercambio, i.estado, i.fecha_inicio, i.fecha_fin,
            sd.titulo AS servicio_deseado, ud.nombre AS ofertante,
            so.titulo AS servicio_ofrecido, us.nombre AS solicitante
     FROM intercambio i
     JOIN solicitud sol ON sol.id_solicitud = i.id_solicitud
     JOIN servicio sd   ON sd.id_servicio   = sol.id_servicio_deseado
     JOIN servicio so   ON so.id_servicio   = sol.id_servicio_ofrecido
     JOIN usuario ud    ON ud.id_usuario    = sd.id_usuario
     JOIN usuario us    ON us.id_usuario    = sol.id_usuario_solicitante
     WHERE sol.id_usuario_solicitante = ? OR sd.id_usuario = ?
     ORDER BY i.fecha_inicio DESC`,
    [idUsuario, idUsuario]
  );

// Completa el intercambio y registra los créditos (transacción).
// Supuesto: el ofertante (dueño del servicio deseado) gana 1 crédito (Entrada)
// y el solicitante gasta 1 (Salida). Ajusta si tu regla de negocio es distinta.
export async function completarIntercambio(db, idIntercambio) {
  await db.withTransactionAsync(async () => {
    const info = await db.getFirstAsync(
      `SELECT sol.id_usuario_solicitante AS solicitante, sd.id_usuario AS ofertante
       FROM intercambio i
       JOIN solicitud sol ON sol.id_solicitud = i.id_solicitud
       JOIN servicio sd   ON sd.id_servicio   = sol.id_servicio_deseado
       WHERE i.id_intercambio = ? AND i.estado = 'Pendiente'`,
      [idIntercambio]
    );
    if (!info) throw new Error("El intercambio no existe o ya fue cerrado.");

    await db.runAsync(
      `UPDATE intercambio SET estado = 'Completado', fecha_fin = CURRENT_TIMESTAMP
       WHERE id_intercambio = ?`,
      [idIntercambio]
    );
    await db.runAsync(
      `INSERT INTO movimiento_credito (id_usuario, id_intercambio, tipo) VALUES (?, ?, 'Entrada')`,
      [info.ofertante, idIntercambio]
    );
    await db.runAsync(
      `INSERT INTO movimiento_credito (id_usuario, id_intercambio, tipo) VALUES (?, ?, 'Salida')`,
      [info.solicitante, idIntercambio]
    );
    await db.runAsync(`UPDATE usuario SET credito = 1 WHERE id_usuario = ?`, [info.ofertante]);
    await db.runAsync(`UPDATE usuario SET credito = 0 WHERE id_usuario = ?`, [info.solicitante]);
  });
}

export const cancelarIntercambio = (db, idIntercambio) =>
  db.runAsync(
    `UPDATE intercambio SET estado = 'Cancelado', fecha_fin = CURRENT_TIMESTAMP
     WHERE id_intercambio = ? AND estado = 'Pendiente'`,
    [idIntercambio]
  );

export const getMovimientos = (db, idUsuario) =>
  db.getAllAsync(
    `SELECT id_movimiento, tipo, cantidad, estado, fecha, id_intercambio
     FROM movimiento_credito
     WHERE id_usuario = ?
     ORDER BY fecha DESC`,
    [idUsuario]
  );

export async function getSaldo(db, idUsuario) {
  const row = await db.getFirstAsync(`SELECT credito FROM usuario WHERE id_usuario = ?`, [
    idUsuario,
  ]);
  return row ? row.credito : null;
}


export async function crearResena(
  db,
  { idIntercambio, idAutor, idReceptor, puntuacion, comentario = null }
) {
  const r = await db.runAsync(
    `INSERT INTO resena (id_intercambio, id_usuario_autor, id_usuario_receptor, puntuacion, comentario)
     SELECT i.id_intercambio, ?, ?, ?, ?
     FROM intercambio i
     WHERE i.id_intercambio = ? AND i.estado = 'Completado'`,
    [idAutor, idReceptor, puntuacion, comentario, idIntercambio]
  );
  if (r.changes === 0) throw new Error("Solo puedes reseñar intercambios completados.");
  return r.lastInsertRowId;
}

export const getResenasRecibidas = (db, idUsuario) =>
  db.getAllAsync(
    `SELECT r.id_resena, r.puntuacion, r.comentario, r.fecha, u.nombre AS autor
     FROM resena r
     JOIN usuario u ON u.id_usuario = r.id_usuario_autor
     WHERE r.id_usuario_receptor = ?
     ORDER BY r.fecha DESC`,
    [idUsuario]
  );

export async function yaReseno(db, idIntercambio, idAutor) {
  const row = await db.getFirstAsync(
    `SELECT 1 AS existe FROM resena WHERE id_intercambio = ? AND id_usuario_autor = ?`,
    [idIntercambio, idAutor]
  );
  return !!row;
}

export const getIntercambiosPorResenar = (db, idUsuario) =>
  db.getAllAsync(
    `SELECT i.id_intercambio
     FROM intercambio i
     JOIN solicitud sol ON sol.id_solicitud = i.id_solicitud
     JOIN servicio sd   ON sd.id_servicio   = sol.id_servicio_deseado
     WHERE i.estado = 'Completado'
       AND (sol.id_usuario_solicitante = ?1 OR sd.id_usuario = ?1)
       AND NOT EXISTS (
         SELECT 1 FROM resena r
         WHERE r.id_intercambio = i.id_intercambio AND r.id_usuario_autor = ?1
       )`,
    [idUsuario]
  );


export const reportarServicio = (db, idServicio, idUsuarioReporta, descripcion) =>
  db.runAsync(
    `INSERT INTO reporte (id_servicio, id_usuario_reporta, descripcion) VALUES (?, ?, ?)`,
    [idServicio, idUsuarioReporta, descripcion]
  );

export const getReportesPendientes = (db) =>
  db.getAllAsync(
    `SELECT rp.id_reporte, rp.descripcion, rp.estado, rp.fecha_creacion,
            s.id_servicio, s.titulo AS servicio, uo.nombre AS dueno_servicio,
            ur.nombre AS reportado_por
     FROM reporte rp
     JOIN servicio s ON s.id_servicio = rp.id_servicio
     JOIN usuario uo ON uo.id_usuario = s.id_usuario
     JOIN usuario ur ON ur.id_usuario = rp.id_usuario_reporta
     WHERE rp.estado = 'Pendiente'
     ORDER BY rp.fecha_creacion`
  );

export const marcarReporteRevisado = (db, idReporte, idAdmin) =>
  db.runAsync(
    `UPDATE reporte
     SET estado = 'Revisado', id_usuario_admin = ?, fecha_revision = CURRENT_TIMESTAMP
     WHERE id_reporte = ?`,
    [idAdmin, idReporte]
  );

export const suspenderServicioAdmin = (db, idServicio) =>
  db.runAsync(`UPDATE servicio SET estado = 'Suspendido' WHERE id_servicio = ?`, [idServicio]);

export const getServiciosMasReportados = (db) =>
  db.getAllAsync(
    `SELECT s.id_servicio, s.titulo, COUNT(rp.id_reporte) AS total_reportes
     FROM servicio s
     JOIN reporte rp ON rp.id_servicio = s.id_servicio
     GROUP BY s.id_servicio
     ORDER BY total_reportes DESC`
  );


export const getResumenGeneral = (db) =>
  db.getFirstAsync(
    `SELECT
       (SELECT COUNT(*) FROM usuario)                                 AS total_usuarios,
       (SELECT COUNT(*) FROM servicio WHERE estado = 'Activo')        AS servicios_activos,
       (SELECT COUNT(*) FROM intercambio WHERE estado = 'Completado') AS intercambios_completados,
       (SELECT COUNT(*) FROM reporte WHERE estado = 'Pendiente')      AS reportes_pendientes`
  );

export const getServiciosPorCategoria = (db) =>
  db.getAllAsync(
    `SELECT c.nombre AS categoria, COUNT(s.id_servicio) AS total
     FROM categoria c
     LEFT JOIN servicio s ON s.id_categoria = c.id_categoria AND s.estado = 'Activo'
     GROUP BY c.id_categoria
     ORDER BY total DESC`
  );

export const getTopUsuarios = (db, limite = 10) =>
  db.getAllAsync(
    `SELECT u.id_usuario, u.nombre, ROUND(AVG(r.puntuacion), 2) AS promedio, COUNT(*) AS resenas
     FROM resena r
     JOIN usuario u ON u.id_usuario = r.id_usuario_receptor
     GROUP BY u.id_usuario
     ORDER BY promedio DESC, resenas DESC
     LIMIT ?`,
    [limite]
  );