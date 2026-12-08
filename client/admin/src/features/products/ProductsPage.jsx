import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Package, Pencil, Plus, RefreshCw, Search } from "lucide-react";
import CreateProductModal from "./CreateProductModal.jsx";
import ProductDetailsModal from "./ProductDetailsModal.jsx";
import { useAuth } from "../../hooks/useAuth.jsx";
import { api } from "../../services/apiClient.js";

function exportProducts(products) {
  const escape = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const rows = [
    ["Product", "Brand", "SKU", "Category", "Size", "Price", "Availability"],
    ...products.map((product) => [
      product.name,
      product.brand,
      product.sku,
      product.category?.name || "",
      product.size,
      product.unitPrice,
      product.isActive ? "Active" : "Inactive",
    ]),
  ];
  const blob = new Blob([rows.map((row) => row.map(escape).join(",")).join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "velora-products.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export default function ProductsPage() {
  const { user } = useAuth();
  const canManageProducts = user?.role === "ADMIN" || user?.role === "INVENTORY";
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get(
        canManageProducts ? "/products/manage?limit=100" : "/products?limit=100"
      );
      setProducts(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      setError(err.message || "Could not load products.");
    } finally {
      setLoading(false);
    }
  }, [canManageProducts]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return products;
    return products.filter((product) =>
      `${product.name} ${product.brand} ${product.sku} ${product.category?.name || ""}`
        .toLowerCase()
        .includes(term)
    );
  }, [products, search]);

  const activeCount = products.filter((product) => product.isActive !== false).length;
  const categoryCount = new Set(products.map((product) => product.category?.id).filter(Boolean)).size;

  return (
    <div className="dashboard-page">
      <div className="dashboard-heading">
        <div>
          <p className="dashboard-eyebrow">SHARED PRODUCT CATALOG</p>
          <h1>Products</h1>
          <p>Manage fragrance details and storefront availability. Stock tracking lives in Inventory.</p>
        </div>
        <div className="heading-actions">
          <span className="preview-badge is-live"><i /> LIVE DATA</span>
          <button className="outline-button" type="button" onClick={loadProducts} disabled={loading}>
            <RefreshCw size={14} className={loading ? "spin-icon" : ""} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button className="outline-button" type="button" onClick={() => exportProducts(filteredProducts)}>
            <Download size={15} aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          {canManageProducts && (
            <button className="primary-button" type="button" onClick={() => setCreateOpen(true)}>
              <Plus size={15} aria-hidden="true" />
              <span>New product</span>
            </button>
          )}
        </div>
      </div>

      {notice && <div className="inline-notice" role="status">{notice}</div>}
      {error && <div className="inline-notice is-error" role="alert">{error}</div>}

      <div className="metric-grid">
        <article className="metric-card">
          <div className="metric-top"><span>Products</span><span className="metric-icon"><Package size={16} /></span></div>
          <strong>{loading && products.length === 0 ? "…" : products.length}</strong>
          <p>In the shared catalog</p>
        </article>
        <article className="metric-card">
          <div className="metric-top"><span>Active</span><span className="metric-icon"><Package size={16} /></span></div>
          <strong>{loading && products.length === 0 ? "…" : activeCount}</strong>
          <p>Visible in the storefront</p>
        </article>
        <article className="metric-card">
          <div className="metric-top"><span>Categories</span><span className="metric-icon"><Package size={16} /></span></div>
          <strong>{loading && products.length === 0 ? "…" : categoryCount}</strong>
          <p>Represented in the catalog</p>
        </article>
      </div>

      <section className="panel work-panel" id="workspace-records">
        <div className="panel-heading work-heading">
          <div>
            <p className="panel-kicker">PRODUCT MANAGEMENT</p>
            <h2>Product catalog</h2>
            <p className="panel-subtitle">Names, brands, categories, sizes, prices, and storefront status.</p>
          </div>
          <div className="work-toolbar">
            <label className="table-search">
              <Search size={14} aria-hidden="true" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search products…"
                aria-label="Search products"
              />
            </label>
          </div>
        </div>

        {filteredProducts.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>PRODUCT</th>
                  <th>BRAND</th>
                  <th>SKU</th>
                  <th>CATEGORY</th>
                  <th>SIZE</th>
                  <th>PRICE</th>
                  <th>AVAILABILITY</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((product) => (
                  <tr key={product.id}>
                    <td className="table-primary">
                      <button
                        type="button"
                        className="product-name-button"
                        onClick={() => setSelectedProduct(product)}
                        aria-label={`${canManageProducts ? "Edit" : "View"} ${product.name}`}
                      >
                        <span className="table-mark"><Package size={14} /></span>
                        {product.name}
                      </button>
                    </td>
                    <td>{product.brand || "—"}</td>
                    <td>{product.sku}</td>
                    <td>{product.category?.name || "—"}</td>
                    <td>{product.size || "—"}</td>
                    <td>${Number(product.unitPrice).toFixed(2)}</td>
                    <td>
                      <span className={`status-pill ${product.isActive === false ? "status-danger" : "status-good"}`}>
                        <i /> {product.isActive === false ? "Inactive" : "Active"}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="table-action-button"
                        onClick={() => setSelectedProduct(product)}
                        aria-label={`${canManageProducts ? "Edit" : "View"} ${product.name}`}
                      >
                        {canManageProducts ? <Pencil size={14} aria-hidden="true" /> : <Search size={14} aria-hidden="true" />}
                        <span>{canManageProducts ? "Edit" : "View"}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="table-empty">
            <div className="empty-icon"><Package size={20} /></div>
            <strong>{loading ? "Loading products…" : "No products found"}</strong>
            <p>{search ? "Try another product name, brand, SKU, or category." : "Products will appear here when added to the catalog."}</p>
          </div>
        )}

        <div className="panel-footer">
          <span>Showing {filteredProducts.length} of {products.length} products</span>
          <button type="button" onClick={loadProducts}>
            <span>Refresh products</span>
            <RefreshCw size={14} aria-hidden="true" />
          </button>
        </div>
      </section>

      <div className="dashboard-bottom">
        <span>VÉLORA · PRODUCT CATALOG</span>
        <span>Catalog details shared with the storefront.</span>
      </div>

      <CreateProductModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(product) => {
          setProducts((current) => [product, ...current]);
          setNotice(`Added ${product.name} to the product catalog.`);
        }}
      />
      <ProductDetailsModal
        product={selectedProduct}
        canEdit={canManageProducts}
        showInventoryFields={false}
        onClose={() => setSelectedProduct(null)}
        onUpdated={(updatedProduct) => {
          setProducts((current) =>
            current.map((product) => (product.id === updatedProduct.id ? updatedProduct : product))
          );
          setNotice(`Updated ${updatedProduct.name}.`);
        }}
      />
    </div>
  );
}
