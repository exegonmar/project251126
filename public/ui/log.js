// Chat + log del juego en el mismo panel. Cada tipo (`kind`) es una clase CSS `log-<kind>`:
// los colores se definen solo en style.css. Todo texto va por textContent (sin inyección de HTML).
const MAX_LINES = 500;

export function addLog(kind, text, from = null) {
  const box = document.getElementById('chat-log');
  const div = document.createElement('div');
  div.className = `log-${kind}`;
  if (from) {
    const who = document.createElement('span');
    who.className = 'from';
    who.textContent = `${from}:`;
    div.append(who, ` ${text}`);
  } else {
    div.textContent = text;
  }
  const stick = box.scrollTop + box.clientHeight >= box.scrollHeight - 4; // solo autoscroll si estaba abajo
  box.appendChild(div);
  while (box.childElementCount > MAX_LINES) box.firstElementChild.remove();
  if (stick) box.scrollTop = box.scrollHeight;
}
