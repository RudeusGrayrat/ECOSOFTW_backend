const { Router } = require("express");
const createModule = require("../../controllers/Herramientas/Modules/createModule");
const getModules = require("../../controllers/Herramientas/Modules/getModules");
const getModulosYSubmodulosPaginacion = require("../../controllers/Herramientas/Modules/getModulosYSubmodulosPaginacion");
const patchModuloYSubmodulo = require("../../controllers/Herramientas/Modules/patchModuloYSubmodulo");
const createSubmodule = require("../../controllers/Herramientas/SubModules/createSubModule");
const postPermissions = require("../../controllers/Herramientas/Permissions/postPermissions");
const getPermissionsPaginacion = require("../../controllers/Herramientas/Permissions/getPermissionsPaginacion");
const patchPermission = require("../../controllers/Herramientas/Permissions/patchPermission");
const postUsuariosEcosoft = require("../../controllers/Herramientas/User/postUser");
const getUsuariosPaginacion = require("../../controllers/Herramientas/User/getUsuariosPaginacion");
const getCatalogoAccesos = require("../../controllers/Herramientas/User/getCatalogoAccesos");
const EliminarDocumento = require("../../controllers/Comercial/Cotizaciones/eliminarDocumento");
const PatchUser = require("../../controllers/Herramientas/User/pacthUser");
const userAssets = require("../../controllers/Herramientas/User/userAssets");
const requireAuth = require("../../controllers/auth/requireAuth");
const getNotifications = require("../../controllers/Herramientas/Notifications/getNotifications");
const markNotificationRead = require("../../controllers/Herramientas/Notifications/markNotificationRead");
const hideNotification = require("../../controllers/Herramientas/Notifications/hideNotification");
const hideNotifications = require("../../controllers/Herramientas/Notifications/hideNotifications");
const restoreNotification = require("../../controllers/Herramientas/Notifications/restoreNotification");
const plantillas = require("../../controllers/Herramientas/Plantillas/plantillasDocumentales");
const requirePermission = require("../../controllers/auth/requirePermission");
const { acceso, esSuper, puedeEditar } = require("../../controllers/Herramientas/User/autorizacionUsuarios");
const User = require("../../Models/Herramientas/User");
const soloSuper = (req, res, next) => esSuper(req.user) ? next() : res.status(403).json({ message: "Solo el superadministrador puede modificar el catálogo de accesos" });
const administrarDestino = async (req, res, next) => {
  try { const target = await User.findById(req.params.id); if (!target) return res.status(404).json({ message: "Usuario no encontrado" });
    if (!puedeEditar(req.user, target)) return res.status(403).json({ message: "No puedes modificar esta cuenta" }); next();
  } catch (_) { return res.status(400).json({ message: "Usuario no válido" }); }
};
const accionPatch = (req, res, next) => acceso(req.body.estado === "ACTIVO" && Object.keys(req.body).length === 1 ? "APROBAR" : req.body.estado === "INACTIVO" && Object.keys(req.body).length === 1 ? "DESAPROBAR" : "EDITAR")(req, res, next);

const herramientasRouter = Router();

herramientasRouter.get("/public/usuarios/:id/:type", userAssets.publicAsset);
herramientasRouter.post("/postUsuariosEcosoft", requireAuth, acceso("CREAR"), userAssets.uploadAssets, postUsuariosEcosoft);
herramientasRouter.get("/getUsuariosPaginacion", requireAuth, getUsuariosPaginacion);
herramientasRouter.get("/getCatalogoAccesos", requireAuth, getCatalogoAccesos);
herramientasRouter.get("/notificaciones", requireAuth, getNotifications);
herramientasRouter.patch("/notificaciones/:id/leida", requireAuth, markNotificationRead);
herramientasRouter.delete("/notificaciones/:id", requireAuth, hideNotification);
herramientasRouter.delete("/notificaciones", requireAuth, hideNotifications);
herramientasRouter.patch("/notificaciones/:id/restaurar", requireAuth, restoreNotification);
herramientasRouter.post("/postModule", requireAuth, soloSuper, createModule);
herramientasRouter.post("/postSubModule", requireAuth, soloSuper, createSubmodule);
herramientasRouter.post("/postPermission", requireAuth, soloSuper, postPermissions);
herramientasRouter.get("/getPermissionsPaginacion", getPermissionsPaginacion);
herramientasRouter.patch("/patchPermission/:id", requireAuth, soloSuper, patchPermission);
herramientasRouter.get("/getModules", getModules);
herramientasRouter.get("/getModulosYSubmodulosPaginacion", getModulosYSubmodulosPaginacion);
herramientasRouter.patch("/patchModuloYSubmodulo/:id", requireAuth, soloSuper, patchModuloYSubmodulo);

herramientasRouter.get("/plantillas-documentales", requireAuth, requirePermission("HERRAMIENTAS", "PLANTILLAS", "VER"), plantillas.listar);
herramientasRouter.post("/plantillas-documentales", requireAuth, requirePermission("HERRAMIENTAS", "PLANTILLAS", "CREAR"), plantillas.upload, plantillas.guardar);
herramientasRouter.patch("/plantillas-documentales/:id", requireAuth, requirePermission("HERRAMIENTAS", "PLANTILLAS", "EDITAR"), plantillas.upload, plantillas.actualizar);
herramientasRouter.get("/plantillas-documentales/:tipo/archivo", requireAuth, requirePermission("HERRAMIENTAS", "PLANTILLAS", "VER"), plantillas.descargar);

herramientasRouter.patch("/patchUser/:id", requireAuth, userAssets.uploadAssets, accionPatch, administrarDestino, PatchUser)
herramientasRouter.post("/usuarios/:id/archivo/:type", requireAuth, acceso("EDITAR"), administrarDestino, userAssets.uploadOne, userAssets.replaceAsset);
herramientasRouter.delete("/usuarios/:id/archivo/:type", requireAuth, acceso("EDITAR"), administrarDestino, userAssets.removeAsset);

herramientasRouter.delete("/deleteDocumentCloudinary", requireAuth, soloSuper, EliminarDocumento);

module.exports = herramientasRouter;
