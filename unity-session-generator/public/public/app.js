const $ = id => document.getElementById(id);

let currentType = "session";
let countdownTimer = null;

const titles = {
  session: "📢 Объявление о начале игровой сессии",
  recruitment: "📋 Объявление о наборе в организацию",
  event: "🎉 Объявление о мероприятии"
};

function departments() {
  return [...document.querySelectorAll("#departments input:checked")].map(x => x.value);
}

function getStartDate() {
  const dateValue = $("date").value;
  const timeValue = $("time").value;
  if (!dateValue || !timeValue) return null;

  // Interpret the selected date/time in the visitor's local timezone.
  const start = new Date(`${dateValue}T${timeValue}:00`);
  return Number.isNaN(start.getTime()) ? null : start;
}

function formatRemaining(ms) {
  if (ms <= 0) return "Сессия уже началась";
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts = [];
  if (days) parts.push(`${days} д.`);
  if (hours || days) parts.push(`${hours} ч.`);
  parts.push(`${minutes} мин.`);
  parts.push(`${seconds} сек.`);
  return parts.join(" ");
}

function refreshCountdown() {
  const start = getStartDate();
  if (!start) {
    $("p-date").textContent = "Выберите дату";
    $("p-countdown").textContent = "Выберите дату и время";
    return;
  }

  $("p-date").textContent = new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  }).format(start);

  $("p-countdown").textContent = formatRemaining(start.getTime() - Date.now());
}

function refresh() {
  $("p-time").textContent = $("time").value || "—";
  $("p-location").textContent = $("location").value || "—";
  $("p-weather").textContent = $("weather").value || "не указана";
  $("weather-line").style.display = $("weather").value.trim() ? "" : "none";
  $("preview-title").textContent = titles[currentType];

  const list = departments();
  $("chosen-count").textContent = `${list.length} выбрано`;
  $("p-departments").innerHTML = "";
  list.forEach(name => {
    const li = document.createElement("li");
    li.textContent = name;
    $("p-departments").appendChild(li);
  });

  $("p-description").textContent = $("description").value;
  $("p-description").style.display = $("description").value.trim() ? "" : "none";
  refreshCountdown();
}

document.querySelectorAll("#templates button").forEach(button => {
  button.addEventListener("click", () => {
    currentType = button.dataset.type;
    document.querySelectorAll("#templates button").forEach(item => {
      item.classList.toggle("active", item === button);
    });
    refresh();
  });
});

["date", "time", "location", "weather", "description"].forEach(id => {
  $(id).addEventListener("input", refresh);
  $(id).addEventListener("change", refresh);
});
$("departments").addEventListener("change", refresh);

function toast(message, error = false) {
  const el = $("toast");
  el.textContent = message;
  el.classList.toggle("error", error);
  el.classList.add("show");
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => el.classList.remove("show"), 3500);
}

function setDefaultDate() {
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
  $("date").value = localDate;
}

$("reset").addEventListener("click", () => {
  setDefaultDate();
  $("time").value = "18:30";
  $("location").value = "Зарайск, Московская область";
  $("weather").value = "-10 градусов, гололёд, метель";
  $("description").value = "";
  document.querySelectorAll("#departments input").forEach((item, index) => {
    item.checked = index < 4;
  });

  currentType = "session";
  document.querySelectorAll("#templates button").forEach(item => {
    item.classList.toggle("active", item.dataset.type === currentType);
  });

  refresh();
  toast("Форма сброшена");
});

$("send").addEventListener("click", async () => {
  const button = $("send");
  const start = getStartDate();

  const data = {
    type: currentType,
    date: $("date").value,
    time: $("time").value,
    startsAt: start ? start.toISOString() : "",
    location: $("location").value,
    weather: $("weather").value,
    description: $("description").value,
    departments: departments()
  };

  if (!data.date || !data.time || !data.location.trim()) {
    return toast("Укажите дату, время и игровую зону.", true);
  }
  if (!data.departments.length) {
    return toast("Выберите хотя бы один департамент.", true);
  }
  if (!start || start.getTime() <= Date.now()) {
    return toast("Выберите дату и время в будущем.", true);
  }

  button.disabled = true;
  button.querySelector("span").textContent = "Отправляем...";

  try {
    const response = await fetch("/api/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Ошибка отправки");
    toast("✓ Красивое объявление отправлено в Discord");
  } catch (error) {
    toast(error.message || "Не удалось отправить объявление", true);
  } finally {
    button.disabled = false;
    button.querySelector("span").textContent = "Отправить в Discord";
  }
});

setDefaultDate();
refresh();
countdownTimer = window.setInterval(refreshCountdown, 1000);
