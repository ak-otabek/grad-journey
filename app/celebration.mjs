/** The route supplies settled positions and assigns `procession` only to a forward walk. */
export function createCelebrationState({ view, reduced, readPresented = () => false, rememberPresented = () => {} }) {
  const presented = new Set();
  let phase = 'closed';
  let activeJourney;

  function stageJourney() {
    const state = view();
    if (state.phase === 'tour' && state.stop === 'diploma' && !state.moving && !state.blocked) {
      return state.journeyId;
    }
  }

  function present(journey) {
    activeJourney = journey;
    presented.add(journey);
    rememberPresented(journey);
    phase = reduced() ? 'revealed' : 'sealed';
    return true;
  }

  function dismiss() {
    if (phase === 'closed') return false;
    phase = 'closed';
    activeJourney = undefined;
    return true;
  }

  return {
    get phase() { return phase; },
    arrive({ from, intent }) {
      const journey = stageJourney();
      if (phase !== 'closed' || from !== 'stage-approach' || intent !== 'procession' || !journey) return false;
      if (presented.has(journey) || readPresented(journey)) return false;
      return present(journey);
    },
    replay() {
      const journey = stageJourney();
      return phase === 'closed' && journey ? present(journey) : false;
    },
    reveal() {
      if (phase !== 'sealed' && phase !== 'revealed') return false;
      if (stageJourney() !== activeJourney || reduced()) return false;
      phase = 'opening';
      return true;
    },
    finish() {
      if (phase !== 'opening' || stageJourney() !== activeJourney) return false;
      phase = 'revealed';
      return true;
    },
    continue() {
      return phase === 'revealed' && stageJourney() === activeJourney && dismiss();
    },
    dismiss,
    sync() {
      if (phase === 'closed') return false;
      if (stageJourney() !== activeJourney) return dismiss();
      if (phase !== 'revealed' && reduced()) {
        phase = 'revealed';
        return true;
      }
      return false;
    }
  };
}

const copy = {
  ar: {
    sealed: 'شهادة تخرّجك', revealed: 'مبارك التخرّج!', keepsake: 'تذكار التخرّج',
    open: 'افتح الظرف', skip: 'اعرض الشهادة الآن', replay: 'أعد عرض الشهادة',
    next: 'تابع إلى المغادرة', guide: 'تعليمات الحفل'
  },
  en: {
    sealed: 'Your graduation certificate', revealed: 'Congratulations, graduate!', keepsake: 'Graduation keepsake',
    open: 'Open envelope', skip: 'Show certificate now', replay: 'Replay reveal',
    next: 'Continue to departure', guide: 'Ceremony instructions'
  }
};

const storageKey = journey => `kfupm-stage-celebration-v1:${journey}`;

export function mountCelebration({ dialog, view, reduced, language, graduate, onContinue, onGuide }) {
  const find = id => dialog.querySelector(`#${id}`);
  const title = find('celebrationTitle');
  const certificate = find('celebrationCertificate');
  const open = find('celebrationOpen');
  const replay = find('celebrationReplay');
  const next = find('celebrationNext');
  const guide = find('celebrationGuide');
  const actions = find('celebrationActions');
  const particles = find('confetti');
  const name = find('celebrationName');
  const college = find('celebrationProgram');
  const keepsake = find('celebrationKeepsake');
  const page = dialog.ownerDocument;
  const state = createCelebrationState({
    view, reduced,
    readPresented(journey) {
      try { return page.defaultView.localStorage.getItem(storageKey(journey)) === '1'; }
      catch { return false; }
    },
    rememberPresented(journey) {
      try { page.defaultView.localStorage.setItem(storageKey(journey), '1'); }
      catch { /* The in-memory guard also covers repeated landings. */ }
    }
  });
  let openingTimeout;

  function localize() {
    const lang = language() === 'en' ? 'en' : 'ar';
    const strings = copy[lang];
    const graduateInfo = graduate();
    dialog.lang = lang;
    dialog.dir = lang === 'ar' ? 'rtl' : 'ltr';
    title.textContent = state.phase === 'revealed' ? strings.revealed : strings.sealed;
    keepsake.textContent = strings.keepsake;
    name.textContent = graduateInfo.name;
    college.textContent = graduateInfo.college;
    open.textContent = state.phase === 'opening' ? strings.skip : strings.open;
    replay.textContent = strings.replay;
    replay.hidden = reduced();
    next.textContent = strings.next;
    guide.textContent = strings.guide;
  }

  function accent() {
    particles.replaceChildren(...Array.from({ length: 36 }, (_, i) => {
      const piece = page.createElement('i');
      const side = i % 2 ? 1 : -1;
      const angle = ((i * 13) % 31) / 30;
      piece.style.setProperty('--x', `${side * (6 + angle * 26)}vw`);
      piece.style.setProperty('--y', `${-9 - ((i * 7) % 19)}dvh`);
      piece.style.setProperty('--fall', `${19 + ((i * 9) % 31)}dvh`);
      piece.style.setProperty('--rotate', `${side * (210 + i * 27)}deg`);
      piece.style.setProperty('--delay', `${(i % 7) * 26}ms`);
      return piece;
    }));
  }

  function render({ celebrate = false } = {}) {
    clearTimeout(openingTimeout);
    dialog.dataset.revealState = state.phase;
    particles.replaceChildren();
    if (state.phase === 'closed') {
      if (dialog.open) dialog.close();
      return;
    }
    const revealed = state.phase === 'revealed';
    certificate.inert = !revealed;
    open.hidden = revealed;
    actions.hidden = !revealed;
    localize();
    if (!dialog.open) dialog.showModal();
    (revealed ? title : open).focus({ preventScroll: true });
    if (revealed) dialog.scrollTop = 0;
    if (celebrate && !reduced()) accent();
    if (state.phase === 'opening') {
      // Keep the action usable even if the browser suppresses CSS animation events.
      openingTimeout = setTimeout(() => finish(true), 1300);
    }
  }

  function finish(celebrate) {
    if (state.finish()) render({ celebrate });
    else if (state.sync()) render();
  }

  open.addEventListener('click', () => {
    if (state.phase === 'opening') finish(false);
    else if (state.reveal()) render();
  });
  replay.addEventListener('click', () => { if (state.reveal()) render(); });
  certificate.addEventListener('animationend', event => {
    if (event.target === certificate && event.animationName === 'kfupm-certificate-rise') finish(true);
  });
  next.addEventListener('click', () => {
    if (!state.continue()) return;
    render();
    onContinue();
  });
  guide.addEventListener('click', () => {
    if (!state.dismiss()) return;
    render();
    onGuide();
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (state.dismiss()) render();
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open && state.dismiss()) render();
  });

  return {
    arrive(entry) { if (state.arrive(entry)) { render(); return true; } return false; },
    replay() { if (state.replay()) { render(); return true; } return false; },
    dismiss() { if (state.dismiss()) render(); },
    sync() {
      if (state.sync()) render();
      else if (dialog.open) {
        localize();
        if (reduced()) particles.replaceChildren();
      }
    }
  };
}
