import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  PackageCheck,
  RefreshCw,
  Search,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import StorefrontLayout from "../../components/StorefrontLayout.jsx";
import CustomerAccountNavigation from "../../components/CustomerAccountNavigation.jsx";
import LoadingIndicator from "../../components/LoadingIndicator.jsx";
import { useAuth } from "../../hooks/useAuth.jsx";
import { api } from "../../services/apiClient.js";
import { formatPrice } from "../../utils/formatMoney.js";

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(value)
  );
}

function statusLabel(status) {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

const STATUS_FILTERS = [
  { key: "ALL", label: "All orders" },
  { key: "PENDING", label: "Pending" },
  { key: "FULFILLED", label: "Fulfilled" },
  { key: "CANCELLED", label: "Cancelled" },
];

export default function OrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  const loadOrders = useCallback(async () => {
    if (!user) return undefined;
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/my/orders?limit=100");
      setOrders(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      setError(err.message || "Could not load your orders.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const counts = useMemo(() => {
    const pending = orders.filter((o) => o.status === "PENDING").length;
    const fulfilled = orders.filter((o) => o.status === "FULFILLED").length;
    const cancelled = orders.filter((o) => o.status === "CANCELLED").length;
    return {
      ALL: orders.length,
      PENDING: pending,
      FULFILLED: fulfilled,
      CANCELLED: cancelled,
    };
  }, [orders]);

  const visibleOrders = useMemo(() => {
    const term = search.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesStatus = statusFilter === "ALL" || order.status === statusFilter;
      const matchesSearch = !term || order.orderNumber.toLowerCase().includes(term);
      return matchesStatus && matchesSearch;
    });
  }, [orders, statusFilter, search]);

  if (authLoading) {
    return (
      <main className="customer-account-page" role="status">
        <LoadingIndicator>Checking your account…</LoadingIndicator>
      </main>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: "/orders" }} />;

  const hasActiveFilter = statusFilter !== "ALL" || search.trim() !== "";

  return (
    <StorefrontLayout>
      <main className="customer-account-page">
        <div className="customer-account-inner">
          <CustomerAccountNavigation />

          <header className="customer-account-heading customer-orders-header">
            <div>
              <p className="eyebrow">YOUR VÉLORA ACCOUNT</p>
              <h1>
                Your <em>orders.</em>
              </h1>
              <p>Review each order, track fulfillment progress, and manage pending requests.</p>
            </div>
            <div className="customer-orders-header-actions">
              <button
                type="button"
                className="customer-orders-refresh-btn"
                onClick={loadOrders}
                disabled={loading}
              >
                <RefreshCw size={14} className={loading ? "spin-icon" : ""} aria-hidden="true" />
                <span>Refresh</span>
              </button>
              <Link className="button button-dark customer-orders-shop-btn" to="/catalog">
                <ShoppingBag size={14} aria-hidden="true" />
                <span>Browse boutique</span>
              </Link>
            </div>
          </header>

          {!loading && !error && orders.length > 0 && (
            <>
              <section className="customer-orders-stats" aria-label="Order summary">
                <div className="customer-order-stat">
                  <span>Total orders</span>
                  <strong>{counts.ALL}</strong>
                </div>
                <div className="customer-order-stat">
                  <span>In progress</span>
                  <strong className={counts.PENDING > 0 ? "is-amber" : ""}>{counts.PENDING}</strong>
                </div>
                <div className="customer-order-stat">
                  <span>Fulfilled</span>
                  <strong className="is-sage">{counts.FULFILLED}</strong>
                </div>
              </section>

              <section className="customer-orders-toolbar" aria-label="Filter orders">
                <div className="customer-orders-tabs" role="group" aria-label="Filter by status">
                  {STATUS_FILTERS.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      className={`customer-orders-tab ${statusFilter === tab.key ? "is-active" : ""}`}
                      aria-pressed={statusFilter === tab.key}
                      onClick={() => setStatusFilter(tab.key)}
                    >
                      <span>{tab.label}</span>
                      <small>{counts[tab.key]}</small>
                    </button>
                  ))}
                </div>

                <label className="customer-orders-search">
                  <Search size={14} aria-hidden="true" />
                  <span className="sr-only">Search by order number</span>
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search order number…"
                  />
                  {search && (
                    <button
                      type="button"
                      className="customer-orders-search-clear"
                      onClick={() => setSearch("")}
                      aria-label="Clear order search"
                    >
                      <X size={13} />
                    </button>
                  )}
                </label>
              </section>
            </>
          )}

          {loading ? (
            <p className="customer-account-loading" role="status">
              <LoadingIndicator>Loading your orders…</LoadingIndicator>
            </p>
          ) : error ? (
            <section className="customer-account-panel customer-orders-empty">
              <h2>Order history unavailable</h2>
              <p className="customer-account-message is-error" role="alert">
                {error}
              </p>
              <button className="button button-dark" type="button" onClick={loadOrders}>
                Try again
              </button>
            </section>
          ) : visibleOrders.length ? (
            <div className="customer-orders-list">
              {visibleOrders.map((order) => {
                const isCancelled = order.status === "CANCELLED";
                const isFulfilled = order.status === "FULFILLED";
                const isPaid = order.paymentStatus === "PAID";
                const paymentLabel = isPaid ? "Paid" : "Unpaid · COD";

                return (
                  <article className="customer-order-card" key={order.id}>
                    <div className="customer-order-card-top">
                      <div>
                        <p className="eyebrow">ORDER PLACED · {formatDate(order.createdAt)}</p>
                        <h2>
                          <Link className="customer-order-number-link" to={`/orders/${order.id}`}>
                            {order.orderNumber}
                          </Link>
                        </h2>
                      </div>
                      <div className="customer-order-badges">
                        <span className={`customer-order-status is-${order.status.toLowerCase()}`}>
                          {statusLabel(order.status)}
                        </span>
                        {!isCancelled && (
                          <span
                            className={`customer-order-status is-payment-${(order.paymentStatus || "UNPAID").toLowerCase()}`}
                          >
                            {paymentLabel}
                          </span>
                        )}
                      </div>
                    </div>

                    {!isCancelled ? (
                      <div className="customer-order-mini-progress" aria-label="Order progress">
                        <span className="is-done">
                          <CheckCircle2 size={13} aria-hidden="true" /> Placed
                        </span>
                        <i className={isFulfilled ? "is-done" : ""} />
                        <span className={isFulfilled ? "is-done" : "is-current"}>
                          {isFulfilled ? (
                            <CheckCircle2 size={13} aria-hidden="true" />
                          ) : (
                            <Clock3 size={13} aria-hidden="true" />
                          )}{" "}
                          {isFulfilled ? "Fulfilled" : "Preparing"}
                        </span>
                        <i className={isPaid ? "is-done" : ""} />
                        <span className={isPaid ? "is-done" : ""}>
                          {isPaid ? (
                            <CheckCircle2 size={13} aria-hidden="true" />
                          ) : (
                            <Truck size={13} aria-hidden="true" />
                          )}{" "}
                          {isPaid ? "Paid" : "COD on arrival"}
                        </span>
                      </div>
                    ) : (
                      <p className="customer-order-cancelled-note">
                        This order was cancelled before fulfillment. No payment was collected.
                      </p>
                    )}

                    <div className="customer-order-summary">
                      <div className="customer-order-meta-group">
                        <span>
                          <PackageCheck size={15} aria-hidden="true" /> {order.itemCount}{" "}
                          {order.itemCount === 1 ? "item" : "items"}
                        </span>
                        <span className="customer-order-dot" aria-hidden="true">
                          ·
                        </span>
                        <span>Cash on Delivery</span>
                      </div>
                      <strong>{formatPrice(order.total)}</strong>
                    </div>

                    <div className="customer-order-card-footer">
                      <span className="customer-order-hint">
                        {order.status === "PENDING"
                          ? "Awaiting atelier fulfillment · Cancel available"
                          : isFulfilled && !isPaid
                            ? "Dispatched · Settle Cash on Delivery"
                            : isFulfilled
                              ? `Fulfilled ${order.fulfilledAt ? formatDate(order.fulfilledAt) : ""}`
                              : "Order closed"}
                      </span>
                      <Link className="customer-order-track-btn" to={`/orders/${order.id}`}>
                        <span>Track order</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : orders.length > 0 && hasActiveFilter ? (
            <section className="customer-account-panel customer-orders-empty">
              <Search size={22} aria-hidden="true" />
              <h2>No matching orders</h2>
              <p>Try clearing your status filter or order number search.</p>
              <button
                type="button"
                className="button button-dark"
                onClick={() => {
                  setStatusFilter("ALL");
                  setSearch("");
                }}
              >
                Show all orders
              </button>
            </section>
          ) : (
            <section className="customer-account-panel customer-orders-empty">
              <PackageCheck size={24} aria-hidden="true" />
              <h2>No orders yet</h2>
              <p>Your order history will appear here after you place an order.</p>
              <Link className="button button-dark" to="/catalog">
                Browse the boutique <ArrowRight size={15} />
              </Link>
            </section>
          )}
        </div>
      </main>
    </StorefrontLayout>
  );
}
