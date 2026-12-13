
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("K&A Studio bot is running");
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    return res.status(500).send("Bot token is not configured");
  }

  const message = req.body?.message;
  const chatId = message?.chat?.id;
  const text = message?.text || "";

  if (!chatId) {
    return res.status(200).send("OK");
  }

  if (text === "/start") {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: "Добро пожаловать в K & A Studio! ✨\n\nБот подключён. Скоро здесь появится онлайн-запись."
      })
    });
  }

  return res.status(200).send("OK");
}
