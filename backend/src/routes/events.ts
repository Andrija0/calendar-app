import { Router } from 'express';
import type { Request, Response } from 'express';
import prisma from '../utils/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { getGoogleCalendar } from '../services/google.js';

const router = Router();

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const { rangeDays = '7', startDate } = req.query as { rangeDays?: string; startDate?: string };
    const startInput = startDate ? new Date(startDate) : new Date();
    const start = new Date(startInput);
    start.setHours(0, 0, 0, 0);

    const range = Number(rangeDays);
    const end = new Date(start);
    end.setDate(end.getDate() + (range - 1));
    end.setHours(23, 59, 59, 999);

    const userId = req.session?.userId as string;

    const events = await prisma.event.findMany({
      where: { userId, start: { gte: start }, end: { lte: end } },
      orderBy: { start: 'asc' },
    });

    res.json({ events });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load events' });
  }
});

router.post('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const { title, date, startTime, endTime } = req.body as {
      title: string;
      date: string;
      startTime: string;
      endTime: string;
    };

    const userId = req.session?.userId as string;
    const { accessToken, refreshToken } = req.session!;

    const start = new Date(`${date}T${startTime}:00`);
    const end = new Date(`${date}T${endTime}:00`);

    const calendar = getGoogleCalendar(accessToken, refreshToken);
    const created = await calendar.events.insert({
      calendarId: process.env.GOOGLE_CALENDAR_PRIMARY_ID || 'primary',
      requestBody: {
        summary: title,
        start: { dateTime: start.toISOString() },
        end: { dateTime: end.toISOString() },
      },
    });

    const googleEventId = created.data.id || undefined;

    const event = await prisma.event.create({
      data: { userId, title, start, end, googleEventId },
    });

    res.status(201).json({ event });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create event', message: (err as any)?.message });
  }
});

router.post('/refresh', requireAuth, async (_req: Request, res: Response) => {
  try {
    const userId = res.req.session?.userId as string;
    const { accessToken, refreshToken } = res.req.session!;

    const calendar = getGoogleCalendar(accessToken, refreshToken);

    const now = new Date();
    const start = new Date(now);
    start.setMonth(start.getMonth() - 3);
    const end = new Date(now);
    end.setMonth(end.getMonth() + 3);

    const list = await calendar.events.list({
      calendarId: process.env.GOOGLE_CALENDAR_PRIMARY_ID || 'primary',
      timeMin: start.toISOString(),
      timeMax: end.toISOString(),
      singleEvents: true,
      orderBy: 'startTime',
    });

    const items = list.data.items || [];

    const upserts = items
      .filter((event) => Boolean(event.id))
      .map((event) => {
        const eid = event.id as string;
        const title = event.summary || '';
        const s = new Date(event.start?.dateTime || (event.start?.date as string));
        const t = new Date(event.end?.dateTime || (event.end?.date as string));

        return prisma.event.upsert({
          where: { googleEventId: eid },
          update: { title, start: s, end: t },
          create: { userId, title, start: s, end: t, googleEventId: eid },
        });
      });

    const creations = items
      .filter((event) => !event.id)
      .map((event) => {
        const title = event.summary || '';
        const s = new Date(event.start?.dateTime || (event.start?.date as string));
        const t = new Date(event.end?.dateTime || (event.end?.date as string));

        return prisma.event.create({ data: { userId, title, start: s, end: t } });
      });

    const googleIds = items.filter((event) => event.id).map((event) => event.id as string);
    const deletions = prisma.event.deleteMany({
      where: {
        userId,
        googleEventId: {
          notIn: googleIds.length ? googleIds : ['__none__'],
          not: null,
        },
        start: { gte: start },
        end: { lte: end },
      },
    });

    await prisma.$transaction([...upserts, ...creations, deletions]);

    const events = await prisma.event.findMany({ where: { userId }, orderBy: { start: 'asc' } });

    res.json({ events });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to refresh events', message: (err as Error)?.message });
  }
});

router.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.session?.userId as string;
    const { accessToken, refreshToken } = req.session!;
    const id = req.params.id;

    const event = await prisma.event.findFirst({ where: { id, userId } });
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    if (event.googleEventId) {
      try {
        const calendar = getGoogleCalendar(accessToken, refreshToken);
        await calendar.events.delete({
          calendarId: process.env.GOOGLE_CALENDAR_PRIMARY_ID || 'primary',
          eventId: event.googleEventId,
        });
      } catch (e) {
        console.warn('Failed to delete Google event', e);
      }
    }

    await prisma.event.delete({ where: { id } });

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete event' });
  }
});

export default router;
