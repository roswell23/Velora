import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Pencil, X } from "lucide-react";
import { api } from "../../services/apiClient.js";

function formatDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
}

export default function CustomerDetailsModal({ customerId, canEdit = false, onClose, onUpdated }) {
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", email: "", address: "" });
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;

    async function loadCustomer() {
      setLoading(true);
      setError("");
      try {
        const response = await api.get(`/customers/${customerId}`);
        if (!ignore) {
          setCustomer(response.data);
          setForm({
            name: response.data.name || "",
            phone: response.data.phone || "",
            email: response.data.email || "",
            address: response.data.address || "",
          });
        }
      } catch (err) {
        if (!ignore) setError(err.message || "Could not load the customer profile.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadCustomer();
    return () => {
      ignore = true;
    };
  }, [customerId]);

  async function handleSave(event) {
    event.preventDefault();
    if (saving || !customer) return;

    setSaving(true);
    setError("");
    try {
      const response = await api.put(`/customers/${customer.id}`, {
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
      });
      setCustomer(response.data);
      setIsEditing(false);
      onUpdated?.(response.data);
    } catch (err) {
      setError(err.message || "Could not update the customer profile.");
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    function onKey(event) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      className="erp-modal-backdrop customer-profile-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="erp-modal customer-profile-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-profile-title"
      >
        <header className="erp-modal-header">
          <div>
            <p className="panel-kicker">CUSTOMER RECORD</p>
            <h2 id="customer-profile-title">Customer profile</h2>
          </div>
          <button type="button" className="quiet-button" onClick={onClose} aria-label="Close customer profile">
            <X size={18} />
          </button>
        </header>

        {loading ? (
          <p className="customer-profile-message" role="status">Loading customer profile…</p>
        ) : error ? (
          <p className="login-error" role="alert">{error}</p>
        ) : isEditing ? (
          <form className="erp-modal-form customer-profile-form" onSubmit={handleSave}>
            <label>
              <span>Full name</span>
              <input
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                minLength="2"
                maxLength="100"
                required
              />
            </label>
            <label>
              <span>Phone</span>
              <input
                value={form.phone}
                onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                minLength="7"
                maxLength="30"
                required
              />
            </label>
            <label>
              <span>Email (optional)</span>
              <input
                type="email"
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                maxLength="255"
              />
            </label>
            <label>
              <span>Address (optional)</span>
              <textarea
                value={form.address}
                onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
                maxLength="500"
                rows="3"
              />
            </label>
            <div className="erp-modal-actions">
              <button
                type="button"
                className="outline-button"
                onClick={() => {
                  setForm({
                    name: customer.name || "",
                    phone: customer.phone || "",
                    email: customer.email || "",
                    address: customer.address || "",
                  });
                  setIsEditing(false);
                }}
                disabled={saving}
              >
                Cancel
              </button>
              <button type="submit" className="primary-button" disabled={saving}>
                {saving ? "Saving…" : "Save profile"}
              </button>
            </div>
          </form>
        ) : (
          <dl className="customer-profile-grid">
            <div>
              <dt>Full name</dt>
              <dd>{customer.name}</dd>
            </div>
            <div>
              <dt>Customer type</dt>
              <dd>{customer.userId ? "Online account" : "Walk-in customer"}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{customer.phone || "—"}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{customer.email || "—"}</dd>
            </div>
            <div className="customer-profile-address">
              <dt>Address</dt>
              <dd>{customer.address || "No address on file"}</dd>
            </div>
            <div>
              <dt>Orders</dt>
              <dd>{customer._count?.orders ?? 0}</dd>
            </div>
            <div>
              <dt>Customer since</dt>
              <dd>{formatDate(customer.createdAt)}</dd>
            </div>
            {canEdit && (
              <div className="customer-profile-actions">
                <button type="button" className="outline-button" onClick={() => setIsEditing(true)}>
                  <Pencil size={14} aria-hidden="true" />
                  <span>Edit profile</span>
                </button>
              </div>
            )}
          </dl>
        )}
      </section>
    </div>,
    document.body
  );
}
