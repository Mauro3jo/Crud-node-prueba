const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const authController = require('../controllers/authController');
const authMiddleware = require('../middlewares/authMiddleware');

const options = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { msg: 'Demasiadas solicitudes. Intente nuevamente más tarde.' }
};
const registerLimiter = rateLimit({ ...options, windowMs: 60 * 60 * 1000, limit: 20 });
const loginLimiter = rateLimit({ ...options, windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true });
const logoutLimiter = rateLimit({ ...options, windowMs: 60 * 1000, limit: 120 });

router.post('/register', registerLimiter, authController.register);
router.post('/login', loginLimiter, authController.login);
router.post('/logout', logoutLimiter, authMiddleware, authController.logout);

module.exports = router;
