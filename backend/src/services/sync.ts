import prisma from '../utils/prisma.js';
import { getGoogleCalendar } from './google.js';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

/**
 * Used for initial sync when user first authenticates
 */
export async function syncUserEvents(
  userId: string,
  accessToken: string,
  refreshToken?: string,
): Promise<number> {
  logger.info('Starting user event sync', { userId });

  try {
    const calendar = getGoogleCalendar(accessToken, refreshToken);

    // Sync events from 3 months ago to 3 months in the future
    const now = new Date();
    const start = new Date(now);
    start.setMonth(start.getMonth() - config.DEFAULT_SYNC_MONTHS);
    const end = new Date(now);
    end.setMonth(end.getMonth() + config.DEFAULT_SYNC_MONTHS);

    logger.debug('Fetching events from Google Calendar', {
      userId,
      timeRange: { start: start.toISOString(), end: end.toISOString() },
    });

    const response = await calendar.events.list({
      calendarId: config.GOOGLE_CALENDAR_PRIMARY_ID,
      timeMin: start.toISOString(),
      timeMax: end.toISOString(),
      singleEvents: true,
      orderBy: 'startTime',
    });

    const googleEvents = response.data.items || [];
    logger.debug('Fetched events from Google Calendar', {
      userId,
      eventCount: googleEvents.length,
    });

    // Prepare database operations
    const upsertOperations = googleEvents
      .filter((event) => Boolean(event.id))
      .map((event) => {
        const eventId = event.id as string;
        const title = event.summary || '';
        const eventStart = new Date(event.start?.dateTime || (event.start?.date as string));
        const eventEnd = new Date(event.end?.dateTime || (event.end?.date as string));

        return prisma.event.upsert({
          where: { googleEventId: eventId },
          update: { title, start: eventStart, end: eventEnd },
          create: { userId, title, start: eventStart, end: eventEnd, googleEventId: eventId },
        });
      });

    const createOperations = googleEvents
      .filter((event) => !event.id)
      .map((event) => {
        const title = event.summary || '';
        const eventStart = new Date(event.start?.dateTime || (event.start?.date as string));
        const eventEnd = new Date(event.end?.dateTime || (event.end?.date as string));

        return prisma.event.create({
          data: { userId, title, start: eventStart, end: eventEnd },
        });
      });

    // Execute all operations in a transaction
    await prisma.$transaction([...upsertOperations, ...createOperations]);

    logger.info('User event sync completed successfully', {
      userId,
      syncedEvents: googleEvents.length,
      upserts: upsertOperations.length,
      creations: createOperations.length,
    });

    return googleEvents.length;
  } catch (error) {
    logger.error('User event sync failed', {
      userId,
      error: (error as Error).message,
    });
    throw error;
  }
}
