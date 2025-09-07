import axios from "axios";
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";

export async function getMe() {
  const res = await axios.get(`${API_URL}/api/me`, { withCredentials: true });

  return res.data;
}

export function getLoginUrl() {
  return `${API_URL}/auth/google`;
}

export async function listEvents(rangeDays: number, startDate?: string) {
  const params: Record<string, string> = { rangeDays: String(rangeDays) };
  if (startDate) {
    params.startDate = startDate;
  }

  const res = await axios.get(`${API_URL}/api/events`, {
    params,
    withCredentials: true,
  });

  return res.data;
}

export async function createEvent(data: {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
}) {
  try {
    const dataWithTimezone = {
      ...data,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };

    const res = await axios.post(`${API_URL}/api/events`, dataWithTimezone, {
      withCredentials: true,
    });

    return res.data;
  } catch (err: any) {
    const message =
      err?.response?.data?.message ||
      err?.response?.data?.error ||
      "Failed to create event";

    throw new Error(message);
  }
}

export async function refreshEvents() {
  const res = await axios.post(`${API_URL}/api/events/refresh`, null, {
    withCredentials: true,
  });

  return res.data;
}

export async function deleteEvent(id: string) {
  try {
    const res = await axios.delete(`${API_URL}/api/events/${id}`, {
      withCredentials: true,
    });

    return res.data;
  } catch (err: any) {
    const message =
      err?.response?.data?.message ||
      err?.response?.data?.error ||
      "Failed to delete event";

    throw new Error(message);
  }
}

export async function logout() {
  const res = await axios.post(`${API_URL}/auth/logout`, null, {
    withCredentials: true,
  });

  return res.data;
}
