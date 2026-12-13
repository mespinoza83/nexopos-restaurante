ALTER TABLE "Product"
ADD COLUMN "requiresPreparation" BOOLEAN NOT NULL DEFAULT true;

UPDATE "Product"
SET "requiresPreparation" = false
WHERE LOWER("name") LIKE '%cerveza%';

UPDATE "KitchenTicketItem" AS item
SET
  "status" = 'CANCELLED',
  "cancelledAt" = COALESCE(item."cancelledAt", CURRENT_TIMESTAMP),
  "cancellationReason" = COALESCE(item."cancellationReason", 'Producto de entrega directa; no requiere cocina')
FROM "Product" AS product
WHERE item."productId" = product."id"
  AND product."requiresPreparation" = false
  AND item."status" <> 'CANCELLED';

UPDATE "KitchenTicket" AS ticket
SET "status" = 'CANCELLED'
WHERE NOT EXISTS (
  SELECT 1 FROM "KitchenTicketItem" AS item
  WHERE item."ticketId" = ticket."id"
    AND item."status" <> 'CANCELLED'
);
