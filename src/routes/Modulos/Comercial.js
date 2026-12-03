const { Router } = require("express");

const getClientesPaginacion = require("../../controllers/Comercial/Clientes/getClientesPaginacion");
const postCliente = require("../../controllers/Comercial/Clientes/postCliente");
const getProyectosPagination = require("../../controllers/Comercial/Proyectos/getProyectosPaginacion");
const getCotizacionesPagination = require("../../controllers/Comercial/Cotizaciones/getCotizacionesPagination");
const getParametrosPagination = require("../../controllers/Comercial/Cotizaciones/getParametrosPagination");
const getTiposDeGastosPaginacion = require("../../controllers/Comercial/Cotizaciones/getTiposDeGatosPaginacion");
const patchCliente = require("../../controllers/Comercial/Clientes/patchCliente");
const patchCotizacion = require("../../controllers/Comercial/Cotizaciones/patchCotizacion");
const patchProyecto = require("../../controllers/Comercial/Proyectos/patchProyecto");
const patchParametro = require("../../controllers/Comercial/Parametros/patchParametros");
const deleteParametro = require("../../controllers/Comercial/Parametros/deleteParametro");
const patchTipoDeGasto = require("../../controllers/Comercial/TiposDeGastos/patchTipoDeGasto");
const postProyectos = require("../../controllers/Comercial/Proyectos/postProyecto");
const postTiposDeGastos = require("../../controllers/Comercial/Cotizaciones/postTipoDeGastos");
const postParametro = require("../../controllers/Comercial/Cotizaciones/postParametros");
const postSolicitudCotizacion = require("../../controllers/Comercial/Cotizaciones/postSolicitudCotizacion");
const solicitudAdjuntos = require("../../controllers/Comercial/Cotizaciones/solicitudAdjuntos");
const { consultaRuc, consultaDocumento } = require("../../controllers/Comercial/Clientes/consultaRuc");
const postCotizacion = require("../../controllers/Comercial/Cotizaciones/postCotizacion");
const postNuevaVersionCotizacion = require("../../controllers/Comercial/Cotizaciones/postNuevaVersionCotizacion");
const getSolicitudesCotizacion = require("../../controllers/Comercial/Cotizaciones/getSolicitudesCotizacion");
const deleteProyecto = require("../../controllers/Comercial/Proyectos/delete");
const proveedores = require("../../controllers/Comercial/Proveedores/proveedores");
const documentos = require("../../controllers/Documentos/generarPdf");
const requireAuth = require("../../controllers/auth/requireAuth");
const requirePermission = require("../../controllers/auth/requirePermission");
const requirePatchPermission = require("../../controllers/auth/requirePatchPermission");
const Cliente = require("../../Models/Comercial/Clientes");
const Proyecto = require("../../Models/Comercial/Proyectos");
const Cotizacion = require("../../Models/Comercial/Cotizaciones");
const Parametro = require("../../Models/Comercial/Parametros");
const TipoDeGasto = require("../../Models/Comercial/TipoDeGastos");
const acceso = (sub, accion) => [requireAuth, requirePermission("COMERCIAL", sub, accion)];
const cualquiera = (pairs) => (req, res, next) => {
  if (req.user.rol === "SUPERADMIN") return next();
  const allowed = pairs.some(([module, sub, actions]) => (req.user.modules || []).some((entry) => String(entry.name).toUpperCase() === module && String(entry.submodule?.name).toUpperCase() === sub && (entry.submodule?.permissions || []).some((p) => actions.includes(String(p).toUpperCase()))));
  return allowed ? next() : res.status(403).json({ message: "No tienes acceso a esta consulta" });
};
const lectura = (pairs) => [requireAuth, cualquiera(pairs)];
const comercial = (sub, actions) => ["COMERCIAL", sub, actions];
const operaciones = (sub, actions) => ["OPERACIONES", sub, actions];
const escrituraCotizacion = comercial("COTIZACIONES", ["CREAR", "EDITAR"]);
const identificarCreador = (req, _res, next) => { req.body.creadoPor = req.user._id; req.body.estado = "PENDIENTE"; next(); };


const comercialRouter = Router();

