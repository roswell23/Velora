import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { api } from "../services/apiClient.js";

const EMPTY_FORM = {
  name: "",
  brand: "",
  description: "",
  imageUrl: "",
  size: "100ml",
  unitPrice: "",
  stock: "0",
  reorderLevel: "5",
  categoryId: "",
};

const STOCK_PRODUCT_IMAGES = [
  "https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=800",
  "https://images.unsplash.com/photo-1547887537-6158d64c35b3?w=800",
  "https://images.unsplash.com/photo-1587017539504-67cfbddac569?w=800",
  "https://images.unsplash.com/photo-1541643600914-78b084683702?w=800",
];

export default function CreateProductModal({ open, onClose, onCreated }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [imageFailed, setImageFailed] = useState(false);
  const selectedCategory = categories.find((category) => String(category.id) === form.categoryId);
  const categoryCode = selectedCategory?.name
    ?.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4);
  useEffect(() => {
    if (!open) return;
    setForm(EMPTY_FORM);
    setError("");
    setImageFailed(false);
    setLoadingCategories(true);
    api
      .get("/categories")
      .then((response) => setCategories(Array.isArray(response.data) ? response.data : []))
      .catch((err) => setError(err.message || "Could not load product categories."))
      .finally(() => setLoadingCategories(false));
  }, [open]);

  if (!open) return null;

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
      const response = await api.post("/products", {
        ...form,
        unitPrice: Number(form.unitPrice),
        stock: Number(form.stock),
        reorderLevel: Number(form.reorderLevel),
        categoryId: Number(form.categoryId),
      });
      onCreated(response.data);
      onClose();
    } catch (err) {
      setError(err.message || "Could not add this product.");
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
      <div className="erp-modal erp-modal-wide" role="dialog" aria-modal="true" aria-labelledby="create-product-title">
        <div className="erp-modal-header">
          <div>
            <p className="panel-kicker">SHARED PRODUCT CATALOG</p>
            <h2 id="create-product-title">Add a fragrance</h2>
          </div>
          <button type="button" className="quiet-button" onClick={onClose} aria-label="Close modal" disabled={submitting}>
            <X size={18} />
          </button>
        </div>

        <form className="erp-modal-form create-product-form" onSubmit={handleSubmit}>
          {error && <p className="login-error" role="alert">{error}</p>}
          <div className="erp-modal-row">
            <label>
              <span>Perfume name</span>
              <input name="name" value={form.name} onChange={updateField} maxLength="150" required />
            </label>
            <label>
              <span>Brand</span>
              <input name="brand" value={form.brand} onChange={updateField} maxLength="100" required />
            </label>
          </div>
          <div className="erp-modal-row">
            <label>
              <span>SKU · automatic</span>
              <input value={categoryCode ? `VEL-${categoryCode}-###` : "Choose a category first"} readOnly />
              <small className="stockin-cost-note">A unique sequence is assigned when you save.</small>
            </label>
            <label>
              <span>Category</span>
              <select name="categoryId" value={form.categoryId} onChange={updateField} required disabled={loadingCategories || categories.length === 0}>
                <option value="">{loadingCategories ? "Loading categories…" : "Choose a category"}</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
              {!loadingCategories && categories.length === 0 && <small className="stockin-cost-note">Add a category before creating a product.</small>}
            </label>
          </div>
          <label>
            <span>Choose a stock image</span>
            <div className="stock-image-choices" role="group" aria-label="Stock product images">
              {STOCK_PRODUCT_IMAGES.map((imageUrl, index) => (
                <button
                  className={form.imageUrl === imageUrl ? "stock-image-choice is-selected" : "stock-image-choice"}
                  key={imageUrl}
                  type="button"
                  onClick={() => {
                    setForm((current) => ({ ...current, imageUrl }));
                    setImageFailed(false);
                  }}
                  aria-pressed={form.imageUrl === imageUrl}
                  aria-label={`Choose stock perfume image ${index + 1}`}
                >
                  <img src={imageUrl} alt="" />
                </button>
              ))}
            </div>
          </label>
          <label>
            <span>Product image URL</span>
            <input name="imageUrl" type="url" value={form.imageUrl} onChange={updateField} placeholder="https://…" maxLength="500" required />
            <small className="stockin-cost-note">Paste a public image link. The image will appear in the customer catalog.</small>
          </label>
          <div className={`create-product-image-preview${form.imageUrl && !imageFailed ? " has-image" : ""}`}>
            {form.imageUrl && !imageFailed ? (
              <img src={form.imageUrl} alt="Product preview" onError={() => setImageFailed(true)} />
            ) : (
              <div><span>{imageFailed ? "Image link could not be loaded" : "Image preview"}</span></div>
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
          <div className="erp-modal-row">
            <label>
              <span>Starting stock</span>
              <input name="stock" type="number" min="0" step="1" value={form.stock} onChange={updateField} required />
            </label>
            <label>
              <span>Reorder level</span>
              <input name="reorderLevel" type="number" min="0" step="1" value={form.reorderLevel} onChange={updateField} required />
            </label>
          </div>
          <div className="erp-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={submitting}>Cancel</button>
            <button type="submit" className="primary-button" disabled={submitting || loadingCategories || categories.length === 0}>
              {submitting ? "Adding…" : "Add product to catalog"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
