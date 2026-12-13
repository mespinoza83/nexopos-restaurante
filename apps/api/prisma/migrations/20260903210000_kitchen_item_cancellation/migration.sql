ALTER TABLE "KitchenTicketItem"
ADD COLUMN "cancelledAt" TIMESTAMP(3),
ADD COLUMN "cancelledById" UUID,
ADD COLUMN "cancellationReason" TEXT;
