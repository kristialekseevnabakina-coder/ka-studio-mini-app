
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({
      error: "Server configuration error"
    });
  }

  const {
    service_id,
    starts_at,
    client_name,
    client_phone,
    telegram_user_id
  } = req.body || {};

  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (!uuidPattern.test(service_id || "")) {
    return res.status(400).json({
      error: "Invalid service_id"
    });
  }

  if (
    typeof starts_at !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(starts_at) ||
    !Number.isFinite(Date.parse(starts_at))
  ) {
    return res.status(400).json({
      error: "Invalid starts_at"
    });
  }

  if (
    client_name != null &&
    (typeof client_name !== "string" || client_name.length > 100)
  ) {
    return res.status(400).json({
      error: "Invalid client_name"
    });
  }

  if (
    client_phone != null &&
    (typeof client_phone !== "string" || client_phone.length > 30)
  ) {
    return res.status(400).json({
      error: "Invalid client_phone"
    });
  }

  if (
    telegram_user_id != null &&
    !Number.isSafeInteger(telegram_user_id)
  ) {
    return res.status(400).json({
      error: "Invalid telegram_user_id"
    });
  }

  const baseUrl = supabaseUrl
    .replace(/\/+$/, "")
    .replace(/\/rest\/v1$/, "");

  try {
    const response = await fetch(
      `${baseUrl}/rest/v1/rpc/create_booking`,
      {
        method: "POST",
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({
          p_service_id: service_id,
          p_starts_at: starts_at,
          p_client_name: client_name || null,
          p_client_phone: client_phone || null,
          p_telegram_user_id: telegram_user_id || null
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      const message = result.message || result.details || "";

      if (
        message.includes("slot_unavailable") ||
        message.includes("outside_working_hours") ||
        message.includes("service_unavailable") ||
        message.includes("masters_unavailable")
      ) {
        return res.status(409).json({
          error: "slot_unavailable"
        });
      }

      if (
        message.includes("invalid_input") ||
        message.includes("invalid_start_time")
      ) {
        return res.status(400).json({
          error: "invalid_booking"
        });
      }

      console.error("Booking API error:", response.status);

      return res.status(500).json({
        error: "Booking failed"
      });
    }

    return res.status(200).json(result);

  } catch (error) {
    console.error("Booking request failed");

    return res.status(500).json({
      error: "Internal server error"
    });
  }
}
