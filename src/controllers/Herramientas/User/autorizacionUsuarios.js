const normalizar = (value) => String(value || "").trim().toUpperCase();
const acciones = require("./catalogoAcciones");
const rol = (user) => user?.rol || "COLABORADOR";
const esSuper = (user) => rol(user) === "SUPERADMIN";
const permiso = (user, action) => (user?.modules || []).some((entry) =>
  normalizar(entry.name) === "HERRAMIENTAS" && ["USUARIOS", "USUARIOS Y ACCESOS"].includes(normalizar(entry.submodule?.name)) &&
  (entry.submodule?.permissions || []).some((p) => normalizar(p) === action));
const acceso = (action) => (req, res, next) => {
  if (esSuper(req.user) || (rol(req.user) === "ADMIN" && permiso(req.user, action))) return next();
  return res.status(403).json({ message: "No tienes permiso para administrar usuarios" });
};
const puedeEditar = (actor, target) => {
  if (esSuper(actor)) return true;
  if (rol(actor) !== "ADMIN" || rol(target) !== "COLABORADOR" || String(actor._id) === String(target._id)) return false;
  const own = permisosSet(actor.modules);
  return [...permisosSet(target.modules)].every((key) => own.has(key) && !key.endsWith("|ELIMINAR"));
};
const permisosSet = (modules = []) => {
  const result = new Set();
  for (const entry of modules) for (const permission of entry.submodule?.permissions || []) result.add(`${normalizar(entry.name)}|${normalizar(entry.submodule?.name)}|${normalizar(permission)}`);
  return result;
};
const validarDelegacion = (actor, previous, next) => {
  const own = permisosSet(actor.modules); const before = permisosSet(previous); const after = permisosSet(next);
  for (const key of new Set([...before, ...after])) {
    if (before.has(key) === after.has(key)) continue;
    const parts = key.split("|");
    if (after.has(key) && !(acciones[`${parts[0]}|${parts[1]}`] || []).includes(parts[2])) return false;
    if (!esSuper(actor) && (!own.has(key) || key.endsWith("|ELIMINAR"))) return false;
  }
  return true;
};
module.exports = { esSuper, rol, permiso, acceso, puedeEditar, validarDelegacion };
