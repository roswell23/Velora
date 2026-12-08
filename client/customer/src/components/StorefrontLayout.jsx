import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth.jsx";
import { useBag } from "../hooks/useBag.jsx";
import BottleArt from "./BottleArt.jsx";
import { formatCents, formatPrice } from "../utils/formatMoney.js";

const CUSTOMER_CARE_TOPICS = {
  shipping: {
    title: "Shipping & Delivery",
    body: "Orders are carefully packed in protective atelier wrapping and dispatched within 1–2 business days. Cash on Delivery (COD) is available nationwide.",
  },
  returns: {
    title: "Returns & Exchanges",
    body: "Unopened fragrances in original sealed packaging may be returned or exchanged within 14 days of delivery. Contact our concierge with your order number.",
  },
  authenticity: {
    title: "Authenticity Guarantee",
    body: "Every bottle in the VÉLORA catalog is sourced directly from authorized distributors and inspected by our inventory team before fulfillment.",
  },
  faq: {
    title: "Frequently Asked Questions",
    body: "All orders are settled via Cash on Delivery upon arrival. You can track pending and fulfilled orders from your account or contact our team for scent guidance.",
  },
};

export default function StorefrontLayout({
  children,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search",
}) {
  const { user, loading: authLoading, logout } = useAuth();
  const { bag, bagOpen, setBagOpen, bagTriggerRef, bagCount, bagTotalCents, changeQuantity } =
    useBag();
  const bagCloseRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [careTopic, setCareTopic] = useState(null);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterError, setNewsletterError] = useState("");
  const [newsletterStatus, setNewsletterStatus] = useState("");
  const navigate = useNavigate();
  const location = useLocation();

  const controlledSearch = searchValue !== undefined;
  const activeSearch = controlledSearch ? searchValue : localSearch;
  const isProductsActive =
    location.pathname.startsWith("/catalog") || location.pathname.startsWith("/product/");

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!bagOpen) return undefined;

    const triggerEl = bagTriggerRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    bagCloseRef.current?.focus();

    function handleDialogKeys(event) {
      if (event.key === "Escape") {
        setBagOpen(false);
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = document.querySelectorAll(
        ".bag-drawer a[href], .bag-drawer button:not(:disabled), .bag-drawer [tabindex]:not([tabindex='-1'])"
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleDialogKeys);
    function handleNewsletterSubmit(event) {
    event.preventDefault();
    const trimmed = newsletterEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setNewsletterStatus("");
      setNewsletterError("Please enter a valid email address.");
      return;
    }
    setNewsletterError("");
    setNewsletterStatus(`Thank you — atelier notes will be sent to ${trimmed}.`);
    setNewsletterEmail("");
  }

  return () => {
      document.removeEventListener("keydown", handleDialogKeys);
      document.body.style.overflow = previousOverflow;
      triggerEl?.focus();
    };
  }, [bagOpen, bagTriggerRef, setBagOpen]);

  function handleSearchInput(event) {
    const nextValue = event.target.value;
    if (controlledSearch && onSearchChange) {
      onSearchChange(nextValue);
    } else {
      setLocalSearch(nextValue);
    }
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    const term = activeSearch.trim();
    if (location.pathname === "/catalog") {
      setMenuOpen(false);
      return;
    }
    navigate(term ? `/catalog?search=${encodeURIComponent(term)}` : "/catalog");
    setMenuOpen(false);
  }

  function handleNewsletterSubmit(event) {
    event.preventDefault();
    const trimmed = newsletterEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setNewsletterStatus("");
      setNewsletterError("Please enter a valid email address.");
      return;
    }
    setNewsletterError("");
    setNewsletterStatus(`Thank you — atelier notes will be sent to ${trimmed}.`);
    setNewsletterEmail("");
  }

  return (
    <div className="storefront">
      <Link className="announcement-bar" to="/catalog">
        <Sparkles size={13} strokeWidth={1.5} aria-hidden="true" />
        <span>Explore the full Vélora fragrance catalog</span>
        <ArrowRight size={13} strokeWidth={1.5} aria-hidden="true" />
      </Link>

      <header className="store-header">
        <button
          type="button"
          className="icon-button mobile-menu-button"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          aria-controls="store-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <Link className="wordmark" to="/" aria-label="Vélora home">
          VÉLORA<span>®</span>
        </Link>
        <nav
          id="store-navigation"
          className={`store-nav ${menuOpen ? "is-open" : ""}`}
          aria-label="Main navigation"
        >
          <NavLink
            to="/catalog"
            className={isProductsActive ? "is-current" : ""}
            onClick={() => setMenuOpen(false)}
          >
            Fragrances
          </NavLink>
          <Link to="/#story" onClick={() => setMenuOpen(false)}>
            Our story
          </Link>
          <Link to="/#ritual" onClick={() => setMenuOpen(false)}>
            The Vélora ritual
          </Link>
          <form className="mobile-nav-search" role="search" onSubmit={handleSearchSubmit}>
            <Search size={16} aria-hidden="true" />
            <input
              aria-label="Search fragrances"
              value={activeSearch}
              onChange={handleSearchInput}
              placeholder="Search fragrances"
            />
            <button type="submit" aria-label="Submit fragrance search">
              <ArrowRight size={16} />
            </button>
          </form>
          {!authLoading &&
            (user ? (
              <>
                <Link className="mobile-nav-account" to="/profile" onClick={() => setMenuOpen(false)}>
                  My profile
                </Link>
                <Link className="mobile-nav-account" to="/orders" onClick={() => setMenuOpen(false)}>
                  My orders
                </Link>
                <button
                  type="button"
                  className="mobile-nav-account"
                  onClick={() => {
                    logout();
                    setMenuOpen(false);
                  }}
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link className="mobile-nav-account" to="/login" onClick={() => setMenuOpen(false)}>
                Sign in
              </Link>
            ))}
        </nav>
        <div className="header-actions">
          <form className="header-search" role="search" onSubmit={handleSearchSubmit}>
            <Search size={16} aria-hidden="true" />
            <input
              aria-label="Search fragrances"
              value={activeSearch}
              onChange={handleSearchInput}
              placeholder={searchPlaceholder}
            />
          </form>
          {!authLoading &&
            (user ? (
              <div className="account-actions">
                <Link className="account-greeting" title={user.email} to="/profile" aria-label="Open your profile">
                  <User size={15} strokeWidth={1.5} />
                  <span className="account-name">
                    {(user.name || user.email || "Account").split(" ")[0]}
                  </span>
                </Link>
                <Link className="auth-header-action" to="/orders">My orders</Link>
                <button type="button" className="auth-header-action" onClick={logout}>
                  Sign out
                </button>
              </div>
            ) : (
              <Link className="auth-header-action" to="/login" aria-label="Sign in">
                <User size={15} strokeWidth={1.5} />
                <span>Sign in</span>
              </Link>
            ))}
          <button
            type="button"
            className="bag-trigger"
            ref={bagTriggerRef}
            onClick={() => setBagOpen(true)}
            aria-label={`Open shopping bag, ${bagCount} items`}
          >
            <ShoppingBag size={18} strokeWidth={1.5} />
            <span className="bag-label">Bag</span>
            <span className="bag-count">{bagCount}</span>
          </button>
        </div>
      </header>

      {children}

      <footer className="store-footer">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link className="wordmark footer-mark" to="/">
              VÉLORA<span>®</span>
            </Link>
            <p className="footer-positioning">
              An atelier-inspired fragrance boutique curating authenticated luxury houses alongside
              considered, small-batch compositions.
            </p>
          </div>

          <nav className="footer-col" aria-label="Footer navigation">
            <h2 className="footer-heading">Navigation</h2>
            <ul className="footer-links">
              <li>
                <Link to="/catalog">Fragrances</Link>
              </li>
              <li>
                <Link to="/#story">Our story</Link>
              </li>
              <li>
                <Link to="/#ritual">The Vélora ritual</Link>
              </li>
            </ul>
          </nav>

          <div className="footer-col">
            <h2 className="footer-heading">Customer Care</h2>
            <ul className="footer-links">
              <li>
                <button
                  type="button"
                  className="footer-link-btn"
                  onClick={() => setCareTopic(CUSTOMER_CARE_TOPICS.shipping)}
                >
                  Shipping &amp; Delivery
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-link-btn"
                  onClick={() => setCareTopic(CUSTOMER_CARE_TOPICS.returns)}
                >
                  Returns &amp; Exchanges
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-link-btn"
                  onClick={() => setCareTopic(CUSTOMER_CARE_TOPICS.authenticity)}
                >
                  Authenticity Guarantee
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-link-btn"
                  onClick={() => setCareTopic(CUSTOMER_CARE_TOPICS.faq)}
                >
                  FAQ
                </button>
              </li>
            </ul>
          </div>

          <div className="footer-col footer-newsletter">
            <h2 className="footer-heading">Receive notes from the atelier</h2>
            <p className="footer-newsletter-copy">
              Quiet dispatches on seasonal edits and newly bottled arrivals.
            </p>
            <form className="footer-newsletter-form" onSubmit={handleNewsletterSubmit} noValidate>
              <label htmlFor="footer-newsletter-email" className="sr-only">
                Email address for atelier notes
              </label>
              <input
                id="footer-newsletter-email"
                type="email"
                value={newsletterEmail}
                onChange={(event) => {
                  setNewsletterEmail(event.target.value);
                  if (newsletterError) setNewsletterError("");
                }}
                placeholder="you@example.com"
                aria-invalid={Boolean(newsletterError)}
              />
              <button type="submit" aria-label="Subscribe to atelier notes">
                <span>Join</span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </form>
            {newsletterError && (
              <p className="footer-newsletter-error" role="alert">
                {newsletterError}
              </p>
            )}
            {newsletterStatus && (
              <p className="footer-newsletter-status" role="status">
                {newsletterStatus}
              </p>
            )}
          </div>
        </div>

        <div className="footer-bottom">
          <small>© 2026 VÉLORA. A study in scent.</small>
          <small>Authenticated Fragrances · Cash on Delivery</small>
        </div>
      </footer>

      {careTopic && (
        <div
          className="care-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCareTopic(null);
          }}
        >
          <div
            className="care-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="care-modal-title"
          >
            <div className="care-modal-head">
              <div>
                <p className="eyebrow">CLIENT CONCIERGE</p>
                <h2 id="care-modal-title">{careTopic.title}</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setCareTopic(null)}
                aria-label="Close customer care details"
              >
                <X size={18} />
              </button>
            </div>
            <p className="care-modal-body">{careTopic.body}</p>
          </div>
        </div>
      )}

      {bagOpen && (
        <div
          className="drawer-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setBagOpen(false);
          }}
        >
          <aside
            className="bag-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bag-dialog-title"
            tabIndex={-1}
          >
            <div className="drawer-heading">
              <div>
                <p className="eyebrow">YOUR SELECTION</p>
                <h2>
                  <span id="bag-dialog-title">The fragrance bag</span> <span>({bagCount})</span>
                </h2>
              </div>
              <button
                type="button"
                className="icon-button"
                ref={bagCloseRef}
                onClick={() => setBagOpen(false)}
                aria-label="Close bag"
              >
                <X size={20} />
              </button>
            </div>
            {bag.length ? (
              <>
                <div className="drawer-items">
                  {bag.map((item) => (
                    <div className="drawer-item" key={item.id}>
                      <BottleArt name={item.name} tone={item.tone} />
                      <div className="drawer-item-copy">
                        <span>
                          {item.family} · {item.size.split(" · ")[0]}
                        </span>
                        <h3>
                          <Link to={`/product/${item.id}`} onClick={() => setBagOpen(false)}>
                            {item.name}
                          </Link>
                        </h3>
                        <strong>{formatPrice(item.price)}</strong>
                        <div className="quantity-control">
                          <button
                            type="button"
                            onClick={() => changeQuantity(item.id, -1)}
                            aria-label={`Remove one ${item.name}`}
                          >
                            <Minus size={13} />
                          </button>
                          <span>{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => changeQuantity(item.id, 1)}
                            aria-label={`Add one ${item.name}`}
                            disabled={item.quantity >= item.stock}
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="drawer-summary">
                  <div>
                    <span>Subtotal</span>
                    <strong>{formatCents(bagTotalCents)}</strong>
                  </div>
                  <p>
                    <Check size={14} /> Cash on Delivery available at checkout
                  </p>
                  <Link
                    className="button button-dark drawer-continue"
                    to={user ? "/checkout" : "/login"}
                    state={user ? undefined : { from: "/checkout" }}
                    onClick={() => setBagOpen(false)}
                  >
                    {user ? "Proceed to checkout" : "Sign in to checkout"}
                    <ArrowRight size={15} />
                  </Link>
                </div>
              </>
            ) : (
              <div className="empty-bag">
                <ShoppingBag size={26} strokeWidth={1.2} />
                <h3>A little room for something lovely.</h3>
                <p>Your bag is waiting for its first fragrance.</p>
                <Link className="text-link" to="/catalog" onClick={() => setBagOpen(false)}>
                  Explore fragrances <ArrowRight size={15} />
                </Link>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
