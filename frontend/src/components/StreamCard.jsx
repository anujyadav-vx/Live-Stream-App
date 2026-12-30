import { Link } from "react-router-dom";

function StreamCard({ stream }) {
  const isLive = stream.status === "live";

  return (
    <div className="card stream-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
        <span className={"badge " + (isLive ? "badge-live" : "badge-ended")}>
          {isLive ? "Live" : "Ended"}
        </span>
        <span className="text-muted">{stream.viewerCount} viewers</span>
      </div>

      <h3>{stream.title}</h3>
      <p className="stream-meta">Host: {stream.hostName}</p>
      {stream.description && <p className="stream-meta">{stream.description}</p>}

      <div className="mt-1">
        <Link
          to={"/watch/" + stream._id}
          className={"btn btn-sm " + (isLive ? "" : "btn-secondary")}
        >
          {isLive ? "Watch Live" : "View Details"}
        </Link>
      </div>
    </div>
  );
}

export default StreamCard;
