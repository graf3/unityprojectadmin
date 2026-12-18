require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");

const app = express();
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
  if (!webhook) {
    return res.status(503).json({ error: "На сервере не настроен Discord webhook." });
  }

  let parsedWebhook;
  try {
    parsedWebhook = new URL(webhook);
  } catch {
    return res.status(500).json({ error: "Некорректная настройка webhook." });
  }

  if (
    parsedWebhook.protocol !== "https:" ||
    parsedWebhook.hostname !== "discord.com" ||
    !parsedWebhook.pathname.startsWith("/api/webhooks/")
  ) {
    return res.status(500).json({ error: "Разрешены только Discord webhook URL." });
  }

  const body = req.body || {};
  const allowedTypes = ["session", "recruitment", "event"];
  const type = allowedTypes.includes(body.type) ? body.type : "session";

  const clean = (value, max = 180) =>
    String(value ?? "")
      .replace(/[\u0000-\u001f]/g, " ")
      .replace(/@everyone|@here/g, "")
      .trim()
      .slice(0, max);

  const templates = {
    session: {
      title: "🎮 Объявление о начале игровой сессии",
      intro: "Приглашаем всех желающих принять участие в игровой сессии UNITY PROJECT!"
    },
    recruitment: {
      title: "📋 Объявление о наборе в организацию",
      intro: "Открыт набор! Ознакомьтесь с информацией и отметьте своё участие."
    },
    event: {
      title: "🎉 Объявление о мероприятии",
      intro: "Приглашаем вас принять участие в мероприятии UNITY PROJECT!"
    }
  };

  const time = clean(body.time, 40);
  const location = clean(body.location, 120);
  const weather = clean(body.weather, 120);
  const description = clean(body.description, 700);
  const departments = Array.isArray(body.departments)
    ? body.departments.slice(0, 10).map(item => clean(item, 60)).filter(Boolean)
    : [];

  // Frontend should send startsAt as an ISO date string, e.g.
  // new Date(dateTimeLocalInputValue).toISOString()
  const startsAtRaw = clean(body.startsAt, 80);
  let startsAt = null;

  if (startsAtRaw) {
    const parsedDate = new Date(startsAtRaw);
    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({
        error: "Некорректная дата начала. Передайте startsAt в формате ISO."
      });
    }
    startsAt = parsedDate;
  }

  if (!time || !location) {
    return res.status(400).json({ error: "Укажите время и игровую зону." });
  }

  if (departments.length === 0) {
    return res.status(400).json({ error: "Выберите хотя бы один департамент." });
  }

  const fields = [
    {
      name: "🕒 ВРЕМЯ НАЧАЛА",
      value: startsAt
        ? `<t:${Math.floor(startsAt.getTime() / 1000)}:t> · <t:${Math.floor(startsAt.getTime() / 1000)}:D>`
        : time,
      inline: true
    },
    {
      name: "📍 ИГРОВАЯ ЗОНА",
      value: location,
      inline: true
    }
  ];

  if (startsAt) {
    const unix = Math.floor(startsAt.getTime() / 1000);
    fields.push({
      name: "⏳ ДО НАЧАЛА СЕССИИ",
      value: `<t:${unix}:R>`,
      inline: false
    });
  }

  if (weather) {
    fields.push({
      name: "🌨️ ПОГОДНЫЕ УСЛОВИЯ",
      value: weather,
      inline: false
    });
  }

  fields.push({
    name: "🏢 ДОСТУПНЫЕ ДЕПАРТАМЕНТЫ",
    value: departments.map(department => `• ${department}`).join("\n").slice(0, 1024),
    inline: false
  });

  if (description) {
    fields.push({
      name: "📝 ДОПОЛНИТЕЛЬНАЯ ИНФОРМАЦИЯ",
      value: description,
      inline: false
    });
  }

  const embed = {
    title: templates[type].title,
    description: `${templates[type].intro}\n\n☑️ Отметьте своё участие — будем рады видеть каждого!`,
    color: 0x5865F2,
    fields,
    footer: {
      text: "UNITY PROJECT • SESSION SYSTEM"
    },
    timestamp: new Date().toISOString()
  };

  try {
    const response = await fetch(`${webhook}?wait=true`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: "@everyone",
        embeds: [embed],
        allowed_mentions: { parse: ["everyone"] }
      })
    });

    if (!response.ok) {
      const detail = await response.text();
      console.error("Discord webhook error:", response.status, detail.slice(0, 500));
      return res.status(502).json({
        error: "Discord не принял сообщение. Проверьте webhook и права канала."
      });
    }

    const discordMessage = await response.json().catch(() => null);
    return res.json({
      ok: true,
      messageId: discordMessage?.id || null,
      countdownEnabled: Boolean(startsAt)
    });
  } catch (error) {
    console.error("Send error:", error.message);
    return res.status(502).json({ error: "Не удалось связаться с Discord." });
  }
});

app.get("*", (_req, res) =>
  res.sendFile(path.join(__dirname, "public", "index.html"))
);

app.listen(PORT, () =>
  console.log(`UNITY Session Generator listening on ${PORT}`)
);
