import { z } from 'zod';

export const bootstrapBodySchema = z.object({
  companyCode: z.string().min(2).trim().toUpperCase(),
  companyName: z.string().min(2).trim(),
  companyNameAr: z.string().min(2).trim(),
  fullName: z.string().min(2).trim(),
  fullNameAr: z.string().min(2).trim(),
  email: z.string().email().trim().toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const loginBodySchema = z.object({
  email: z.string().email().trim().toLowerCase(),
  password: z.string().min(1),
});

export const refreshBodySchema = z.object({
  refreshToken: z.string().min(10).optional(),
});

export const changePasswordBodySchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

export const passwordOtpBodySchema = z.object({
  otp: z.string().regex(/^\d{6}$/, 'Verification code must be 6 digits'),
});

export const forgotPasswordBodySchema = z.object({
  email: z.string().email().trim().toLowerCase(),
});

export const resetPasswordBodySchema = z.object({
  email: z.string().email().trim().toLowerCase(),
  otp: z.string().regex(/^\d{6}$/, 'Verification code must be 6 digits'),
  newPassword: z.string().min(8),
});
