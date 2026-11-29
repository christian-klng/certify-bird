-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "about" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "logo" BYTEA,
ADD COLUMN     "website" TEXT;

-- AlterTable
ALTER TABLE "CertificateTemplate" ADD COLUMN     "criteria" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "ects" DOUBLE PRECISION,
ADD COLUMN     "format" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "learningOutcomes" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "topics" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "workload" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Issuance" ADD COLUMN     "criteria" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "ects" DOUBLE PRECISION,
ADD COLUMN     "endsOn" DATE,
ADD COLUMN     "format" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "learningOutcomes" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "startsOn" DATE,
ADD COLUMN     "topics" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "workload" TEXT NOT NULL DEFAULT '';

