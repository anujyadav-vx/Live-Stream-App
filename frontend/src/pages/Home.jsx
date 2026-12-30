import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import StreamCard from "../components/StreamCard";

function Home({ user }) {
  const [streams, setStreams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStreams = async () => {
    try {
      setLoading(true);
      const res = await api.get("/streams");
      setStreams(res.data.streams || []);
      setError("");
    } catch (err) {
      setError("Failed to load streams. Make sure backend server is running.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStreams();
  }, []);

  return (
    <div>
      <div className="page-header">
        <h1>Live Streams</h1>
        <div className="controls">
          <button onClick={loadStreams} className="btn btn-secondary btn-sm">
            Refresh
          </button>
          {user ? (
            <Link to="/start-stream" className="btn">
              Start Stream
            </Link>
          ) : (
            <Link to="/login" className="btn">
              Login to Go Live
            </Link>
          )}
        </div>
      </div>

      {error && <div className="error-msg">{error}</div>}

      {loading ? (
        <p>Loading streams...</p>
      ) : streams.length === 0 ? (
        <div className="card">
          <p>No streams yet. {user ? "Click Start Stream to go live." : "Login to start the first stream."}</p>
        </div>
      ) : (
        <div className="stream-grid">
          {streams.map((stream) => (
            <StreamCard key={stream._id} stream={stream} />
          ))}
        </div>
      )}
    </div>
  );
}

export default Home;
