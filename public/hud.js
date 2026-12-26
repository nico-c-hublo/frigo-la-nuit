// What the phone shows while we walk around, without a sentence: who we are, what is left to do and which way,
// and two buttons. What the buttons do is decided in shared/nearby.js; here they are only drawn.
import { awaited } from '/shared/lobby.js';
import { MODES } from '/shared/modes.js';
import { BELL_DELAY_MS, COLD, CONTACT_MS, COOLDOWN_MS, DOOR_WARMS_MS, ICE_MS, MIN_PLAYERS, NIGHT_MS, SABOTAGE_MS, SPREAD_COOLDOWN_MS, TURNED_COOLDOWN_MS, WARM } from '/shared/rules.js';
import { BULB, PLACES, SABOTAGES } from '/shared/sabotage.js';
import { ICE, TASKS } from '/shared/tasks.js';
import { icon } from './icons.js';
import { MODE_SIGNS, NUDGE, object, spoken } from './pictograms.js';
import { NAME_AT } from './render.js';
import { degrees, names, picture } from './tell.js';

const $ = (id) => document.getElementById(id);
const CHANGED_MS = 250; // a button that has just changed its drawing was not pressed for what it now does
const OVER_NAME = 40; // px between the bottom of a name and the middle of a bubble
const BUBBLE = 42; // px
const ARROW = 60;
const EDGE = 20; // a place closer to the edge of the screen than this needs an arrow

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const nameOf = (roster, id) => roster.get(id)?.name ?? 'quelqu’un';

/**
 * `onPerson` and `onThing` are the two buttons, `onMode` receives the id of a mode, `onBots` how many are wanted,
 * `onSabotage` light or door. `onSwap`: to change character.
 */
