import { Router } from 'express';
import type { Request, Response } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { EventsService } from '../services/events.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validateRequest } from '../middleware/validation.js';
import { createEventSchema, eventFiltersSchema, uuidSchema } from '../validation/schemas.js';
import { logger } from '../utils/logger.js';
import { z } from 'zod';

const router = Router();

/**
 * Get user events with optional filtering
 */
router.get(
  '/',
  requireAuth,
  validateRequest({
    query: eventFiltersSchema,
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.session!.userId;
    const filters = req.query as any;

    logger.debug('Fetching user events', { userId, filters });

    const events = await EventsService.getUserEvents(userId, filters);

    logger.debug('Events retrieved successfully', {
      userId,
      eventCount: events.length,
    });

    res.json({ events });
  }),
);

/**
 * Create a new event
 */
router.post(
  '/',
  requireAuth,
  validateRequest({
    body: createEventSchema,
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.session!.userId;
    const { accessToken, refreshToken } = req.session!;
    const eventData = req.body;

    logger.info('Creating new event', {
      userId,
      title: eventData.title,
      date: eventData.date,
    });

    const event = await EventsService.createEvent(userId, eventData, accessToken, refreshToken);

    logger.info('Event created successfully', {
      userId,
      eventId: event.id,
      title: event.title,
    });

    res.status(201).json({ event });
  }),
);

/**
 * Refresh events from Google Calendar
 */
router.post(
  '/refresh',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.session!.userId;
    const { accessToken, refreshToken } = req.session!;

    logger.info('Refreshing events from Google Calendar', { userId });

    const events = await EventsService.refreshUserEvents(userId, accessToken, refreshToken);

    logger.info('Events refreshed successfully', {
      userId,
      eventCount: events.length,
    });

    res.json({ events });
  }),
);

/**
 * Delete an event
 */
router.delete(
  '/:id',
  requireAuth,
  validateRequest({
    params: z.object({
      id: uuidSchema,
    }),
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.session!.userId;
    const { accessToken, refreshToken } = req.session!;
    const eventId = req.params.id;

    logger.info('Deleting event', { userId, eventId });

    await EventsService.deleteEvent(eventId, userId, accessToken, refreshToken);

    logger.info('Event deleted successfully', { userId, eventId });

    res.json({ success: true });
  }),
);

export default router;
