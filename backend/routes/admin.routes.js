const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const auth = require('../middlewares/authMiddleware');
const adminController = require('../controllers/adminController');

const adminLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { msg: 'Demasiadas solicitudes. Intente nuevamente más tarde.' }
});

router.get('/usuarios', adminLimiter, auth, adminController.listarUsuarios);
router.put('/usuarios/:id', adminLimiter, auth, adminController.editarUsuario);
router.delete('/usuarios/:id', adminLimiter, auth, adminController.eliminarUsuario);

module.exports = router;
