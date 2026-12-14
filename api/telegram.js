
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("K&A Studio bot is running");
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    console.error("TELEGRAM_BOT_TOKEN is missing");
    return res.status(500).send("Bot token is not configured");
  }

  try {
    const message = req.body?.message;
    const chatId = message?.chat?.id;
    const text = message?.text || "";

    if (!chatId) {
      return res.status(200).send("OK");
    }

    const command = text.trim().split(/\s+/)[0].split("@")[0];

    if (command === "/start") {
      const response = await fetch(
        `https://api.telegram.org/bot${token}/sendMessage`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            chat_id: chatId,
            text: "Добро пожаловать в K & A Studio! ✨\n\nБот подключён. Скоро здесь появится онлайн-запись."
          })
        }
      );

      if (!response.ok) {
        const error = await response.text();
        console.error("Telegram error:", error);
        return res.status(500).send("Telegram send error");
      }
    }

    return res.status(200).send("OK");

  } catch (error) {
    console.error("Webhook error:", error);
    return res.status(500).send("Internal server error");
  }
}
