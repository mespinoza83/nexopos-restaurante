ALTER TABLE "Invoice" ADD COLUMN "tipAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "tipWaiterId" UUID,
ADD COLUMN "tipPaymentMethodId" UUID;
CREATE INDEX "Invoice_tipWaiterId_paidAt_idx" ON "Invoice"("tipWaiterId", "paidAt");
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_tipWaiterId_fkey" FOREIGN KEY ("tipWaiterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_tipPaymentMethodId_fkey" FOREIGN KEY ("tipPaymentMethodId") REFERENCES "PaymentMethod"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
