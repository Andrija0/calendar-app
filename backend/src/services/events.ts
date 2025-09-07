import prisma from '../utils/prisma.js';
import { getGoogleCalendar } from './google.js';
import { config } from '../config/index.js';
import type { Event } from '../types/database.js';

export interface CreateEventData {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  timezone?: string;
}

export interface EventFilters {
  rangeDays?: string;
  startDate?: string;
}

export interface DateRange {
  start: Date;
  end: Date;
}

export class EventsService {
  /**
   * Gets events for a user within a specified date range
   */
  static async getUserEvents(userId: string, filters: EventFilters = {}): Promise<Event[]> {
    const { start, end } = this.parseDateRange(filters);

    return prisma.event.findMany({
      where: {
        userId,
        start: { gte: start },
        end: { lte: end },
      },
      orderBy: { start: 'asc' },
    });
  }

  /**
   * Creates a new event both locally and in Google Calendar
   */
  static async createEvent(
    userId: string,
    eventData: CreateEventData,
    accessToken: string,
    refreshToken?: string,
  ): Promise<Event> {
    const { title, date, startTime, endTime, timezone } = eventData;

    // Use client timezone or fall back to server timezone
    const userTimezone = timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;

    const startDateTime = `${date}T${startTime}:00`;
    const endDateTime = `${date}T${endTime}:00`;

    // Create event in Google Calendar
    const calendar = getGoogleCalendar(accessToken, refreshToken);
    const googleEvent = await calendar.events.insert({
      calendarId: config.GOOGLE_CALENDAR_PRIMARY_ID,
      requestBody: {
        summary: title,
        start: {
          dateTime: startDateTime,
          timeZone: userTimezone,
        },
        end: {
          dateTime: endDateTime,
          timeZone: userTimezone,
        },
      },
    });

    // Parse dates from Google response or fallback to provided dates
    const start = googleEvent.data.start?.dateTime
      ? new Date(googleEvent.data.start.dateTime)
      : new Date(`${startDateTime}Z`);

    const end = googleEvent.data.end?.dateTime
      ? new Date(googleEvent.data.end.dateTime)
      : new Date(`${endDateTime}Z`);

    return prisma.event.create({
      data: {
        userId,
        title,
        start,
        end,
        googleEventId: googleEvent.data.id || undefined,
      },
    });
  }

  /**
   * Deletes an event both locally and from Google Calendar
   */
  static async deleteEvent(
    eventId: string,
    userId: string,
    accessToken: string,
    refreshToken?: string,
  ): Promise<void> {
    const event = await prisma.event.findFirst({
      where: { id: eventId, userId },
    });

    if (!event) {
      throw new Error('Event not found');
    }

    // Delete from Google Calendar if it has a Google Event ID
    if (event.googleEventId) {
      try {
        const calendar = getGoogleCalendar(accessToken, refreshToken);
        await calendar.events.delete({
          calendarId: config.GOOGLE_CALENDAR_PRIMARY_ID,
          eventId: event.googleEventId,
        });
      } catch (error) {
        console.warn('Failed to delete Google event:', error);
      }
    }

    // Delete from local database
    await prisma.event.delete({ where: { id: eventId } });
  }

  /**
   * Refreshes events by syncing with Google Calendar
   */
  static async refreshUserEvents(
    userId: string,
    accessToken: string,
    refreshToken?: string,
  ): Promise<Event[]> {
    const calendar = getGoogleCalendar(accessToken, refreshToken);
    const { start, end } = this.getSyncDateRange();

    const response = await calendar.events.list({
      calendarId: config.GOOGLE_CALENDAR_PRIMARY_ID,
      timeMin: start.toISOString(),
      timeMax: end.toISOString(),
      singleEvents: true,
      orderBy: 'startTime',
    });

    const googleEvents = response.data.items || [];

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

    // Delete events that are no longer in Google Calendar
    const googleEventIds = googleEvents
      .filter((event) => event.id)
      .map((event) => event.id as string);

    const deleteOperation = prisma.event.deleteMany({
      where: {
        userId,
        googleEventId: {
          notIn: googleEventIds.length ? googleEventIds : ['__none__'],
          not: null,
        },
        start: { gte: start },
        end: { lte: end },
      },
    });

    // Execute all operations in a transaction
    await prisma.$transaction([...upsertOperations, ...createOperations, deleteOperation]);

    // Return all user events
    return prisma.event.findMany({
      where: { userId },
      orderBy: { start: 'asc' },
    });
  }

  /**
   * Parses date range from query parameters
   */
  private static parseDateRange(filters: EventFilters): DateRange {
    const { rangeDays = '7', startDate } = filters;

    const startInput = startDate ? new Date(startDate) : new Date();
    const start = new Date(startInput);
    start.setHours(0, 0, 0, 0);

    const range = Number(rangeDays);
    const end = new Date(start);
    end.setDate(end.getDate() + (range - 1));
    end.setHours(23, 59, 59, 999);

    return { start, end };
  }

  /**
   * Gets date range for syncing (3 months before and after current date)
   */
  private static getSyncDateRange(): DateRange {
    const now = new Date();
    const start = new Date(now);
    start.setMonth(start.getMonth() - 3);
    const end = new Date(now);
    end.setMonth(end.getMonth() + 3);

    return { start, end };
  }
}
