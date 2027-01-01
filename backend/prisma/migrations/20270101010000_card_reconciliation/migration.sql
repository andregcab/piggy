-- CreateTable
CREATE TABLE "CardReconciliation" (
    "accountId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "owedCents" INTEGER NOT NULL,

    CONSTRAINT "CardReconciliation_pkey" PRIMARY KEY ("accountId","year","month")
);

-- AddForeignKey
ALTER TABLE "CardReconciliation" ADD CONSTRAINT "CardReconciliation_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
