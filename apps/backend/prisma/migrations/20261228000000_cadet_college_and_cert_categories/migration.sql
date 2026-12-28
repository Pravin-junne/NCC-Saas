-- AlterTable
ALTER TABLE "Unit" ADD COLUMN "certificateCategories" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "Cadet" ADD COLUMN "collegeName" TEXT;
