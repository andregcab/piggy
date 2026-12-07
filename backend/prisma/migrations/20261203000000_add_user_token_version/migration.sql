-- Session versioning: bumped on password change so older tokens are rejected.
ALTER TABLE "User" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;
