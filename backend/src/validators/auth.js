import { z } from 'zod';
import { stripTags } from '../utils/sanitize.js';

const password = z.string().min(8).max(100)
  .regex(/[A-Za-z]/, 'Must contain a letter').regex(/\d/, 'Must contain a number');

export const registerSchema = z.object({
  name: z.string().min(1).max(80).transform(stripTags),
  email: z.string().email().max(254).toLowerCase(),
  password,
});
export const loginSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(1).max(100),
});
export const refreshSchema = z.object({ refreshToken: z.string().min(10).optional() });
