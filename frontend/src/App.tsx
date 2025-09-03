import { useEffect, useMemo, useState } from "react";
import {
  createEvent,
  getLoginUrl,
  getMe,
  listEvents,
  refreshEvents,
  deleteEvent,
  logout,
} from "./api";
import { format, startOfWeek } from "date-fns";

type Event = { id: string; title: string; start: string; end: string };

function groupEvents(events: Event[], range: number) {
  if (range === 30) {
    const byWeek: Record<string, Event[]> = {};
    for (const event of events) {
      const date = new Date(event.start);
      const wk = format(startOfWeek(date, { weekStartsOn: 1 }), "yyyy-MM-dd");
      (byWeek[wk] ||= []).push(event);
    }
    const keys = Object.keys(byWeek).sort();
    return keys.map((key) => ({
      label: `Week of ${key}`,
      items: byWeek[key].sort(
        (a, b) => +new Date(a.start) - +new Date(b.start)
      ),
    }));
  }
  const byDay: Record<string, Event[]> = {};
  for (const event of events) {
    const key = format(new Date(event.start), "yyyy-MM-dd");
    (byDay[key] ||= []).push(event);
  }
  const keys = Object.keys(byDay).sort();
  return keys.map((key) => ({
    label: key,
    items: byDay[key].sort((a, b) => +new Date(a.start) - +new Date(b.start)),
  }));
}

export default function App() {
  const [auth, setAuth] = useState<{
    authenticated: boolean;
    user?: { email: string; name: string };
  } | null>(null);
  const [range, setRange] = useState(7);
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    title: "",
    date: format(new Date(), "yyyy-MM-dd"),
    startTime: "09:00",
    endTime: "10:00",
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMe()
      .then(setAuth)
      .catch(() => setAuth({ authenticated: false }));
  }, []);

  useEffect(() => {
    if (!auth?.authenticated) return;
    setLoading(true);
    listEvents(range)
      .then((data) => setEvents(data.events || []))
      .finally(() => setLoading(false));
  }, [auth, range]);

  const grouped = useMemo(() => groupEvents(events, range), [events, range]);

  if (!auth) return <div style={{ padding: 24 }}>Loading...</div>;
  if (!auth.authenticated) {
    return (
      <div className="center-screen">
        <div className="card login-card section">
          <h2 style={{ marginBottom: 6 }}>Welcome</h2>
          <div className="muted" style={{ marginBottom: 16 }}>
            Sign in to view and manage your calendar
          </div>
          <a href={getLoginUrl()} style={{ textDecoration: "none" }}>
            <button className="btn btn-google">Continue with Google</button>
          </a>
        </div>
      </div>
    );
  }

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await createEvent(form);
      const data = await listEvents(range);
      setEvents(data.events || []);
    } catch (err: any) {
      setError(err?.message || "Failed to create event");
    }
  }

  async function onRefresh() {
    setLoading(true);
    try {
      await refreshEvents();
      const data = await listEvents(range);
      setEvents(data.events || []);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container">
      <div className="header">
        <h2>Calendar</h2>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ color: "var(--muted)", fontSize: 14 }}>
            {auth.user?.name || auth.user?.email}
          </span>
          <button
            className="btn"
            onClick={async () => {
              try {
                await logout();
                setAuth({ authenticated: false });
                setEvents([]);
              } catch {}
            }}
          >
            Logout
          </button>
        </div>
      </div>

      <div className="toolbar card section">
        <label>Range:</label>
        <select
          className="select"
          value={range}
          onChange={(e) => setRange(Number(e.target.value))}
        >
          <option value={1}>1 day</option>
          <option value={7}>7 days</option>
          <option value={30}>30 days</option>
        </select>
        <button className="btn" onClick={onRefresh} disabled={loading}>
          {loading ? (
            <>
              <span className="spinner" /> Refreshing...
            </>
          ) : (
            "Refresh from Google"
          )}
        </button>
      </div>

      <form onSubmit={onCreate} className="form-grid card section">
        <input
          placeholder="Title"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          required
        />
        <input
          type="date"
          value={form.date}
          onChange={(e) => setForm({ ...form, date: e.target.value })}
          required
        />
        <input
          type="time"
          value={form.startTime}
          onChange={(e) => setForm({ ...form, startTime: e.target.value })}
          required
        />
        <input
          type="time"
          value={form.endTime}
          onChange={(e) => setForm({ ...form, endTime: e.target.value })}
          required
        />
        <button className="btn btn-primary" type="submit">
          Add
        </button>
      </form>

      {error && (
        <div
          className="card section"
          style={{ marginTop: 12, color: "#b91c1c" }}
        >
          {error}
        </div>
      )}

      <div className="card section">
        {grouped.map((g) => (
          <div key={g.label} style={{ marginBottom: 16 }}>
            <h3>{g.label}</h3>
            <ul>
              {g.items.map((e) => (
                <li className="event" key={e.id}>
                  <span className="event-title">{e.title}</span>
                  <span className="event-time">
                    {format(new Date(e.start), "PPpp")} →{" "}
                    {format(new Date(e.end), "PPpp")}
                  </span>
                  <button
                    className="btn"
                    aria-label="Delete event"
                    title="Delete event"
                    onClick={async () => {
                      try {
                        await deleteEvent(e.id);
                        const data = await listEvents(range);
                        setEvents(data.events || []);
                      } catch (err: any) {
                        setError(err?.message || "Failed to delete event");
                      }
                    }}
                    style={{ marginLeft: 12 }}
                  >
                    x
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
