-- CreateTable
CREATE TABLE "BankSandbox" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "institution" TEXT NOT NULL,
    "access" TEXT,
    "link" TEXT,
    "linkSession" TEXT,
    "linkExpiry" TIMESTAMP(3),
    "cursor" TEXT,
    "snapshot" JSONB NOT NULL DEFAULT '[]',
    "reconnect" BOOLEAN NOT NULL DEFAULT false,
    "failed" BOOLEAN NOT NULL DEFAULT false,
    "lastSync" TIMESTAMP(3),
    "nextSync" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revision" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "BankSandbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BankSandbox_userId_key" ON "BankSandbox"("userId");

-- CreateIndex
CREATE INDEX "BankSandbox_nextSync_idx" ON "BankSandbox"("nextSync");

-- AddForeignKey
ALTER TABLE "BankSandbox" ADD CONSTRAINT "BankSandbox_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
