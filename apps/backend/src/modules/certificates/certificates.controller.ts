import { NextFunction, Request, Response } from 'express';
import { recordAuditLog } from '../../utils/audit';
import {
  certificateCategoryOptionSchema,
  createCertificateSchema,
  listCertificatesQuerySchema,
  updateCertificateSchema,
} from './certificates.schema';
import {
  addUnitCertificateCategory,
  createUnitCertificate,
  deleteUnitCertificate,
  listUnitCertificateCategories,
  listUnitCertificates,
  removeUnitCertificateCategory,
  updateUnitCertificate,
} from './certificates.service';

export async function getCertificates(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = listCertificatesQuerySchema.parse(req.query);
    const items = await listUnitCertificates(req.unitId!, req.auth!, query);
    res.status(200).json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

export async function createCertificate(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = createCertificateSchema.parse(req.body);
    const record = await createUnitCertificate(req.unitId!, req.auth!, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'CERTIFICATE_CREATED',
      entityType: 'Certificate',
      entityId: record.id,
      metadata: { category: record.category, result: record.result, cadetId: record.cadetId },
      req,
    });

    res.status(201).json({ success: true, data: record });
  } catch (err) {
    next(err);
  }
}

export async function updateCertificate(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateCertificateSchema.parse(req.body);
    const record = await updateUnitCertificate(req.unitId!, req.params.id, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'CERTIFICATE_UPDATED',
      entityType: 'Certificate',
      entityId: record.id,
      req,
    });

    res.status(200).json({ success: true, data: record });
  } catch (err) {
    next(err);
  }
}

export async function deleteCertificate(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await deleteUnitCertificate(req.unitId!, req.params.id);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'CERTIFICATE_DELETED',
      entityType: 'Certificate',
      entityId: req.params.id,
      req,
    });

    res.status(200).json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}

export async function getCertificateCategories(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const categories = await listUnitCertificateCategories(req.unitId!);
    res.status(200).json({ success: true, data: categories });
  } catch (err) {
    next(err);
  }
}

export async function addCertificateCategory(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = certificateCategoryOptionSchema.parse(req.body);
    const categories = await addUnitCertificateCategory(req.unitId!, parsed.name);
    res.status(201).json({ success: true, data: categories });
  } catch (err) {
    next(err);
  }
}

export async function deleteCertificateCategory(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = certificateCategoryOptionSchema.parse(req.body);
    const categories = await removeUnitCertificateCategory(req.unitId!, parsed.name);
    res.status(200).json({ success: true, data: categories });
  } catch (err) {
    next(err);
  }
}
