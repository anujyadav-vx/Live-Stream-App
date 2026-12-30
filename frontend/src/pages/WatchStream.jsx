import { useState, useEffect, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import AgoraRTC from "agora-rtc-sdk-ng";
import api from "../services/api";

function WatchStream({ user }) {
  const { id } = useParams();
  const videoRef = useRef(null);
  const clientRef = useRef(null);
  const joinedRef = useRef(false);

  const [stream, setStream] = useState(null);
  const [loading, setLoading] = useState(true);
  const [joined, setJoined] = useState(false);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    const fetchStream = async () => {
      try {
        const res = await api.get("/streams/" + id);
        setStream(res.data.stream);
      } catch (err) {
        setError("Stream not found");
      } finally {
        setLoading(false);
      }
    };
    fetchStream();

    return () => {
      leaveChannel();
    };
  }, [id]);

  const leaveChannel = async () => {
    try {
      if (clientRef.current) {
        await clientRef.current.leave();
        clientRef.current.removeAllListeners();
        clientRef.current = null;
      }
      if (joinedRef.current) {
        joinedRef.current = false;
        await api.post("/streams/" + id + "/leave").catch(() => {});
      }
      setJoined(false);
      setHasRemoteVideo(false);
    } catch (err) {
      console.log("Leave warning:", err.message);
    }
  };

  const handleJoin = async () => {
    setError("");
    setInfo("");

    try {
      const res = await api.post("/streams/" + id + "/join");
      const agora = res.data.agora;
      setStream(res.data.stream);

      const client = AgoraRTC.createClient({ mode: "live", codec: "vp8" });
      clientRef.current = client;

      await client.setClientRole("audience");

      client.on("user-published", async (remoteUser, mediaType) => {
        await client.subscribe(remoteUser, mediaType);

        if (mediaType === "video") {
          setHasRemoteVideo(true);
          if (videoRef.current) {
            remoteUser.videoTrack.play(videoRef.current);
          }
        }

        if (mediaType === "audio") {
          remoteUser.audioTrack.play();
        }
      });

      client.on("user-unpublished", (remoteUser, mediaType) => {
        if (mediaType === "video") {
          setHasRemoteVideo(false);
        }
      });

      client.on("user-left", () => {
        setHasRemoteVideo(false);
        setInfo("The host left the stream.");
      });

      await client.join(
        agora.appId,
        agora.channelName,
        agora.token || null,
        agora.uid
      );

      joinedRef.current = true;
      setJoined(true);
    } catch (err) {
      console.log("Join error:", err);
      await leaveChannel();
      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not join stream. Check Agora configuration."
      );
    }
  };

  if (loading) return <p>Loading stream...</p>;
  if (!stream) return <div className="error-msg">{error || "Stream not found"}</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>{stream.title}</h1>
          <p className="text-muted">
            Host: {stream.hostName} | Viewers: {stream.viewerCount}
          </p>
        </div>
        <span
          className={"badge " + (stream.status === "live" ? "badge-live" : "badge-ended")}
        >
          {stream.status}
        </span>
      </div>

      {error && <div className="error-msg">{error}</div>}
      {info && <div className="info-msg">{info}</div>}

      <div className="card">
        {stream.description && <p style={{ marginBottom: "12px" }}>{stream.description}</p>}

        <div className="video-box" style={{ position: "relative" }}>
          <div
            ref={videoRef}
            style={{ width: "100%", height: "100%" }}
          ></div>
          {!hasRemoteVideo && (
            <div style={{ position: "absolute", color: "#ccc" }}>
              {stream.status === "ended"
                ? "This stream has ended."
                : joined
                ? "Waiting for host video..."
                : "Click Join Live Stream to watch."}
            </div>
          )}
        </div>

        <div className="controls">
          {stream.status === "live" && !joined && (
            <button onClick={handleJoin} className="btn btn-success">
              Join Live Stream
            </button>
          )}

          {joined && (
            <button onClick={leaveChannel} className="btn btn-danger">
              Leave Stream
            </button>
          )}

          {user && (
            <Link
              to={"/payments?streamId=" + stream._id}
              className="btn"
            >
              Support Host (Pay)
            </Link>
          )}

          <Link to="/" className="btn btn-secondary">
            Back to Streams
          </Link>
        </div>
      </div>
    </div>
  );
}

export default WatchStream;
