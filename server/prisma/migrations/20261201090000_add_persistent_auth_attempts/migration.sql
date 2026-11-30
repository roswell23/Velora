CREATE TABLE "auth_attempts" (
    "id" SERIAL NOT NULL,
    "key" VARCHAR(255) NOT NULL,
    "failures" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "auth_attempts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "auth_attempts_key_key" ON "auth_attempts"("key");
CREATE INDEX "auth_attempts_lockedUntil_idx" ON "auth_attempts"("lockedUntil");
