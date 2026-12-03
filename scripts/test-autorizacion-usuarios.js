const test = require("node:test");
const assert = require("node:assert/strict");
const { validarDelegacion, puedeEditar } = require("../src/controllers/Herramientas/User/autorizacionUsuarios");
const requirePatchPermission = require("../src/controllers/auth/requirePatchPermission");
const modules = (permissions) => [{ name: "COMERCIAL", submodule: { name: "COTIZACIONES", permissions } }];
const admin = { _id: "admin", rol: "ADMIN", modules: modules(["VER", "CREAR", "APROBAR"]) };
const superadmin = { _id: "super", rol: "SUPERADMIN", modules: [] };

test("la delegación solo permite acciones propias e implementadas", () => {
  assert.equal(validarDelegacion(admin, [], modules(["VER", "CREAR"])), true);
  assert.equal(validarDelegacion(admin, [], modules(["EDITAR"])), false);
  assert.equal(validarDelegacion(superadmin, [], modules(["REPORTAR"])), false);
  assert.equal(validarDelegacion(admin, modules(["EDITAR"]), modules(["EDITAR", "VER"])), true);
  assert.equal(validarDelegacion(admin, modules(["EDITAR"]), []), false);
});
test("no se pueden controlar cuentas superiores o con privilegios fuera del alcance", () => {
  assert.equal(puedeEditar(admin, { _id: "super", rol: "SUPERADMIN", modules: [] }), false);
  assert.equal(puedeEditar(admin, { _id: "admin", rol: "ADMIN", modules: [] }), false);
  assert.equal(puedeEditar(admin, { _id: "other", modules: modules(["EDITAR"]) }), false);
  assert.equal(puedeEditar(admin, { _id: "other", modules: modules(["VER"]) }), true);
});
test("aprobar una cotización no permite editar datos ni suplantar al aprobador", async () => {
  const Model = { findById: () => ({ select: () => ({ lean: async () => ({ estado: "PENDIENTE" }) }) }) };
  const middleware = requirePatchPermission("COTIZACIONES", Model, { cotizacion: true });
  const response = () => ({ code: 200, status(code) { this.code = code; return this; }, json(data) { this.data = data; return this; } });
  let next = false; const res = response();
  const req = { params: { id: "id" }, user: admin, body: { estado: "APROBADO", aprobadoPor: "otra-persona", firmaAprobador: "falsa" } };
  await middleware(req, res, () => { next = true; });
  assert.equal(next, true); assert.equal(req.body.aprobadoPor, "admin"); assert.equal(req.body.firmaAprobador, undefined);
  const res2 = response(); let next2 = false;
  await middleware({ params: { id: "id" }, user: admin, body: { estado: "APROBADO", facturacion: { razonSocial: "OTRA" } } }, res2, () => { next2 = true; });
  assert.equal(next2, false); assert.equal(res2.code, 403);
});
