
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("K&A Studio bot is running");
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    console.error("Telegram token is missing");
    return res.status(500).send("Bot token missing");
  }

  try {
    const message = req.body?.message;
    const chatId = message?.chat?.id;
    const userId = message?.from?.id;
    const chatType = message?.chat?.type;
    const text = message?.text || "";

    if (!chatId || !userId) {
      return res.status(200).send("OK");
    }

    const command = text.trim().split(/\s+/)[0].split("@")[0];
    let reply = null;

    if (command === "/myid") {
      reply = `Ваш Telegram ID: ${userId}`;
    }

    if (command === "/start") {
      if (chatType !== "private") {
        reply = "Пожалуйста, откройте бота в личном чате.";
      } else {
        const supabaseUrl = process.env.SUPABASE_URL;
        const supabaseKey = process.env.SUPABASE_SECRET_KEY;

        if (!supabaseUrl || !supabaseKey) {
          console.error("Supabase configuration is missing");
          return res.status(500).send("Database configuration error");
        }

        const baseUrl = supabaseUrl.replace(/\/+$/, "");

        const dbResponse = await fetch(
          `${baseUrl}/rest/v1/studio_admins?select=master_id&telegram_user_id=eq.${userId}`,
          {
            headers: {
              apikey: supabaseKey,
              Authorization: `Bearer ${supabaseKey}`
            }
          }
        );

        if (!dbResponse.ok) {
          console.error("Supabase error:", await dbResponse.text());
          return res.status(500).send("Database error");
        }

        const admins = await dbResponse.json();

        reply = admins.length
          ? "Добро пожаловать! ✨\n\nВы подключены к уведомлениям K & A Studio."
          : "Добро пожаловать в K & A Studio! ✨\n\nВы пока не зарегистрированы как администратор студии.";
      }
    }

    if (reply) {
      const tgResponse = await fetch(
        `https://api.telegram.org/bot${token}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: chatId, text: reply })
        }
      );

      if (!tgResponse.ok) {
        console.error("Telegram error:", await tgResponse.text());
        return res.status(500).send("Telegram send error");
      }
    }

    return res.status(200).send("OK");
  } catch (error) {
    console.error("Webhook error:", error);
    return res.status(500).send("Internal server error");
  }
}
