
export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  const baseUrl = url.replace(/\/+$/, "").replace(/\/rest\/v1$/, "");

  if (!url || !key) {
    return res.status(500).json({ error: "Server configuration error" });
  }

  try {
    const response = await fetch(
      `${baseUrl}/rest/v1/services?select=id,name,description,duration_minutes,price_rub&is_active=eq.true&order=name.asc`,
      {
        headers: {
          apikey: key,
          Accept: "application/json"
        }
      }
    );

    if (!response.ok) {
  const details = await response.text();
  return res.status(502).json({
    error: "Supabase error",
    status: response.status,
    details: details
  });
}

    const services = await response.json();

    return res.status(200).json(services);
  } catch (error) {
    return res.status(500).json({ error: "Internal server error" });
  }
}
