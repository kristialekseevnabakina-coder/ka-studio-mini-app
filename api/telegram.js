
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("K&A Studio bot is running");
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    console.error("Telegram token is missing");
    return res.status(500).send("Bot token is not configured");
  }

  try {
    const message = req.body?.message;
    const chatId = message?.chat?.id;
    const telegramUserId = message?.from?.id;
    const chatType = message?.chat?.type;
    const text = message?.text || "";

    if (!chatId || !telegramUserId) {
      return res.status(200).send("OK");
    }

    const command = text.trim().split(/\s+/)[0].split("@")[0];

    let reply = null;

    if (command === "/start") {
      reply =
        "Добро пожаловать в K & A Studio! ✨\n\nБот подключён. Скоро здесь появится онлайн-запись.\n\nЧтобы узнать свой ID, отправьте команду /myid.";
    }

    if (command === "/myid") {
      if (chatType !== "private") {
        reply = "Пожалуйста, отправьте /myid в личном чате с ботом.";
      } else {
        reply = `Ваш Telegram ID: ${telegramUserId}\n\nНе публикуйте его в открытых чатах.`;
      }
    }

    if (reply) {
      const response = await fetch(
        `https://api.telegram.org/bot${token}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text: reply
          })
        }
      );

      if (!response.ok) {
        console.error("Telegram send error:", await response.text());
        return res.status(500).send("Telegram send error");
      }
    }

    return res.status(200).send("OK");
  } catch (error) {
    console.error("Webhook error:", error);
    return res.status(500).send("Internal server error");
  }
}
