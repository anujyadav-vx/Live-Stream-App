const express = require("express");
const router = express.Router();
const { authMiddleware } = require("../controllers/authController");
const {
  getConfig,
  createCheckoutSession,
  verifyPayment,
  cancelPayment,
  getMyPayments,
} = require("../controllers/paymentController");

router.get("/config", getConfig);
router.post("/create-checkout-session", authMiddleware, createCheckoutSession);
router.get("/verify/:sessionId", authMiddleware, verifyPayment);
router.post("/cancel/:sessionId", authMiddleware, cancelPayment);
router.get("/my-payments", authMiddleware, getMyPayments);

module.exports = router;
