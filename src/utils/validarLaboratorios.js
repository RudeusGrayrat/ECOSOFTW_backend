module.exports = (analisis = []) => {
  if (analisis.some((item) => item.modalidad === "TERCERIZADO" && !(typeof item.proveedor === "string" && item.proveedor.trim()))) {
    const error = new Error("Selecciona un laboratorio o proveedor para cada análisis tercerizado.");
    error.status = 400;
    throw error;
  }
};
