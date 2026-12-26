// Waves back at those who wave at it, whatever its side. It never starts: bots among themselves do not bother.
const REPLY_MS = 700;
const AGAIN_MS = 8000; // not to the same one twice in a row

export function createGreetings({ self, now, dice, temper, send }) {
  const answered = new Map(); // id -> when
  let reply = null; // {to, at}

  return {
    /** `waves` as in a `state` message: [who, to whom]. */
    look(waves) {
      const t = now();
      for (const [from, to] of waves) {
        if (to !== self.id || reply || t - (answered.get(from) ?? -Infinity) < AGAIN_MS) continue;
        answered.set(from, t);
        if (dice.chance(0.8)) reply = { to: from, at: t + dice.about(REPLY_MS * temper.pace) };
      }
    },
    tick() {
      if (!reply || now() < reply.at) return;
      send({ t: 'wave', id: reply.to });
      reply = null;
    },
  };
}