export function createHud({ onPerson, onThing, onMap, onSwap, onStart, onReady, onMode, onRule, onBots, onSabotage }) {
  let wantedMode = null; // what the button of the modes asks for
  let crew = { bots: 0, most: 0 }; // what the buttons of the bots start from
  let chief = null; // whoever prepares the round, when it is not us
  const drawn = new Map(); // element -> what it was last drawn for
  /** Only touches the page when something changes. Returns whether it did. */
  function fill(element, key, build) {
    if (drawn.get(element) === key) return false;
    drawn.set(element, key);
    element.replaceChildren(...build());
    return true;
  }
  function label(element, text) {
    if (element.title === text) return;
    element.title = text;
    element.setAttribute('aria-label', text);
  }

  $('map-button').replaceChildren(icon('map'));
  $('map-button').addEventListener('click', () => {
    onMap();
    $('map-button').blur();
  });
  const askChief = () => toast(`C’est ${chief.name} qui choisit`, picture(`${chief.character}-idle`), icon('chief'));
  const prepare = (action) => () => (chief ? askChief() : action());
  const [fewer, more] = $('bots').querySelectorAll('button');
  for (const [button, action] of [
    [$('me'), onSwap],
    [$('start'), onStart],
    [$('ready'), onReady],
    [$('mode'), prepare(() => onMode(wantedMode))],
    [$('rule'), prepare(onRule)],
    [fewer, () => onBots(crew.bots - 1)],
    [more, () => onBots(crew.bots + 1)],
  ]) {
    button.addEventListener('click', () => {
      action();
      button.blur();
    });
  }
  // Not `click`: some phones do not send it while another finger is on the stick.
  for (const [id, action] of [['person', onPerson], ['thing', onThing]]) {
    $(id).addEventListener('pointerdown', (event) => {
      event.preventDefault();
      action();
    });
  }
  const threats = Object.entries(SABOTAGES).flatMap(([kind, { title, places }]) =>
    places.map((id) => {
      const button = Object.assign(document.createElement('button'), { type: 'button' });
      button.append(object(id));
      label(button, title);
      button.addEventListener('click', () => {
        onSabotage(kind);
        button.blur();
      });
      $('threats').append(button);
      return { button, x: PLACES[id].x, y: PLACES[id].y + (NUDGE[id] ?? 0) };
    }),
  );

  // --- The top of the screen

  function showSelf({ me, status, roster, chief: chiefId, character }) {
    const playing = status.phase === 'play';
    const waiting = status.phase === 'lobby';
    const pose = status.ghost ? 'ghost' : status.mould ? 'mould' : 'idle';
    const sign = waiting ? 'swap' : status.frozen ? 'freezer' : status.sick ? 'sick' : null;
    fill($('me'), `${character}-${pose} ${sign}`, () => [picture(`${character}-${pose}`), ...(sign ? [icon(sign, 'sign')] : [])]);
    $('me').dataset.pose = status.frozen ? 'frozen' : pose;
    $('me').disabled = !waiting;
    if (waiting) label($('me'), 'Changer de personnage');
    else if (sign) label($('me'), status.frozen ? 'Tu es au congélateur jusqu’à la prochaine réunion' : 'Tu es contaminé : après la prochaine réunion, tu seras moisi');
    else label($('me'), { ghost: 'Tu es un fantôme', mould: 'Tu es moisi', idle: playing ? 'Tu es un aliment sain' : 'C’est toi' }[pose]);
    $('cold').hidden = !playing;
    if (playing) {
      $('cold').style.setProperty('--cold', (WARM - status.temperature) / (WARM - COLD));
      label($('cold'), `Le frigo est à ${degrees(status.temperature)} au dernier relevé. Objectif : ${COLD} °C.`);
    }
    $('crew').hidden = !waiting;
    const empty = Math.max(0, MIN_PLAYERS - roster.size);
    fill($('crew'), JSON.stringify([[...roster.values()], me.id, chiefId, empty]), () => [
      ...[...roster.values()].map((p) => {
        const seat = document.createElement('span');
        const isChief = p.id === chiefId;
        seat.toggleAttribute('data-me', p.id === me.id);
        seat.title = isChief ? `${p.name} prépare la partie` : p.name;
        seat.append(Object.assign(picture(`${p.character}-idle`), { alt: seat.title }), ...(isChief ? [icon('chief', 'hat')] : p.ready ? [icon('check', 'tick')] : []));
        return seat;
      }),
      ...Array.from({ length: empty }, () => icon('nobody')),
    ]);
  }

  /** The nights of the contamination mode, up to the morning. */
  function showNight({ status, now }) {
    const { night, nightEndsAt } = status;
    $('night').hidden = status.phase !== 'play' || !night;
    if ($('night').hidden) return;
    fill($('night'), `${night.number} ${night.of}`, () => [
      icon('moon'),
      ...Array.from({ length: night.of }, (_, i) => {
        const part = document.createElement('i');
        part.toggleAttribute('data-past', i + 1 < night.number);
        part.toggleAttribute('data-now', i + 1 === night.number);
        return part;
      }),
      icon('sun'),
    ]);
    $('night').style.setProperty('--gone', 1 - clamp((nightEndsAt - now) / NIGHT_MS, 0, 1));
    label($('night'), `Nuit ${night.number} sur ${night.of}. Une réunion commence à la fin de chaque nuit.`);
  }

  /** The first player chooses; the others see what was chosen. */
  function showLobby({ me, status, roster, chief: chiefId, crew: invited }) {
    $('lobby').hidden = status.phase !== 'lobby';
    if ($('lobby').hidden) return;
    chief = chiefId === me.id ? null : roster.get(chiefId) ?? null;
    crew = invited;
    for (const id of ['mode', 'rule']) $(id).setAttribute('aria-disabled', Boolean(chief));
    $('bots').hidden = Boolean(chief);
    fill($('bots').querySelector('output'), crew.bots, () => [icon('bot'), String(crew.bots)]);
    fewer.disabled = crew.bots <= 0;
    more.disabled = crew.bots >= crew.most;
    const missing = Math.max(0, MIN_PLAYERS - roster.size);
    // The first player starts the round once the others are ready: until then, their button shows who is missing.
    const late = awaited(roster.values(), chiefId);
    $('start').hidden = Boolean(chief);
    $('start').disabled = missing > 0 || late.length > 0;
    fill($('start'), JSON.stringify([missing, late.map((p) => p.character)]), () =>
      $('start').disabled
        ? [...late.map((p) => picture(`${p.character}-idle`)), ...Array.from({ length: missing }, () => icon('nobody'))]
        : [icon('play'), 'Jouer'],
    );
    label($('start'), missing ? `Encore ${missing} joueur${missing > 1 ? 's' : ''}` : late.length ? `On attend ${names(late.map((p) => p.name))}` : 'Lancer la partie');
    const isReady = Boolean(roster.get(me.id)?.ready);
    $('ready').hidden = !chief;
    $('ready').setAttribute('aria-pressed', isReady);
    fill($('ready'), isReady, () => [icon(isReady ? 'check' : 'yes'), isReady ? 'Prêt !' : 'Prêt ?']);
    label($('ready'), 'Je suis prêt');
    const { unseen, mode } = status;
    const modes = Object.keys(MODES);
    wantedMode = modes[(modes.indexOf(mode) + 1) % modes.length];
    fill($('mode'), mode, () => [icon(MODE_SIGNS[mode]), MODES[mode].title]);
    label($('mode'), `Mode ${MODES[mode].title}. ${MODES[mode].told}`);
    $('rule').hidden = Boolean(MODES[mode].isSilent); // no witness can see anything there
    $('rule').setAttribute('aria-pressed', unseen);
    fill($('rule'), unseen, () => {
      const jaws = icon('bite');
      if (unseen) jaws.append(icon('never', 'over'));
      return [icon('eye'), icon('go'), jaws, unseen ? 'Sans témoin' : 'Devant témoin'];
    });
    label($('rule'), unseen ? 'Un moisi ne peut éliminer que si personne ne le voit' : 'Un moisi peut éliminer devant tout le monde');
  }

  /** `landing`: the task whose tick is still on its way, see effects/phone.js. */
  function showTasks({ status, now, next, landing }) {
    $('todo').hidden = status.phase !== 'play';
    const carrying = status.iceUntil > 0;
    fill($('todo'), JSON.stringify([status.tasks, next?.id, carrying, landing]), () =>
      status.tasks.map(([id, done]) => {
        const tile = document.createElement('li');
        const { title, stops } = TASKS[id];
        tile.toggleAttribute('data-done', done);
        tile.toggleAttribute('data-next', id === next?.id);
        tile.toggleAttribute('data-landing', done && id === landing);
        tile.toggleAttribute('data-melting', id === ICE && carrying && !done);
        tile.title = title;
        tile.append(object(stops[id === ICE && carrying ? 1 : 0].at), ...(done ? [icon('check')] : []), spoken(`${title}${done ? ' : fait' : ''}`));
        return tile;
      }),
    );
    if (carrying) $('todo').style.setProperty('--ice', clamp((status.iceUntil - now) / ICE_MS, 0, 1));
  }

  /** What is broken, and for the door, the two handles to hold at the same time. */
  function showAlarm({ status, now }) {
    const { sabotage, warmsAt } = status;
    $('alarm').hidden = !sabotage;
    if (!sabotage) return drawn.delete($('alarm'));
    const { alarm, places } = SABOTAGES[sabotage.kind];
    fill($('alarm'), `${sabotage.kind} ${sabotage.held}`, () => [
      icon(sabotage.kind === 'light' ? 'dark' : 'alarm'),
      icon('go'),
      ...places.map((id) => {
        const place = document.createElement('span');
        const held = sabotage.held.includes(id);
        place.toggleAttribute('data-held', held);
        place.append(object(id), ...(held ? [icon('check')] : []));
        return place;
      }),
      spoken(alarm),
    ]);
    $('alarm').style.setProperty('--warms', warmsAt === null ? 0 : clamp((warmsAt - now) / DOOR_WARMS_MS, 0, 1));
  }

  // --- Over the fridge

  /** An arrow on the edge of the screen, towards a place that is out of it, or under what is written. */
  function pointTo(goal, urgent, carrying, toScreen) {
    const at = goal && toScreen(goal);
    const [w, h] = [innerWidth, innerHeight];
    const covers = ({ left, right, top, bottom }, { x, y }, margin) => x > left - margin && x < right + margin && y > top - margin && y < bottom + margin;
    const [board, buttons] = [$('board'), $('actions')].map((node) => node.getBoundingClientRect());
    const screen = { left: 0, top: 0, right: w, bottom: h };
    const isShown = !at || (covers(screen, at, -EDGE) && !covers(board, at, 0) && !covers(buttons, at, 0));
    $('arrow').hidden = isShown;
    if (isShown) return;
    const [dx, dy] = [at.x - w / 2, at.y - h / 2];
    const k = Math.min((w / 2 - ARROW) / Math.abs(dx || 1), (h / 2 - ARROW) / Math.abs(dy || 1));
    const tip = { x: w / 2 + dx * k, y: h / 2 + dy * k };
    if (covers(board, tip, ARROW * 0.7)) tip.y = board.bottom + ARROW * 0.8;
    else if (covers(buttons, tip, ARROW * 0.7)) tip.y = buttons.top - ARROW * 0.8;
    $('arrow').style.translate = `${tip.x - ARROW / 2}px ${tip.y - ARROW / 2}px`;
    $('arrow-tip').style.rotate = `${Math.atan2(dy, dx)}rad`;
    $('arrow').toggleAttribute('data-urgent', urgent);
    fill($('arrow-art'), `${goal.id} ${carrying}`, () => [goal.id === BULB ? icon('dark') : object(goal.at ?? goal.id)]);
  }

  /** Above the heads: who says hello and to whom, and who is watching us. */
  function showBubbles({ players, waves, person }, toScreen) {
    const signs = new Map();
    for (const [, to] of waves) if (to) signs.set(to, 'heart');
    for (const [from] of waves) signs.set(from, 'wave');
    for (const id of person?.watchers ?? []) signs.set(id, 'eye');
    const bubbles = players.flatMap((p) => (signs.has(p.id) ? [{ ...p, sign: signs.get(p.id) }] : []));
    fill($('bubbles'), bubbles.map((p) => `${p.id}${p.sign}`).join(), () => bubbles.map((p) => icon(p.sign, p.sign)));
    bubbles.forEach((p, i) => {
      const at = toScreen({ x: p.x, y: p.y - NAME_AT });
      $('bubbles').children[i].style.translate = `${at.x - BUBBLE / 2}px ${at.y - OVER_NAME - BUBBLE / 2}px`;
    });
  }

  /** On the map, what a mould can break from where it stands. */
  function showThreats({ status, now, overview }, toScreen) {
    const can = status.phase === 'play' && status.mould && !status.ghost && !status.frozen && !status.sabotage;
    const wait = clamp((status.sabotageAt - now) / SABOTAGE_MS, 0, 1);
    $('map-button').toggleAttribute('data-threat', can && wait === 0);
    $('threats').hidden = !can || !overview;
    if ($('threats').hidden) return;
    $('threats').style.setProperty('--wait', wait);
    for (const { button, ...place } of threats) {
      button.disabled = wait > 0;
      const at = toScreen(place);
      const half = button.offsetWidth / 2;
      button.style.translate = `${clamp(at.x, half + 4, innerWidth - half - 4) - half}px ${at.y - half}px`;
    }
  }

  // --- The two buttons

  let changedAt = 0;
  function showPerson({ me, status, now, roster, bodies, person }) {
    const button = $('person');
    const does = person?.does ?? 'none';
    const seen = does !== 'alarm' && person?.watchers.length > 0;
    const body = does === 'alarm' && bodies.find((b) => b.id === person.id);
    const character = body ? body.character : person && roster.get(person.id)?.character;
    const isSpreading = Boolean(MODES[status.mode].isSilent);
    const badge = does === 'stay' || (does === 'bite' && isSpreading) ? 'sick' : does;
    const before = button.dataset.does;
    button.dataset.does = does;
    button.setAttribute('aria-disabled', does === 'none');
    if (before !== does && before !== 'none') changedAt = now; // one that was empty was pressed for what came in it
    fill(button, `${does} ${character} ${seen}`, () =>
      does === 'none'
        ? [icon('nobody', 'alone')]
        : [picture(`${character}-${body ? 'dead' : status.ghost ? 'ghost' : 'idle'}`), icon(badge, 'badge'), ...(seen ? [icon('eye', 'warning')] : [])],
    );
    const isHunting = status.phase === 'play' && status.mould && !status.ghost && !status.frozen && status.readyAt !== Infinity;
    button.toggleAttribute('data-hunting', isHunting);
    const cooldown = !isSpreading ? COOLDOWN_MS : status.source === me.id ? SPREAD_COOLDOWN_MS : TURNED_COOLDOWN_MS;
    const charge = 1 - clamp((status.readyAt - now) / cooldown, 0, 1);
    if (isHunting) button.style.setProperty('--charge', does === 'stay' ? clamp((now - status.contactAt) / CONTACT_MS, 0, 1) : charge);
    const name = person && !body ? nameOf(roster, person.id) : '';
    label(button, { none: 'Personne à côté', wave: `Faire coucou à ${name}`, bite: `${isSpreading ? 'Contaminer' : 'Éliminer'} ${name}`, stay: `Reste près de ${name}`, alarm: 'Donner l’alerte' }[does]);
  }

  function showThing({ status, now, thing, pushing }) {
    const button = $('thing');
    $('actions').hidden = (status.phase !== 'play' && status.phase !== 'lobby') || Boolean(status.frozen);
    button.hidden = status.phase !== 'play';
    const isBell = thing?.kind === 'bell';
    const wait = isBell ? clamp((status.bellAt - now) / BELL_DELAY_MS, 0, 1) : 0;
    const locked = isBell && (!status.bell.left || wait > 0 || Boolean(status.sabotage));
    const isHeld = thing?.kind === 'fix' && pushing === thing.id;
    button.setAttribute('aria-disabled', !thing || locked || isHeld);
    button.dataset.does = !thing ? 'none' : isHeld ? 'hold' : locked ? 'locked' : 'act';
    fill(button, `${thing?.at ?? thing?.id} ${isBell} ${locked}`, () =>
      thing ? [object(thing.at ?? thing.id), icon(locked ? 'never' : isBell ? 'alarm' : 'tap', 'badge')] : [icon('tap', 'alone')],
    );
    label(button, !thing ? 'Rien à faire ici' : isBell ? (locked ? 'Réunion impossible pour le moment' : 'Convoquer une réunion') : isHeld ? 'Tu tiens la poignée' : thing.verb);
  }

  let toastTimer = null;
  function toast(text, ...drawings) {
    $('toast').replaceChildren(...drawings, spoken(text));
    $('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($('toast').hidden = true), 2500);
  }

  return {
    /** Before the picture is drawn. `next` is where to go now, or undefined. */
    update(view) {
      showSelf(view);
      showNight(view);
      showLobby(view);
      showTasks(view);
      showAlarm(view);
      showPerson(view);
      showThing(view);
    },
    /** Once it is drawn: `toScreen` gives the pixels of a place in the fridge. */
    follow(view, toScreen) {
      const { next, status, overview } = view;
      pointTo(overview || next?.id === view.thing?.id ? undefined : next, Boolean(status.sabotage), status.iceUntil > 0, toScreen);
      showBubbles(overview ? { ...view, waves: [], person: null } : view, toScreen);
      showThreats(view, toScreen);
    },
    /** A button that turned into something else under the finger does nothing yet, unless it only says hello. */
    isSettled: (now) => $('person').dataset.does === 'wave' || now - changedAt > CHANGED_MS,
    /** Where the plan of the fridge can go, in pixels: beside what is written when the screen is wide, else under it. */
    freeSpace() {
      const [board, buttons] = [$('board'), $('actions')].map((node) => node.getBoundingClientRect());
      if (innerWidth > innerHeight) return { left: board.right + 12, top: 12, right: buttons.left - 18, bottom: innerHeight - 12 };
      return { left: 12, top: board.bottom + 8, right: innerWidth - 12, bottom: buttons.top - 18 };
    },
    toast,
  };
}
