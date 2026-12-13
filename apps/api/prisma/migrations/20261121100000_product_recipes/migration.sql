CREATE TABLE "ProductRecipeItem" (
    "productId" UUID NOT NULL,
    "ingredientProductId" UUID NOT NULL,
    "quantity" DECIMAL(14,2) NOT NULL,
    CONSTRAINT "ProductRecipeItem_pkey" PRIMARY KEY ("productId", "ingredientProductId")
);

CREATE TABLE "InvoiceItemConsumption" (
    "id" UUID NOT NULL,
    "invoiceItemId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "quantity" DECIMAL(14,2) NOT NULL,
    "unitCost" DECIMAL(14,2) NOT NULL,
    CONSTRAINT "InvoiceItemConsumption_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ProductRecipeItem_ingredientProductId_idx" ON "ProductRecipeItem"("ingredientProductId");
CREATE UNIQUE INDEX "InvoiceItemConsumption_invoiceItemId_productId_key" ON "InvoiceItemConsumption"("invoiceItemId", "productId");
CREATE INDEX "InvoiceItemConsumption_productId_idx" ON "InvoiceItemConsumption"("productId");

ALTER TABLE "ProductRecipeItem" ADD CONSTRAINT "ProductRecipeItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductRecipeItem" ADD CONSTRAINT "ProductRecipeItem_ingredientProductId_fkey" FOREIGN KEY ("ingredientProductId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "InvoiceItemConsumption" ADD CONSTRAINT "InvoiceItemConsumption_invoiceItemId_fkey" FOREIGN KEY ("invoiceItemId") REFERENCES "InvoiceItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "InvoiceItemConsumption" ADD CONSTRAINT "InvoiceItemConsumption_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
