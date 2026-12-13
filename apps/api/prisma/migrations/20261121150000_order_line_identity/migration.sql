ALTER TABLE "KitchenTicketItem" ADD COLUMN "orderLineId" TEXT;
CREATE INDEX "KitchenTicketItem_orderLineId_idx" ON "KitchenTicketItem"("orderLineId");
