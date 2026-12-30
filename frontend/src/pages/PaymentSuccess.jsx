import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import api from "../services/api";

function PaymentSuccess() {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id");

  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const verify = async () => {
      if (!sessionId) {
        setError("Missing session id");
        setLoading(false);
        return;
      }

      try {
        const res = await api.get("/payments/verify/" + sessionId);
        setPayment(res.data.payment);
      } catch (err) {
        setError(err.response?.data?.message || "Could not verify payment");
      } finally {
        setLoading(false);
      }
    };

    verify();
  }, [sessionId]);

  if (loading) return <p>Verifying payment...</p>;

  return (
    <div className="card" style={{ maxWidth: "520px", margin: "30px auto" }}>
      <h2>Payment Status</h2>

      {error ? (
        <div className="error-msg mt-1">{error}</div>
      ) : payment?.status === "paid" ? (
        <div className="success-msg mt-1">
          Payment successful! Your payment has been verified and saved.
        </div>
      ) : (
        <div className="info-msg mt-1">
          Current status: {payment?.status || "pending"}
        </div>
      )}

      {payment && (
        <div className="mt-1">
          <p><strong>Amount:</strong> ${payment.amount.toFixed(2)}</p>
          <p><strong>Description:</strong> {payment.description}</p>
          <p><strong>Status:</strong> {payment.status}</p>
          {payment.stripePaymentIntentId && (
            <p><strong>Payment ID:</strong> {payment.stripePaymentIntentId}</p>
          )}
        </div>
      )}

      <div className="controls mt-2">
        <Link to="/payments" className="btn">
          View Payments
        </Link>
        <Link to="/" className="btn btn-secondary">
          Back Home
        </Link>
      </div>
    </div>
  );
}

export default PaymentSuccess;
