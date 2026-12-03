const normalize = (value) => (value || "").toString().trim().toUpperCase();

module.exports = (moduleName, submodule, permission) => (req, res, next) => {
  if (req.user?.rol === "SUPERADMIN") return next();
  const allowedModuleNames = normalize(moduleName) === "CALIDAD" ? ["CALIDAD", "OPERACIONES"] : [normalize(moduleName)];
  const match = (req.user.modules || []).find((entry) =>
    allowedModuleNames.includes(normalize(entry.name)) &&
    normalize(entry.submodule?.name) === normalize(submodule)
  );
  if (!match) return res.status(403).json({ message: "No tienes acceso a este submódulo" });
  const allowed = (match.submodule.permissions || []).map(normalize);
  if (!allowed.includes(normalize(permission))) return res.status(403).json({ message: "No tienes el permiso requerido" });
  next();
};
