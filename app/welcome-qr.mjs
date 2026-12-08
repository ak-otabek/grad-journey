import qrcode from './presenter-qr.mjs';

const copy = {
  ar: 'امسح الرمز لفتح الرحلة على هاتفك',
  en: 'Scan to open the journey on your phone',
};
const loopback = host => /^(localhost|127\.|\[::1\]$|0\.0\.0\.0$)/.test(host);

// Shows a QR code for this page on the sign-in screen so people in the room
// can open the journey on their own phones. Hidden on small or touch screens
// by CSS, and on localhost (unreachable from a phone) unless ?qr is present.
export function mountWelcomeQr(figure) {
  const params = new URLSearchParams(location.search);
  if (loopback(location.hostname) && !params.has('qr')) {
    figure.hidden = true;
    return;
  }
  const link = new URL(location.pathname, location.origin).href;
  const qr = qrcode(0, 'M');
  qr.addData(link);
  qr.make();
  const code = document.createElement('div');
  code.className = 'welcome-qr-code';
  code.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  const caption = document.createElement('figcaption');
  const title = document.createElement('strong');
  const address = document.createElement('span');
  address.dir = 'ltr';
  address.textContent = location.host + (location.pathname === '/' ? '' : location.pathname);
  caption.append(title, address);
  figure.replaceChildren(code, caption);
  const translate = () => {
    const text = copy[document.documentElement.lang === 'en' ? 'en' : 'ar'];
    title.textContent = text;
    code.firstElementChild?.setAttribute('aria-label', text);
    code.firstElementChild?.setAttribute('role', 'img');
  };
  translate();
  document.addEventListener('journeylanguagechange', translate);
  figure.hidden = false;
}
