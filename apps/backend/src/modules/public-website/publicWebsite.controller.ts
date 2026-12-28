import { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env';
import {
  publicAchievementsQuerySchema,
  publicCadetsQuerySchema,
  publicContactSchema,
  publicEventsQuerySchema,
  publicGalleryQuerySchema,
  publicNoticesQuerySchema,
  publicStudyMaterialsQuerySchema,
} from './publicWebsite.schema';
import {
  buildUnitRobotsTxt,
  buildUnitSitemapXml,
  getPublicCadetDetail,
  getPublicEventDetail,
  getPublicGalleryAlbum,
  getPublicUnitOverview,
  listPublicAchievements,
  listPublicCadets,
  listPublicEvents,
  listPublicGallery,
  listPublicNotices,
  listPublicStudyMaterials,
  readPublicUnitFile,
  submitPublicContact,
} from './publicWebsite.service';

export async function getPublicUnitPortal(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const trackVisit = req.query.trackVisit === 'true';
    const data = await getPublicUnitOverview(req.params.slug, trackVisit);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getPublicCadets(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = publicCadetsQuerySchema.parse(req.query);
    const data = await listPublicCadets(req.params.slug, query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getPublicCadetBySlug(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getPublicCadetDetail(req.params.slug, req.params.cadetSlug);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getPublicGallery(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = publicGalleryQuerySchema.parse(req.query);
    const data = await listPublicGallery(req.params.slug, query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getPublicGalleryByAlbum(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getPublicGalleryAlbum(req.params.slug, req.params.albumSlug);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getPublicStudyMaterials(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = publicStudyMaterialsQuerySchema.parse(req.query);
    const data = await listPublicStudyMaterials(req.params.slug, query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getPublicEvents(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = publicEventsQuerySchema.parse(req.query);
    const data = await listPublicEvents(req.params.slug, query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getPublicEventBySlug(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getPublicEventDetail(req.params.slug, req.params.eventSlug);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getPublicNotices(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = publicNoticesQuerySchema.parse(req.query);
    const data = await listPublicNotices(req.params.slug, query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getPublicAchievements(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = publicAchievementsQuerySchema.parse(req.query);
    const data = await listPublicAchievements(req.params.slug, query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function postPublicContact(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = publicContactSchema.parse(req.body);
    const data = await submitPublicContact(req.params.slug, parsed, req.ip);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getPublicFile(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const file = await readPublicUnitFile(req.params.slug, req.params.fileId);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=300');
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';
    res.setHeader('Content-Disposition', `${disposition}; filename="${file.originalName}"`);
    res.status(200).send(file.buffer);
  } catch (err) {
    next(err);
  }
}

export async function getPublicSitemap(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const xml = await buildUnitSitemapXml(req.params.slug, env.FRONTEND_URL);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.status(200).send(xml);
  } catch (err) {
    next(err);
  }
}

export async function getPublicRobots(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const txt = await buildUnitRobotsTxt(req.params.slug, `${req.protocol}://${req.get('host')}`);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.status(200).send(txt);
  } catch (err) {
    next(err);
  }
}
