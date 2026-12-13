ALTER TABLE "RestaurantOrder" ADD COLUMN "assignedWaiterId" UUID;
UPDATE "RestaurantOrder" SET "assignedWaiterId" = "createdById" WHERE "assignedWaiterId" IS NULL;
CREATE INDEX "RestaurantOrder_assignedWaiterId_status_idx" ON "RestaurantOrder"("assignedWaiterId", "status");
ALTER TABLE "RestaurantOrder" ADD CONSTRAINT "RestaurantOrder_assignedWaiterId_fkey" FOREIGN KEY ("assignedWaiterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
