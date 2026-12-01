const express = require("express");
const { verifyToken } = require("../middleware/authMiddleware");

const tutorialProgress = require(
  "../repositories/guidedTourProgressRepository"
);

const router = express.Router();

router.use(verifyToken);

// No mostrar el tutorial durante la previsualización de roles.
router.use((req, res, next) => {
  if (req.user.roleTour) {
    return res.status(403).json({
      message: "El tutorial no está disponible durante la previsualización de roles."
    });
  }

  next();
});

// Consultar si el usuario ya vio el tutorial.
router.get("/progress", async (req, res) => {
  try {
    const progress = await tutorialProgress.getProgress(req.user.id);

    return res.json({
      viewed: Boolean(progress?.viewed_at),
      viewedAt: progress?.viewed_at || null
    });
  } catch (error) {
    return res.status(error.status || 503).json({
      message: error.message || "No se pudo consultar el estado del tutorial."
    });
  }
});

// Registrar que el usuario vio el tutorial.
router.post("/viewed", async (req, res) => {
  try {
    console.log("[Tutorial] Identificación del usuario:", {
      id: req.user?.id,
      userId: req.user?.userId,
      sub: req.user?.sub,
      username: req.user?.username,
    });
    const progress = await tutorialProgress.markAsViewed(req.user.id);

    return res.json({
      viewed: true,
      viewedAt: progress.viewed_at
    });
  } catch (error) {
    return res.status(error.status || 503).json({
      message: error.message || "No se pudo guardar el estado del tutorial."
    });
  }
});

module.exports = router;