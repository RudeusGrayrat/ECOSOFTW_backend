const UserEcosoft = require("../../../Models/Herramientas/User");
const { hashPassword } = require("../../auth/bcrypt");
const { esSuper, permiso, puedeEditar, validarDelegacion } = require("./autorizacionUsuarios");
const AuditLog = require("../../../Models/Herramientas/AuditLog");

const PatchUser = async (req, res) => {
    const { id } = req.params;
    const { userName, password, photo, firma, correoElectronico, colaborador, telefono, puesto, estado } = req.body;
    const modules = typeof req.body.modules === "string" ? JSON.parse(req.body.modules) : req.body.modules;

    try {
        if (!id) {
            return res.status(400).json({ message: "Falta el ID del usuario" });
        }
        const findUser = await UserEcosoft.findById(id);
        if (!findUser) {
            return res.status(404).json({ message: "Usuario no encontrado" });
        }
        if (!puedeEditar(req.user, findUser)) return res.status(403).json({ message: "No puedes modificar esta cuenta" });
        if (String(req.user._id) === String(findUser._id) && estado && estado !== "ACTIVO") return res.status(400).json({ message: "No puedes desactivar tu propia cuenta" });
        if (!esSuper(req.user) && estado && estado !== findUser.estado && !permiso(req.user, estado === "ACTIVO" ? "APROBAR" : "DESAPROBAR")) return res.status(403).json({ message: "No tienes permiso para cambiar el estado" });
        const anteriores = { rol: findUser.rol, estado: findUser.estado, modules: findUser.modules.toObject() };
        if (req.body.rol && req.body.rol !== (findUser.rol || "COLABORADOR")) {
            if (!esSuper(req.user) || !["ADMIN", "COLABORADOR"].includes(req.body.rol) || findUser.rol === "SUPERADMIN") return res.status(403).json({ message: "No puedes cambiar ese rol" });
            findUser.rol = req.body.rol;
        }
        if (Array.isArray(modules) && !validarDelegacion(req.user, findUser.modules, modules)) return res.status(403).json({ message: "No puedes modificar permisos fuera de tu alcance" });
        if (userName) findUser.userName = userName;
        if (password) findUser.password = await hashPassword(password);
        if (photo) findUser.photo = photo;
        if (firma) findUser.firma = firma;
        if (Array.isArray(modules)) findUser.modules = modules;
        if (correoElectronico) findUser.correoElectronico = correoElectronico;
        if (colaborador) findUser.colaborador = colaborador;
        if (telefono) findUser.telefono = telefono;
        if (puesto) findUser.puesto = puesto;
        if (estado) findUser.estado = estado;

        const updatedUser = await findUser.save();
        await AuditLog.create({ entidad: "USUARIO", entidadId: String(updatedUser._id), accion: "ACTUALIZAR", usuarioId: req.user._id, detalle: JSON.stringify({ antes: anteriores, despues: { rol: updatedUser.rol, estado: updatedUser.estado, modules: updatedUser.modules } }) });
        const userData = updatedUser.toObject(); delete userData.password;
        return res.status(200).json({ message: "Usuario actualizado exitosamente", data: userData, type: "Correcto" });
    } catch (error) {
        return res.status(500).json({ message: error.message || "Error al actualizar el usuario" });
    }

};

module.exports = PatchUser;
