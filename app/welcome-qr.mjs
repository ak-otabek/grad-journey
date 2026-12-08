import qrcode from './presenter-qr.mjs';

// The public deployment. The QR always points here, so the code shown on a
// presenter's laptop (even one running the local preview) opens the live site.
export const PUBLIC_URL = 'https://gradthon.aimaher.com/';

const copy = {
  ar: 'امسح الرمز لفتح الرحلة على هاتفك',
  en: 'Scan to open the journey on your phone',
};

// Shows a QR code for the public site on the sign-in screen so people in the
// room can open the journey on their own phones. Hidden on small or touch
// screens by CSS.
export function mountWelcomeQr(figure) {
  const link = new URL(PUBLIC_URL);
  const qr = qrcode(0, 'M');
  qr.addData(link.href);
  qr.make();
  const code = document.createElement('div');
  code.className = 'welcome-qr-code';
  code.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  const caption = document.createElement('figcaption');
  const title = document.createElement('strong');
  const address = document.createElement('span');
  address.dir = 'ltr';
  address.textContent = link.host + (link.pathname === '/' ? '' : link.pathname);
  caption.append(title, address);
  figure.replaceChildren(code, caption);
  const translate = () => {
    const text = copy[document.documentElement.lang === 'en' ? 'en' : 'ar'];
    title.textContent = text;
    code.firstElementChild?.setAttribute('aria-label', `${text}: ${link.host}`);
    code.firstElementChild?.setAttribute('role', 'img');
  };
  translate();
  document.addEventListener('journeylanguagechange', translate);
  figure.hidden = false;
}
