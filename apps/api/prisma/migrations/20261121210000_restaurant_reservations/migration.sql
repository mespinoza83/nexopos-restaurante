CREATE TYPE "ReservationStatus" AS ENUM ('PENDING', 'CONFIRMED', 'SEATED', 'COMPLETED', 'CANCELLED', 'NO_SHOW');
CREATE TABLE "RestaurantReservation" (
    "id" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "tableId" UUID,
    "createdById" UUID NOT NULL,
    "customerName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "partySize" INTEGER NOT NULL,
    "reservedAt" TIMESTAMP(3) NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 90,
    "status" "ReservationStatus" NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RestaurantReservation_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "RestaurantReservation_branchId_reservedAt_status_idx" ON "RestaurantReservation"("branchId", "reservedAt", "status");
CREATE INDEX "RestaurantReservation_tableId_reservedAt_idx" ON "RestaurantReservation"("tableId", "reservedAt");
ALTER TABLE "RestaurantReservation" ADD CONSTRAINT "RestaurantReservation_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "RestaurantReservation" ADD CONSTRAINT "RestaurantReservation_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "RestaurantTable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
