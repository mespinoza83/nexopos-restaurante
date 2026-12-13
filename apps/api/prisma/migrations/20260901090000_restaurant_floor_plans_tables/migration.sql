CREATE TYPE "RestaurantTableStatus" AS ENUM ('AVAILABLE', 'OCCUPIED', 'RESERVED', 'OUT_OF_SERVICE');
CREATE TYPE "RestaurantTableShape" AS ENUM ('SQUARE', 'RECTANGLE', 'ROUND');

CREATE TABLE "FloorPlan" (
  "id" UUID NOT NULL, "branchId" UUID NOT NULL, "name" TEXT NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true, "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FloorPlan_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "RestaurantTable" (
  "id" UUID NOT NULL, "floorPlanId" UUID NOT NULL, "code" TEXT NOT NULL, "name" TEXT NOT NULL,
  "capacity" INTEGER NOT NULL DEFAULT 4, "status" "RestaurantTableStatus" NOT NULL DEFAULT 'AVAILABLE',
  "shape" "RestaurantTableShape" NOT NULL DEFAULT 'SQUARE', "positionX" INTEGER NOT NULL DEFAULT 0,
  "positionY" INTEGER NOT NULL DEFAULT 0, "width" INTEGER NOT NULL DEFAULT 120, "height" INTEGER NOT NULL DEFAULT 80,
  "active" BOOLEAN NOT NULL DEFAULT true, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "RestaurantTable_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "FloorPlan_branchId_name_key" ON "FloorPlan"("branchId", "name");
CREATE INDEX "FloorPlan_branchId_active_sortOrder_idx" ON "FloorPlan"("branchId", "active", "sortOrder");
CREATE UNIQUE INDEX "RestaurantTable_floorPlanId_code_key" ON "RestaurantTable"("floorPlanId", "code");
CREATE INDEX "RestaurantTable_floorPlanId_active_status_idx" ON "RestaurantTable"("floorPlanId", "active", "status");
ALTER TABLE "FloorPlan" ADD CONSTRAINT "FloorPlan_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "RestaurantTable" ADD CONSTRAINT "RestaurantTable_floorPlanId_fkey" FOREIGN KEY ("floorPlanId") REFERENCES "FloorPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
