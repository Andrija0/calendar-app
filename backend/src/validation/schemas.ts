import { z } from 'zod';

// Event validation schemas
export const createEventSchema = z
  .object({
    title: z.string().min(1, 'Title is required').max(255, 'Title too long'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Start time must be in HH:MM format'),
    endTime: z.string().regex(/^\d{2}:\d{2}$/, 'End time must be in HH:MM format'),
    timezone: z.string().optional(),
  })
  .refine(
    (data) => {
      const [startHour, startMinute] = data.startTime.split(':').map(Number);
      const [endHour, endMinute] = data.endTime.split(':').map(Number);

      const startTimeInMinutes = startHour * 60 + startMinute;
      const endTimeInMinutes = endHour * 60 + endMinute;

      return startTimeInMinutes < endTimeInMinutes;
    },
    {
      message: 'Start time must be before end time',
      path: ['endTime'],
    },
  );

export const eventFiltersSchema = z.object({
  rangeDays: z.string().regex(/^\d+$/, 'Range days must be a number').optional(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be in YYYY-MM-DD format')
    .optional(),
});

// Auth validation schemas
export const authCallbackSchema = z.object({
  code: z.string().min(1, 'Authorization code is required'),
  state: z.string().optional(),
});

// General validation schemas
export const uuidSchema = z.string().uuid('Invalid UUID format');

// Types inferred from schemas
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type EventFiltersInput = z.infer<typeof eventFiltersSchema>;
export type AuthCallbackInput = z.infer<typeof authCallbackSchema>;
