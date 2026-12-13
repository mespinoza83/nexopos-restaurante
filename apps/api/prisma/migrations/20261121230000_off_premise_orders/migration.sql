CREATE TYPE "RestaurantServiceType" AS ENUM ('DINE_IN', 'TAKEAWAY', 'DELIVERY');
ALTER TABLE "RestaurantOrder" ADD COLUMN "branchId" UUID,
ADD COLUMN "serviceType" "RestaurantServiceType" NOT NULL DEFAULT 'DINE_IN',
ADD COLUMN "customerName" TEXT,
ADD COLUMN "customerPhone" TEXT,
ADD COLUMN "deliveryAddress" TEXT,
ADD COLUMN "deliveryFee" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "promisedAt" TIMESTAMP(3);
UPDATE "RestaurantOrder" AS orders SET "branchId" = plans."branchId" FROM "RestaurantTable" AS tables JOIN "FloorPlan" AS plans ON plans."id" = tables."floorPlanId" WHERE orders."tableId" = tables."id";
ALTER TABLE "RestaurantOrder" ALTER COLUMN "branchId" SET NOT NULL;
ALTER TABLE "RestaurantOrder" ALTER COLUMN "tableId" DROP NOT NULL;
CREATE INDEX "RestaurantOrder_branchId_serviceType_status_idx" ON "RestaurantOrder"("branchId", "serviceType", "status");
ALTER TABLE "RestaurantOrder" ADD CONSTRAINT "RestaurantOrder_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
