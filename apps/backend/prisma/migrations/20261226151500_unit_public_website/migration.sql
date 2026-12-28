-- CreateEnum
CREATE TYPE "WebsiteStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "SlugRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "DomainVerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'FAILED');

-- CreateEnum
CREATE TYPE "EventStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ContactSubmissionStatus" AS ENUM ('NEW', 'READ', 'REPLIED', 'ARCHIVED');

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "bannerFileId" TEXT,
ADD COLUMN     "isFeatured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "outcomes" TEXT,
ADD COLUMN     "reportFileId" TEXT,
ADD COLUMN     "slug" TEXT,
ADD COLUMN     "status" "EventStatus" NOT NULL DEFAULT 'PUBLISHED';

-- AlterTable
ALTER TABLE "GalleryAlbum" ADD COLUMN     "coverImageFileId" TEXT,
ADD COLUMN     "eventDate" TIMESTAMP(3),
ADD COLUMN     "isFeatured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "slug" TEXT;

-- AlterTable
ALTER TABLE "Notice" ADD COLUMN     "attachmentFileId" TEXT;

-- AlterTable
ALTER TABLE "StudyMaterial" ADD COLUMN     "isFeatured" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "UnitWebsite" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "status" "WebsiteStatus" NOT NULL DEFAULT 'DRAFT',
    "templateKey" TEXT NOT NULL DEFAULT 'classic-navy',
    "siteTitle" TEXT NOT NULL,
    "tagline" TEXT,
    "welcomeMessage" TEXT,
    "aboutIntro" TEXT,
    "aboutHistory" TEXT,
    "objectives" TEXT,
    "trainingHighlights" TEXT,
    "anoProfileName" TEXT,
    "anoProfileRank" TEXT,
    "anoProfileBio" TEXT,
    "showAnoProfile" BOOLEAN NOT NULL DEFAULT true,
    "showContactPhone" BOOLEAN NOT NULL DEFAULT true,
    "showContactEmail" BOOLEAN NOT NULL DEFAULT true,
    "publicEmail" TEXT,
    "publicPhone" TEXT,
    "publicAddress" TEXT,
    "mapLocationUrl" TEXT,
    "logoFileId" TEXT,
    "faviconFileId" TEXT,
    "bannerFileId" TEXT,
    "ogImageFileId" TEXT,
    "metaTitle" TEXT,
    "metaDescription" TEXT,
    "allowIndexing" BOOLEAN NOT NULL DEFAULT true,
    "cadetDirectoryEnabled" BOOLEAN NOT NULL DEFAULT true,
    "navigationConfig" JSONB,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UnitWebsite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UnitSlugHistory" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "oldSlug" TEXT NOT NULL,
    "newSlug" TEXT NOT NULL,
    "changedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UnitSlugHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SlugChangeRequest" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "requestedByUserId" TEXT NOT NULL,
    "requestedSlug" TEXT NOT NULL,
    "reason" TEXT,
    "status" "SlugRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewRemarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SlugChangeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UnitDomain" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "verificationToken" TEXT NOT NULL,
    "verificationStatus" "DomainVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "sslStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UnitDomain_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CadetPublicProfile" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "cadetId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "isMinor" BOOLEAN NOT NULL DEFAULT false,
    "guardianConsentVerified" BOOLEAN NOT NULL DEFAULT false,
    "showRegistrationNumber" BOOLEAN NOT NULL DEFAULT false,
    "showPhoto" BOOLEAN NOT NULL DEFAULT true,
    "showBatch" BOOLEAN NOT NULL DEFAULT true,
    "showAchievements" BOOLEAN NOT NULL DEFAULT true,
    "showParticipation" BOOLEAN NOT NULL DEFAULT true,
    "shortBio" TEXT,
    "approvedByUserId" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CadetPublicProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UnitAchievement" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "cadetId" TEXT,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "level" TEXT,
    "awardingBody" TEXT,
    "achievedAt" TIMESTAMP(3),
    "description" TEXT,
    "photoFileId" TEXT,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "UnitAchievement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContactSubmission" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "visitorName" TEXT NOT NULL,
    "visitorEmail" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "ipAddress" TEXT,
    "status" "ContactSubmissionStatus" NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContactSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WebsiteVisitStat" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "visitDate" DATE NOT NULL,
    "pagePath" TEXT NOT NULL,
    "viewCount" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "WebsiteVisitStat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformWebsiteSettings" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "defaultTemplate" TEXT NOT NULL DEFAULT 'classic-navy',
    "customDomainsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "allowPublicIndexingByDefault" BOOLEAN NOT NULL DEFAULT true,
    "moderationPolicyNote" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformWebsiteSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UnitWebsite_unitId_key" ON "UnitWebsite"("unitId");

-- CreateIndex
CREATE INDEX "UnitWebsite_status_idx" ON "UnitWebsite"("status");

-- CreateIndex
CREATE UNIQUE INDEX "UnitSlugHistory_oldSlug_key" ON "UnitSlugHistory"("oldSlug");

-- CreateIndex
CREATE INDEX "UnitSlugHistory_unitId_idx" ON "UnitSlugHistory"("unitId");

