import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../../config/prisma';
import { onboardingRouter } from '../onboarding/onboarding.routes';
import { publicWebsiteRouter } from '../public-website/publicWebsite.routes';

const router = Router();

router.use('/', onboardingRouter);
router.use('/', publicWebsiteRouter);

router.get('/plans', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const plans = await prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        features: {
          orderBy: { featureKey: 'asc' },
        },
      },
    });

    res.status(200).json({
      success: true,
      data: plans,
    });
  } catch (err) {
    next(err);
  }
});

export const publicRouter = router;
