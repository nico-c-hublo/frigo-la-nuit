// One card per player: who they really are, what they are up to and how far along they are.
import { TASKS } from '/shared/tasks.js';
import { picture } from './journal.js';
import { placeOf, planText, portrait, taskPicture } from './words.js';

const setText = (node, text) => node.textContent !== text && (node.textContent = text);

export function createCards(list, onSelect) {
  const cards = new Map(); // id -> the parts of the card
  let key = '';

  function addCard(player) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card';
    card.addEventListener('click', () => onSelect(player.id));
    const make = (tag, className) => Object.assign(document.createElement(tag), { className });
    const [image, head, name, role, side, plan, missions] = [new Image(), make('span', 'name'), make('b', ''), make('span', 'role'), make('span', 'side'), make('span', 'plan'), make('span', 'missions')];
    image.alt = '';
    head.append(name, role, side);
    const icons = new Map(
      player.tasks.map(({ id }) => {
        const icon = make('span', '');
        icon.append(picture(taskPicture(id)));
        icon.title = TASKS[id].title;
        return [id, icon];
      }),
    );
    missions.append(...icons.values());
    card.append(image, head, plan, missions);
    cards.set(player.id, { card, image, name, role, side, plan, icons });
    return card;
  }

  function whatTheyDo(player, state, players) {
    if (player.away) return 'Connexion perdue, on attend son retour';
    if (state.phase === 'meeting' && player.vote === null) return player.ghost ? 'Assiste à la réunion' : 'N’a pas encore voté';
    if (player.vote !== null) return planText({ kind: 'vote', target: player.vote }, players);
    if (player.work) return `En mission : ${TASKS[player.work].title.toLowerCase()}`;
    if (player.plan) return planText(player.plan, players);
    return `${player.moving ? 'Marche' : 'Immobile'}, ${placeOf(player)}`;
  }

  return {
    show(state, players, selected) {
      const everyone = state?.players ?? [];
      const newKey = everyone.map((p) => `${p.id}:${p.character}:${p.tasks.map((t) => t.id)}`).join();
      if (newKey !== key) {
        key = newKey;
        cards.clear();
        list.replaceChildren(...everyone.map(addCard));
      }
      for (const player of everyone) {
        const { card, image, name, role, side, plan, icons } = cards.get(player.id);
        const face = `/sprites/${portrait(player, player.ghost ? 'ghost' : player.mould ? 'mould' : 'idle')}.svg`;
        if (!image.src.endsWith(face)) image.src = face;
        card.setAttribute('aria-pressed', player.id === selected);
        card.toggleAttribute('data-ghost', player.ghost);
        card.toggleAttribute('data-mould', player.mould);
        setText(name, player.name);
        const isSource = state.mode === 'contamination' && player.spreads;
        const camp = state.phase === 'lobby' ? [] : [isSource ? 'souche' : player.mould ? 'moisi' : 'sain'];
        if (player.sick) camp.push('contaminé');
        setText(role, [...camp, ...(player.ghost ? ['éliminé'] : player.frozen ? ['au congélateur'] : []), ...(player.bot ? [] : ['humain'])].join(', '));
        const hunter = player.mould && player.spreads && !player.ghost && !player.frozen && state.phase === 'play';
        const wait = player.ping ? `${player.ping} ms` : '';
        const attack = isSource ? 'contamine' : 'attaque';
        setText(side, hunter ? (player.cooldown ? `${attack} dans ${Math.ceil(player.cooldown / 1000)} s` : isSource ? 'prête à contaminer' : 'attaque prête') : player.bot ? '' : wait);
        side.toggleAttribute('data-hot', hunter && !player.cooldown);
        const doing = whatTheyDo(player, state, players);
        setText(plan, doing);
        plan.title = player.plan?.why ? `${doing} : ${player.plan.why}` : doing;
        for (const { id, done } of player.tasks) {
          icons.get(id).toggleAttribute('data-done', done);
          icons.get(id).toggleAttribute('data-now', id === player.work || (id === 'glacons' && player.ice));
        }
      }
    },
  };
}
