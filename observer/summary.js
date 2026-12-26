/** What the list of rounds says of one of them, from its lines; null for anything that is not a round. */
export function summarize(lines) {
  const summary = { id: '', mode: 'classic', started: 0, duration: 0, winner: null, reason: '', players: 0, moulds: [], kills: 0, infections: 0, meetings: 0 };
  let lastFrame = '';
  for (const line of lines.split('\n')) {
    if (line.startsWith('{"t":"frame"')) {
      lastFrame = line; // by far the most numerous, and only the last one is of use
      continue;
    }
    const message = parse(line);
    if (message?.t === 'begin') {
      if (message.kind !== 'round') return null;
      Object.assign(summary, { id: message.id, started: message.started });
    } else if (message?.t === 'players') {
      summary.players = message.players.length;
      summary.moulds = message.players.filter((p) => p.mould).map((p) => p.character);
    } else if (message?.source === 'game') { // bots also speak of reports and votes: those are only intentions
      if (message.kind === 'start') summary.mode = message.mode ?? 'classic';
      if (message.kind === 'kill') summary.kills += 1;
      if (message.kind === 'infect') summary.infections += 1;
      if (['report', 'bell', 'ring'].includes(message.kind)) summary.meetings += 1;
      if (message.kind === 'end') {
        Object.assign(summary, { winner: message.winner, reason: message.reason, duration: message.at });
      }
    }
  }
  if (!summary.id) return null;
  if (!summary.winner) summary.duration = parse(lastFrame)?.at ?? 0; // the server was stopped before the end
  return summary;
}

/** The last line of a file may have been cut short. */
export function parse(line) {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}
