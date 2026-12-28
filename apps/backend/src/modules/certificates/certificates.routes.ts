import { Router } from 'express';
import { RoleName } from '@prisma/client';
import {
  requireAuth,
  requirePermission,
  requireRole,
  requireUnitContext,
} from '../../middleware/auth';
import {
  addCertificateCategory,
  createCertificate,
  deleteCertificate,
  deleteCertificateCategory,
  getCertificateCategories,
  getCertificates,
  updateCertificate,
} from './certificates.controller';

const router = Router();

router.use(requireAuth, requireUnitContext);

/**
 * @openapi
 * /certificates:
 *   get:
 *     summary: List NCC certificate records for the authenticated unit
 *     tags: [Certificates]
 *     responses:
 *       200:
 *         description: Certificate records retrieved successfully
 */
router.get('/categories', requirePermission('certificates.view'), getCertificateCategories);
router.post('/categories', requireRole(RoleName.ADMIN), addCertificateCategory);
router.delete('/categories', requireRole(RoleName.ADMIN), deleteCertificateCategory);

router.get('/', requirePermission('certificates.view'), getCertificates);
router.post('/', requireRole(RoleName.ADMIN), createCertificate);
router.patch('/:id', requireRole(RoleName.ADMIN), updateCertificate);
router.delete('/:id', requireRole(RoleName.ADMIN), deleteCertificate);

export const certificatesRouter = router;
