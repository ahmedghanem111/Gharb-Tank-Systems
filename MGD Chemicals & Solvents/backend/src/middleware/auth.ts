import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AdminUser, AdminRole } from '../models/AdminUser';
import { AppError } from '../utils/errors';

export interface AuthPayload {
  userId: string;
  email: string;
  role: AdminRole;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      admin?: AuthPayload;
    }
  }
}

export function signAdminToken(payload: AuthPayload): string {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      throw new AppError('غير مصرح بالوصول. يرجى تسجيل الدخول.', 401, 'UNAUTHORIZED');
    }

    const decoded = jwt.verify(token, env.jwtSecret) as AuthPayload;
    const user = await AdminUser.findById(decoded.userId).select('email role name isActive').lean();

    if (!user || !user.isActive) {
      throw new AppError('الحساب غير نشط أو غير موجود.', 401, 'UNAUTHORIZED');
    }

    req.admin = {
      userId: String(user._id),
      email: user.email,
      role: user.role,
      name: user.name,
    };
    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError('انتهت صلاحية الجلسة أو رمز التحقق غير صالح.', 401, 'INVALID_TOKEN'));
  }
}

export function requireRole(...allowedRoles: AdminRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.admin) {
      next(new AppError('غير مصرح بالوصول.', 401, 'UNAUTHORIZED'));
      return;
    }
    if (!allowedRoles.includes(req.admin.role)) {
      next(new AppError('ليس لديك صلاحية لتنفيذ هذا الإجراء.', 403, 'FORBIDDEN'));
      return;
    }
    next();
  };
}
