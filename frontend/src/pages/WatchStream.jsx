import { useState, useEffect, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import AgoraRTC from "agora-rtc-sdk-ng";
import api from "../services/api";

function WatchStream({ user }) {
  const { id } = useParams();

  const videoRef = useRef(null);
  const clientRef = useRef(null);
  const joinedRef = useRef(false);
  const joiningRef = useRef(false);
  const resJoinRequested = useRef(false);
  const mountedRef = useRef(false);

  const [stream, setStream] = useState(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState(false);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  // Fetch stream details
  useEffect(() => {
    mountedRef.current = true;
    let active = true;

    const fetchStream = async () => {
      try {
        const res = await api.get("/streams/" + id);

        if (active) {
          setStream(res.data.stream);
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || "Stream not found");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchStream();

    return () => {
      active = false;
      mountedRef.current = false;
      leaveChannel();
    };
  }, [id]);

  // Leave Agora channel and update viewer count
  const leaveChannel = async () => {
    try {
      const client = clientRef.current;

      if (client) {
        client.removeAllListeners();

        if (client.connectionState !== "DISCONNECTED") {
          await client.leave();
        }

        clientRef.current = null;
      }

      const wasJoined = joinedRef.current;
      const joinRequestPending = resJoinRequested.current;

      joinedRef.current = false;
      joiningRef.current = false;
      resJoinRequested.current = false;

      if (mountedRef.current) {
        setJoined(false);
        setJoining(false);
        setHasRemoteVideo(false);
      }

      if (wasJoined || joinRequestPending) {
        await api.post("/streams/" + id + "/leave").catch((err) => {
          console.log("Viewer count update warning:", err.message);
        });
      }
    } catch (err) {
      console.log("Leave warning:", err.message);
    }
  };

  // Join live stream
  const handleJoin = async () => {
    if (joiningRef.current || joinedRef.current) return;

    joiningRef.current = true;
    setJoining(true);

    setError("");
    setInfo("");

    try {
      // Get Agora credentials from backend
      const res = await api.post("/streams/" + id + "/join");

      resJoinRequested.current = true;

      const agora = res.data.agora;

      // Validate Agora credentials
      if (!agora || !agora.appId || !agora.channelName || !agora.token) {
        throw new Error(
          "Agora credentials are incomplete. Check backend configuration.",
        );
      }

      if (agora.uid === undefined || agora.uid === null) {
        throw new Error("Agora UID is missing.");
      }

      if (mountedRef.current) {
        setStream(res.data.stream);
      }

      // Create Agora client
      const client = AgoraRTC.createClient({
        mode: "live",
        codec: "vp8",
      });

      clientRef.current = client;

      // Set audience role
      await client.setClientRole("audience");

      // Handle remote user publishing audio/video
      client.on("user-published", async (remoteUser, mediaType) => {
        try {
          await client.subscribe(remoteUser, mediaType);

          if (mediaType === "video") {
            if (mountedRef.current) {
              setHasRemoteVideo(true);
            }

            if (videoRef.current && remoteUser.videoTrack) {
              remoteUser.videoTrack.play(videoRef.current);
            }
          }

          if (mediaType === "audio" && remoteUser.audioTrack) {
            remoteUser.audioTrack.play();
          }
        } catch (err) {
          console.error("Remote subscription error:", err);

          if (mountedRef.current) {
            setError("Could not receive host media.");
          }
        }
      });

      // Handle remote user unpublishing
      client.on("user-unpublished", (remoteUser, mediaType) => {
        if (mediaType === "video" && mountedRef.current) {
          setHasRemoteVideo(false);
        }
      });

      // Handle host leaving
      client.on("user-left", () => {
        if (mountedRef.current) {
          setHasRemoteVideo(false);
          setInfo("The host left the stream.");
        }
      });

      // Join Agora channel using backend token
      await client.join(agora.appId, agora.channelName, agora.token, agora.uid);

      joinedRef.current = true;
      resJoinRequested.current = false;

      if (mountedRef.current) {
        setJoined(true);
      }
    } catch (err) {
      console.error("Agora join error:", err);

      // Clean up failed connection
      if (clientRef.current) {
        try {
          clientRef.current.removeAllListeners();

          if (clientRef.current.connectionState !== "DISCONNECTED") {
            await clientRef.current.leave();
          }
        } catch (cleanupError) {
          console.log("Cleanup warning:", cleanupError.message);
        }

        clientRef.current = null;
      }

      // Decrease viewer count if backend already registered the join
      if (resJoinRequested.current) {
        await api.post("/streams/" + id + "/leave").catch((leaveError) => {
          console.log("Viewer count rollback warning:", leaveError.message);
        });

        resJoinRequested.current = false;
      }

      joinedRef.current = false;

      if (mountedRef.current) {
        setJoined(false);
        setHasRemoteVideo(false);

        setError(
          err.response?.data?.message ||
            err.message ||
            "Could not join stream. Check Agora configuration.",
        );
      }
    } finally {
      joiningRef.current = false;

      if (mountedRef.current) {
        setJoining(false);
      }
    }
  };

  // Loading state
  if (loading) {
    return <p>Loading stream...</p>;
  }

  // Stream not found
  if (!stream) {
    return <div className="error-msg">{error || "Stream not found"}</div>;
  }

  return (
    <div>
      {/* Stream Header */}
      <div className="page-header">
        <div>
          <h1>{stream.title}</h1>

          <p className="text-muted">
            Host: {stream.hostName} | Viewers: {stream.viewerCount}
          </p>
        </div>

        <span
          className={
            "badge " + (stream.status === "live" ? "badge-live" : "badge-ended")
          }
        >
          {stream.status}
        </span>
      </div>

      {/* Error and Information Messages */}
      {error && <div className="error-msg">{error}</div>}
      {info && <div className="info-msg">{info}</div>}

      {/* Stream Content */}
      <div className="card">
        {stream.description && (
          <p style={{ marginBottom: "12px" }}>{stream.description}</p>
        )}

        {/* Video Container */}
        <div className="video-box" style={{ position: "relative" }}>
          <div
            ref={videoRef}
            style={{
              width: "100%",
              height: "100%",
            }}
          />

          {!hasRemoteVideo && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#ccc",
                pointerEvents: "none",
              }}
            >
              {stream.status === "ended"
                ? "This stream has ended."
                : joined
                  ? "Waiting for host video..."
                  : "Click Join Live Stream to watch."}
            </div>
          )}
        </div>

        {/* Stream Controls */}
        <div className="controls">
          {stream.status === "live" && !joined && (
            <button
              onClick={handleJoin}
              className="btn btn-success"
              disabled={joining}
            >
              {joining ? "Joining..." : "Join Live Stream"}
            </button>
          )}

          {joined && (
            <button onClick={leaveChannel} className="btn btn-danger">
              Leave Stream
            </button>
          )}

          {user && (
            <Link to={"/payments?streamId=" + stream._id} className="btn">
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
