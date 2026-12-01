const mongoose = require("mongoose");
const itemSchema = new mongoose.Schema({ matriz: String, parametro: String, metodologia: String, cantidad: Number, acreditacion: String, laboratorio: String }, { _id: false });
const stationSchema = new mongoose.Schema({ codigo: String, este: String, norte: String, descripcion: String, zonaUTM: { type: String, default: "" }, datum: { type: String, default: "" } }, { _id: false });
// Snapshot editable propio de la Orden: una corrección al despacho de un
// tercero no debe alterar retroactivamente el Plan de Monitoreo.
const consideracionesMonitoreoSchema = new mongoose.Schema({
  disponibilidadLugar: { type: String, enum: ["", "SI", "NO"], default: "" },
  ingresoCamioneta: { type: Boolean, default: false },
  grupoElectrogeno: { type: Boolean, default: false },
  seguridadCliente: { type: Boolean, default: false },
  seguridadEcology: { type: Boolean, default: false },
  puntoEnergia: { type: Boolean, default: false },
  personalCaminando: { type: Boolean, default: false },
  observaciones: { type: String, default: "" },
}, { _id: false });
const ordenServicioSchema = new mongoose.Schema({
  plan_id: { type: mongoose.Schema.Types.ObjectId, ref: "operaciones_planes_trabajo", unique: true, required: true },
  cotizacion_id: { type: mongoose.Schema.Types.ObjectId, ref: "comercial_cotizaciones", required: true },
  correlativoPlan: { type: Number, required: true },
  codigo: { type: String, required: true, unique: true },
  // La orden es una vista operativa del plan: conserva el contexto que el laboratorio necesita.
  cliente: { razonSocial: String, ruc: String, direccion: String, contacto: String, telefono: String, correo: String },
  proyecto: { nombre: String, planta: String, lugarEjecucion: String, fechaServicio: Date },
  fechaElaboracion: { type: Date, default: Date.now },
  observacionesGenerales: { type: String, default: "" },
  condicionesIngreso: String,
  trabajoAltoRiesgo: String,
  accesibilidadPuntos: String,
  consideracionesMonitoreo: { type: consideracionesMonitoreoSchema, default: () => ({}) },
  estaciones: [stationSchema],
  items: [itemSchema],
  estado: { type: String, enum: ["BORRADOR", "REVISADO", "APROBADO", "ANULADO"], default: "BORRADOR" },
  revisadoPor: { type: mongoose.Schema.Types.ObjectId, ref: "UserEcosoft" },
  fechaRevision: Date,
  aprobadoPor: { type: mongoose.Schema.Types.ObjectId, ref: "UserEcosoft" },
  fechaAprobacion: Date,
  historialRevision: [{ accion: String, usuario: { type: mongoose.Schema.Types.ObjectId, ref: "UserEcosoft" }, fecha: { type: Date, default: Date.now } }],
  revisionContenido: { type: Number, default: 0 },
  observacionesRevision: [{ texto: { type: String, maxlength: 2000 }, revisionContenido: { type: Number, default: 0 }, marcas: [mongoose.Schema.Types.Mixed], usuario: { type: mongoose.Schema.Types.ObjectId, ref: "UserEcosoft" }, fecha: { type: Date, default: Date.now } }],
  creadoPor: { type: mongoose.Schema.Types.ObjectId, ref: "UserEcosoft" },
}, { timestamps: true });
module.exports = mongoose.model("operaciones_ordenes_servicio", ordenServicioSchema);
