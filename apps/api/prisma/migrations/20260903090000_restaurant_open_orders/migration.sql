CREATE TYPE "RestaurantOrderStatus" AS ENUM ('OPEN', 'PAID', 'CANCELLED');

CREATE TABLE "RestaurantOrder" (
  "id" UUID NOT NULL,
  "tableId" UUID NOT NULL,
  "createdById" UUID NOT NULL,
  "status" "RestaurantOrderStatus" NOT NULL DEFAULT 'OPEN',
  "guestCount" INTEGER NOT NULL DEFAULT 1,
  "notes" TEXT,
  "data" JSONB NOT NULL,
  "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "closedAt" TIMESTAMP(3),
  "invoiceId" UUID,
  CONSTRAINT "RestaurantOrder_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RestaurantOrder_invoiceId_key" ON "RestaurantOrder"("invoiceId");
CREATE INDEX "RestaurantOrder_tableId_status_idx" ON "RestaurantOrder"("tableId", "status");
CREATE INDEX "RestaurantOrder_createdById_status_idx" ON "RestaurantOrder"("createdById", "status");
ALTER TABLE "RestaurantOrder" ADD CONSTRAINT "RestaurantOrder_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "RestaurantTable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
