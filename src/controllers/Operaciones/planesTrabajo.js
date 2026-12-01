const Cotizacion = require("../../Models/Comercial/Cotizaciones");
const Solicitud = require("../../Models/Comercial/SolicitudesCotizacion");
const Plan = require("../../Models/Operaciones/PlanesTrabajo");
const Orden = require("../../Models/Operaciones/OrdenesServicio");
const escapeRegExp = require("../../utils/escapeRegex");
const mongoose = require("mongoose");
const User = require("../../Models/Herramientas/User");

const mapItem = (item) => { const parameter = item.parametroSnapshot || item.parametro_id || {}; return { matriz: parameter.tipoDeAnalisis || "", parametro: parameter.parametro || "", metodologia: parameter.metodo || "", cantidad: item.cantidad || 0, acreditacion: parameter.acreditadoPor || "", laboratorio: item.proveedor || "" }; };
const editablePlanFields = ["cliente", "proyecto", "fechaElaboracion", "observacionesGenerales", "condicionesIngreso", "trabajoAltoRiesgo", "accesibilidadPuntos", "consideracionesMonitoreo", "estaciones", "items", "analistaOperaciones", "analistaOperacionesManual", "programacion"];
const editableOrderFields = ["cliente", "proyecto", "fechaElaboracion", "observacionesGenerales", "condicionesIngreso", "trabajoAltoRiesgo", "accesibilidadPuntos", "consideracionesMonitoreo", "estaciones", "items"];
const picked = (body, keys) => Object.fromEntries(Object.entries(body || {}).filter(([key]) => keys.includes(key)));
const normalizarUsuarios = async (data) => {
  for (const [key, label] of [["analistaOperaciones", "analista de operaciones"], ["elaboradoPor", "elaborador"]]) {
    if (!(key in data)) continue;
    const raw = data[key];
    const id = raw && typeof raw === "object" ? raw._id : raw;
    if (id === "" || id === null || id === undefined) { data[key] = null; continue; }
    if (!mongoose.isValidObjectId(id) || !(await User.exists({ _id: id }))) {
      const error = new Error(`Selecciona un ${label} registrado válido.`); error.status = 400; throw error;
    }
    data[key] = id;
  }
  if (typeof data.analistaOperacionesManual === "string") data.analistaOperacionesManual = data.analistaOperacionesManual.trim();
  if (data.analistaOperaciones && data.analistaOperacionesManual) {
    const error = new Error("Elige un analista registrado o escribe uno manual, no ambos."); error.status = 400; throw error;
  }
  return data;
};

