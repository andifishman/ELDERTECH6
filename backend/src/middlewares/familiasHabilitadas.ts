import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { familiasAplicaA } from '../config/familias';

/**
 * Corta con 403 si la institución de quien llama no usa las funcionalidades de familias (ver `config/familias.ts`).
 * Va DESPUÉS de `requireAuth` (necesita `req.user.organizacionId`). Es la protección real: ocultar el menú en el
 * backoffice o en la app no alcanza.
 */
export function requireFamiliasHabilitadas(req: Request, res: Response, next: NextFunction): void {
  if (!familiasAplicaA(req.user?.organizacionId)) {
    res.status(StatusCodes.FORBIDDEN).json({ error: 'Esta institución no usa las funcionalidades de familias.' });
    return;
  }
  next();
}