comercialRouter.get("/getClientesPaginacion", ...lectura([comercial("CLIENTES", ["VER"]), comercial("PROYECTOS", ["CREAR", "EDITAR"]), escrituraCotizacion]), getClientesPaginacion);
comercialRouter.get("/getProyectosPaginacion", ...lectura([comercial("PROYECTOS", ["VER"]), escrituraCotizacion]), getProyectosPagination);
comercialRouter.get("/getCotizacionesPaginacion", ...lectura([comercial("COTIZACIONES", ["VER"]), operaciones("PLANES DE TRABAJO", ["CREAR"])]), getCotizacionesPagination);
comercialRouter.get("/getParametrosPaginacion", ...lectura([comercial("PARAMETROS", ["VER"]), escrituraCotizacion]), getParametrosPagination);
comercialRouter.get("/getTiposDeGastosPaginacion", ...lectura([comercial("TIPOS DE GASTOS", ["VER"]), escrituraCotizacion]), getTiposDeGastosPaginacion);
comercialRouter.get("/proveedores", ...lectura([comercial("PROVEEDORES", ["VER"]), escrituraCotizacion]), proveedores.listar);
comercialRouter.get("/solicitudes-cotizacion", ...lectura([comercial("COTIZACIONES", ["VER", "CREAR", "EDITAR"])]), getSolicitudesCotizacion);
comercialRouter.get("/publico/parametros", async (_req, res) => {
  try { const data = await Parametro.find({ estado: { $ne: "INACTIVO" } }).select("tipoDeAnalisis nombreCorto parametro componentes tipoItem unidadCobro categoria metodo").limit(1000).lean(); return res.json({ data }); }
  catch (_) { return res.status(500).json({ message: "No se pudo cargar el catálogo público" }); }
});
comercialRouter.get("/consulta-ruc/:ruc", consultaRuc);
comercialRouter.get("/consulta-documento/:numero", consultaDocumento);

comercialRouter.patch("/patchCliente/:id", requireAuth, requirePatchPermission("CLIENTES", Cliente), patchCliente);
comercialRouter.patch("/patchCotizacion/:id", requireAuth, requirePatchPermission("COTIZACIONES", Cotizacion, { cotizacion: true }), patchCotizacion);
comercialRouter.patch("/patchProyecto/:id", requireAuth, requirePatchPermission("PROYECTOS", Proyecto), patchProyecto);
comercialRouter.patch("/patchParametro/:id", requireAuth, requirePatchPermission("PARAMETROS", Parametro, { estados: false }), patchParametro);
comercialRouter.delete("/parametros/:id", ...acceso("PARAMETROS", "ELIMINAR"), deleteParametro);
comercialRouter.patch("/patchTipoDeGasto/:id", requireAuth, requirePatchPermission("TIPOS DE GASTOS", TipoDeGasto), patchTipoDeGasto);

comercialRouter.post("/postCliente", ...acceso("CLIENTES", "CREAR"), postCliente);
comercialRouter.post("/postCotizacion", ...acceso("COTIZACIONES", "CREAR"), identificarCreador, postCotizacion);
comercialRouter.post("/cotizaciones/:id/nueva-version", ...acceso("COTIZACIONES", "EDITAR"), postNuevaVersionCotizacion);
comercialRouter.post("/cotizaciones/:id/pdf", ...acceso("COTIZACIONES", "VER"), documentos.cotizacion);
comercialRouter.post("/postFormularioCotizacion", solicitudAdjuntos.upload, postSolicitudCotizacion);
comercialRouter.post("/postProyecto", ...acceso("PROYECTOS", "CREAR"), postProyectos);
comercialRouter.post("/postParametro", ...acceso("PARAMETROS", "CREAR"), postParametro);
comercialRouter.post("/postTiposDeGastos", ...acceso("TIPOS DE GASTOS", "CREAR"), postTiposDeGastos);
comercialRouter.post("/proveedores", ...acceso("PROVEEDORES", "CREAR"), proveedores.crear);
comercialRouter.patch("/proveedores/:id", ...acceso("PROVEEDORES", "EDITAR"), proveedores.actualizar);

comercialRouter.delete("/deleteProyecto/:id", ...acceso("PROYECTOS", "ELIMINAR"), deleteProyecto);

module.exports = comercialRouter;
