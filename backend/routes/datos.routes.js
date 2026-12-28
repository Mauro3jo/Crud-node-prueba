const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const auth = require('../middlewares/authMiddleware');
const datosController = require('../controllers/datosController');

const datosLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { msg: 'Demasiadas solicitudes. Intente nuevamente más tarde.' }
});

router.get('/', datosLimiter, auth, datosController.verMisDatos);
router.put('/', datosLimiter, auth, datosController.actualizarMisDatos);

module.exports = router;
