import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  ChartNoAxesCombined,
  Check,
  CreditCard,
  Package,
  RefreshCw,
  Settings2,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth.jsx";
import { api } from "../../services/apiClient.js";

const RANGE_DATA = {
  "7d": {
    points: [52, 68, 61, 79, 74, 88, 92],
    axis: ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"],
  },
  "30d": {
    points: [
      42, 58, 46, 74, 62, 88, 54, 68, 51, 80, 61, 92, 55, 71, 48, 65, 84, 57, 75, 96, 62, 78, 53,
      69,
    ],
    axis: ["01 NOV", "08 NOV", "15 NOV", "22 NOV", "30 NOV"],
  },
  "90d": {
    points: [36, 48, 55, 62, 58, 70, 66, 78, 74, 86, 82, 94],
    axis: ["SEP", "OCT", "NOV", "TODAY"],
  },
};

const WORKSPACES = [
  {
    key: "sales",
    title: "Sales",
    description: "Customer records & online/in-store orders",
    to: "/sales",
    icon: ChartNoAxesCombined,
    roles: ["SALES", "ADMIN"],
  },
  {
    key: "inventory",
    title: "Inventory",
    description: "Live stock levels, SKUs & reorder watch",
    to: "/inventory",
    icon: Boxes,
    roles: ["INVENTORY", "ADMIN"],
  },
  {
    key: "finance",
    title: "Finance",
    description: "Payment reconciliation & procurement cost",
    to: "/finance",
    icon: CreditCard,
    roles: ["FINANCE", "ADMIN"],
  },
  {
    key: "admin",
    title: "Administration",
    description: "Staff accounts, roles & access status",
    to: "/admin",
    icon: Settings2,
    roles: ["ADMIN"],
  },
];

