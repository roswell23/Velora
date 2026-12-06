# API Spec: Products & Categories (`/api/products`, `/api/categories`)

## 1. `GET /api/categories`

List all fragrance categories. The customer catalog currently uses `Male` and `Female` as its category filters.

- **Role:** Public (Customer & Staff)

### Response `200 OK`

```json
{
  "success": true,
  "data": [
    {
      "id": 4,
      "name": "Male",
      "description": "Perfumes curated for men, from fresh and aromatic to deep and woody."
    },
    {
      "id": 5,
      "name": "Female",
      "description": "Perfumes curated for women, from soft florals to rich, luminous blends."
    }
  ]
}
```

---

## 2. `POST /api/categories`

Create a category.

- **Role:** `INVENTORY`, `ADMIN`

### Request Body (JSON)

```json
{
  "name": "Unisex",
  "description": "Perfumes curated for everyone."
}
```

### Response `201 Created`

```json
{
  "success": true,
  "data": { "id": 6, "name": "Unisex", "description": "..." }
}
```

---

## 3. `GET /api/products`

Search and filter products catalog.

- **Role:** Public (Customer sees only `isActive=true`; Staff can view all with query `includeInactive=true`)
- **Query Parameters:**
  - `search` (string): keyword matching name or brand
  - `categoryId` (int): filter by category ID
  - `minPrice` (number): minimum price filter
  - `maxPrice` (number): maximum price filter
  - `sort` (string): `price_asc`, `price_desc`, `newest` (default), `best_selling` (fulfilled order quantity)
  - `page` (int, default 1), `limit` (int, default 12)

### Response `200 OK`

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "sku": "VEL-WOOD-001",
      "name": "Santal Royale",
      "brand": "VÉLORA Atelier",
      "description": "Australian sandalwood layered with dark cardamom and leather.",
      "imageUrl": null,
      "imageAlt": "Santal Royale perfume bottle",
      "size": "100ml",
      "unitPrice": "185.00",
      "stock": 14,
      "reorderLevel": 5,
      "soldQuantity": 8,
      "stockStatus": "IN_STOCK",
      "category": { "id": 4, "name": "Male" }
    }
  ],
  "meta": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 }
}
```

---

## 4. `GET /api/products/best-sellers`

List up to 4 active products ranked by units included in fulfilled orders. Pending and cancelled orders do not count. The response includes `unitsSold`; an empty array is returned until at least one order is fulfilled.

- **Role:** Public
- **Response `200 OK`:** Standard success envelope containing product records (including category) and `unitsSold`, sorted from highest to lowest.

---

## 5. `GET /api/products/:id`

Fetch single product details.

- **Role:** Public

### Response `200 OK`

```json
{
  "success": true,
  "data": {
    "id": 1,
    "sku": "VEL-WOOD-001",
    "name": "Santal Royale",
    "brand": "VÉLORA Atelier",
    "description": "Australian sandalwood layered with dark cardamom and leather.",
    "imageUrl": null,
    "imageAlt": "Santal Royale perfume bottle",
    "size": "100ml",
    "unitPrice": "185.00",
    "stock": 14,
    "reorderLevel": 5,
    "stockStatus": "IN_STOCK",
    "category": { "id": 4, "name": "Male" }
  }
}
```

---

## 5. `GET /api/products/manage`

List products for inventory management, including inactive products. Supports the same search, category, activity, sort, and pagination filters as `GET /api/products`.

- **Role:** `INVENTORY`, `ADMIN`
- **Query:** `isActive=true|false` may filter activity state; omit it to list both active and inactive products.

### Response `200 OK`

Uses the same product array and pagination envelope as `GET /api/products`.

---

## 6. `POST /api/products`

Create a new product.

- **Role:** `INVENTORY`, `ADMIN`

### Request Body (JSON)

```json
{
  "categoryId": 1,
  "name": "Oud Mystère",
  "brand": "VÉLORA Atelier",
  "description": "Smoky Cambodian oud with Bulgarian damask rose.",
  "imageUrl": "https://images.example.com/oud-mystere.webp",
  "imageAlt": "Oud Mystère perfume bottle",
  "size": "50ml",
  "unitPrice": 240.00,
  "stock": 10,
  "reorderLevel": 4
}
```

### Response `201 Created`

Returns the created active product with `201 Created`. If `sku` is omitted, the API generates a unique category-prefixed SKU such as `VEL-ORIE-005`. `imageUrl` must be a public HTTPS or HTTP image URL (up to 500 characters); `imageAlt` may provide a product-specific accessible description. Stored products may have a null image URL until an approved product photo is available. The customer catalog shows an “Image coming soon” placeholder in that case. Product images are linked by URL; file upload storage is not configured.

- Required: `categoryId`, `name`, `brand`, `description`, `imageUrl`, `size`, and `unitPrice`.
- Optional: `sku` (generated automatically when omitted).
- Optional: `stock` (defaults to `0`) and `reorderLevel` (defaults to `5`).
- Duplicate SKU returns `409 Conflict`.

---

## 7. `PUT /api/products/:id`

Update product details, including the image URL, category, description, size, reorder level, selling price, and active state. Stock is managed through inventory stock-in/adjustment endpoints so each stock change is audited.

- **Role:** `INVENTORY`, `ADMIN`
- **Request:** Any supported fields from the product update schema; all fields are optional.

### Request Body (JSON)

```json
{
  "unitPrice": 195.00
}
```

### Response `200 OK`

Returns the updated product, including its current category and selling price. Existing order item prices and stock movement unit costs are unchanged.

---

## 8. `DELETE /api/products/:id`

Permanently delete a product from the database. Products referenced by order items or stock movements cannot be deleted; the endpoint returns `409 Conflict` so historical records remain valid. Use `PUT /api/products/:id` with `{ "isActive": false }` to hide a product while retaining its history.

- **Role:** `INVENTORY`, `ADMIN`

### Response `200 OK`

Returns the deleted product record.
