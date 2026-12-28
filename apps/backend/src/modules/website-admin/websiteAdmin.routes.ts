import { Router } from 'express';
import { RoleName } from '@prisma/client';
import {
  requireAuth,
  requirePermission,
  requireRole,
  requireUnitContext,
} from '../../middleware/auth';
import {
  deleteAchievementAdmin,
  deleteGalleryAlbum,
  deleteGalleryImage,
  getAchievementsAdmin,
  getCadetPublicProfiles,
  getContactSubmissions,
  getDomains,
  getGalleryAdmin,
  getSlugRequests,
  getWebsiteSettings,
  patchAchievementAdmin,
  patchContactSubmission,
  patchGalleryAlbum,
  patchGalleryImage,
  patchWebsiteSettings,
  postAchievementAdmin,
  postBrandingUpload,
  postDomain,
  postGalleryAlbum,
  postGalleryImage,
  postSlugRequest,
  putCadetPublicProfile,
} from './websiteAdmin.controller';

const router = Router();

router.use(requireAuth, requireUnitContext);

router.get('/settings', requireRole(RoleName.ADMIN), getWebsiteSettings);
router.patch('/settings', requireRole(RoleName.ADMIN), patchWebsiteSettings);
router.post('/branding-upload', requireRole(RoleName.ADMIN), postBrandingUpload);

router.get('/slug-requests', requireRole(RoleName.ADMIN), getSlugRequests);
router.post('/slug-requests', requireRole(RoleName.ADMIN), postSlugRequest);

router.get('/domains', requireRole(RoleName.ADMIN), getDomains);
router.post('/domains', requireRole(RoleName.ADMIN), postDomain);

router.get('/cadets', requireRole(RoleName.ADMIN), getCadetPublicProfiles);
router.put('/cadets/:cadetId', requireRole(RoleName.ADMIN), putCadetPublicProfile);

router.get('/gallery', requirePermission('gallery.view'), getGalleryAdmin);
router.post('/gallery/albums', requirePermission('gallery.upload'), postGalleryAlbum);
router.patch('/gallery/albums/:albumId', requireRole(RoleName.ADMIN), patchGalleryAlbum);
router.delete('/gallery/albums/:albumId', requireRole(RoleName.ADMIN), deleteGalleryAlbum);
router.post('/gallery/albums/:albumId/images', requirePermission('gallery.upload'), postGalleryImage);
router.patch('/gallery/images/:imageId', requireRole(RoleName.ADMIN), patchGalleryImage);
router.delete('/gallery/images/:imageId', requireRole(RoleName.ADMIN), deleteGalleryImage);

router.get('/achievements', requireRole(RoleName.ADMIN), getAchievementsAdmin);
router.post('/achievements', requireRole(RoleName.ADMIN), postAchievementAdmin);
router.patch('/achievements/:id', requireRole(RoleName.ADMIN), patchAchievementAdmin);
router.delete('/achievements/:id', requireRole(RoleName.ADMIN), deleteAchievementAdmin);

router.get('/contact-submissions', requireRole(RoleName.ADMIN), getContactSubmissions);
router.patch('/contact-submissions/:id', requireRole(RoleName.ADMIN), patchContactSubmission);

export const websiteAdminRouter = router;
