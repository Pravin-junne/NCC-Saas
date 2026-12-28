import { NextFunction, Request, Response } from 'express';
import { exportReportQuerySchema, reportsQuerySchema } from './reports.schema';
import { exportUnitReportCsv, getUnitReportsOverview } from './reports.service';

export async function getReportsOverview(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = reportsQuerySchema.parse(req.query);
    const data = await getUnitReportsOverview(req.unitId!, req.auth!, query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function exportReportsCsv(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = exportReportQuerySchema.parse(req.query);
    const { fileName, csv } = await exportUnitReportCsv(req.unitId!, req.auth!, query);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
}
