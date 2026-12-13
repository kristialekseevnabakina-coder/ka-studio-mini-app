
export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).send("Method not allowed");
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const site = "https://ka-studio-mini-app.vercel.app";

  if (!token) {
    return res.status(500).send("Bot token is missing");
  }

  const result = await fetch(
    `https://api.telegram.org/bot${token}/setWebhook`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: `${site}/api/telegram`
      })
    }
  );

  const data = await result.json();

  return res.status(result.ok ? 200 : 500).json(data);
}
