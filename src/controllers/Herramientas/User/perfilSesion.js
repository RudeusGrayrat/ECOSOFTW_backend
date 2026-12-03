const Module = require("../../../Models/Herramientas/Modulo");
const Submodule = require("../../../Models/Herramientas/Submodulo");
const Permission = require("../../../Models/Herramientas/Permission");

// La vista de sesión se construye sin alterar los permisos guardados del usuario.
module.exports = async (user) => {
  const data = user.toObject(); delete data.password;
  if (data.rol !== "SUPERADMIN") return data;
  const [modules, subs, permissions] = await Promise.all([
    Module.find({ active: { $ne: false } }).lean(), Submodule.find({ active: { $ne: false } }).lean(), Permission.find({ active: { $ne: false } }).lean(),
  ]);
  const actions = [...new Set([...permissions.map((p) => p.name), "VER", "CREAR", "EDITAR", "APROBAR", "DESAPROBAR", "ELIMINAR", "REPORTAR", "ENVIAR"])];
  data.modules = subs.map((sub) => {
    const module = modules.find((item) => String(item._id) === String(sub.moduleId) || item.name === sub.module);
    if (!module) return null;
    return { name: module.name, moduleId: module._id, submodule: { name: sub.name, submoduleId: sub._id, permissions: actions } };
  }).filter(Boolean);
  return data;
};
