// The other players, as far as we know: recent snapshots, and when they came in or out of sight.
const DELAY_MS = 120; // shown slightly in the past, between two snapshots
const FADE_MS = 150;

export function createTracks() {
  const tracks = new Map(); // id -> {samples, since, gone}

  function place(samples, time) {
    const after = samples.findIndex((s) => s.time > time);
    if (after === -1) return samples.at(-1);
    if (after === 0) return samples[0];
    const a = samples[after - 1];
    const b = samples[after];
    const k = (time - a.time) / (b.time - a.time);
    return { ...b, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  }

  return {
    /** `seen` are {id, x, y, facing, moving, look}: anyone missing from it is out of sight. */
    update(seen, time) {
      const ids = new Set(seen.map((p) => p.id));
      for (const [id, track] of tracks) if (!ids.has(id)) track.gone ??= time;
      for (const { id, ...sample } of seen) {
        let track = tracks.get(id);
        const last = track?.samples.at(-1);
        // Back in sight or moved to a new round: do not slide across the map to the new place.
        if (!track || track.gone !== null || Math.hypot(sample.x - last.x, sample.y - last.y) > 60) {
          track = { samples: [], since: time, gone: null };
          tracks.set(id, track);
        }
        track.samples.push({ time, ...sample });
        while (track.samples.length > 2 && track.samples[1].time < time - 1000) track.samples.shift();
      }
    },
    /** Everyone to draw now, with their opacity. */
    at(now) {
      const shown = [];
      for (const [id, track] of tracks) {
        const time = now - DELAY_MS;
        const alpha = Math.min(1, (now - track.since) / FADE_MS, track.gone === null ? 1 : 1 - (time - track.gone) / FADE_MS);
        if (track.gone !== null && alpha <= 0) tracks.delete(id);
        else shown.push({ id, ...place(track.samples, time), alpha: Math.max(0, alpha), leaving: track.gone !== null });
      }
      return shown;
    },
    clear: () => tracks.clear(),
  };
}
