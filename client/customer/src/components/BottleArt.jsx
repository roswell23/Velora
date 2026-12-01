const familyTone = {
  Woody: "sand",
  Floral: "rose",
  Oriental: "amber",
  Citrus: "cream",
  Male: "amber",
  Female: "rose",
};

const unapprovedLegacyImageIds = [
  "photo-1592945403244-b3fbafd7f539",
  "photo-1547887537-6158d64c35b3",
  "photo-1587017539504-67cfbddac569",
  "photo-1541643600914-78b084683702",
];

// Curated fallback olfactory profiles keyed by SKU when backend Product rows
// do not yet store dedicated top/heart/base note columns.
const CURATED_NOTES_BY_SKU = {
  "VEL-WOOD-001": {
    top: "Calabrian Bergamot, Pepper",
    heart: "Sichuan Pepper, Lavender, Elemi",
    base: "Ambroxan, Cedarwood, Labdanum",
  },
  "VEL-WOOD-002": {
    top: "Grapefruit, Lemon, Mint",
    heart: "Ginger, Nutmeg, Jasmine",
    base: "Incense, Vetiver, Sandalwood",
  },
  "VEL-WOOD-003": {
    top: "Mint, Green Apple, Lemon",
    heart: "Tonka Bean, Ambroxan, Geranium",
    base: "Madagascar Vanilla, Vetiver, Oakmoss",
  },
  "VEL-WOOD-004": {
    top: "Marine Accord, Bergamot, Neroli",
    heart: "Rosemary, Persimmon, Jasmine",
    base: "Cedarwood, Patchouli, White Musk",
  },
  "VEL-FLOR-001": {
    top: "Blood Mandarin, Grapefruit, Mint",
    heart: "Cinnamon, Rose, Warm Spices",
    base: "Amber, Leather, Patchouli",
  },
  "VEL-FLOR-002": {
    top: "Crisp Apple, Plum, Bergamot",
    heart: "Cinnamon, Mahogany, Carnation",
    base: "Sandalwood, Vanilla, Vetiver",
  },
  "VEL-FLOR-003": {
    top: "Bergamot, Pink Pepper, Clary Sage",
    heart: "Haitian Vetiver, Leather",
    base: "Ambroxan, Akigalawood, Cacao",
  },
  "VEL-FLOR-004": {
    top: "Aldehydes, Ylang-Ylang, Neroli",
    heart: "May Rose, Grasse Jasmine, Iris",
    base: "Sandalwood, Vetiver, Vanilla",
  },
  "VEL-ORIE-001": {
    top: "Pear, Melon, Bergamot",
    heart: "Jasmine, Lily of the Valley, Rose",
    base: "White Musk, Vanilla, Cedar",
  },
  "VEL-ORIE-002": {
    top: "Mandarin, Lavender, Blackcurrant",
    heart: "Orange Blossom, Jasmine Sambac",
    base: "Madagascar Vanilla, Cedar, Musk",
  },
  "VEL-ORIE-003": {
    top: "Blackcurrant, Pear",
    heart: "Iris Pallida, Jasmine, Orange Blossom",
    base: "Praline, Vanilla, Patchouli",
  },
  "VEL-ORIE-004": {
    top: "Almond, Roasted Coffee",
    heart: "Tuberose, Jasmine Sambac",
    base: "Tonka Bean, Cacao, Sandalwood",
  },
  "VEL-FEM-005": {
    top: "Yuzu, Pomegranate, Iced Accord",
    heart: "Peony, Magnolia, Lotus Flower",
    base: "Mahogany, Musk, Plant Amber",
  },
};

function getProductNotes(product) {
  if (product.notes && (product.notes.top || product.notes.heart || product.notes.base)) {
    return product.notes;
  }
  if (product.sku && CURATED_NOTES_BY_SKU[product.sku]) {
    return CURATED_NOTES_BY_SKU[product.sku];
  }
  const familyName = product.category?.name || "Fragrance";
  if (familyName === "Male") {
    return {
      top: "Bergamot, Aromatic Herbs",
      heart: "Cedarleaf, Spiced Woods",
      base: "Vetiver, Warm Amber",
    };
  }
  if (familyName === "Female") {
    return {
      top: "Mandarin, Soft Pear",
      heart: "White Jasmine, Peony",
      base: "Sandalwood, Cashmere Musk",
    };
  }
  return {
    top: "Bergamot, Pink Pepper",
    heart: "Iris, Velvet Woods",
    base: "Ambergris, Soft Musk",
  };
}

function getProductImage(product) {
  const imageUrl = product.imageUrl || "";
  if (unapprovedLegacyImageIds.some((imageId) => imageUrl.includes(imageId))) return null;
  return imageUrl || null;
}

export function mapProduct(product, index = 0) {
  const family = product.category?.name || "Fragrance";
  return {
    id: product.id,
    sku: product.sku || "",
    name: product.name,
    brand: product.brand || "VÉLORA Atelier",
    description: product.description || "",
    family,
    categoryId: product.category?.id ?? product.categoryId ?? null,
    volume: product.size || "100ml",
    size: `${product.size || "100ml"} · Eau de parfum`,
    price: product.unitPrice,
    stock: product.stock,
    soldQuantity: product.soldQuantity || 0,
    reorderLevel: product.reorderLevel,
    image: getProductImage(product),
    imageUrl: getProductImage(product),
    imageAlt: product.imageAlt || `${product.name} by ${product.brand || "VÉLORA"} perfume bottle`,
    notes: getProductNotes(product),
    label: ["SIGNATURE", "ATELIER EDIT", "NEW ARRIVAL"][index] || "",
    tone: familyTone[family] || "sand",
  };
}

export function ProductImagePlaceholder({ name, brand, tone = "sand" }) {
  return (
    <div
      className={`product-image-placeholder ${tone}`}
      role="img"
      aria-label={`${name}${brand ? ` by ${brand}` : ""} studio bottle render`}
    >
      <BottleArt name={name} tone={tone} />
    </div>
  );
}

export function getStockStatus(stock, reorderLevel = 5) {
  if (stock === 0) {
    return {
      code: "OUT_OF_STOCK",
      label: "Out of stock",
      detailLabel: "Currently out of stock",
      className: "stock-note-out",
    };
  }
  if (stock <= reorderLevel) {
    return {
      code: "LOW_STOCK",
      label: `Low stock · ${stock} left`,
      detailLabel: `Low stock · Only ${stock} ${stock === 1 ? "bottle" : "bottles"} remaining`,
      className: "stock-note-low",
    };
  }
  return {
    code: "IN_STOCK",
    label: "In stock",
    detailLabel: `In stock · ${stock} available`,
    className: "",
  };
}

export default function BottleArt({ name, tone = "sand", large = false }) {
  return (
    <div
      className={`bottle-art ${tone} ${large ? "bottle-large" : ""}`}
      role="img"
      aria-label={`${name} Vélora perfume bottle illustration`}
    >
      <div className="bottle-light" />
      <div className="bottle-shadow" />
      <div className="bottle-cap" />
      <div className="bottle-neck" />
      <div className="bottle-vessel">
        <div className="bottle-label">
          <span>VÉLORA</span>
          <i />
          <small>{name.toUpperCase()}</small>
        </div>
      </div>
      <span className="bottle-caption">EAU DE PARFUM · PARIS</span>
    </div>
  );
}