-- CreateIndex
CREATE INDEX "SlugChangeRequest_unitId_status_idx" ON "SlugChangeRequest"("unitId", "status");

-- CreateIndex
CREATE INDEX "SlugChangeRequest_status_idx" ON "SlugChangeRequest"("status");

-- CreateIndex
CREATE UNIQUE INDEX "UnitDomain_domain_key" ON "UnitDomain"("domain");

-- CreateIndex
CREATE INDEX "UnitDomain_unitId_idx" ON "UnitDomain"("unitId");

-- CreateIndex
CREATE UNIQUE INDEX "CadetPublicProfile_cadetId_key" ON "CadetPublicProfile"("cadetId");

-- CreateIndex
CREATE INDEX "CadetPublicProfile_unitId_isPublished_idx" ON "CadetPublicProfile"("unitId", "isPublished");

-- CreateIndex
CREATE UNIQUE INDEX "CadetPublicProfile_unitId_slug_key" ON "CadetPublicProfile"("unitId", "slug");

-- CreateIndex
CREATE INDEX "UnitAchievement_unitId_isPublic_idx" ON "UnitAchievement"("unitId", "isPublic");

-- CreateIndex
CREATE INDEX "UnitAchievement_unitId_isFeatured_idx" ON "UnitAchievement"("unitId", "isFeatured");

-- CreateIndex
CREATE INDEX "ContactSubmission_unitId_status_idx" ON "ContactSubmission"("unitId", "status");

-- CreateIndex
CREATE INDEX "ContactSubmission_unitId_createdAt_idx" ON "ContactSubmission"("unitId", "createdAt");

-- CreateIndex
CREATE INDEX "WebsiteVisitStat_unitId_visitDate_idx" ON "WebsiteVisitStat"("unitId", "visitDate");

-- CreateIndex
CREATE UNIQUE INDEX "WebsiteVisitStat_unitId_visitDate_pagePath_key" ON "WebsiteVisitStat"("unitId", "visitDate", "pagePath");

-- CreateIndex
CREATE UNIQUE INDEX "Event_unitId_slug_key" ON "Event"("unitId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "GalleryAlbum_unitId_slug_key" ON "GalleryAlbum"("unitId", "slug");

-- AddForeignKey
ALTER TABLE "Notice" ADD CONSTRAINT "Notice_attachmentFileId_fkey" FOREIGN KEY ("attachmentFileId") REFERENCES "FileMetadata"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_bannerFileId_fkey" FOREIGN KEY ("bannerFileId") REFERENCES "FileMetadata"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_reportFileId_fkey" FOREIGN KEY ("reportFileId") REFERENCES "FileMetadata"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GalleryAlbum" ADD CONSTRAINT "GalleryAlbum_coverImageFileId_fkey" FOREIGN KEY ("coverImageFileId") REFERENCES "FileMetadata"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitWebsite" ADD CONSTRAINT "UnitWebsite_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitWebsite" ADD CONSTRAINT "UnitWebsite_logoFileId_fkey" FOREIGN KEY ("logoFileId") REFERENCES "FileMetadata"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitWebsite" ADD CONSTRAINT "UnitWebsite_faviconFileId_fkey" FOREIGN KEY ("faviconFileId") REFERENCES "FileMetadata"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitWebsite" ADD CONSTRAINT "UnitWebsite_bannerFileId_fkey" FOREIGN KEY ("bannerFileId") REFERENCES "FileMetadata"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitWebsite" ADD CONSTRAINT "UnitWebsite_ogImageFileId_fkey" FOREIGN KEY ("ogImageFileId") REFERENCES "FileMetadata"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitSlugHistory" ADD CONSTRAINT "UnitSlugHistory_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitSlugHistory" ADD CONSTRAINT "UnitSlugHistory_changedByUserId_fkey" FOREIGN KEY ("changedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlugChangeRequest" ADD CONSTRAINT "SlugChangeRequest_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlugChangeRequest" ADD CONSTRAINT "SlugChangeRequest_requestedByUserId_fkey" FOREIGN KEY ("requestedByUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlugChangeRequest" ADD CONSTRAINT "SlugChangeRequest_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitDomain" ADD CONSTRAINT "UnitDomain_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CadetPublicProfile" ADD CONSTRAINT "CadetPublicProfile_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CadetPublicProfile" ADD CONSTRAINT "CadetPublicProfile_cadetId_fkey" FOREIGN KEY ("cadetId") REFERENCES "Cadet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CadetPublicProfile" ADD CONSTRAINT "CadetPublicProfile_approvedByUserId_fkey" FOREIGN KEY ("approvedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitAchievement" ADD CONSTRAINT "UnitAchievement_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitAchievement" ADD CONSTRAINT "UnitAchievement_cadetId_fkey" FOREIGN KEY ("cadetId") REFERENCES "Cadet"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitAchievement" ADD CONSTRAINT "UnitAchievement_photoFileId_fkey" FOREIGN KEY ("photoFileId") REFERENCES "FileMetadata"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContactSubmission" ADD CONSTRAINT "ContactSubmission_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WebsiteVisitStat" ADD CONSTRAINT "WebsiteVisitStat_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

