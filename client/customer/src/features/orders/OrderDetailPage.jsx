import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Circle, Truck } from "lucide-react";
import StorefrontLayout from "../../components/StorefrontLayout.jsx";
import CustomerAccountNavigation from "../../components/CustomerAccountNavigation.jsx";
import LoadingIndicator from "../../components/LoadingIndicator.jsx";
import { useAuth } from "../../hooks/useAuth.jsx";
import { api } from "../../services/apiClient.js";
import { formatPrice } from "../../utils/formatMoney.js";

function formatDate(value) {
  return value
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(value))
    : "—";
}

export default function OrderDetailPage() {
  const { id } = useParams();
  const { user, loading: authLoading } = useAuth();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!user) return undefined;
    let ignore = false;
    setLoading(true);
    api
      .get(`/my/orders/${id}`)
      .then((response) => {
        if (!ignore) setOrder(response.data);
      })
      .catch((err) => {
        if (!ignore) setError(err.message || "Could not load this order.");
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [id, user]);

  if (authLoading) {
    return <main className="customer-account-page" role="status"><LoadingIndicator>Checking your account…</LoadingIndicator></main>;
  }
  if (!user) return <Navigate to="/login" replace state={{ from: `/orders/${id}` }} />;

  async function handleCancel() {
    if (cancelling || !order || !window.confirm(`Cancel order ${order.orderNumber}?`)) return;
    setCancelling(true);
    setError("");
    try {
      const response = await api.post(`/my/orders/${order.id}/cancel`, {});
      setOrder(response.data);
    } catch (err) {
      setError(err.message || "Could not cancel this order.");
    } finally {
      setCancelling(false);
    }
  }

  const isCancelled = order?.status === "CANCELLED";
  const isFulfilled = order?.status === "FULFILLED";
  const isPaid = order?.paymentStatus === "PAID";
  const orderStatus = order?.status || "PENDING";
  const paymentStatus = order?.paymentStatus || "UNPAID";

  return (
    <StorefrontLayout>
      <main className="customer-account-page">
        <div className="customer-account-inner customer-order-detail-inner">
          <CustomerAccountNavigation />
          <Link className="customer-account-back customer-order-back-link" to="/orders"><ArrowLeft size={14} /> All orders</Link>
          {error && <p className="customer-account-message is-error" role="alert">{error}</p>}
          {loading ? (
            <p className="customer-account-loading" role="status"><LoadingIndicator>Loading your order…</LoadingIndicator></p>
          ) : order ? (
            <>
              <header className="customer-account-heading">
                <p className="eyebrow">ORDER · {formatDate(order.createdAt)}</p>
                <h1>{order.orderNumber}</h1>
                <p>Cash on Delivery · {formatPrice(order.total)}</p>
                <div className="customer-order-detail-status" aria-label="Order and payment status">
                  <span className={`customer-order-status is-${orderStatus.toLowerCase()}`}>{orderStatus.charAt(0) + orderStatus.slice(1).toLowerCase()}</span>
                  <span className={`customer-order-status is-payment-${paymentStatus.toLowerCase()}`}>{paymentStatus.charAt(0) + paymentStatus.slice(1).toLowerCase()}</span>
                </div>
              </header>

              {isCancelled ? (
                <section className="customer-order-cancelled" role="status">
                  <Circle size={20} />
                  <div><strong>This order was cancelled.</strong><span>No payment was collected.</span></div>
                </section>
              ) : (
                <section className="customer-account-panel customer-order-tracker" aria-label="Order progress">
                  <div className={`customer-order-step is-complete`}>
                    <CheckCircle2 size={19} />
                    <div><strong>Order placed</strong><span>{formatDate(order.createdAt)}</span></div>
                  </div>
                  <div className={`customer-order-step ${isFulfilled ? "is-complete" : ""}`}>
                    {isFulfilled ? <CheckCircle2 size={19} /> : <Truck size={19} />}
                    <div><strong>Fulfillment</strong><span>{isFulfilled ? formatDate(order.fulfilledAt) : "Your order is being prepared"}</span></div>
                  </div>
                  <div className={`customer-order-step ${isPaid ? "is-complete" : ""}`}>
                    {isPaid ? <CheckCircle2 size={19} /> : <Circle size={19} />}
                    <div><strong>Payment</strong><span>{isPaid ? `Paid ${formatDate(order.payment?.paidAt)}` : "Pay cash when your order arrives"}</span></div>
                  </div>
                </section>
              )}

              <section className="customer-account-panel customer-order-items">
                <div className="customer-account-panel-heading">
                  <div><p className="eyebrow">YOUR SELECTION</p><h2>Items in this order</h2></div>
                  <span>{order.items.length} {order.items.length === 1 ? "item" : "items"}</span>
                </div>
                {order.items.map((item) => (
                  <div className="customer-order-line" key={item.id}>
                    <div><strong>{item.productName}</strong><span>Qty {item.quantity} · {formatPrice(item.unitPrice)} each</span></div>
                    <strong>{formatPrice(item.lineTotal)}</strong>
                  </div>
                ))}
                <div className="customer-order-total"><span>Order total</span><strong>{formatPrice(order.total)}</strong></div>
              </section>

              <section className="customer-account-panel customer-order-address">
                <p className="eyebrow">DELIVERY DETAILS</p>
                <h2>Delivery address</h2>
                <p>{order.deliveryAddress}</p>
              </section>

              {order.status === "PENDING" && (
                <div className="customer-order-detail-actions">
                  <button type="button" className="customer-order-cancel-button" onClick={handleCancel} disabled={cancelling}>
                    {cancelling ? "Cancelling…" : "Cancel order"}
                  </button>
                </div>
              )}
            </>
          ) : (
            <section className="customer-account-panel customer-orders-empty">
              <h2>Order unavailable</h2>
              <p>We could not find this order in your account.</p>
              <Link className="button button-dark" to="/orders">Return to my orders</Link>
            </section>
          )}
        </div>
      </main>
    </StorefrontLayout>
  );
}
