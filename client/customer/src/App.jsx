import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  LoaderCircle,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import BottleArt, { mapProduct } from "./components/BottleArt.jsx";
import ProductCard from "./components/ProductCard.jsx";
import StorefrontLayout from "./components/StorefrontLayout.jsx";
import { BagProvider, useBag } from "./hooks/useBag.jsx";
import LoginPage from "./features/auth/LoginPage.jsx";
import RegisterPage from "./features/auth/RegisterPage.jsx";
import ForgotPasswordPage from "./features/auth/ForgotPasswordPage.jsx";
import ResetPasswordPage from "./features/auth/ResetPasswordPage.jsx";
import CatalogPage from "./features/catalog/CatalogPage.jsx";
import ProductDetailPage from "./features/catalog/ProductDetailPage.jsx";
import CheckoutPage from "./features/checkout/CheckoutPage.jsx";
import ProfilePage from "./features/profile/ProfilePage.jsx";
import OrdersPage from "./features/orders/OrdersPage.jsx";
import OrderDetailPage from "./features/orders/OrderDetailPage.jsx";
import { api } from "./services/apiClient.js";
import { formatPrice } from "./utils/formatMoney.js";

function selectBalancedEdit(items, limit = 4) {
  if (items.length <= limit) return items;
  const buckets = new Map();
  for (const item of items) {
    const key = item.family || "Fragrance";
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(item);
  }
  const result = [];
  const queues = Array.from(buckets.values());
  let round = 0;
  while (result.length < limit) {
    let addedInRound = false;
    for (const queue of queues) {
      if (queue[round] && result.length < limit) {
        result.push(queue[round]);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }
  return result;
}

function StorefrontPage() {
  const { bag, addToBag, syncBagWithProducts } = useBag();
  const location = useLocation();
  const [fragrances, setFragrances] = useState([]);
  const [bestSellers, setBestSellers] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [catalogReloadKey, setCatalogReloadKey] = useState(0);
  const [family, setFamily] = useState("All fragrances");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("curated");
  const [featuredId, setFeaturedId] = useState(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    if (!location.hash) return;
    const target = document.querySelector(location.hash);
    if (target) {
      target.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
    }
  }, [location.hash, prefersReducedMotion]);

  const visibleFragrances = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = fragrances.filter((item) => {
      const matchesFamily = family === "All fragrances" || item.family === family;
      const notesText = item.notes
        ? `${item.notes.top} ${item.notes.heart} ${item.notes.base}`
        : "";
      const matchesSearch =
        !term ||
        `${item.name} ${item.family} ${item.brand} ${notesText}`.toLowerCase().includes(term);
      return matchesFamily && matchesSearch;
    });
    if (sort === "price-low") return [...filtered].sort((a, b) => Number(a.price) - Number(b.price));
    if (sort === "price-high") return [...filtered].sort((a, b) => Number(b.price) - Number(a.price));
    if (sort === "best-sellers") {
      return [...filtered]
        .filter((item) => item.soldQuantity > 0)
        .sort((a, b) => b.soldQuantity - a.soldQuantity)
        .map((item, index) => ({ ...item, isBestSeller: index < 3 && item.soldQuantity > 0 }));
    }
    return filtered;
  }, [fragrances, family, search, sort]);

  const isFiltered = family !== "All fragrances" || search.trim() !== "" || sort !== "curated";
  const familyFilters = useMemo(
    () => [...new Set(fragrances.map((item) => item.family).filter(Boolean))],
    [fragrances]
  );
  const editFragrances = useMemo(() => selectBalancedEdit(fragrances, 4), [fragrances]);
  const featuredFragrance =
    fragrances.find((item) => item.id === featuredId) || editFragrances[0] || fragrances[0] || null;
  const featuredIndex = featuredFragrance
    ? fragrances.findIndex((item) => item.id === featuredFragrance.id)
    : -1;
  const featuredBagQty = featuredFragrance
    ? bag.find((item) => item.id === featuredFragrance.id)?.quantity || 0
    : 0;
  const featuredAtLimit =
    featuredFragrance && featuredFragrance.stock > 0 && featuredBagQty >= featuredFragrance.stock;

  const collectionPreview = useMemo(() => {
    if (isFiltered) return visibleFragrances.slice(0, 3);
    const usedIds = new Set([
      ...editFragrances.map((item) => item.id),
      ...bestSellers.map((item) => item.id),
    ]);
    const distinct = visibleFragrances.filter((item) => !usedIds.has(item.id));
    if (distinct.length >= 3) return distinct.slice(0, 3);
    const remainder = visibleFragrances.filter((item) => usedIds.has(item.id));
    return [...distinct, ...remainder].slice(0, 3);
  }, [isFiltered, visibleFragrances, editFragrances, bestSellers]);

  useEffect(() => {
    let ignore = false;
    setCatalogLoading(true);
    setCatalogError("");

    api
      .get("/products?limit=100&sort=newest")
      .then((response) => {
        if (ignore) return;
        const products = response.data.map(mapProduct);
        const balanced = selectBalancedEdit(products, 4);
        setFragrances(products);
        setFeaturedId((current) => current ?? balanced[0]?.id ?? products[0]?.id ?? null);
        syncBagWithProducts(products);
      })
      .catch((error) => {
        if (!ignore) setCatalogError(error.message || "Could not load the fragrance collection.");
      })
      .finally(() => {
        if (!ignore) setCatalogLoading(false);
      });

    const handleFocusRefresh = () => {
      if (document.visibilityState === "visible") {
        setCatalogReloadKey((k) => k + 1);
      }
    };
    window.addEventListener("focus", handleFocusRefresh);
    document.addEventListener("visibilitychange", handleFocusRefresh);

    return () => {
      ignore = true;
      window.removeEventListener("focus", handleFocusRefresh);
      document.removeEventListener("visibilitychange", handleFocusRefresh);
    };
  }, [catalogReloadKey, syncBagWithProducts]);

  useEffect(() => {
    let ignore = false;
    api
      .get("/products/best-sellers")
      .then((response) => {
        if (!ignore) setBestSellers(response.data.slice(0, 3).map(mapProduct));
      })
      .catch(() => {
        if (!ignore) setBestSellers([]);
      });
    return () => {
      ignore = true;
    };
  }, [catalogReloadKey]);

  function resetCollection() {
    setSearch("");
    setFamily("All fragrances");
    setSort("curated");
  }

  return (
    <>
      {catalogLoading && (
        <div className="opening-loader" role="status" aria-live="polite">
          <LoaderCircle className="opening-loader-icon" size={28} aria-hidden="true" />
          <strong>Opening VÉLORA</strong>
          <span>Waking up the collection…</span>
        </div>
      )}
      <StorefrontLayout searchValue={search} onSearchChange={setSearch}>
      <main id="top">
        <section className="hero-section">
          <div className="hero-copy">
            <p className="eyebrow">
              <span /> THE VÉLORA EDIT
            </p>
            <h1>
              A little
              <br />
              <em>of yourself</em>
              <br />
              in the air.
            </h1>
            <p className="hero-description">
              {featuredFragrance ? (
                <>
                  Meet <strong>{featuredFragrance.name}</strong>, a{" "}
                  {featuredFragrance.family.toLowerCase()} fragrance made for the moments that become
                  memories.
                </>
              ) : catalogLoading ? (
                "Preparing the Vélora collection…"
              ) : (
                "The fragrance collection is temporarily unavailable."
              )}
            </p>
            {featuredFragrance && (
              <div className="hero-product-price">
                <span>
                  {featuredFragrance.family} · {featuredFragrance.volume}
                </span>
                <strong>{formatPrice(featuredFragrance.price)}</strong>
                <small
                  className={
                    featuredFragrance.stock <= featuredFragrance.reorderLevel ? "is-low-stock" : ""
                  }
                >
                  {featuredFragrance.stock === 0
                    ? "Currently unavailable"
                    : featuredFragrance.stock <= featuredFragrance.reorderLevel
                      ? `Only ${featuredFragrance.stock} left`
                      : "In stock"}
                </small>
              </div>
            )}
            <button
              type="button"
              className="button button-dark hero-add-button"
              onClick={() => featuredFragrance && addToBag(featuredFragrance)}
              disabled={!featuredFragrance || featuredFragrance.stock === 0 || featuredAtLimit}
            >
              {!featuredFragrance
                ? catalogLoading
                  ? "Loading collection…"
                  : "Collection unavailable"
                : featuredFragrance.stock === 0
                  ? "Out of stock"
                  : featuredAtLimit
                    ? `Max in bag (${featuredBagQty})`
                    : featuredBagQty > 0
                      ? `Add another · ${featuredBagQty} in bag`
                      : "Add to bag"}
              {featuredFragrance?.stock > 0 && !featuredAtLimit && <ShoppingBag size={15} />}
            </button>
            <Link className="hero-collection-link" to="/catalog">
              Explore the collection <ArrowRight size={14} />
            </Link>
            <div className="hero-footnote">
              <span className="hero-index">
                {featuredFragrance && featuredIndex >= 0
                  ? `${String(featuredIndex + 1).padStart(2, "0")} / ${String(fragrances.length).padStart(2, "0")}`
                  : "00 / 00"}
              </span>
              <span className="hero-line" />
              <span>SCENT, WITH INTENTION</span>
            </div>
          </div>
          <div
            className={`hero-art ${featuredFragrance?.tone || "sand"}`}
            role="img"
            aria-label={
              featuredFragrance
                ? `${featuredFragrance.name}, Vélora eau de parfum`
                : "Vélora perfume collection"
            }
          >
            <div className="hero-art-orbit" />
            <div className="hero-art-wash" />
            {featuredFragrance && (
              <>
                <BottleArt name={featuredFragrance.name} tone={featuredFragrance.tone} large />
                <Link className="hero-art-note" to={`/product/${featuredFragrance.id}`}>
                  <span>AN ATELIER SIGNATURE</span>
                  <strong>{featuredFragrance.name}</strong>
                  <span>{featuredFragrance.family.toUpperCase()} · VIEW NOTES →</span>
                </Link>
              </>
            )}
            <div className="hero-art-caption">
              <span>CRAFTED TO LINGER</span>
            </div>
            {featuredFragrance && (
              <div className="hero-roundel">
                <span>
                  {featuredFragrance.volume.toUpperCase()}
                  <br />
                  VÉLORA
                </span>
              </div>
            )}
          </div>
          {fragrances.length > 0 && (
            <aside className="hero-fragrance-rail" aria-label="Choose a featured fragrance">
              <p className="eyebrow">THE EDIT</p>
              <div className="hero-fragrance-options">
                {editFragrances.map((fragrance, index) => (
                  <button
                    key={fragrance.id}
                    type="button"
                    className={`hero-fragrance-option ${featuredFragrance?.id === fragrance.id ? "is-selected" : ""}`}
                    aria-pressed={featuredFragrance?.id === fragrance.id}
                    onClick={() => setFeaturedId(fragrance.id)}
                  >
                    <span className={`hero-mini-bottle ${fragrance.tone}`} aria-hidden="true">
                      <BottleArt name={fragrance.name} tone={fragrance.tone} />
                    </span>
                    <span className="hero-option-copy">
                      <small>
                        0{index + 1} · {fragrance.family}
                      </small>
                      <strong>{fragrance.name}</strong>
                      <span>{formatPrice(fragrance.price)}</span>
                    </span>
                  </button>
                ))}
              </div>
              <Link className="hero-rail-link" to="/catalog">
                View all scents <ArrowRight size={13} />
              </Link>
            </aside>
          )}
          <a className="scroll-cue" href="#collection" aria-label="Scroll to collection">
            <ArrowDown size={15} />
          </a>
        </section>

        <section className="trust-strip" aria-label="Our standards">
          <span>COMPOSED IN GRASSE</span>
          <i />
          <span>CONSCIOUSLY SOURCED</span>
          <i />
          <span>MADE TO BE REMEMBERED</span>
        </section>

        {bestSellers.length > 0 && (
          <section className="best-sellers-section" aria-labelledby="best-sellers-title">
            <div className="section-heading">
              <div>
                <p className="eyebrow">LOVED THROUGH AND THROUGH</p>
                <h2 id="best-sellers-title">
                  Our <em>best sellers.</em>
                </h2>
              </div>
              <p className="section-aside">The fragrances our customers return to.</p>
            </div>
            <div className="best-sellers-grid" role="list" aria-label="Best-selling fragrances">
              {bestSellers.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  showBadge={false}
                />
              ))}
            </div>
            <p className="best-sellers-note">Ranked by units in fulfilled orders.</p>
          </section>
        )}

        <section
          className="collection-section"
          id="collection"
        >
          <div className="section-heading">
            <div>
              <p className="eyebrow">THE VÉLORA COLLECTION</p>
              <h2>
                Find your <em>almost indescribable.</em>
              </h2>
            </div>
            <div className="collection-heading-actions">
              <p className="section-aside">A study in feeling, bottled.</p>
            </div>
          </div>

          <div className="collection-controls">
            <div className="family-tabs" role="group" aria-label="Filter by fragrance family">
              <button
                type="button"
                className={family === "All fragrances" ? "family-tab active" : "family-tab"}
                aria-pressed={family === "All fragrances"}
                onClick={() => setFamily("All fragrances")}
              >
                All fragrances
              </button>
              <button
                type="button"
                className={sort === "best-sellers" ? "family-tab active" : "family-tab"}
                aria-pressed={sort === "best-sellers"}
                onClick={() => setSort((current) => current === "best-sellers" ? "curated" : "best-sellers")}
              >
                Best sellers
              </button>
              {familyFilters.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={family === item ? "family-tab active" : "family-tab"}
                  aria-pressed={family === item}
                  onClick={() => setFamily(item)}
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="collection-sort-group">
              {search.trim() && (
                <button
                  type="button"
                  className="active-search-pill"
                  onClick={() => setSearch("")}
                  aria-label={`Clear search "${search.trim()}"`}
                >
                  <span>“{search.trim()}”</span>
                  <X size={12} aria-hidden="true" />
                </button>
              )}
              <label className="sort-select-wrap">
                <span className="sr-only">Sort fragrances</span>
                <select
                  className="sort-select"
                  value={sort}
                  onChange={(event) => setSort(event.target.value)}
                >
                  <option value="curated">Curated edit</option>
                  <option value="best-sellers">Best sellers</option>
                  <option value="price-low">Price: low to high</option>
                  <option value="price-high">Price: high to low</option>
                </select>
                <ChevronDown size={14} aria-hidden="true" />
              </label>
            </div>
          </div>

          {catalogLoading ? (
            <div className="catalog-status" role="status">
              Loading the Vélora collection…
            </div>
          ) : catalogError ? (
            <div className="catalog-status catalog-status-error" role="alert">
              <p>{catalogError}</p>
              <button type="button" onClick={() => setCatalogReloadKey((key) => key + 1)}>
                Try again
              </button>
            </div>
          ) : collectionPreview.length ? (
            <>
              <div
                className="collection-product-grid"
                role="list"
                aria-label="Fragrance collection"
              >
                {collectionPreview.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </>
          ) : (
            <div className="empty-search">
              <Search size={20} />
              <p>No fragrances match your current search and filters.</p>
              <button type="button" onClick={resetCollection}>
                Clear filters
              </button>
            </div>
          )}
          <div className="catalog-link-wrap">
            <div className="catalog-summary">
              <span aria-live="polite" aria-atomic="true">
                {visibleFragrances.length > collectionPreview.length
                  ? `Showing first ${collectionPreview.length} of ${visibleFragrances.length} fragrances`
                  : `${visibleFragrances.length} ${visibleFragrances.length === 1 ? "fragrance" : "fragrances"} in this collection`}
                {isFiltered ? ` (of ${fragrances.length})` : ""}
              </span>
              {isFiltered && (
                <button type="button" className="catalog-reset-link" onClick={resetCollection}>
                  Clear filters
                </button>
              )}
            </div>
            <Link className="collection-footer-cta" to="/catalog">
              <span>Browse full fragrance catalog</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="story-section" id="story">
          <div className="story-image">
            <img
              src="https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=1200&q=85"
              alt="Perfumer's materials arranged for a fragrance composition"
              loading="lazy"
            />
            <span className="image-note">NOTES FROM THE ATELIER · Nº 03</span>
          </div>
          <div className="story-copy">
            <p className="eyebrow">A QUIETER KIND OF LUXURY</p>
            <h2>
              Made for the
              <br />
              <em>space between</em>
              <br />
              hello and goodbye.
            </h2>
            <p>
              We believe the most beautiful things do not announce themselves. They unfold. VÉLORA
              curates authenticated luxury houses alongside small-batch compositions made to move
              with you as the day becomes yours.
            </p>
            <a href="#ritual" className="text-link">
              A note from our founders <ArrowRight size={15} />
            </a>
          </div>
        </section>

        <section className="ritual-section" id="ritual">
          <p className="eyebrow">THE VÉLORA RITUAL</p>
          <h2>
            Make room for <em>the feeling.</em>
          </h2>
          <div className="ritual-steps">
            <div>
              <span>01</span>
              <h3>Begin close</h3>
              <p>Two spritzes, where your pulse tells its story.</p>
            </div>
            <div>
              <span>02</span>
              <h3>Let it settle</h3>
              <p>Give each note a moment to find its place.</p>
            </div>
            <div>
              <span>03</span>
              <h3>Make it yours</h3>
              <p>Wear it your way. There is no wrong way.</p>
            </div>
          </div>
        </section>
      </main>
      </StorefrontLayout>
    </>
  );
}

export default function App() {
  return (
    <BagProvider>
      <Routes>
        <Route path="/" element={<StorefrontPage />} />
        <Route path="/catalog" element={<CatalogPage />} />
        <Route path="/product/:id" element={<ProductDetailPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/orders/:id" element={<OrderDetailPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BagProvider>
  );
}
