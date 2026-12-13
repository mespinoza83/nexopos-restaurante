CREATE TYPE "DeliveryStatus" AS ENUM ('PENDING', 'PREPARING', 'READY', 'DISPATCHED', 'DELIVERED', 'CANCELLED');
ALTER TABLE "RestaurantOrder" ADD COLUMN "driverId" UUID,
ADD COLUMN "deliveryStatus" "DeliveryStatus",
ADD COLUMN "dispatchedAt" TIMESTAMP(3),
ADD COLUMN "deliveredAt" TIMESTAMP(3);
UPDATE "RestaurantOrder" SET "deliveryStatus" = 'PENDING' WHERE "serviceType" = 'DELIVERY';
CREATE INDEX "RestaurantOrder_driverId_deliveryStatus_idx" ON "RestaurantOrder"("driverId", "deliveryStatus");
ALTER TABLE "RestaurantOrder" ADD CONSTRAINT "RestaurantOrder_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
