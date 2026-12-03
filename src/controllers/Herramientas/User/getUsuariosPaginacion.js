const UserEcosoft = require("../../../Models/Herramientas/User");
const escapeRegExp = require("../../../utils/escapeRegex");
const { esSuper, rol, permiso, puedeEditar } = require("./autorizacionUsuarios");

const getUsuariosPaginacion = async (req, res) => {
  const { limit = 10, page = 0, search = "" } = req.query;
  try {
    const query = {};
    if (!esSuper(req.user) && rol(req.user) === "ADMIN") query.rol = { $ne: "SUPERADMIN" };
    if (search) {
      const safeSearch = escapeRegExp(search);
      const regex = new RegExp(safeSearch, "i");
      query.$or = [
        { userName: regex },
        { colaborador: regex },
        { correoElectronico: regex },
        { puesto: regex },
        { estado: regex },
      ];
    }

    const [data, total] = await Promise.all([
      UserEcosoft.find(query)
        .select("-password")
        .skip(Number(page) * Number(limit))
        .limit(Number(limit))
        .lean()
        .sort({ createdAt: -1 }),
      UserEcosoft.countDocuments(query),
    ]);

    const puedeAdministrar = esSuper(req.user) || (rol(req.user) === "ADMIN" && permiso(req.user, "VER"));
    const resultado = puedeAdministrar ? data.map((item) => ({ ...item, gestionable: puedeEditar(req.user, item), esCuentaActual: String(req.user._id) === String(item._id) })) : data.map(({ _id, userName, colaborador, estado }) => ({ _id, userName, colaborador, estado }));
    return res.status(200).json({ data: resultado, total });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = getUsuariosPaginacion;
