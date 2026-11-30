/**
 * VÉLORA Demo Seed Script
 * Run: npx prisma db seed
 *
 * Seeds:
 *  - 1 user per staff role (ADMIN, SALES, INVENTORY, FINANCE)
 *  - 1 demo customer account (CUSTOMER role + Customer record)
 *  - 5 walk-in customer records
 *  - 3 fragrance categories
 *  - 12 perfume products (some intentionally low on stock)
 *  - 3 sample orders (1 ONLINE PENDING, 1 INTERNAL FULFILLED paid, 1 INTERNAL FULFILLED unpaid)
 */

import { PrismaClient, Role, OrderSource, OrderStatus, PaymentStatus } from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

const ARGON2_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

async function hashPassword(password) {
  return argon2.hash(password, ARGON2_OPTIONS);
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("The demo seed cannot run in production.");
  }

  const demoPassword = process.env.DEMO_SEED_PASSWORD;
  if (!demoPassword || demoPassword.length < 14) {
    throw new Error("Set DEMO_SEED_PASSWORD to a value of at least 14 characters before seeding.");
  }

  console.log("🌱 Starting VÉLORA seed...");

  // ----------------------------------------------------------------
  // 1. Staff Users
  // ----------------------------------------------------------------
  const adminHash = await hashPassword(demoPassword);
  const salesHash = await hashPassword(demoPassword);
  const inventoryHash = await hashPassword(demoPassword);
  const financeHash = await hashPassword(demoPassword);

  const _admin = await prisma.user.upsert({
    where: { email: "admin@velora.local" },
    update: {},
    create: {
      name: "Arthur Admin",
      email: "admin@velora.local",
      passwordHash: adminHash,
      role: Role.ADMIN,
    },
  });

  const salesUser = await prisma.user.upsert({
    where: { email: "sales@velora.local" },
    update: {},
    create: {
      name: "Sarah Sales",
      email: "sales@velora.local",
      passwordHash: salesHash,
      role: Role.SALES,
    },
  });

  const inventoryUser = await prisma.user.upsert({
    where: { email: "inventory@velora.local" },
    update: {},
    create: {
      name: "Ian Inventory",
      email: "inventory@velora.local",
      passwordHash: inventoryHash,
      role: Role.INVENTORY,
    },
  });

  const financeUser = await prisma.user.upsert({
    where: { email: "finance@velora.local" },
    update: {},
    create: {
      name: "Fiona Finance",
      email: "finance@velora.local",
      passwordHash: financeHash,
      role: Role.FINANCE,
    },
  });

  console.log("✅ Staff users seeded.");

  // ----------------------------------------------------------------
  // 2. Demo Customer Account (ONLINE)
  // ----------------------------------------------------------------
  const customerHash = await hashPassword(demoPassword);

  const customerUser = await prisma.user.upsert({
    where: { email: "customer@velora.local" },
    update: {},
    create: {
      name: "Clara Customer",
      email: "customer@velora.local",
      passwordHash: customerHash,
      role: Role.CUSTOMER,
    },
  });

  const demoCustomer = await prisma.customer.upsert({
    where: { userId: customerUser.id },
    update: {},
    create: {
      userId: customerUser.id,
      name: "Clara Customer",
      phone: "+639171000001",
      email: "customer@velora.local",
      address: "Penthouse A, The Residences, BGC, Taguig City",
    },
  });

  console.log("✅ Demo customer account seeded.");

  // ----------------------------------------------------------------
  // 3. Walk-in Customer Records (no userId)
  // ----------------------------------------------------------------
  const _walkInCustomers = await Promise.all([
    prisma.customer
      .upsert({
        where: { id: 100 },
        update: {},
        create: {
          name: "Miguel Santos",
          phone: "+639181234567",
          email: "miguel.santos@email.com",
          address: "32 Acacia St, Quezon City",
        },
      })
      .catch(() =>
        prisma.customer.create({
          data: {
            name: "Miguel Santos",
            phone: "+639181234567",
            email: "miguel.santos@email.com",
            address: "32 Acacia St, Quezon City",
          },
        })
      ),
    prisma.customer
      .create({
        data: {
          name: "Isabella Reyes",
          phone: "+639192345678",
          email: null,
          address: "Unit 5B, Lakeview Tower, Pasig City",
        },
      })
      .catch(() => null),
    prisma.customer
      .create({
        data: {
          name: "Carlos Mendoza",
          phone: "+639203456789",
          email: "c.mendoza@business.ph",
          address: "88 Emerald Ave, Ortigas Center, Pasig",
        },
      })
      .catch(() => null),
    prisma.customer
      .create({
        data: {
          name: "Sofia Lim",
          phone: "+639214567890",
          email: null,
          address: null,
        },
      })
      .catch(() => null),
    prisma.customer
      .create({
        data: {
          name: "Rafael Dela Cruz",
          phone: "+639225678901",
          email: "rafael.dc@company.com",
          address: "120 Ayala Ave, Makati City",
        },
      })
      .catch(() => null),
  ]);

  console.log("✅ Walk-in customers seeded.");

  // ----------------------------------------------------------------
  // 4. Categories
  // ----------------------------------------------------------------
  const woodyCategory = await prisma.category.upsert({
    where: { name: "Woody" },
    update: {},
    create: {
      name: "Woody",
      description:
        "Warm and grounding fragrances built on sandalwood, cedar, vetiver, and precious oud.",
    },
  });

  const floralCategory = await prisma.category.upsert({
    where: { name: "Floral" },
    update: {},
    create: {
      name: "Floral",
      description: "Romantic and luminous blends of rose, jasmine, peony, and orange blossom.",
    },
  });

  const orientalCategory = await prisma.category.upsert({
    where: { name: "Oriental" },
    update: {},
    create: {
      name: "Oriental",
      description: "Rich and seductive compositions of amber, vanilla, musk, and exotic spices.",
    },
  });

  const maleCategory = await prisma.category.upsert({
    where: { name: "Male" },
    update: {},
    create: {
      name: "Male",
      description: "Perfumes curated for men, from fresh and aromatic to deep and woody.",
    },
  });

  const femaleCategory = await prisma.category.upsert({
    where: { name: "Female" },
    update: {},
    create: {
      name: "Female",
      description: "Perfumes curated for women, from soft florals to rich, luminous blends.",
    },
  });

  console.log("✅ Categories seeded.");

  // ----------------------------------------------------------------
  // 5. Products (13 perfumes, some low on stock)
  // ----------------------------------------------------------------
  const productsData = [
    // Men's perfumes
    {
      categoryId: maleCategory.id,
      sku: "VEL-WOOD-001",
      name: "Dior Sauvage",
      brand: "Dior",
      description: "A bold men's fragrance with a fresh, aromatic character.",
      imageUrl: null,
      imageAlt: "Dior Sauvage perfume bottle",
      size: "100ml",
      unitPrice: "185.00",
      stock: 10,
      reorderLevel: 5,
    },
    {
      categoryId: maleCategory.id,
      sku: "VEL-WOOD-002",
      name: "Bleu de Chanel",
      brand: "Chanel",
      description: "A refined men's fragrance with an aromatic, woody character.",
      imageUrl: null,
      imageAlt: "Bleu de Chanel perfume bottle",
      size: "50ml",
      unitPrice: "240.00",
      stock: 7,
      reorderLevel: 4,
    },
    {
      categoryId: maleCategory.id,
      sku: "VEL-WOOD-003",
      name: "Versace Eros",
      brand: "Versace",
      description: "A confident men's fragrance with a fresh, warm character.",
      imageUrl: null,
      imageAlt: "Versace Eros perfume bottle",
      size: "100ml",
      unitPrice: "165.00",
      stock: 3, // Low stock (reorderLevel = 5)
      reorderLevel: 5,
    },
    {
      categoryId: maleCategory.id,
      sku: "VEL-WOOD-004",
      name: "Acqua di Giò",
      brand: "Giorgio Armani",
      description: "A fresh men's fragrance inspired by the sea and Mediterranean air.",
      imageUrl: null,
      imageAlt: "Acqua di Giò perfume bottle",
      size: "75ml",
      unitPrice: "155.00",
      stock: 15,
      reorderLevel: 5,
    },
    // Men's perfumes
    {
      categoryId: maleCategory.id,
      sku: "VEL-FLOR-001",
      name: "Paco Rabanne 1 Million",
      brand: "Rabanne",
      description: "A distinctive men's fragrance with a warm, spicy character.",
      imageUrl: null,
      imageAlt: "Paco Rabanne 1 Million perfume bottle",
      size: "100ml",
      unitPrice: "195.00",
      stock: 12,
      reorderLevel: 5,
    },
    {
      categoryId: maleCategory.id,
      sku: "VEL-FLOR-002",
      name: "Hugo Boss Bottled",
      brand: "Hugo Boss",
      description: "A modern men's fragrance with a warm, refined character.",
      imageUrl: null,
      imageAlt: "Hugo Boss Bottled perfume bottle",
      size: "50ml",
      unitPrice: "160.00",
      stock: 2, // Low stock (reorderLevel = 5) — Workflow 2 demo product
      reorderLevel: 5,
    },
    {
      categoryId: maleCategory.id,
      sku: "VEL-FLOR-003",
      name: "Montblanc Explorer",
      brand: "Montblanc",
      description: "An adventurous men's fragrance with fresh, woody notes.",
      imageUrl: null,
      imageAlt: "Montblanc Explorer perfume bottle",
      size: "75ml",
      unitPrice: "145.00",
      stock: 20,
      reorderLevel: 5,
    },
    {
      categoryId: femaleCategory.id,
      sku: "VEL-FLOR-004",
      name: "Chanel No. 5",
      brand: "Chanel",
      description: "A timeless women's fragrance with an elegant floral character.",
      imageUrl: null,
      imageAlt: "Chanel No. 5 perfume bottle",
      size: "100ml",
      unitPrice: "175.00",
      stock: 0, // Out of stock — demo for E-Commerce badge
      reorderLevel: 5,
    },
    // Women's perfumes
    {
      categoryId: femaleCategory.id,
      sku: "VEL-ORIE-001",
      name: "Dior J'adore",
      brand: "Dior",
      description: "A luminous women's fragrance with a rich floral character.",
      imageUrl: null,
      imageAlt: "Dior J'adore perfume bottle",
      size: "100ml",
      unitPrice: "210.00",
      stock: 8,
      reorderLevel: 4,
    },
    {
      categoryId: femaleCategory.id,
      sku: "VEL-ORIE-002",
      name: "YSL Libre",
      brand: "Yves Saint Laurent",
      description: "A bold women's fragrance with a fresh floral character.",
      imageUrl: null,
      imageAlt: "YSL Libre perfume bottle",
      size: "50ml",
      unitPrice: "135.00",
      stock: 4, // Low stock (reorderLevel = 4)
      reorderLevel: 4,
    },
    {
      categoryId: femaleCategory.id,
      sku: "VEL-ORIE-003",
      name: "Lancôme La Vie Est Belle",
      brand: "Lancôme",
      description: "A joyful women's fragrance with a sweet, elegant character.",
      imageUrl: null,
      imageAlt: "Lancôme La Vie Est Belle perfume bottle",
      size: "100ml",
      unitPrice: "225.00",
      stock: 6,
      reorderLevel: 4,
    },
    {
      categoryId: femaleCategory.id,
      sku: "VEL-ORIE-004",
      name: "Carolina Herrera Good Girl",
      brand: "Carolina Herrera",
      description: "A striking women's fragrance with a warm, sophisticated character.",
      imageUrl: null,
      imageAlt: "Carolina Herrera Good Girl perfume bottle",
      size: "75ml",
      unitPrice: "150.00",
      stock: 18,
      reorderLevel: 5,
    },
    {
      categoryId: femaleCategory.id,
      sku: "VEL-FEM-005",
      name: "Versace Bright Crystal",
      brand: "Versace",
      description: "A bright women's fragrance with a fresh, delicate floral character.",
      imageUrl: null,
      imageAlt: "Versace Bright Crystal perfume bottle",
      size: "90ml",
      unitPrice: "155.00",
      stock: 14,
      reorderLevel: 5,
    },
  ];

  const products = {};
  for (const p of productsData) {
    const product = await prisma.product.upsert({
      where: { sku: p.sku },
      update: {
        categoryId: p.categoryId,
        name: p.name,
        brand: p.brand,
        description: p.description,
        imageUrl: p.imageUrl,
        imageAlt: p.imageAlt,
      },
      create: p,
    });
    products[p.sku] = product;
  }

  console.log("✅ 13 products seeded.");

  // ----------------------------------------------------------------
  // 6. Sample Orders
  // ----------------------------------------------------------------

  // Order 1: Online PENDING order (Workflow 1 starting state)
  const existingOrder1 = await prisma.order.findUnique({
    where: { orderNumber: "VEL-2026-0001" },
  });

  let _order1;
  if (!existingOrder1) {
    const santalRoyale = products["VEL-WOOD-001"];
    _order1 = await prisma.order.create({
      data: {
        orderNumber: "VEL-2026-0001",
        customerId: demoCustomer.id,
        source: OrderSource.ONLINE,
        status: OrderStatus.PENDING,
        paymentStatus: PaymentStatus.UNPAID,
        deliveryAddress: "Penthouse A, The Residences, BGC, Taguig City",
        total: santalRoyale.unitPrice,
        items: {
          create: [
            {
              productId: santalRoyale.id,
              productName: santalRoyale.name,
              unitPrice: santalRoyale.unitPrice,
              quantity: 1,
              lineTotal: santalRoyale.unitPrice,
            },
          ],
        },
      },
    });
  }

  // Find first walk-in customer who was successfully created
  const firstWalkIn = await prisma.customer.findFirst({
    where: { userId: null },
    orderBy: { id: "asc" },
  });

  // Order 2: Internal FULFILLED + PAID order (historical data for Finance dashboard)
  const existingOrder2 = await prisma.order.findUnique({
    where: { orderNumber: "VEL-2026-0002" },
  });

  if (!existingOrder2 && firstWalkIn) {
    const roseImperiale = products["VEL-FLOR-001"];
    const vanilleNoire = products["VEL-ORIE-004"];

    const orderTotal =
      parseFloat(roseImperiale.unitPrice.toString()) * 1 +
      parseFloat(vanilleNoire.unitPrice.toString()) * 2;

    const order2 = await prisma.order.create({
      data: {
        orderNumber: "VEL-2026-0002",
        customerId: firstWalkIn.id,
        source: OrderSource.INTERNAL,
        createdById: salesUser.id,
        status: OrderStatus.FULFILLED,
        paymentStatus: PaymentStatus.UNPAID,
        deliveryAddress: "32 Acacia St, Quezon City",
        total: orderTotal.toFixed(2),
        fulfilledAt: new Date(),
        fulfilledById: inventoryUser.id,
        items: {
          create: [
            {
              productId: roseImperiale.id,
              productName: roseImperiale.name,
              unitPrice: roseImperiale.unitPrice,
              quantity: 1,
              lineTotal: roseImperiale.unitPrice,
            },
            {
              productId: vanilleNoire.id,
              productName: vanilleNoire.name,
              unitPrice: vanilleNoire.unitPrice,
              quantity: 2,
              lineTotal: (parseFloat(vanilleNoire.unitPrice.toString()) * 2).toFixed(2),
            },
          ],
        },
      },
    });

    // Write SALE stock movements for order 2
    await prisma.stockMovement.createMany({
      data: [
        {
          productId: roseImperiale.id,
          type: "SALE",
          quantity: -1,
          reason: "Order fulfillment: VEL-2026-0002",
          referenceOrderId: order2.id,
          performedById: inventoryUser.id,
        },
        {
          productId: vanilleNoire.id,
          type: "SALE",
          quantity: -2,
          reason: "Order fulfillment: VEL-2026-0002",
          referenceOrderId: order2.id,
          performedById: inventoryUser.id,
        },
      ],
    });

    // Record payment for order 2 (fully paid demo)
    await prisma.payment.create({
      data: {
        orderId: order2.id,
        amount: orderTotal.toFixed(2),
        method: "CASH",
        referenceNo: "REC-SEED-0001",
        recordedById: financeUser.id,
      },
    });

    // Update order 2 paymentStatus to PAID
    await prisma.order.update({
      where: { id: order2.id },
      data: { paymentStatus: PaymentStatus.PAID },
    });
  }

  // Order 3: Internal FULFILLED + UNPAID order for Finance reconciliation demo
  const existingOrder3 = await prisma.order.findUnique({
    where: { orderNumber: "VEL-2026-0003" },
  });

  if (!existingOrder3 && firstWalkIn) {
    const cedreElite = products["VEL-WOOD-004"];
    await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id: cedreElite.id },
        data: { stock: { decrement: 1 } },
      });

      const order3 = await tx.order.create({
        data: {
          orderNumber: "VEL-2026-0003",
          customerId: firstWalkIn.id,
          source: OrderSource.INTERNAL,
          createdById: salesUser.id,
          status: OrderStatus.FULFILLED,
          paymentStatus: PaymentStatus.UNPAID,
          deliveryAddress: "VÉLORA Boutique Pickup",
          total: cedreElite.unitPrice,
          fulfilledAt: new Date(),
          fulfilledById: inventoryUser.id,
          items: {
            create: [
              {
                productId: cedreElite.id,
                productName: cedreElite.name,
                unitPrice: cedreElite.unitPrice,
                quantity: 1,
                lineTotal: cedreElite.unitPrice,
              },
            ],
          },
        },
      });

      await tx.stockMovement.create({
        data: {
          productId: cedreElite.id,
          type: "SALE",
          quantity: -1,
          reason: "Order fulfillment: VEL-2026-0003",
          referenceOrderId: order3.id,
          performedById: inventoryUser.id,
        },
      });
    });
  }

  console.log("✅ Sample orders seeded.");

  // ----------------------------------------------------------------
  // 7. Sample Stock Movements for historical cost data
  // ----------------------------------------------------------------
  const existingMovements = await prisma.stockMovement.count({
    where: { type: "STOCK_IN" },
  });

  if (existingMovements === 0) {
    await prisma.stockMovement.createMany({
      data: [
        {
          productId: products["VEL-WOOD-001"].id,
          type: "STOCK_IN",
          quantity: 10,
          unitCost: "95.00",
          reason: "Initial stock — Supplier: Grasse Atelier Distillers",
          performedById: inventoryUser.id,
        },
        {
          productId: products["VEL-FLOR-001"].id,
          type: "STOCK_IN",
          quantity: 12,
          unitCost: "98.00",
          reason: "Initial stock — Supplier: Provence Natural Extracts",
          performedById: inventoryUser.id,
        },
        {
          productId: products["VEL-ORIE-001"].id,
          type: "STOCK_IN",
          quantity: 8,
          unitCost: "105.00",
          reason: "Initial stock — Supplier: Dubai Luxury Essences",
          performedById: inventoryUser.id,
        },
      ],
    });
  }

  console.log("✅ Stock movements seeded.");

  // ----------------------------------------------------------------
  // Summary
  // ----------------------------------------------------------------
  const counts = await Promise.all([
    prisma.user.count(),
    prisma.customer.count(),
    prisma.category.count(),
    prisma.product.count(),
    prisma.order.count(),
    prisma.payment.count(),
    prisma.stockMovement.count(),
  ]);

  console.log("\n📊 VÉLORA Seed Summary:");
  console.log(`  Users:          ${counts[0]}`);
  console.log(`  Customers:      ${counts[1]}`);
  console.log(`  Categories:     ${counts[2]}`);
  console.log(`  Products:       ${counts[3]}`);
  console.log(`  Orders:         ${counts[4]}`);
  console.log(`  Payments:       ${counts[5]}`);
  console.log(`  Stock Moves:    ${counts[6]}`);
    console.log("\\n🎯 Demo accounts seeded; the local seed password was not logged.");
  console.log("  ADMIN     → admin@velora.local       (ERP Portal :5174)");
  console.log("  SALES     → sales@velora.local       (ERP Portal :5174)");
  console.log("  INVENTORY → inventory@velora.local   (ERP Portal :5174)");
  console.log("  FINANCE   → finance@velora.local     (ERP Portal :5174)");
  console.log("  CUSTOMER  → customer@velora.local    (Storefront :5173)");
  console.log("\n✅ Seed complete.");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
