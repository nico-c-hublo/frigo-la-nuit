// How to come in: the QR code to scan with a phone, the address, and who is already there. For a page with
// the elements of invite.html.
import { pathOf, qrCode } from '/qr.js';
import { icon } from './icons.js';
import { picture } from './tell.js';

const $ = (id) => document.getElementById(id);

export function createInvitation() {
  let urls = [];
  let shown = 0; // which of them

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

  return {
    /** Keeps the address chosen by hand, unless the list has changed. */
    setUrls(current) {
      if (current.join() === urls.join() && urls.length) return;
      urls = current;
      shown = 0;
      showAddress();
    },
    showPlayers({ phase, players, chief }) {
      const many = players.length > 1 ? 's' : '';
      if (phase !== 'lobby') $('count').textContent = 'Une partie est en cours. Tu pourras entrer dès qu’elle se termine.';
      else $('count').textContent = players.length ? `${players.length} joueur${many} déjà là` : 'Personne pour l’instant : à toi d’ouvrir la porte.';
      $('present').replaceChildren(
        ...players.map(({ id, name, character, ready }) => {
          const item = document.createElement('li');
          const sign = id === chief ? 'chief' : ready ? 'check' : null;
          const blank = Object.assign(document.createElement('span'), { className: 'icon' }); // the names stay in line
          item.append(picture(`${character}-idle`), ...(phase === 'lobby' && chief !== null ? [sign ? icon(sign) : blank] : []), name);
          return item;
        }),
      );
    },
  };
}
