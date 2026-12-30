const { RtcTokenBuilder, RtcRole } = require("agora-token");
const Stream = require("../models/Stream");

const buildAgoraToken = (channelName, uid, roleType) => {
  const appId = process.env.AGORA_APP_ID;
  const appCertificate = process.env.AGORA_APP_CERTIFICATE;

  // if certificate is empty, Agora project is probably in testing mode
  if (!appId || !appCertificate) {
    return null;
  }

  const role = roleType === "host" ? RtcRole.PUBLISHER : RtcRole.SUBSCRIBER;
  const expireTime = 3600; // 1 hour

  return RtcTokenBuilder.buildTokenWithUid(
    appId,
    appCertificate,
    channelName,
    uid,
    role,
    expireTime,
    expireTime
  );
};

const getStreams = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) {
      filter.status = req.query.status;
    }

    const streams = await Stream.find(filter).sort({ status: -1, startedAt: -1 });
    res.json({ streams });
  } catch (err) {
    console.log("Get streams error:", err.message);
    res.status(500).json({ message: "Could not load streams" });
  }
};

const getStreamById = async (req, res) => {
  try {
    const stream = await Stream.findById(req.params.id);
    if (!stream) {
      return res.status(404).json({ message: "Stream not found" });
    }
    res.json({ stream });
  } catch (err) {
    console.log("Get stream error:", err.message);
    res.status(404).json({ message: "Stream not found" });
  }
};

const startStream = async (req, res) => {
  try {
    const { title, description, price } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: "Stream title is required" });
    }

    const appId = process.env.AGORA_APP_ID;
    if (!appId) {
      return res.status(400).json({
        message: "AGORA_APP_ID is missing in backend/.env",
      });
    }

    const channelName =
      "live_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
    const uid = Math.floor(Math.random() * 100000) + 1;

    const stream = await Stream.create({
      title: title.trim(),
      description: description ? description.trim() : "",
      channelName,
      host: req.user._id,
      hostName: req.user.name,
      price: Number(price) || 0,
      status: "live",
    });

    const token = buildAgoraToken(channelName, uid, "host");

    res.status(201).json({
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
    console.log("Start stream error:", err.message);
    res.status(500).json({ message: "Could not start stream" });
  }
};

const joinStream = async (req, res) => {
  try {
    const stream = await Stream.findById(req.params.id);
    if (!stream) {
      return res.status(404).json({ message: "Stream not found" });
    }

    if (stream.status !== "live") {
      return res.status(400).json({ message: "This stream has already ended" });
    }

    const appId = process.env.AGORA_APP_ID;
    if (!appId) {
      return res.status(400).json({
        message: "AGORA_APP_ID is missing in backend/.env",
      });
    }

    stream.viewerCount += 1;
    await stream.save();

    const uid = Math.floor(Math.random() * 100000) + 100001;
    const token = buildAgoraToken(stream.channelName, uid, "audience");

    res.json({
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
    console.log("Join stream error:", err.message);
    res.status(500).json({ message: "Could not join stream" });
  }
};

const leaveStream = async (req, res) => {
  try {
    const stream = await Stream.findById(req.params.id);
    if (!stream) {
      return res.status(404).json({ message: "Stream not found" });
    }

    if (stream.viewerCount > 0) {
      stream.viewerCount -= 1;
      await stream.save();
    }

    res.json({ viewerCount: stream.viewerCount });
  } catch (err) {
    console.log("Leave stream error:", err.message);
    res.status(500).json({ message: "Could not update viewer count" });
  }
};

const endStream = async (req, res) => {
  try {
    const stream = await Stream.findById(req.params.id);
    if (!stream) {
      return res.status(404).json({ message: "Stream not found" });
    }

    if (stream.host.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Only the host can end this stream" });
    }

    stream.status = "ended";
    stream.endedAt = new Date();
    stream.viewerCount = 0;
    await stream.save();

    res.json({ message: "Stream ended", stream });
  } catch (err) {
    console.log("End stream error:", err.message);
    res.status(500).json({ message: "Could not end stream" });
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
