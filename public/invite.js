// The page to show to those who want to play: a QR code to scan with a phone, and who is already there.
import { connect } from '/net.js';
import { pathOf, qrCode } from '/qr.js';

const $ = (id) => document.getElementById(id);
let urls = [];
let shown = 0; // which of them
let version = null; // of the server this page came from

function showAddress() {
  const url = urls[shown];
  $('code').toggleAttribute('hidden', !url);
  $('other').hidden = urls.length < 2;
  $('address').textContent = url ?? '';
  $('how').textContent = url
    ? 'Connecte ton téléphone au même Wi-Fi que cet ordinateur, puis vise ce code avec l’appareil photo.'
    : 'Cet ordinateur n’est relié à aucun réseau : connecte-le au Wi-Fi, puis recharge la page.';
  if (url) $('code-squares').setAttribute('d', pathOf(qrCode(url)));
}

$('other').addEventListener('click', () => {
  shown = (shown + 1) % urls.length;
  showAddress();
});

connect({
  hello({ urls: current, version: running }) {
    version ??= running;
    if (version !== running) return location.reload(); // the server was updated: so must the page
    $('lost').hidden = true;
    if (current.join() === urls.join() && urls.length) return;
    urls = current;
    shown = 0;
    showAddress();
  },
  roster({ phase, players }) {
    const many = players.length > 1 ? 's' : '';
    if (phase !== 'lobby') $('count').textContent = 'Une partie est en cours. Tu pourras entrer dès qu’elle se termine.';
    else $('count').textContent = players.length ? `${players.length} joueur${many} déjà là` : 'Personne pour l’instant : à toi d’ouvrir la porte.';
    $('present').replaceChildren(
      ...players.map(({ name, character }) => {
        const item = document.createElement('li');
        const image = document.createElement('img');
        image.src = `/sprites/${character}-idle.svg`;
        image.alt = '';
        item.append(image, name);
        return item;
      }),
    );
  },
  lost: () => ($('lost').hidden = false),
});
