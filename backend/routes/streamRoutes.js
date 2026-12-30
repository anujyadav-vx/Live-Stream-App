const express = require("express");
const router = express.Router();
const { authMiddleware } = require("../controllers/authController");
const {
  getStreams,
  getStreamById,
  startStream,
  joinStream,
  leaveStream,
  endStream,
} = require("../controllers/streamController");

router.get("/", getStreams);
router.post("/start", authMiddleware, startStream);
router.get("/:id", getStreamById);
router.post("/:id/join", joinStream);
router.post("/:id/leave", leaveStream);
router.post("/:id/end", authMiddleware, endStream);

module.exports = router;
