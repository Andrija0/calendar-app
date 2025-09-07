import prisma from '../utils/prisma.js';
import { getGoogleCalendar } from './google.js';
import { config } from '../config/index.js';

export async function syncUserEvents(userId: string, accessToken: string, refreshToken?: string) {
  const calendar = getGoogleCalendar(accessToken, refreshToken);

  const now = new Date();
  const start = new Date(now);
  start.setMonth(start.getMonth() - 3);
  const end = new Date(now);
  end.setMonth(end.getMonth() + 3);

  const list = await calendar.events.list({
    calendarId: config.GOOGLE_CALENDAR_PRIMARY_ID,
    timeMin: start.toISOString(),
    timeMax: end.toISOString(),
    singleEvents: true,
    orderBy: 'startTime',
  });

  const items = list.data.items || [];

  const upserts = items
    .filter((event) => Boolean(event.id))
    .map((event) => {
      const eventId = event.id as string;
      const title = event.summary || '';
      const start = new Date(event.start?.dateTime || (event.start?.date as string));
      const end = new Date(event.end?.dateTime || (event.end?.date as string));

      return prisma.event.upsert({
        where: { googleEventId: eventId },
        update: { title, start: start, end: end },
        create: { userId, title, start: start, end: end, googleEventId: eventId },
      });
    });

  const creations = items
    .filter((event) => !event.id)
    .map((event) => {
      const title = event.summary || '';
      const start = new Date(event.start?.dateTime || (event.start?.date as string));
      const end = new Date(event.end?.dateTime || (event.end?.date as string));

      return prisma.event.create({ data: { userId, title, start: start, end: end } });
    });

  await prisma.$transaction([...upserts, ...creations]);

  return items.length;
}
