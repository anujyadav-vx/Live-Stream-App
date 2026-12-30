import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../services/api";

function Payments() {
  const [searchParams] = useSearchParams();
  const initialStreamId = searchParams.get("streamId") || "";

  const [amount, setAmount] = useState("10");
  const [description, setDescription] = useState("Support Live Stream");
  const [streamId, setStreamId] = useState(initialStreamId);
  const [streams, setStreams] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadData = async () => {
    try {
      const [payRes, streamRes] = await Promise.all([
        api.get("/payments/my-payments"),
        api.get("/streams"),
      ]);
      setPayments(payRes.data.payments || []);
      setStreams(streamRes.data.streams || []);
    } catch (err) {
      setError("Could not load payment history");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handlePay = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await api.post("/payments/create-checkout-session", {
        amount: Number(amount),
        description,
        streamId: streamId || null,
      });

      if (res.data.url) {
        window.location.href = res.data.url;
      } else {
        setError("Stripe checkout URL not received");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Payment failed to start");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1>Payments (Stripe)</h1>

      {error && <div className="error-msg mt-1">{error}</div>}

      <div className="card mt-2" style={{ maxWidth: "500px" }}>
        <h3>Make a Payment</h3>
        <form onSubmit={handlePay} className="mt-1">
          <div className="form-group">
            <label>Amount (USD)</label>
            <input
              type="number"
              min="0.5"
              step="0.5"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Stream (Optional)</label>
            <select
              value={streamId}
              onChange={(e) => setStreamId(e.target.value)}
            >
              <option value="">General payment</option>
              {streams.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.title} ({s.hostName})
                </option>
              ))}
            </select>
          </div>

          <button type="submit" className="btn btn-success" disabled={loading}>
            {loading ? "Redirecting to Stripe..." : "Pay with Stripe"}
          </button>
        </form>
      </div>

      <div className="card mt-2">
        <h3>My Payment History</h3>
        {payments.length === 0 ? (
          <p className="text-muted mt-1">No payments yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Stream</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p._id}>
                  <td>{new Date(p.createdAt).toLocaleDateString()}</td>
                  <td>{p.description}</td>
                  <td>{p.stream?.title || "-"}</td>
                  <td>${p.amount.toFixed(2)}</td>
                  <td>
                    <span className={"badge badge-" + p.status}>
                      {p.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default Payments;
