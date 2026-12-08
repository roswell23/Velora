import { Link, NavLink } from "react-router-dom";

export default function CustomerAccountNavigation() {
  return (
    <nav className="customer-account-nav" aria-label="Account navigation">
      <Link className="customer-account-nav-brand" to="/" aria-label="Vélora home">
        VÉLORA
      </Link>
      <div className="customer-account-nav-links">
        <NavLink to="/catalog">Boutique</NavLink>
        <NavLink to="/orders">
          Orders
        </NavLink>
        <NavLink to="/profile">Profile</NavLink>
      </div>
    </nav>
  );
}
