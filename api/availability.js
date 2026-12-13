
const TIME_ZONE = "Europe/Moscow";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const date = req.query.date;
  const serviceId = req.query.service_id;

  if (
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    typeof serviceId !== "string" ||
    !/^[0-9a-f-]{36}$/i.test(serviceId)
  ) {
    return res.status(400).json({ error: "Invalid date or service_id" });
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;

  if (!url || !key) {
    return res.status(500).json({ error: "Server configuration error" });
  }

  const baseUrl = url.replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    Accept: "application/json"
  };

  try {
    const serviceResponse = await fetch(
      `${baseUrl}/rest/v1/services?select=id,duration_minutes,is_active&id=eq.${serviceId}&limit=1`,
      { headers }
    );

    if (!serviceResponse.ok) {
      return res.status(502).json({ error: "Could not load service" });
    }

    const services = await serviceResponse.json();
    const service = services[0];

    if (!service || !service.is_active) {
      return res.status(404).json({ error: "Service not found" });
    }

    const [year, month, day] = date.split("-").map(Number);
    const requestedDate = new Date(Date.UTC(year, month - 1, day));

    if (
      requestedDate.getUTCFullYear() !== year ||
      requestedDate.getUTCMonth() !== month - 1 ||
      requestedDate.getUTCDate() !== day
    ) {
      return res.status(400).json({ error: "Invalid date" });
    }

    const weekday = requestedDate.getUTCDay();
    const nextDate = new Date(Date.UTC(year, month - 1, day + 1));
    const nextDateString = nextDate.toISOString().slice(0, 10);
const previousDate = new Date(Date.UTC(year, month - 1, day - 1));
const previousDateString = previousDate.toISOString().slice(0, 10);
    const mastersResponse = await fetch(
      `${baseUrl}/rest/v1/master_services?select=master_id,masters!inner(is_active)&service_id=eq.${serviceId}`,
      { headers }
    );

    if (!mastersResponse.ok) {
  const details = await mastersResponse.text();
  return res.status(502).json({
    error: "Could not load assigned masters",
    status: mastersResponse.status,
    details
  });
}

    const assignments = await mastersResponse.json();
    const masterIds = [
      ...new Set(
        assignments
          .filter(item => item.masters?.is_active !== false)
          .map(item => item.master_id)
      )
    ];

    if (!masterIds.length) {
      return res.status(200).json({ date, slots: [] });
    }

    const ids = `in.(${masterIds.join(",")})`;

    const [hoursResponse, resourcesResponse] = await Promise.all([
      fetch(
        `${baseUrl}/rest/v1/working_hours?select=master_id,weekday,opens_at,closes_at,is_day_off&master_id=${ids}&weekday=eq.${weekday}`,
        { headers }
      ),
      fetch(
        `${baseUrl}/rest/v1/appointment_resources?select=master_id,starts_at,ends_at&master_id=${ids}&status=in.(pending,confirmed)&starts_at=lt.${date}T21:00:00Z&ends_at=gt.${previousDateString}T21:00:00Z`,
        { headers }
      )
    ]);

    if (!hoursResponse.ok || !resourcesResponse.ok) {
      return res.status(502).json({ error: "Could not load availability data" });
    }

    const [hours, resources] = await Promise.all([
      hoursResponse.json(),
      resourcesResponse.json()
    ]);

    const slots = [];
    const duration = service.duration_minutes;
    const dayStart = Date.parse(`${date}T00:00:00+03:00`);
    const now = Date.now();

    for (let minutes = 6 * 60; minutes + duration <= 20 * 60; minutes += 30) {
      const start = dayStart + minutes * 60_000;
      const end = start + duration * 60_000;

      if (start <= now) continue;

      const freeMasters = masterIds.filter(masterId => {
        const schedule = hours.find(
          item => item.master_id === masterId && !item.is_day_off
        );

        if (!schedule) return false;

        const [openHour, openMinute] = schedule.opens_at.split(":").map(Number);
        const [closeHour, closeMinute] = schedule.closes_at.split(":").map(Number);
        const opens = dayStart + (openHour * 60 + openMinute) * 60_000;
        const closes = dayStart + (closeHour * 60 + closeMinute) * 60_000;

        if (start < opens || end > closes) return false;

        return !resources.some(resource => {
          if (resource.master_id !== masterId) return false;

          const busyStart = Date.parse(resource.starts_at);
          const busyEnd = Date.parse(resource.ends_at);

          return start < busyEnd && end > busyStart;
        });
      });

      if (freeMasters.length === masterIds.length) {
        slots.push({
          time: new Date(start).toISOString(),
          label: new Date(start).toLocaleTimeString("ru-RU", {
            timeZone: TIME_ZONE,
            hour: "2-digit",
            minute: "2-digit"
          })
        });
      }
    }

    return res.status(200).json({ date, slots });
  } catch (error) {
    return res.status(500).json({ error: "Internal server error" });
  }
}
