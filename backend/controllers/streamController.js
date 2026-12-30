const { RtcTokenBuilder, RtcRole } = require("agora-token");
const Stream = require("../models/Stream");

// Generate Agora RTC token
const buildAgoraToken = (channelName, uid, roleType) => {
  const appId = process.env.AGORA_APP_ID;
  const appCertificate = process.env.AGORA_APP_CERTIFICATE;

  if (!appId || !appCertificate) {
    throw new Error(
      "Agora App ID or App Certificate is missing in backend environment variables",
    );
  }

  const role = roleType === "host" ? RtcRole.PUBLISHER : RtcRole.SUBSCRIBER;

  const tokenExpirationInSeconds = 3600;
  const privilegeExpirationInSeconds = 3600;

  const token = RtcTokenBuilder.buildTokenWithUid(
    appId,
    appCertificate,
    channelName,
    uid,
    role,
    tokenExpirationInSeconds,
    privilegeExpirationInSeconds,
  );

  if (!token || typeof token !== "string") {
    throw new Error("Agora RTC token generation failed");
  }

  return token;
};

// Get all streams
const getStreams = async (req, res) => {
  try {
    const filter = {};

    if (req.query.status) {
      filter.status = req.query.status;
    }

    const streams = await Stream.find(filter).sort({
      status: -1,
      startedAt: -1,
    });

    return res.json({ streams });
  } catch (err) {
    console.error("Get streams error:", err.message);

    return res.status(500).json({
      message: "Could not load streams",
    });
  }
};

// Get stream by ID
const getStreamById = async (req, res) => {
  try {
    const stream = await Stream.findById(req.params.id);

    if (!stream) {
      return res.status(404).json({
        message: "Stream not found",
      });
    }

    return res.json({ stream });
  } catch (err) {
    console.error("Get stream error:", err.message);

    return res.status(404).json({
      message: "Stream not found",
    });
  }
};

// Start a live stream
const startStream = async (req, res) => {
  try {
    const { title, description, price } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        message: "Stream title is required",
      });
    }

    const appId = process.env.AGORA_APP_ID;

    if (!appId || !process.env.AGORA_APP_CERTIFICATE) {
      return res.status(500).json({
        message:
          "Agora credentials are missing in backend environment variables",
      });
    }

    const channelName =
      "live_" + Date.now() + "_" + Math.floor(Math.random() * 1000);

    const uid = Math.floor(Math.random() * 100000) + 1;

    // Generate token before creating the stream
    const token = buildAgoraToken(channelName, uid, "host");

    const stream = await Stream.create({
      title: title.trim(),
      description: description ? description.trim() : "",
      channelName,
      host: req.user._id,
      hostName: req.user.name,
      price: Number(price) || 0,
      status: "live",
    });

    return res.status(201).json({
      stream,
      agora: {
        appId,
        channelName,
        token,
        uid,
        role: "host",
      },
    });
  } catch (err) {
    console.error("Start stream error:", err.message);

    return res.status(500).json({
      message: "Could not start stream",
      error: err.message,
    });
  }
};

// Join an existing live stream
const joinStream = async (req, res) => {
  try {
    const stream = await Stream.findById(req.params.id);

    if (!stream) {
      return res.status(404).json({
        message: "Stream not found",
      });
    }

    if (stream.status !== "live") {
      return res.status(400).json({
        message: "This stream has already ended",
      });
    }

    const appId = process.env.AGORA_APP_ID;

    if (!appId || !process.env.AGORA_APP_CERTIFICATE) {
      return res.status(500).json({
        message:
          "Agora credentials are missing in backend environment variables",
      });
    }

    const uid = Math.floor(Math.random() * 100000) + 100001;

    const token = buildAgoraToken(stream.channelName, uid, "audience");

    stream.viewerCount += 1;
    await stream.save();

    return res.json({
      stream,
      agora: {
        appId,
        channelName: stream.channelName,
        token,
        uid,
        role: "audience",
      },
    });
  } catch (err) {
    console.error("Join stream error:", err.message);

    return res.status(500).json({
      message: "Could not join stream",
      error: err.message,
    });
  }
};

// Leave a live stream
const leaveStream = async (req, res) => {
  try {
    const stream = await Stream.findById(req.params.id);

    if (!stream) {
      return res.status(404).json({
        message: "Stream not found",
      });
    }

    if (stream.viewerCount > 0) {
      stream.viewerCount -= 1;
      await stream.save();
    }

    return res.json({
      viewerCount: stream.viewerCount,
    });
  } catch (err) {
    console.error("Leave stream error:", err.message);

    return res.status(500).json({
      message: "Could not update viewer count",
    });
  }
};

// End a live stream
const endStream = async (req, res) => {
  try {
    const stream = await Stream.findById(req.params.id);

    if (!stream) {
      return res.status(404).json({
        message: "Stream not found",
      });
    }

    if (stream.host.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "Only the host can end this stream",
      });
    }

    stream.status = "ended";
    stream.endedAt = new Date();
    stream.viewerCount = 0;

    await stream.save();

    return res.json({
      message: "Stream ended",
      stream,
    });
  } catch (err) {
    console.error("End stream error:", err.message);

    return res.status(500).json({
      message: "Could not end stream",
    });
  }
};

module.exports = {
  getStreams,
  getStreamById,
  startStream,
  joinStream,
  leaveStream,
  endStream,
};