const planDraft = async (quote, createdBy, reservar = false) => {
  const request = quote.solicitud_id ? await Solicitud.findById(quote.solicitud_id) : null;
  const now = new Date(); const suffix = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, "0")}`;
  // Un correlativo anual evita colisiones en OSI (cuyo código usa año, no mes).
  const year = String(now.getFullYear()).slice(-2);
  const last = await Plan.findOne({ codigo: new RegExp(`-${year}\\d{2}$`) }).sort({ correlativo: -1 }).lean();
  const counters = mongoose.connection.collection("operaciones_correlativos");
  let correlativo = (last?.correlativo || 0) + 1;
  if (reservar) {
    const key = `plan-${now.getFullYear()}`;
    try { await counters.updateOne({ _id: key }, { $max: { valor: last?.correlativo || 0 } }, { upsert: true }); }
    catch (error) { if (error.code !== 11000) throw error; await counters.updateOne({ _id: key }, { $max: { valor: last?.correlativo || 0 } }); }
    const counter = await counters.findOneAndUpdate({ _id: key }, { $inc: { valor: 1 } }, { returnDocument: "after" });
    correlativo = counter.valor;
  }
  const client = quote.proyecto_id?.cliente_id || {};
  const fechaServicio = request?.fechaServicio || quote.proyecto_id?.fechaServicio;
  return { cotizacion_id: quote._id, correlativo, codigo: `PM ${String(correlativo).padStart(3, "0")}-${suffix}`, cliente: { razonSocial: quote.facturacion?.razonSocial || client.cliente, ruc: quote.facturacion?.ruc || client.numeroDocumento, direccion: quote.facturacion?.direccion || client.direccionLegal, contacto: request?.contacto?.nombreCompleto || client.nombreContacto, telefono: request?.contacto?.telefono || client.telefono, correo: request?.contacto?.correo || client.correoElectronico }, proyecto: { nombre: quote.proyecto_id?.nombre, planta: request?.nombrePlanta, lugarEjecucion: request?.lugarEjecucion || quote.proyecto_id?.lugarMuestreo, fechaServicio }, programacion: fechaServicio ? { fechaInicio: fechaServicio, fechaFin: fechaServicio, estadoOperacion: "PROGRAMADO" } : {}, condicionesIngreso: request?.condicionesIngreso || "", trabajoAltoRiesgo: request?.trabajoAltoRiesgo || "", accesibilidadPuntos: request?.accesibilidadPuntos || "", consideracionesMonitoreo: {}, estaciones: request?.estaciones || [], items: quote.analisis.map(mapItem), elaboradoPor: quote.creadoPor, creadoPor: createdBy };
};

exports.previsualizarPlan = async (req, res) => {
  try {
    const quote = await Cotizacion.findById(req.params.cotizacionId).populate([{ path: "proyecto_id", populate: { path: "cliente_id" } }, { path: "analisis.parametro_id" }]);
    if (!quote) return res.status(404).json({ message: "Cotización no encontrada", type: "Error" });
    if (quote.estado !== "APROBADO") return res.status(400).json({ message: "Solo se puede generar un plan desde una cotización aprobada", type: "Advertencia" });
    if (await Plan.exists({ cotizacion_id: quote._id })) return res.status(409).json({ message: "Ya existe un Plan de Monitoreo para esta cotización", type: "Advertencia" });
    return res.json({ data: await planDraft(quote, req.query.creadoPor), type: "Correcto" });
  } catch (error) { return res.status(500).json({ message: error.message, type: "Error" }); }
};

exports.crearPlan = async (req, res) => {
  try {
    const quote = await Cotizacion.findById(req.params.cotizacionId).populate([{ path: "proyecto_id", populate: { path: "cliente_id" } }, { path: "analisis.parametro_id" }]);
    if (!quote) return res.status(404).json({ message: "Cotización no encontrada", type: "Error" });
    if (quote.estado !== "APROBADO") return res.status(400).json({ message: "Solo se puede generar un plan desde una cotización aprobada", type: "Advertencia" });
    const existing = await Plan.findOne({ cotizacion_id: quote._id });
    if (existing) return res.json({ message: "El Plan de Monitoreo ya existe", type: "Correcto", data: existing });
    const cambios = await normalizarUsuarios(picked(req.body, editablePlanFields));
    const plan = await Plan.create({ ...(await planDraft(quote, req.user._id, true)), ...cambios, elaboradoPor: req.user._id, creadoPor: req.user._id });
    return res.status(201).json({ message: "Plan de Monitoreo creado", type: "Correcto", data: plan });
  } catch (error) { return res.status(error.status || 500).json({ message: error.message, type: "Error" }); }
};

exports.crearOrden = async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.planId);
    if (!plan) return res.status(404).json({ message: "Plan de Monitoreo no encontrado", type: "Error" });
    if (plan.estado === "ANULADO") return res.status(400).json({ message: "No se puede crear una orden desde un plan anulado", type: "Advertencia" });
    const existing = await Orden.findOne({ plan_id: plan._id }); if (existing) return res.status(409).json({ message: existing.estado === "ANULADO" ? "La orden está anulada; restablécela desde el listado." : "La Orden Interna ya existe", type: "Advertencia" });
    const quote = await Cotizacion.findById(plan.cotizacion_id).populate("analisis.parametro_id");
    const thirdParty = quote.analisis.filter((item) => item.modalidad === "TERCERIZADO").map(mapItem);
    if (!thirdParty.length) return res.status(400).json({ message: "La cotización no contiene servicios tercerizados", type: "Advertencia" });
    if (thirdParty.some((item) => !item.laboratorio?.trim())) return res.status(400).json({ message: "Falta el laboratorio de uno o más servicios tercerizados en la cotización.", type: "Advertencia" });
    if (req.body.items && (!req.body.items.length || req.body.items.some((item) => !item.laboratorio?.trim()))) return res.status(400).json({ message: "Indica el laboratorio de cada ítem de la orden.", type: "Advertencia" });
    const order = await Orden.create({
      plan_id: plan._id, cotizacion_id: quote._id, correlativoPlan: plan.correlativo,
      codigo: `ORDEN DE SERVICIO ${String(plan.correlativo).padStart(3, "0")}-${new Date(plan.createdAt).getFullYear()}`,
      cliente: plan.cliente, proyecto: plan.proyecto, condicionesIngreso: plan.condicionesIngreso,
      trabajoAltoRiesgo: plan.trabajoAltoRiesgo, accesibilidadPuntos: plan.accesibilidadPuntos,
      consideracionesMonitoreo: plan.consideracionesMonitoreo?.toObject?.() || plan.consideracionesMonitoreo || {},
      estaciones: plan.estaciones, items: thirdParty, ...picked(req.body, editableOrderFields), creadoPor: req.user._id
    });
    return res.status(201).json({ message: "Orden Interna creada", type: "Correcto", data: order });
  } catch (error) { return res.status(500).json({ message: error.message, type: "Error" }); }
};

exports.previsualizarOrden = async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.planId);
    if (!plan) return res.status(404).json({ message: "Plan de Monitoreo no encontrado", type: "Error" });
    if (plan.estado === "ANULADO") return res.status(400).json({ message: "No se puede crear una orden desde un plan anulado", type: "Advertencia" });
    if (await Orden.exists({ plan_id: plan._id })) return res.status(409).json({ message: "La Orden Interna ya existe para este plan", type: "Advertencia" });
    const quote = await Cotizacion.findById(plan.cotizacion_id).populate("analisis.parametro_id");
    const items = quote.analisis.filter((item) => item.modalidad === "TERCERIZADO").map(mapItem);
    if (!items.length) return res.status(400).json({ message: "La cotización no contiene servicios tercerizados", type: "Advertencia" });
    if (items.some((item) => !item.laboratorio?.trim())) return res.status(400).json({ message: "Falta el laboratorio de uno o más servicios tercerizados en la cotización.", type: "Advertencia" });
    return res.json({ data: { plan_id: plan._id, cotizacion_id: quote._id, correlativoPlan: plan.correlativo, codigo: `ORDEN DE SERVICIO ${String(plan.correlativo).padStart(3, "0")}-${new Date(plan.createdAt).getFullYear()}`, cliente: plan.cliente, proyecto: plan.proyecto, condicionesIngreso: plan.condicionesIngreso || "", trabajoAltoRiesgo: plan.trabajoAltoRiesgo || "", accesibilidadPuntos: plan.accesibilidadPuntos || "", consideracionesMonitoreo: plan.consideracionesMonitoreo?.toObject?.() || plan.consideracionesMonitoreo || {}, estaciones: plan.estaciones || [], items, creadoPor: req.query.creadoPor }, type: "Correcto" });
  } catch (error) { return res.status(500).json({ message: error.message, type: "Error" }); }
};

const listDocuments = async (req, res, Model, populate, searchableFields) => {
  try {
    const { page, limit, search = "" } = req.query;
    const filter = search
      ? { $or: searchableFields.map((field) => ({ [field]: { $regex: escapeRegExp(search.trim()), $options: "i" } })) }
      : {};
    const hasPagination = page !== undefined || limit !== undefined;
    if (!hasPagination) {
      const data = await Model.find(filter).sort({ createdAt: -1 }).populate(populate);
      return res.json({ data, total: data.length });
    }
    const safePage = Math.max(0, Number(page) || 0);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10));
    const [data, total] = await Promise.all([
      Model.find(filter).sort({ createdAt: -1 }).skip(safePage * safeLimit).limit(safeLimit).populate(populate),
      Model.countDocuments(filter),
    ]);
    return res.json({ data, total });
  } catch (error) {
    return res.status(500).json({ message: error.message, type: "Error" });
  }
};

exports.listarPlanes = async (req, res) => {
  if (req.soloOrigenOrden) {
    const data = await Plan.find({ estado: { $ne: "ANULADO" } }).select("codigo").sort({ createdAt: -1 }).limit(100).lean();
    return res.json({ data, total: data.length });
  }
  return listDocuments(req, res, Plan, "cotizacion_id analistaOperaciones elaboradoPor revisadoPor aprobadoPor observacionesRevision.usuario", ["codigo", "estado", "proyecto.nombre", "proyecto.planta"]);
};

exports.listarOrdenes = async (req, res) => {
  return listDocuments(req, res, Orden, "plan_id cotizacion_id creadoPor revisadoPor aprobadoPor observacionesRevision.usuario", ["codigo", "estado", "proyecto.nombre", "proyecto.planta"]);
};

exports.actualizarPlan = async (req, res) => {
 try {
  const allowed = editablePlanFields;
  const changes = await normalizarUsuarios(Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key))));
  const plan = await Plan.findById(req.params.id);
  if (!plan) return res.status(404).json({ message: "Plan no encontrado", type: "Error" });
  if (plan.estado !== "BORRADOR") return res.status(409).json({ message: "Solo se puede editar un borrador.", type: "Advertencia" });
  if (("analistaOperaciones" in changes ? changes.analistaOperaciones : plan.analistaOperaciones) && ("analistaOperacionesManual" in changes ? changes.analistaOperacionesManual : plan.analistaOperacionesManual)) return res.status(400).json({ message: "Elige un analista registrado o escribe uno manual, no ambos.", type: "Advertencia" });
  if (changes.programacion) {
    const before = plan.programacion?.toObject?.() || plan.programacion || {};
    const next = { ...before, ...changes.programacion };
    if (next.fechaInicio && !next.fechaFin) next.fechaFin = next.fechaInicio;
    if (next.fechaFin && next.fechaInicio && new Date(next.fechaFin) < new Date(next.fechaInicio)) return res.status(400).json({ message: "La fecha final no puede ser anterior a la fecha inicial", type: "Advertencia" });
    changes.programacion = next;
    if (next.fechaInicio) {
      changes.proyecto = { ...(plan.proyecto?.toObject?.() || plan.proyecto || {}), fechaServicio: next.fechaInicio };
    }
    plan.historialProgramacion.push({ actualizadoPor: req.body.actualizadoPor, motivo: req.body.motivoReprogramacion || "Actualización de programación", antes: before, despues: next });
  }
  Object.assign(plan, changes);
  plan.revisionContenido = (plan.revisionContenido || 0) + 1;
  const data = await plan.save();
  return res.json({ data, message: "Plan de Monitoreo actualizado", type: "Correcto" });
 } catch (error) { return res.status(error.status || 500).json({ message: error.message, type: "Error" }); }
};

exports.actualizarOrden = async (req, res) => {
  const allowed = editableOrderFields;
  const changes = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)));
  if (changes.items && (!changes.items.length || changes.items.some((item) => !item.laboratorio?.trim()))) return res.status(400).json({ message: "Indica el laboratorio de cada ítem.", type: "Advertencia" });
  const data = await Orden.findOneAndUpdate({ _id: req.params.id, estado: "BORRADOR" }, { $set: changes, $inc: { revisionContenido: 1 } }, { new: true, runValidators: true });
  return data ? res.json({ data, message: "Orden Interna actualizada", type: "Correcto" }) : res.status(404).json({ message: "Orden no encontrada", type: "Error" });
};

const accionDocumento = (Model, esPlan, eliminar) => async (req, res) => {
  try {
    const doc = await Model.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: "Documento no encontrado", type: "Error" });
    if (!eliminar && doc.estado === "ANULADO") return res.status(409).json({ message: "El documento ya está anulado.", type: "Advertencia" });
    if (esPlan && await Orden.exists({ plan_id: doc._id })) return res.status(409).json({ message: "El plan tiene una orden vinculada. Resuelve primero esa orden para conservar la trazabilidad.", type: "Advertencia" });
    if (eliminar) {
      const resultado = await Model.deleteOne({ _id: doc._id, estado: doc.estado });
      if (!resultado.deletedCount) return res.status(409).json({ message: "El documento cambió mientras se procesaba. Actualiza la lista e inténtalo nuevamente.", type: "Advertencia" });
    }
    else { doc.estado = "ANULADO"; doc.historialRevision.push({ accion: "ANULAR", usuario: req.user._id, fecha: new Date() }); await doc.save(); }
    return res.json({ message: eliminar ? "Documento eliminado definitivamente" : "Documento anulado", type: "Correcto" });
  } catch (error) { return res.status(500).json({ message: error.message, type: "Error" }); }
};
exports.anularPlan = accionDocumento(Plan, true, false);
exports.eliminarPlan = accionDocumento(Plan, true, true);
exports.anularOrden = accionDocumento(Orden, false, false);
exports.eliminarOrden = accionDocumento(Orden, false, true);

const cambiarRevision = (Model, accion) => async (req, res) => {
  try {
    const reglas = { revisar: ["BORRADOR", "REVISADO"], aprobar: ["REVISADO", "APROBADO"], devolver: ["REVISADO", "BORRADOR"], restablecer: ["ANULADO", "BORRADOR"] };
    const [antes, despues] = reglas[accion];
    if (Model === Orden && ["revisar", "aprobar"].includes(accion)) {
      const orden = await Orden.findById(req.params.id).select("items").lean();
      if (orden && (!orden.items?.length || orden.items.some((item) => !item.laboratorio?.trim()))) return res.status(400).json({ message: "Indica el laboratorio de cada ítem antes de revisar o aprobar.", type: "Advertencia" });
    }
    const set = { estado: despues };
    const unset = {};
    if (accion === "revisar") { set.revisadoPor = req.user._id; set.fechaRevision = new Date(); }
    if (accion === "aprobar") { set.aprobadoPor = req.user._id; set.fechaAprobacion = new Date(); }
    if (accion === "devolver" || accion === "restablecer") Object.assign(unset, { revisadoPor: 1, fechaRevision: 1, aprobadoPor: 1, fechaAprobacion: 1 });
    if (accion === "restablecer" && Model === Orden) {
      const orden = await Orden.findById(req.params.id);
      if (orden && !(await Plan.exists({ _id: orden.plan_id, estado: { $ne: "ANULADO" } }))) return res.status(409).json({ message: "El plan asociado está anulado.", type: "Advertencia" });
    }
    const update = { $set: set, $push: { historialRevision: { accion: accion.toUpperCase(), usuario: req.user._id, fecha: new Date() } } };
    if (Object.keys(unset).length) update.$unset = unset;
    const data = await Model.findOneAndUpdate({ _id: req.params.id, estado: antes }, update, { new: true, runValidators: true });
    return data ? res.json({ data, message: "Estado actualizado correctamente", type: "Correcto" }) : res.status(409).json({ message: "El estado cambió o no permite esta acción.", type: "Advertencia" });
  } catch (error) { return res.status(500).json({ message: error.message, type: "Error" }); }
};
for (const [nombre, Model] of [["Plan", Plan], ["Orden", Orden]]) {
  for (const accion of ["revisar", "aprobar", "devolver", "restablecer"]) exports[accion + nombre] = cambiarRevision(Model, accion);
  exports["observar" + nombre] = async (req, res) => {
    try {
      const texto = typeof req.body.observacion === "string" ? req.body.observacion.trim() : "";
      if (texto.length > 2000) return res.status(400).json({ message: "La observación no puede superar 2000 caracteres.", type: "Advertencia" });
      const entrada = req.body.marcas === undefined ? [] : req.body.marcas;
      if (!Array.isArray(entrada) || entrada.length > 100) return res.status(400).json({ message: "Se admiten hasta 100 marcas.", type: "Advertencia" });
      const valido = (n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1;
      const marcas = entrada.map((m) => {
        if (!m || !["COMENTARIO", "RESALTADO", "MARCO", "FLECHA"].includes(m.tipo) || !Number.isInteger(m.pagina) || m.pagina < 1 || m.pagina > 500 || ![m.x, m.y, m.x2, m.y2].every(valido) || !/^#[0-9a-f]{6}$/i.test(m.color || "") || typeof m.texto !== "string" || m.texto.length > 1000) throw Object.assign(new Error("Una marca de revisión contiene datos inválidos."), { status: 400 });
        return { uid: String(m.uid || "").slice(0, 80), pagina: m.pagina, tipo: m.tipo, x: m.x, y: m.y, x2: m.x2, y2: m.y2, color: m.color, texto: m.texto.trim() };
      });
      if (!texto && !marcas.length) return res.status(400).json({ message: "Añade una observación o una marca.", type: "Advertencia" });
      const revision = Number(req.body.revisionContenido || 0);
      if (!Number.isInteger(revision) || revision < 0) return res.status(400).json({ message: "Revisión de documento inválida.", type: "Advertencia" });
      const data = await Model.findOneAndUpdate(
        { _id: req.params.id, estado: { $in: ["BORRADOR", "REVISADO"] }, ...(revision === 0 ? { $or: [{ revisionContenido: 0 }, { revisionContenido: { $exists: false } }] } : { revisionContenido: revision }) },
        { $set: { estado: "BORRADOR" }, $unset: { revisadoPor: 1, fechaRevision: 1, aprobadoPor: 1, fechaAprobacion: 1 }, $push: { observacionesRevision: { texto, marcas, revisionContenido: revision, usuario: req.user._id, fecha: new Date() }, historialRevision: { accion: "OBSERVAR", usuario: req.user._id, fecha: new Date() } } },
        { new: true, runValidators: true }
      );
      return data ? res.json({ data, message: "Observación registrada; el documento queda en borrador para corregirse.", type: "Correcto" }) : res.status(409).json({ message: "El documento ya no admite observaciones.", type: "Advertencia" });
    } catch (error) { return res.status(error.status || 500).json({ message: error.message, type: "Error" }); }
  };
}
