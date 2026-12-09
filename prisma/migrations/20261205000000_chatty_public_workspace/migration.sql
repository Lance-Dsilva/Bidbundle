CREATE TABLE "ChattyFunction" ("name" TEXT PRIMARY KEY, "description" TEXT NOT NULL, "enabled" BOOLEAN NOT NULL DEFAULT true);
CREATE TABLE "ChattyOffer" ("provider" TEXT PRIMARY KEY, "monthly" INTEGER NOT NULL CHECK ("monthly" >= 0), "startDay" INTEGER NOT NULL CHECK ("startDay" BETWEEN 1 AND 31));
CREATE TABLE "ChattyTurn" ("id" TEXT PRIMARY KEY, "workspace" TEXT NOT NULL, "requestId" TEXT NOT NULL, "question" TEXT NOT NULL, "answer" TEXT NOT NULL, "widget" JSONB, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX "ChattyTurn_workspace_requestId_key" ON "ChattyTurn"("workspace","requestId");
CREATE INDEX "ChattyTurn_workspace_createdAt_idx" ON "ChattyTurn"("workspace","createdAt");
CREATE TABLE "ChattyBudget" ("bucket" TEXT PRIMARY KEY, "used" INTEGER NOT NULL);
INSERT INTO "ChattyOffer" VALUES ('Clearwater',150,11),('Blue Current',160,4);
INSERT INTO "ChattyFunction" ("name","description") VALUES
 ('compare_bids','Compare sample pool-care provider rates and proposed start dates.'),
 ('compare_starts','Show which provider can start sooner and the difference in days.'),
 ('explain_cost','Calculate the earlier-start premium per home, per month and over the agreement.'),
 ('draft_board_note','Prepare a private board note describing the sample offers and tradeoff.');
-- This public feature has server-side data access only, including on Supabase.
ALTER TABLE "ChattyFunction" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ChattyOffer" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ChattyTurn" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ChattyBudget" ENABLE ROW LEVEL SECURITY;
CREATE TABLE "ChattyLease" ("workspace" TEXT PRIMARY KEY, "owner" TEXT NOT NULL, "expiresAt" TIMESTAMP(3) NOT NULL);
ALTER TABLE "ChattyLease" ENABLE ROW LEVEL SECURITY;
