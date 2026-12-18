require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");

const app = express();
app.set("trust proxy", 1);
const PORT = process.env.PORT || 3000;
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "public")));

const limiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 8,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Слишком много отправок. Подождите минуту." }
});

app.get("/api/status", (_req, res) => {
  res.json({ configured: Boolean(process.env.DISCORD_WEBHOOK_URL) });
});

app.post("/api/send", limiter, async (req, res) => {
  const webhook = process.env.DISCORD_WEBHOOK_URL;
  if (!webhook) return res.status(503).json({ error: "На сервере не настроен Discord webhook." });

  let parsed;
  try { parsed = new URL(webhook); } catch { return res.status(500).json({ error: "Некорректная настройка webhook." }); }
  if (parsed.hostname !== "discord.com" || !parsed.pathname.startsWith("/api/webhooks/")) {
    return res.status(500).json({ error: "Разрешены только Discord webhook URL." });
  }

  const body = req.body || {};
  const allowedTypes = ["session", "recruitment", "event"];
  const type = allowedTypes.includes(body.type) ? body.type : "session";
  const clean = (v, max = 180) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
  const titleMap = {
    session: "📢 Объявление о начале игровой сессии",
    recruitment: "📋 Объявление о наборе в организацию",
    event: "🎉 Объявление о мероприятии"
  };
  const time = clean(body.time, 40);
  const location = clean(body.location, 120);
  const weather = clean(body.weather, 120);
  const description = clean(body.description, 700);
  const departments = Array.isArray(body.departments)
    ? body.departments.slice(0, 10).map(x => clean(x, 60)).filter(Boolean)
    : [];

  if (!time || !location) return res.status(400).json({ error: "Укажите время и игровую зону." });
  if (departments.length === 0) return res.status(400).json({ error: "Выберите хотя бы один департамент." });

  const lines = [
    "## " + titleMap[type],
    "",
    "🕒 **Время:** " + time,
    "📍 **Игровая зона:** " + location,
    ...(weather ? ["🌨️ **Погода:** " + weather] : []),
    "",
    "**Доступные департаменты:**",
    ...departments.map(d => "• " + d),
    ...(description ? ["", description] : []),
    "",
    "☑️ Поставьте реакцию или отметьте участие. Всех ждём!"
  ];
  const content = "@everyone\n" + lines.join("\n");
  try {
    const response = await fetch(webhook + "?wait=true", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, allowed_mentions: { parse: ["everyone"] } })
    });
    if (!response.ok) {
      const detail = await response.text();
      console.error("Discord webhook error:", response.status, detail.slice(0, 500));
      return res.status(502).json({ error: "Discord не принял сообщение. Проверьте webhook и права канала." });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("Send error:", err.message);
    res.status(502).json({ error: "Не удалось связаться с Discord." });
  }
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, () => console.log(`UNITY Session Generator listening on ${PORT}`));
