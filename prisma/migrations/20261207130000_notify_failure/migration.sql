-- AlterTable
ALTER TABLE "Certificate" ADD COLUMN     "notifyError" TEXT,
ADD COLUMN     "notifyFailedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "QuizCandidate" ADD COLUMN     "notifyError" TEXT,
ADD COLUMN     "notifyFailedAt" TIMESTAMP(3);
