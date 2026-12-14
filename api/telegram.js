export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("K&A Studio bot is running");
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY;

  if (!token || !supabaseUrl || !supabaseKey) {
    return res.status(500).send("Server configuration error");
  }

  const message = req.body?.message;
  const chatId = message?.chat?.id;
  const telegramUserId = message?.from?.id;
  const text = message?.text || "";

  if (!chatId || !telegramUserId) {
    return res.status(200).send("OK");
  }

  if (text === "/start") {
    const baseUrl = supabaseUrl.replace(/\/+$/, "");

    const response = await fetch(
      `${baseUrl}/rest/v1/studio_admins?select=master_id&telegram_user_id=eq.${telegramUserId}`,
      {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`
        }
      }
    );

    if (!response.ok) {
      return res.status(500).send("Database error");
    }

    const admins = await response.json();

    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: admins.length
          ? "Добро пожаловать! ✨ Вы подключены к уведомлениям K & A Studio."
          : "Добро пожаловать в K & A Studio! ✨\n\nБот подключён. Для настройки уведомлений обратитесь к администратору студии."
      })
    });
  }

  return res.status(200).send("OK");
}
