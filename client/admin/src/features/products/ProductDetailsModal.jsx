import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Package, X } from "lucide-react";
import { api } from "../../services/apiClient.js";

function productForm(product) {
  return {
    sku: product.sku || "",
    name: product.name || "",
    brand: product.brand || "",
    categoryId: String(product.categoryId || product.category?.id || ""),
    description: product.description || "",
    imageUrl: product.imageUrl || "",
    size: product.size || "",
    unitPrice: String(product.unitPrice || ""),
    reorderLevel: String(product.reorderLevel ?? 5),
    isActive: product.isActive !== false,
  };
}

export default function ProductDetailsModal({
  product,
  canEdit = false,
  showInventoryFields = true,
  onClose,
  onUpdated,
}) {
  const [form, setForm] = useState(() => productForm(product || {}));
  const [categories, setCategories] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    if (!product) return;
    setForm(productForm(product));
    setImageFailed(false);
    setError("");
  }, [product]);

  useEffect(() => {
    if (!product || !canEdit) return;
    let ignore = false;
    api
      .get("/categories")
      .then((response) => {
        if (!ignore) setCategories(Array.isArray(response.data) ? response.data : []);
      })
      .catch(() => {
        if (!ignore) setError("Could not load product categories.");
      });
    return () => {
      ignore = true;
    };
  }, [product, canEdit]);

  if (!product) return null;

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    if (name === "imageUrl") setImageFailed(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await api.put(`/products/${product.id}`, {
        ...form,
        categoryId: Number(form.categoryId),
        unitPrice: Number(form.unitPrice),
        reorderLevel: Number(form.reorderLevel),
      });
      onUpdated(response.data);
      onClose();
    } catch (err) {
      setError(err.message || "Could not update this product.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive() {
    if (submitting) return;
    if (
      product.isActive &&
      !window.confirm(
        `Delete ${product.name} from the customer storefront? The product record and its order history will be kept.`
      )
    ) {
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const response = product.isActive
        ? await api.del(`/products/${product.id}`)
        : await api.put(`/products/${product.id}`, { isActive: true });
      onUpdated(response.data);
      onClose();
    } catch (err) {
      setError(err.message || "Could not change product availability.");
    } finally {
      setSubmitting(false);
    }
  }

  return createPortal(
    <div
      className="erp-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <div className="erp-modal erp-modal-wide" role="dialog" aria-modal="true" aria-labelledby="product-title">
        <div className="erp-modal-header">
          <div>
            <p className="panel-kicker">PRODUCT MANAGEMENT</p>
            <h2 id="product-title">{product.name}</h2>
          </div>
          <button type="button" className="quiet-button" onClick={onClose} aria-label="Close modal" disabled={submitting}>
            <X size={18} />
          </button>
        </div>

        {error && <p className="login-error" role="alert">{error}</p>}
        {canEdit ? (
          <form className="erp-modal-form create-product-form" onSubmit={handleSubmit}>
            <div className="product-detail-summary">
              <span className="table-mark"><Package size={16} /></span>
              <div>
                <strong>{product.brand || product.name}</strong>
                <span>{product.category?.name || "Uncategorized"} · {product.size || "Size not set"}</span>
              </div>
            </div>
            <div className="erp-modal-row">
              <label>
                <span>SKU</span>
                <input value={form.sku} readOnly />
                <small className="stockin-cost-note">SKU is kept stable after creation.</small>
              </label>
              <label>
                <span>Product name</span>
                <input name="name" value={form.name} onChange={updateField} maxLength="150" required />
              </label>
            </div>
            <div className="erp-modal-row">
              <label>
                <span>Brand</span>
                <input name="brand" value={form.brand} onChange={updateField} maxLength="100" required />
              </label>
              <label>
                <span>Category</span>
                <select name="categoryId" value={form.categoryId} onChange={updateField} required>
                  <option value="">Choose a category</option>
                  {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
              </label>
            </div>
            <label>
              <span>Product image URL</span>
              <input name="imageUrl" type="url" value={form.imageUrl} onChange={updateField} maxLength="500" required />
            </label>
            <div className="create-product-image-preview">
              {form.imageUrl && !imageFailed ? (
                <img src={form.imageUrl} alt={`${product.name} preview`} onError={() => setImageFailed(true)} />
              ) : (
                <span>{imageFailed ? "Image link could not be loaded" : "No image preview"}</span>
              )}
            </div>
            <label>
              <span>Description</span>
              <textarea name="description" value={form.description} onChange={updateField} maxLength="2000" rows="3" required />
            </label>
            <div className="erp-modal-row">
              <label>
                <span>Size</span>
                <input name="size" value={form.size} onChange={updateField} maxLength="30" required />
              </label>
              <label>
                <span>Selling price ($)</span>
                <input name="unitPrice" type="number" min="0.01" step="0.01" value={form.unitPrice} onChange={updateField} required />
              </label>
            </div>
            <label>
              <span>Low-stock alert threshold</span>
              <input name="reorderLevel" type="number" min="0" step="1" value={form.reorderLevel} onChange={updateField} required />
              <small className="stockin-cost-note">Inventory uses this quantity to flag products for restocking.</small>
            </label>
            <label className="product-active-field">
              <span>Storefront availability</span>
              <span className="product-active-control">
                <input name="isActive" type="checkbox" checked={form.isActive} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))} />
                <span>{form.isActive ? "Active · visible to customers" : "Inactive · hidden from storefront"}</span>
              </span>
            </label>
            <div className="erp-modal-actions product-modal-actions">
              <button type="button" className="outline-button" onClick={handleToggleActive} disabled={submitting}>
                {product.isActive ? "Delete product" : "Restore product"}
              </button>
              <button type="button" className="outline-button" onClick={onClose} disabled={submitting}>Cancel</button>
              <button type="submit" className="primary-button" disabled={submitting}>
                {submitting ? "Saving…" : "Save changes"}
              </button>
            </div>
          </form>
        ) : (
          <div className="erp-modal-form">
            <div className="product-detail-summary">
              <span className="table-mark"><Package size={16} /></span>
              <div>
                <strong>{product.brand || product.name}</strong>
                <span>{product.category?.name || "Uncategorized"} · {product.size || "Size not set"}</span>
              </div>
            </div>
            <div className="product-detail-grid">
              <span>SKU</span><strong>{product.sku}</strong>
              <span>Availability</span><strong>{product.isActive ? "Active" : "Inactive"}</strong>
              {showInventoryFields && (
                <>
                  <span>Stock on hand</span><strong>{product.stock} bottles</strong>
                  <span>Reorder level</span><strong>{product.reorderLevel} bottles</strong>
                </>
              )}
              <span>Selling price</span><strong>${Number(product.unitPrice).toFixed(2)}</strong>
            </div>
            {product.description && <p className="product-detail-description">{product.description}</p>}
            <div className="erp-modal-actions">
              <button type="button" className="outline-button" onClick={onClose}>Close</button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
