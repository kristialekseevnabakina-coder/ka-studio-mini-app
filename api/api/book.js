
import crypto from "crypto";

function verifyTelegramInitData(initData, botToken) {
  if (!initData || !botToken) return null;

  const params = new URLSearchParams(initData);
  const receivedHash = params.get("hash");

  if (!receivedHash) return null;

  params.delete("hash");

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secretKey = crypto
    .createHmac("sha256", "WebAppData")
    .update(botToken)
    .digest();

  const calculatedHash = crypto
    .createHmac("sha256", secretKey)
    .update(dataCheckString)
    .digest("hex");

  const received = Buffer.from(receivedHash, "hex");
  const calculated = Buffer.from(calculatedHash, "hex");

  if (
    received.length !== calculated.length ||
    !crypto.timingSafeEqual(received, calculated)
  ) {
    return null;
  }

  const authDate = Number(params.get("auth_date"));

  if (
    !Number.isFinite(authDate) ||
    Date.now() / 1000 - authDate > 86400 ||
    authDate > Date.now() / 1000 + 60
  ) {
    return null;
  }

  try {
    return JSON.parse(params.get("user") || "null");
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY;
  const botToken = process.env.TELEGRAM_BOT_TOKEN;

  if (!supabaseUrl || !supabaseKey || !botToken) {
    return res.status(500).json({
      error: "Server configuration error"
    });
  }

  try {
    const {
      initData,
      service_id,
      starts_at,
      name,
      phone
    } = req.body || {};

    const telegramUser = verifyTelegramInitData(
      initData,
      botToken
    );

    if (!telegramUser?.id) {
      return res.status(401).json({
        error: "Invalid Telegram authorization"
      });
    }

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(service_id || "")) {
      return res.status(400).json({
        error: "Invalid service"
      });
    }

    if (
      typeof starts_at !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(starts_at) ||
      !Number.isFinite(Date.parse(starts_at))
    ) {
      return res.status(400).json({
        error: "Invalid date and time"
      });
    }

    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      name.trim().length > 100
    ) {
      return res.status(400).json({
        error: "Invalid client name"
      });
    }

    if (
      phone !== undefined &&
      phone !== null &&
      (typeof phone !== "string" || phone.length > 30)
    ) {
      return res.status(400).json({
        error: "Invalid phone"
      });
    }

    const baseUrl = supabaseUrl
      .replace(/\/+$/, "")
      .replace(/\/rest\/v1$/, "");

    const response = await fetch(
      `${baseUrl}/rest/v1/rpc/create_booking`,
      {
        method: "POST",
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          p_service_id: service_id,
          p_starts_at: starts_at,
          p_client_name: name.trim(),
          p_client_phone: phone || null,
          p_telegram_user_id: telegramUser.id
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      const errorMessage = result.message || "";

      if (
        errorMessage.includes("slot_unavailable") ||
        errorMessage.includes("exclusion")
      ) {
        return res.status(409).json({
          error: "slot_unavailable"
        });
      }

      if (
        errorMessage.includes("service_unavailable") ||
        errorMessage.includes("masters_unavailable") ||
        errorMessage.includes("outside_working_hours") ||
        errorMessage.includes("invalid_start_time")
      ) {
        return res.status(400).json({
          error: errorMessage
        });
      }

      return res.status(500).json({
        error: "Booking failed"
      });
    }

    return res.status(201).json(result);

  } catch (error) {
    return res.status(500).json({
      error: "Internal server error"
    });
  }
}
