import { Router } from 'express';
import { contactRateLimiter } from '../../middleware/rateLimit';
import {
  getPublicAchievements,
  getPublicCadetBySlug,
  getPublicCadets,
  getPublicEventBySlug,
  getPublicEvents,
  getPublicFile,
  getPublicGallery,
  getPublicGalleryByAlbum,
  getPublicNotices,
  getPublicRobots,
  getPublicSitemap,
  getPublicStudyMaterials,
  getPublicUnitPortal,
  postPublicContact,
} from './publicWebsite.controller';

const router = Router();

router.get('/units/:slug', getPublicUnitPortal);
router.get('/units/:slug/website', getPublicUnitPortal);
router.get('/units/:slug/cadets', getPublicCadets);
router.get('/units/:slug/cadets/:cadetSlug', getPublicCadetBySlug);
router.get('/units/:slug/gallery', getPublicGallery);
router.get('/units/:slug/gallery/:albumSlug', getPublicGalleryByAlbum);
router.get('/units/:slug/study-materials', getPublicStudyMaterials);
router.get('/units/:slug/events', getPublicEvents);
router.get('/units/:slug/events/:eventSlug', getPublicEventBySlug);
router.get('/units/:slug/notices', getPublicNotices);
router.get('/units/:slug/achievements', getPublicAchievements);
router.get('/units/:slug/files/:fileId', getPublicFile);
router.get('/units/:slug/sitemap.xml', getPublicSitemap);
router.get('/units/:slug/robots.txt', getPublicRobots);
router.post('/units/:slug/contact', contactRateLimiter, postPublicContact);

export const publicWebsiteRouter = router;
