ALTER TABLE "Invoice" ADD COLUMN "restaurantOrderId" UUID;

UPDATE "Invoice" invoice
SET "restaurantOrderId" = orders.id
FROM "RestaurantOrder" orders
WHERE orders."invoiceId" = invoice.id;

CREATE INDEX "Invoice_restaurantOrderId_paidAt_idx"
ON "Invoice"("restaurantOrderId", "paidAt");

ALTER TABLE "Invoice"
ADD CONSTRAINT "Invoice_restaurantOrderId_fkey"
FOREIGN KEY ("restaurantOrderId") REFERENCES "RestaurantOrder"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
