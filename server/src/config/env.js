import dotenv from "dotenv";
dotenv.config({ path: new URL("../../.env", import.meta.url) });

const nodeEnv = process.env.NODE_ENV || "development";
const jwtSecret = process.env.JWT_SECRET;
const databaseUrl = process.env.DATABASE_URL || "";
const customerOrigin = process.env.CUSTOMER_ORIGIN || "";
const adminOrigin = process.env.ADMIN_ORIGIN || "";
const brevoApiKey = process.env.BREVO_API_KEY || "";
const brevoSenderEmail = process.env.BREVO_SENDER_EMAIL || "";

function isHttpsOrigin(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && parsed.origin === value;
  } catch {
    return false;
  }
}

if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error("JWT_SECRET must be configured with at least 32 characters in every environment.");
}

if (nodeEnv === "production") {
  const missingSettings = [];
  if (!databaseUrl) missingSettings.push("DATABASE_URL");
  if (!isHttpsOrigin(customerOrigin)) missingSettings.push("CUSTOMER_ORIGIN (HTTPS origin required)");
  if (!isHttpsOrigin(adminOrigin)) missingSettings.push("ADMIN_ORIGIN (HTTPS origin required)");
  if (!brevoApiKey) missingSettings.push("BREVO_API_KEY");
  if (!brevoSenderEmail) missingSettings.push("BREVO_SENDER_EMAIL");

  if (missingSettings.length > 0) {
    throw new Error(`Invalid production configuration: ${missingSettings.join(", ")}.`);
  }
}

export const env = {
  NODE_ENV: nodeEnv,
  PORT: parseInt(process.env.PORT || "5000", 10),
  DATABASE_URL: databaseUrl,
  DIRECT_URL: process.env.DIRECT_URL || "",
  JWT_SECRET: jwtSecret,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "8h",
  CUSTOMER_ORIGIN: customerOrigin || "http://localhost:5173",
  ADMIN_ORIGIN: adminOrigin || "http://localhost:5174",
  ARGON2_MEMORY_COST: parseInt(process.env.ARGON2_MEMORY_COST || "19456", 10),
  ARGON2_TIME_COST: parseInt(process.env.ARGON2_TIME_COST || "2", 10),
  ARGON2_PARALLELISM: parseInt(process.env.ARGON2_PARALLELISM || "1", 10),
  RESET_TOKEN_TTL_MINUTES: parseInt(process.env.RESET_TOKEN_TTL_MINUTES || "30", 10),
  BREVO_API_KEY: brevoApiKey,
  BREVO_SENDER_EMAIL: brevoSenderEmail,
  BREVO_SENDER_NAME: process.env.BREVO_SENDER_NAME || "VÉLORA",
  EMAIL_FROM: process.env.EMAIL_FROM || "VÉLORA <no-reply@velora.local>",
};
