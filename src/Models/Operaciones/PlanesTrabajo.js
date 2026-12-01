const mongoose = require("mongoose");

const itemSchema = new mongoose.Schema({ matriz: String, parametro: String, metodologia: String, cantidad: Number, acreditacion: String, laboratorio: String }, { _id: false });
// Las coordenadas se conservan completas aunque la plantilla actual solo
// imprima código/Este/Norte/descripción. Así el Plan no pierde el contexto
// cartográfico que Operaciones necesita para ejecutar el servicio.
const stationSchema = new mongoose.Schema({
  codigo: String,
  este: String,
  norte: String,
  descripcion: String,
  zonaUTM: { type: String, default: "" },
  datum: { type: String, default: "" },
}, { _id: false });
// Decisiones confirmadas por Operaciones; no se infieren de los comentarios
// libres enviados por el cliente.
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
const programacionSchema = new mongoose.Schema({
  fechaInicio: Date,
  fechaFin: Date,
  horaInicio: String,
  horaFin: String,
  estadoOperacion: { type: String, enum: ["PROGRAMADO", "EN_CAMPO", "FINALIZADO", "REPROGRAMADO"], default: "PROGRAMADO" },
  personal: [{ type: mongoose.Schema.Types.ObjectId, ref: "UserEcosoft" }],
  personalExterno: [String],
  equipos: [{ type: mongoose.Schema.Types.ObjectId, ref: "operaciones_recursos" }],
  vehiculo: { type: mongoose.Schema.Types.ObjectId, ref: "operaciones_recursos" },
  observaciones: String,
}, { _id: false });
const historialProgramacionSchema = new mongoose.Schema({
  fecha: { type: Date, default: Date.now },
  actualizadoPor: { type: mongoose.Schema.Types.ObjectId, ref: "UserEcosoft" },
  motivo: String,
  antes: mongoose.Schema.Types.Mixed,
  despues: mongoose.Schema.Types.Mixed,
}, { _id: false });

const planTrabajoSchema = new mongoose.Schema({
  cotizacion_id: { type: mongoose.Schema.Types.ObjectId, ref: "comercial_cotizaciones", unique: true, required: true },
  correlativo: { type: Number, required: true },
  codigo: { type: String, required: true, unique: true },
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
  programacion: { type: programacionSchema, default: () => ({}) },
  historialProgramacion: [historialProgramacionSchema],
  analistaOperaciones: { type: mongoose.Schema.Types.ObjectId, ref: "UserEcosoft" },
  analistaOperacionesManual: String,
  elaboradoPor: { type: mongoose.Schema.Types.ObjectId, ref: "UserEcosoft" },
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

module.exports = mongoose.model("operaciones_planes_trabajo", planTrabajoSchema);
