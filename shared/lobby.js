// What the lobby waits for, on the server as on the pages.

/**
 * Those who have not said they are ready. Not the first player, `chief` being their id: they start the round. Without
 * them, there are only bots, and nobody to wait for.
 */
export const awaited = (players, chief) => (chief === null ? [] : [...players].filter((p) => p.id !== chief && !p.ready));
