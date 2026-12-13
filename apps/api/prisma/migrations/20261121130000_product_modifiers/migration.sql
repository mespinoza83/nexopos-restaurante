CREATE TABLE "ProductModifierGroup" (
    "id" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "minSelections" INTEGER NOT NULL DEFAULT 0,
    "maxSelections" INTEGER NOT NULL DEFAULT 1,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "ProductModifierGroup_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ProductModifierOption" (
    "id" UUID NOT NULL,
    "groupId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "priceDelta" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "ProductModifierOption_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "InvoiceItem" ADD COLUMN "modifiers" JSONB NOT NULL DEFAULT '[]';
CREATE INDEX "ProductModifierGroup_productId_active_sortOrder_idx" ON "ProductModifierGroup"("productId", "active", "sortOrder");
CREATE INDEX "ProductModifierOption_groupId_active_sortOrder_idx" ON "ProductModifierOption"("groupId", "active", "sortOrder");
ALTER TABLE "ProductModifierGroup" ADD CONSTRAINT "ProductModifierGroup_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductModifierOption" ADD CONSTRAINT "ProductModifierOption_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ProductModifierGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
