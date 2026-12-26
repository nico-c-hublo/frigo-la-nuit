// The ten characters to choose from: on the way in, then in the lobby for whoever changes their mind.
import { CHARACTERS } from '/shared/characters.js';
import { picture } from './tell.js';

/** Fills `node`. `onPick` receives the id of a character. */
export function createPicker(node, onPick) {
  const buttons = new Map(
    CHARACTERS.map(({ id, name }) => {
      const button = Object.assign(document.createElement('button'), { type: 'button' });
      button.append(picture(`${id}-idle`), name);
      button.addEventListener('click', () => onPick(id));
      return [id, button];
    }),
  );
  node.classList.add('foods');
  node.append(...buttons.values());
  return {
    /** `mine` is the chosen one, or null; `taken`, a Set, those one cannot have. Nothing says which ones the bots have. */
    show(mine, taken) {
      for (const [id, button] of buttons) {
        button.setAttribute('aria-pressed', id === mine);
        button.disabled = taken.has(id) && id !== mine;
      }
    },
  };
}
