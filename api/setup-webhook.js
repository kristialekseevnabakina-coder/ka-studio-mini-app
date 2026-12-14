
export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).send("Method not allowed");
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    return res.status(500).send("Bot token is missing");
  }

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${token}/getWebhookInfo`
    );

    const data = await response.json();

    return res.status(response.ok ? 200 : 500).json(data);
  } catch (error) {
    console.error("Webhook diagnostic error:", error);
    return res.status(500).send("Diagnostic failed");
  }
}
