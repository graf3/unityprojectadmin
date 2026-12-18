const $ = id => document.getElementById(id);
let currentType = "session";
const titles = {
  session: "📢 Объявление о начале игровой сессии",
  recruitment: "📋 Объявление о наборе в организацию",
  event: "🎉 Объявление о мероприятии"
};
function departments() {
  return [...document.querySelectorAll('#departments input:checked')].map(x => x.value);
}
function refresh() {
  $('p-time').textContent = $('time').value || "—";
  $('p-location').textContent = $('location').value || "—";
  $('p-weather').textContent = $('weather').value || "не указана";
  $('weather-line').style.display = $('weather').value.trim() ? "" : "none";
  $('preview-title').textContent = titles[currentType];
  const list = departments();
  $('chosen-count').textContent = `${list.length} выбрано`;
  $('p-departments').innerHTML = "";
  list.forEach(name => { const li = document.createElement('li'); li.textContent = name; $('p-departments').appendChild(li); });
  $('p-description').textContent = $('description').value;
  $('p-description').style.display = $('description').value.trim() ? "" : "none";
}
document.querySelectorAll('#templates button').forEach(button => button.addEventListener('click', () => {
  currentType = button.dataset.type;
  document.querySelectorAll('#templates button').forEach(x => x.classList.toggle('active', x === button));
  refresh();
}));
['time','location','weather','description'].forEach(id => $(id).addEventListener('input', refresh));
$('departments').addEventListener('change', refresh);
function toast(message, error=false) {
  const el = $('toast'); el.textContent = message; el.classList.toggle('error', error); el.classList.add('show');
  clearTimeout(window.toastTimer); window.toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
}
$('reset').addEventListener('click', () => {
  $('time').value = '18:30'; $('location').value = 'Зарайск, Московская область';
  $('weather').value = '-10 градусов, гололёд, метель'; $('description').value = '';
  document.querySelectorAll('#departments input').forEach((x,i) => x.checked = i < 4);
  currentType = 'session';
  document.querySelectorAll('#templates button').forEach(x => x.classList.toggle('active', x.dataset.type === currentType));
  refresh(); toast('Форма сброшена');
});
$('send').addEventListener('click', async () => {
  const button = $('send');
  const data = { type: currentType, time: $('time').value, location: $('location').value,
    weather: $('weather').value, description: $('description').value, departments: departments() };
  if (!data.time.trim() || !data.location.trim()) return toast('Заполните время и игровую зону.', true);
  if (!data.departments.length) return toast('Выберите хотя бы один департамент.', true);
  button.disabled = true; button.querySelector('span').textContent = 'Отправляем...';
  try {
    const response = await fetch('/api/send', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Ошибка отправки');
    toast('✓ Объявление успешно отправлено в Discord');
  } catch (error) { toast(error.message || 'Не удалось отправить объявление', true); }
  finally { button.disabled = false; button.querySelector('span').textContent = 'Отправить в Discord'; }
});
refresh();
