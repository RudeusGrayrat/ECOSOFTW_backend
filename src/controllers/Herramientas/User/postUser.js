const UserEcosoft = require("../../../Models/Herramientas/User");
const { hashPassword } = require("../../auth/bcrypt");
const { esSuper, validarDelegacion } = require("./autorizacionUsuarios");
const AuditLog = require("../../../Models/Herramientas/AuditLog");

const postUsuariosEcosoft = async (req, res) => {
  const { userName, password, photo, firma, correoElectronico, colaborador, telefono, puesto, estado } = req.body;
  const modules = typeof req.body.modules === "string" ? JSON.parse(req.body.modules) : req.body.modules;
  try {
    if (!userName || !password || !Array.isArray(modules)) {
      return res.status(400).json({ message: "Faltan datos obligatorios" });
    }
    const rol = req.body.rol || "COLABORADOR";
    if (!["ADMIN", "COLABORADOR"].includes(rol) || (!esSuper(req.user) && rol !== "COLABORADOR")) return res.status(403).json({ message: "No puedes asignar ese rol" });
    if (!validarDelegacion(req.user, [], modules)) return res.status(403).json({ message: "Solo puedes asignar permisos propios y delegables" });
    const hashedPassword = await hashPassword(password);
    const findUsuario = await UserEcosoft.findOne({ userName });
    if (findUsuario) {
      return res
        .status(409)
        .json({ message: "El nombre de usuario ya existe" });
    }
    if (!hashedPassword) {
      return res
        .status(500)
        .json({ message: "Error al hashear la contraseña" });
    }
    const newUser = new UserEcosoft({
      userName,
      password: hashedPassword,
      photo,
      firma,
      modules,
      correoElectronico,
      colaborador,
      telefono,
      puesto,
      estado: estado || "ACTIVO"
      ,rol
    });
    const { attachIncomingAssets } = require("./userAssets");
    await attachIncomingAssets(newUser, req.files);
    await newUser.save();
    await AuditLog.create({ entidad: "USUARIO", entidadId: String(newUser._id), accion: "CREAR", usuarioId: req.user._id, detalle: JSON.stringify({ rol: newUser.rol, modules: newUser.modules }) });
    const userData = newUser.toObject(); delete userData.password;
    res
      .status(201)
      .json({ message: "Usuario creado exitosamente", user: userData });
  } catch (error) {
    res
      .status(500)
      .json({ message: error.message || "Error al crear el usuario" });
  }
};
module.exports = postUsuariosEcosoft;
