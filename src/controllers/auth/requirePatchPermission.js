const requirePermission = require("./requirePermission");
const ignored = new Set(["estado", "actualizadoPor", "aprobadoPor", "firmaAprobador", "_id", "__v", "createdAt", "updatedAt"]);

// Una petición que combina una transición de estado con edición requiere ambos permisos.
module.exports = (submodule, Model, { estados = true, cotizacion = false } = {}) => async (req, res, next) => {
  try {
    const record = await Model.findById(req.params.id).select("estado").lean();
    if (!record) return res.status(404).json({ message: "Registro no encontrado" });
    const requested = req.body.estado;
    const changed = estados && requested && requested !== record.estado;
    const actions = [];
    if (changed) {
      if (!["ACTIVO", "INACTIVO", "APROBADO", "ANULADO"].includes(requested)) return res.status(400).json({ message: "Estado no válido" });
      actions.push(["ACTIVO", "APROBADO"].includes(requested) ? "APROBAR" : "DESAPROBAR");
    }
    if (!changed || Object.keys(req.body).some((key) => !ignored.has(key))) actions.push("EDITAR");
    let i = 0;
    const check = () => {
      if (i < actions.length) return requirePermission("COMERCIAL", submodule, actions[i++])(req, res, check);
      if (cotizacion) {
        delete req.body.firmaAprobador;
        req.body.actualizadoPor = req.user._id;
        if (changed && requested === "APROBADO") req.body.aprobadoPor = req.user._id;
        else delete req.body.aprobadoPor;
      }
      return next();
    };
    return check();
  } catch (_) { return res.status(400).json({ message: "Identificador de registro no válido" }); }
};
