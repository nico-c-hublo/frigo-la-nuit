// The page to show to those who want to play: a QR code to scan with a phone, and who is already there.
import { createInvitation } from './invitation.js';
import { connect } from './net.js';

const invitation = createInvitation();
let version = null; // of the server this page came from

connect({
  hello({ urls, version: running }) {
    version ??= running;
    if (version !== running) return location.reload(); // the server was updated: so must the page
    document.getElementById('lost').hidden = true;
    invitation.setUrls(urls);
  },
  roster: invitation.showPlayers,
  lost: () => (document.getElementById('lost').hidden = false),
});