function buildChartGeometry(points, width = 460, height = 116) {
  const padX = 8;
  const padTop = 10;
  const padBottom = 10;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const coords = points.map((val, index) => {
    const x = points.length > 1 ? padX + (index / (points.length - 1)) * plotW : padX + plotW / 2;
    const y = padTop + ((100 - val) / 100) * plotH;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? "M" : "L"}${pt.x},${pt.y}`)
    .join(" ");
  const areaPath = coords.length
    ? `${linePath} L${coords[coords.length - 1].x},${height - padBottom} L${coords[0].x},${height - padBottom} Z`
    : "";

  return { coords, linePath, areaPath };
}

export default function DashboardOverview() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [range, setRange] = useState("30d");
  const [products, setProducts] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const requests = [api.get("/products?limit=100")];
      if (user?.role === "ADMIN") {
        requests.push(api.get("/users?limit=100"));
      }
      const [productsRes, usersRes] = await Promise.all(requests);
      if (Array.isArray(productsRes?.data)) setProducts(productsRes.data);
      if (Array.isArray(usersRes?.data)) setStaffList(usersRes.data);
    } catch (err) {
      setError(err.message || "Could not load dashboard summary.");
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const lowStockCount = useMemo(
    () => products.filter((item) => item.stock <= item.reorderLevel).length,
    [products]
  );
  const outOfStockCount = useMemo(
    () => products.filter((item) => item.stock === 0).length,
    [products]
  );
  const totalUnits = useMemo(
    () => products.reduce((sum, item) => sum + (item.stock || 0), 0),
    [products]
  );
  const activeStaffCount = useMemo(
    () => staffList.filter((member) => member.isActive).length,
    [staffList]
  );

  const progressRatio = products.length
    ? Math.round(((products.length - lowStockCount) / products.length) * 100)
    : 100;
  const activeChart = RANGE_DATA[range] || RANGE_DATA["30d"];
  const chartGeom = useMemo(() => buildChartGeometry(activeChart.points), [activeChart]);
  const visibleWorkspaces = WORKSPACES.filter((ws) => ws.roles.includes(user?.role));

  const canManageInventory = ["INVENTORY", "ADMIN"].includes(user?.role);
  const inventoryPath = canManageInventory ? "/inventory" : "/catalog";
  const lowStockPath = canManageInventory ? "/inventory?filter=low-stock" : "/catalog";

  const metrics = [
    {
      label: "Active fragrances",
      value: loading && products.length === 0 ? "…" : String(products.length),
      change: "In the shared catalog",
      icon: Package,
      to: inventoryPath,
      isWarning: false,
    },
    {
      label: "Low stock alerts",
      value: loading && products.length === 0 ? "…" : String(lowStockCount),
      change: `${outOfStockCount} out of stock`,
      icon: AlertTriangle,
      to: lowStockPath,
      isWarning: lowStockCount > 0,
    },
    {
      label: "Units on hand",
      value: loading && products.length === 0 ? "…" : String(totalUnits),
      change: "Across warehouse SKUs",
      icon: Boxes,
      to: inventoryPath,
      isWarning: false,
    },
    user?.role === "ADMIN"
      ? {
          label: "Staff accounts",
          value: loading && staffList.length === 0 ? "…" : String(staffList.length),
          change: `${activeStaffCount} active members`,
          icon: UsersRound,
          to: "/admin",
          isWarning: false,
        }
      : {
          label: "Catalog health",
          value: `${progressRatio}%`,
          change: "Above reorder threshold",
          icon: Sparkles,
          to: "/catalog",
          isWarning: false,
        },
  ];

  const primaryActionPath =
    lowStockCount > 0
      ? lowStockPath
      : user?.role === "ADMIN"
        ? "/admin"
        : user?.role === "INVENTORY"
          ? "/inventory"
          : user?.role === "FINANCE"
            ? "/finance"
            : "/sales";

  const primaryActionLabel =
    lowStockCount > 0
      ? `Review Low Stock (${lowStockCount})`
      : user?.role === "ADMIN"
        ? "Manage team access"
        : "Browse catalog";

  function getWorkspaceBadge(key) {
    if (key === "inventory") {
      return {
        text: lowStockCount > 0 ? `${lowStockCount} alerts` : "All healthy",
        tone: lowStockCount > 0 ? "is-warning" : "is-sage",
      };
    }
    if (key === "admin") {
      return {
        text: `${activeStaffCount} active`,
        tone: "is-neutral",
      };
    }
    if (key === "sales") {
      return {
        text: `${products.length} SKUs`,
        tone: "is-neutral",
      };
    }
    if (key === "finance") {
      return {
        text: "COD & ledger",
        tone: "is-neutral",
      };
    }
    return null;
  }

  return (
    <div className="dashboard-page">
      <div className="dashboard-heading">
        <div>
          <p className="dashboard-eyebrow">OPERATIONS DASHBOARD</p>
          <h1>Maison Vélora, at a glance.</h1>
          <p>
            Welcome back, {user?.name?.split(" ")[0] || "Team"}. Monitor catalog health and
            prioritize department actions.
          </p>
        </div>
        <div className="heading-actions">
          <span className="live-status-text">
            <i aria-hidden="true" /> LIVE OVERVIEW
          </span>
          <button
            className="outline-button"
            type="button"
            onClick={loadSummary}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? "spin-icon" : ""} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            className="primary-button"
            type="button"
            onClick={() => navigate(primaryActionPath)}
          >
            <span>{primaryActionLabel}</span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {error && (
        <div className="inline-notice is-error" role="alert">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} aria-label="Dismiss error">
            ×
          </button>
        </div>
      )}

      <div className="metric-grid">
        {metrics.map((metric, index) => {
          const Icon = metric.icon;
          return (
            <button
              type="button"
              className={`metric-card is-interactive ${metric.isWarning ? "is-warning" : ""}`}
              key={metric.label}
              style={{ "--card-index": index }}
              onClick={() => navigate(metric.to)}
            >
              <div className="metric-top">
                <span>{metric.label}</span>
                <span className="metric-icon">
                  <Icon size={16} strokeWidth={1.7} />
                </span>
              </div>
              <strong>{metric.value}</strong>
              <p>{metric.change}</p>
            </button>
          );
        })}
      </div>

      <div className="dashboard-grid">
        <section className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <p className="panel-kicker">ACTIVITY SNAPSHOT</p>
              <h2>Momentum, over time</h2>
              <p className="panel-subtitle">Catalog &amp; team overview ({products.length} active SKUs)</p>
            </div>
            <select
              className="select-control"
              aria-label="Select chart timeframe"
              value={range}
              onChange={(event) => setRange(event.target.value)}
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
            </select>
          </div>
          <div className="chart-area chart-svg-wrap" aria-label="Activity snapshot preview chart">
            <svg
              viewBox="0 0 460 116"
              preserveAspectRatio="none"
              className="chart-svg"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="veloraAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#667d68" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#667d68" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[18, 46, 74, 102].map((yPos) => (
                <line
                  key={yPos}
                  x1="8"
                  y1={yPos}
                  x2="452"
                  y2={yPos}
                  stroke="#e9e7de"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
              ))}
              {chartGeom.areaPath && <path d={chartGeom.areaPath} fill="url(#veloraAreaFill)" />}
              {chartGeom.linePath && (
                <path
                  d={chartGeom.linePath}
                  fill="none"
                  stroke="#5b735d"
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                />
              )}
              {chartGeom.coords.map((pt, idx) => (
                <circle
                  key={`${range}-${idx}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={idx === chartGeom.coords.length - 1 ? 3.2 : 2}
                  fill={idx === chartGeom.coords.length - 1 ? "#292c27" : "#667d68"}
                />
              ))}
            </svg>
          </div>
          <div className="chart-axis">
            {activeChart.axis.map((tick) => (
              <span key={tick}>{tick}</span>
            ))}
          </div>
          <p className="preview-caption">
            Activity cadence preview · Historical time-series metrics connect with Orders &amp; Payments
          </p>
        </section>

        <section className="panel focus-panel">
          <div className="panel-heading">
            <div>
              <p className="panel-kicker">YOUR FOCUS</p>
              <h2>Good work, in view.</h2>
            </div>
          </div>
          <div className="focus-progress">
            <div className="progress-ring">
              <span>{progressRatio}%</span>
            </div>
            <div>
              <strong>Catalog health</strong>
              <p>
                {products.length - lowStockCount} of {products.length} fragrances above reorder
                threshold.
              </p>
            </div>
          </div>
          <div className="focus-divider" />
          <button
            type="button"
            className="focus-row"
            onClick={() => navigate(lowStockPath)}
          >
            <div className={`focus-row-icon ${lowStockCount > 0 ? "amber" : "sage"}`}>
              <AlertTriangle size={16} />
            </div>
            <div>
              <strong>Review low-stock items</strong>
              <span>
                {lowStockCount > 0
                  ? `${lowStockCount} fragrances need replenishment`
                  : "All inventory levels look healthy"}
              </span>
            </div>
            <ArrowRight size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="focus-row"
            onClick={() =>
              navigate(
                user?.role === "ADMIN"
                  ? "/admin"
                  : user?.role === "INVENTORY"
                    ? "/inventory"
                    : user?.role === "FINANCE"
                      ? "/finance"
                      : "/sales"
              )
            }
          >
            <div className="focus-row-icon sage">
              <Check size={16} />
            </div>
            <div>
              <strong>
                {user?.role === "ADMIN" ? "Manage team access" : "Open department workspace"}
              </strong>
              <span>Sales, inventory, and finance stay in sync.</span>
            </div>
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </section>
      </div>

      <section className="workspace-shortcuts" aria-label="Department workspaces">
        <div className="shortcuts-header">
          <p className="panel-kicker">DEPARTMENT MODULES</p>
        </div>
        <div className="shortcuts-grid">
          {visibleWorkspaces.map((ws) => {
            const Icon = ws.icon;
            const badge = getWorkspaceBadge(ws.key);
            return (
              <button
                key={ws.key}
                type="button"
                className="shortcut-card"
                onClick={() => navigate(ws.to)}
              >
                <span className="shortcut-icon">
                  <Icon size={17} strokeWidth={1.7} />
                </span>
                <div>
                  <div className="shortcut-title-row">
                    <strong>{ws.title}</strong>
                    {badge && (
                      <span className={`shortcut-status-pill ${badge.tone}`}>{badge.text}</span>
                    )}
                  </div>
                  <span className="shortcut-desc">{ws.description}</span>
                </div>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </section>

      <div className="dashboard-bottom">
        <span>VÉLORA · OPERATIONS WORKSPACE</span>
        <span>Shared data, considered clearly.</span>
      </div>
    </div>
  );
}
