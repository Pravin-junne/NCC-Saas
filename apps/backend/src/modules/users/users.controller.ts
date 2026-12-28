import { NextFunction, Request, Response } from 'express';
import { recordAuditLog } from '../../utils/audit';
import {
  createOperatorSchema,
  resetOperatorPasswordSchema,
  updateOperatorSchema,
} from './users.schema';
import {
  createUnitOperator,
  listUnitOperators,
  resetUnitOperatorPassword,
  updateUnitOperator,
} from './users.service';

export async function getOperators(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const operators = await listUnitOperators(req.unitId!);
    res.status(200).json({
      success: true,
      data: operators,
    });
  } catch (err) {
    next(err);
  }
}

export async function createOperator(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = createOperatorSchema.parse(req.body);
    const operator = await createUnitOperator(req.unitId!, req.auth!.userId, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'OPERATOR_CREATED',
      entityType: 'User',
      entityId: operator.id,
      metadata: { permissions: operator.permissions },
      req,
    });

    res.status(201).json({
      success: true,
      data: operator,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateOperator(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateOperatorSchema.parse(req.body);
    const operator = await updateUnitOperator(
      req.unitId!,
      req.params.id,
      req.auth!.userId,
      parsed,
    );

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'OPERATOR_UPDATED',
      entityType: 'User',
      entityId: req.params.id,
      req,
    });

    res.status(200).json({
      success: true,
      data: operator,
    });
  } catch (err) {
    next(err);
  }
}

export async function resetOperatorPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = resetOperatorPasswordSchema.parse(req.body);
    await resetUnitOperatorPassword(req.unitId!, req.params.id, parsed.newPassword);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'OPERATOR_PASSWORD_RESET',
      entityType: 'User',
      entityId: req.params.id,
      req,
    });

    res.status(200).json({
      success: true,
      data: { message: 'Operator password reset successfully' },
    });
  } catch (err) {
    next(err);
  }
}
