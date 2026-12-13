CREATE TYPE "PreparationStation" AS ENUM ('KITCHEN', 'BAR', 'GRILL', 'DESSERT');

ALTER TABLE "Product"
ADD COLUMN "preparationStation" "PreparationStation" NOT NULL DEFAULT 'KITCHEN';

ALTER TABLE "KitchenTicketItem"
ADD COLUMN "preparationStation" "PreparationStation" NOT NULL DEFAULT 'KITCHEN';

CREATE INDEX "KitchenTicketItem_preparationStation_status_idx"
ON "KitchenTicketItem"("preparationStation", "status");
