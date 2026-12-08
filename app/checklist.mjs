// Ceremony-day checklist on the dashboard. Three items the graduate taps;
// completing all three throws a short burst of confetti.
const copy = {
  ar: {
    title: 'جاهز ليوم الحفل؟',
    done: 'أنت جاهز ليوم الحفل!',
    items: ['استلمت زي التخرّج', 'جهّزت الدعوة والهوية', 'عرفت نقطة التجمع والبوابة'],
    progress: (n, total) => `${new Intl.NumberFormat('ar-SA').format(n)} من ${new Intl.NumberFormat('ar-SA').format(total)}`,
  },
  en: {
    title: 'Ready for ceremony day?',
    done: 'You’re ready for ceremony day!',
    items: ['Picked up my gown', 'Invitation and ID ready', 'Know my assembly point and gate'],
    progress: (n, total) => `${n} of ${total}`,
  },
};
const storageKey = 'kfupm-ceremony-checklist-v1';
const colors = ['#a8cafa', '#f8f9fd', '#d9b86c', '#7fb2f0', '#c6daff'];

export function mountChecklist(container, { reduced = () => false } = {}) {
  let checked = [];
  try { checked = JSON.parse(localStorage.getItem(storageKey)) ?? []; } catch {}
  const root = document.createElement('section');
  root.className = 'ceremony-checklist';
  root.setAttribute('aria-labelledby', 'checklistTitle');
  const head = document.createElement('div');
  head.className = 'checklist-head';
  const title = document.createElement('h2');
  title.id = 'checklistTitle';
  const count = document.createElement('span');
  count.className = 'checklist-count';
  head.append(title, count);
  const list = document.createElement('ul');
  const buttons = copy.ar.items.map((_, index) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'checklist-item';
    const box = document.createElement('span');
    box.className = 'checklist-box';
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML = '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
    const label = document.createElement('span');
    button.append(box, label);
    button.addEventListener('click', () => toggle(index, button));
    item.append(button);
    list.append(item);
    return { button, label };
  });
  root.append(head, list);
  container.append(root);

  const language = () => (document.documentElement.lang === 'en' ? 'en' : 'ar');
  function render() {
    const text = copy[language()];
    const total = buttons.length;
    const done = buttons.filter((_, i) => checked.includes(i)).length;
    title.textContent = done === total ? text.done : text.title;
    count.textContent = text.progress(done, total);
    root.toggleAttribute('data-complete', done === total);
    buttons.forEach(({ button, label }, i) => {
      label.textContent = text.items[i];
      button.setAttribute('aria-pressed', String(checked.includes(i)));
    });
  }
  function toggle(index, button) {
    const wasComplete = checked.length === buttons.length;
    checked = checked.includes(index) ? checked.filter(i => i !== index) : [...checked, index];
    try { localStorage.setItem(storageKey, JSON.stringify(checked)); } catch {}
    render();
    if (!wasComplete && checked.length === buttons.length && !reduced()) burst(button);
  }
  render();
  document.addEventListener('journeylanguagechange', render);
  return { render };
}

function burst(origin) {
  const rect = origin.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.className = 'checklist-confetti';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.left = rect.left + rect.width / 2 + 'px';
  layer.style.top = rect.top + rect.height / 2 + 'px';
  for (let i = 0; i < 42; i++) {
    const piece = document.createElement('i');
    const angle = (i / 42) * Math.PI * 2 + (i % 3) * .21;
    const reach = 70 + (i * 37) % 110;
    piece.style.setProperty('--dx', `${Math.cos(angle) * reach}px`);
    piece.style.setProperty('--dy', `${Math.sin(angle) * reach - 60}px`);
    piece.style.setProperty('--fall', `${120 + (i * 23) % 140}px`);
    piece.style.setProperty('--turn', `${(i % 2 ? 1 : -1) * (240 + i * 19)}deg`);
    piece.style.setProperty('--delay', `${(i % 6) * 18}ms`);
    piece.style.background = colors[i % colors.length];
    layer.append(piece);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 1700);
}
