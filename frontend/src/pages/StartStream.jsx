import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import AgoraRTC from "agora-rtc-sdk-ng";
import api from "../services/api";

function StartStream() {
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const clientRef = useRef(null);
  const audioTrackRef = useRef(null);
  const videoTrackRef = useRef(null);
  const streamIdRef = useRef(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [stream, setStream] = useState(null);
  const [isLive, setIsLive] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const cleanupAgora = async () => {
    try {
      if (audioTrackRef.current) {
        audioTrackRef.current.stop();
        audioTrackRef.current.close();
        audioTrackRef.current = null;
      }
      if (videoTrackRef.current) {
        videoTrackRef.current.stop();
        videoTrackRef.current.close();
        videoTrackRef.current = null;
      }
      if (clientRef.current) {
        await clientRef.current.leave();
        clientRef.current = null;
      }
    } catch (err) {
      console.log("Cleanup warning:", err.message);
    }
  };

  useEffect(() => {
    return () => {
      cleanupAgora();
      if (streamIdRef.current) {
        api.post("/streams/" + streamIdRef.current + "/end").catch(() => {});
      }
    };
  }, []);

  const handleStart = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await api.post("/streams/start", { title, description });
      const createdStream = res.data.stream;
      const agora = res.data.agora;
      streamIdRef.current = createdStream._id;

      const client = AgoraRTC.createClient({ mode: "live", codec: "vp8" });
      clientRef.current = client;

      await client.setClientRole("host");
      await client.join(
        agora.appId,
        agora.channelName,
        agora.token || null,
        agora.uid
      );

      // create mic and camera tracks
      const [micTrack, camTrack] = await AgoraRTC.createMicrophoneAndCameraTracks();
      audioTrackRef.current = micTrack;
      videoTrackRef.current = camTrack;

      if (videoRef.current) {
        camTrack.play(videoRef.current);
      }

      await client.publish([micTrack, camTrack]);

      setStream(createdStream);
      setIsLive(true);
      setMicOn(true);
      setCamOn(true);
    } catch (err) {
      console.log("Start stream failed:", err);
      await cleanupAgora();
      if (streamIdRef.current) {
        api.post("/streams/" + streamIdRef.current + "/end").catch(() => {});
        streamIdRef.current = null;
      }
      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not start live stream. Check camera/mic permission and Agora keys."
      );
    } finally {
      setLoading(false);
    }
  };

  const toggleMic = async () => {
    if (!audioTrackRef.current) return;
    const next = !micOn;
    await audioTrackRef.current.setEnabled(next);
    setMicOn(next);
  };

  const toggleCam = async () => {
    if (!videoTrackRef.current) return;
    const next = !camOn;
    await videoTrackRef.current.setEnabled(next);
    setCamOn(next);
  };

  const handleEnd = async () => {
    try {
      setLoading(true);
      await cleanupAgora();
      if (streamIdRef.current) {
        await api.post("/streams/" + streamIdRef.current + "/end");
        streamIdRef.current = null;
      }
      setIsLive(false);
      navigate("/");
    } catch (err) {
      setError("Failed to end stream properly");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>{isLive ? "Live Broadcast" : "Start a Live Stream"}</h1>
        {isLive && <span className="badge badge-live">Live</span>}
      </div>

      {error && <div className="error-msg">{error}</div>}

      {!isLive && (
        <div className="card" style={{ maxWidth: "520px" }}>
          <form onSubmit={handleStart}>
            <div className="form-group">
              <label>Stream Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Evening Coding Session"
                required
              />
            </div>

            <div className="form-group">
              <label>Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What is this stream about?"
              />
            </div>

            <button type="submit" className="btn btn-danger" disabled={loading}>
              {loading ? "Starting..." : "Go Live"}
            </button>
          </form>
        </div>
      )}

      <div
        className="card"
        style={{ display: isLive ? "block" : "none" }}
      >
        <h3>{stream?.title}</h3>
        <p className="stream-meta">Channel: {stream?.channelName}</p>

        <div ref={videoRef} className="video-box"></div>

        <div className="controls">
          <button
            type="button"
            onClick={toggleMic}
            className={"btn " + (micOn ? "btn-secondary" : "btn-success")}
          >
            {micOn ? "Mute Mic" : "Unmute Mic"}
          </button>

          <button
            type="button"
            onClick={toggleCam}
            className={"btn " + (camOn ? "btn-secondary" : "btn-success")}
          >
            {camOn ? "Turn Camera Off" : "Turn Camera On"}
          </button>

          <button
            type="button"
            onClick={handleEnd}
            className="btn btn-danger"
            disabled={loading}
          >
            End Stream
          </button>
        </div>
      </div>
    </div>
  );
}

export default StartStream;
