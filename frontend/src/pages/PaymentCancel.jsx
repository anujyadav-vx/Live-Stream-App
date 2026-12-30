import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import api from "../services/api";

function PaymentCancel() {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const [message, setMessage] = useState("Payment was canceled.");

  useEffect(() => {
    if (!sessionId) return;

    api
      .post("/payments/cancel/" + sessionId)
      .then(() => {
        setMessage("Payment was canceled and updated in database.");
      })
      .catch(() => {
        setMessage("Payment was canceled.");
      });
  }, [sessionId]);

  return (
    <div className="card" style={{ maxWidth: "520px", margin: "30px auto" }}>
      <h2>Payment Canceled</h2>
      <div className="error-msg mt-1">{message}</div>
      <div className="controls mt-2">
        <Link to="/payments" className="btn">
          Try Again
        </Link>
        <Link to="/" className="btn btn-secondary">
          Back Home
        </Link>
      </div>
    </div>
  );
}

export default PaymentCancel;
