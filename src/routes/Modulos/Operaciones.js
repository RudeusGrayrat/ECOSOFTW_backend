const { Router } = require("express");
const { crearPlan, crearOrden, previsualizarPlan, previsualizarOrden, listarPlanes, listarOrdenes, actualizarPlan, actualizarOrden } = require("../../controllers/Operaciones/planesTrabajo");
const cronograma = require("../../controllers/Operaciones/cronograma");
const documentos = require("../../controllers/Documentos/generarPdf");
const router = Router();
const requireAuth = require("../../controllers/auth/requireAuth");
const requirePermission = require("../../controllers/auth/requirePermission");
const acciones = require("../../controllers/Operaciones/planesTrabajo");
router.post("/planes-trabajo/:id/anular", requireAuth, requirePermission("OPERACIONES", "PLANES DE TRABAJO", "DESAPROBAR"), acciones.anularPlan);
router.delete("/planes-trabajo/:id", requireAuth, requirePermission("OPERACIONES", "PLANES DE TRABAJO", "ELIMINAR"), acciones.eliminarPlan);
router.post("/ordenes-internas/:id/anular", requireAuth, requirePermission("OPERACIONES", "ORDENES INTERNAS", "DESAPROBAR"), acciones.anularOrden);
router.delete("/ordenes-internas/:id", requireAuth, requirePermission("OPERACIONES", "ORDENES INTERNAS", "ELIMINAR"), acciones.eliminarOrden);
router.post("/planes-trabajo/desde-cotizacion/:cotizacionId", requireAuth, requirePermission("OPERACIONES", "PLANES DE TRABAJO", "CREAR"), crearPlan);
router.post("/ordenes-internas/desde-plan/:planId", requireAuth, requirePermission("OPERACIONES", "ORDENES INTERNAS", "CREAR"), crearOrden);
router.get("/planes-trabajo/previsualizar/:cotizacionId", requireAuth, requirePermission("OPERACIONES", "PLANES DE TRABAJO", "CREAR"), previsualizarPlan);
router.get("/ordenes-internas/previsualizar/:planId", requireAuth, requirePermission("OPERACIONES", "ORDENES INTERNAS", "CREAR"), previsualizarOrden);
const puedeListarPlanes = (req, res, next) => {
  const permisos = (sub, accion) => (req.user.modules || []).some((entry) => entry.name?.toUpperCase() === "OPERACIONES" && entry.submodule?.name?.toUpperCase() === sub && (entry.submodule.permissions || []).some((p) => p.toUpperCase() === accion));
  if (permisos("PLANES DE TRABAJO", "VER")) return next();
  if (permisos("ORDENES INTERNAS", "CREAR")) { req.soloOrigenOrden = true; return next(); }
  return res.status(403).json({ message: "No tienes permiso para consultar planes." });
};
router.get("/planes-trabajo", requireAuth, puedeListarPlanes, listarPlanes);
router.get("/ordenes-internas", requireAuth, requirePermission("OPERACIONES", "ORDENES INTERNAS", "VER"), listarOrdenes);
router.patch("/planes-trabajo/:id", requireAuth, requirePermission("OPERACIONES", "PLANES DE TRABAJO", "EDITAR"), actualizarPlan);
router.patch("/ordenes-internas/:id", requireAuth, requirePermission("OPERACIONES", "ORDENES INTERNAS", "EDITAR"), actualizarOrden);
router.post("/planes-trabajo/:id/pdf", requireAuth, requirePermission("OPERACIONES", "PLANES DE TRABAJO", "VER"), documentos.plan);
router.post("/ordenes-internas/:id/pdf", requireAuth, requirePermission("OPERACIONES", "ORDENES INTERNAS", "VER"), documentos.orden);
for (const [ruta, submodulo, modelo] of [["planes-trabajo", "PLANES DE TRABAJO", "Plan"], ["ordenes-internas", "ORDENES INTERNAS", "Orden"]]) {
  for (const accion of ["revisar", "aprobar", "devolver", "restablecer", "observar"]) {
    router.post(`/${ruta}/:id/${accion}`, requireAuth, requirePermission("OPERACIONES", submodulo, accion === "restablecer" ? "CREAR" : "APROBAR"), acciones[accion + modelo]);
  }
}
router.get("/cronograma", cronograma.listarCronograma);
router.get("/bloques-operativos", cronograma.listarBloques);
router.post("/bloques-operativos", cronograma.crearBloque);
router.patch("/bloques-operativos/:id", cronograma.actualizarBloque);
router.delete("/bloques-operativos/:id", cronograma.eliminarBloque);
router.get("/recursos-operativos", cronograma.listarRecursos);
router.post("/recursos-operativos", cronograma.crearRecurso);
router.patch("/recursos-operativos/:id", cronograma.actualizarRecurso);
module.exports = router;
