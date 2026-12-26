import { TILE } from './map.js';

export const MIN_PLAYERS = 4;
export const mouldCount = (players) => (players >= 8 ? 2 : 1);

export const VISION = { healthy: 6 * TILE, dark: 3 * TILE, mould: 8.5 * TILE }; // `dark`: the healthy, when the light is off
export const KILL_RANGE = 2 * TILE;
export const FIRST_COOLDOWN_MS = 10_000;
export const COOLDOWN_MS = 20_000;
export const REVEAL_MS = 900; // how long the mould shows its true face after an attack

export const REST_MS = 1_000; // after an attack, their button does nothing: a second tap would raise the alarm on their own victim

// The contamination mode
export const NIGHTS = 4;
export const NIGHT_MS = 60_000; // then the egg timer calls everyone
export const CONTACT_MS = 3_000; // how long one has to stay close to contaminate
export const SPREAD_COOLDOWN_MS = 12_000; // for the source, after each contamination
export const TURNED_COOLDOWN_MS = 25_000; // for those it has won over, who contaminate too: also at the start of each night
export const LEARN_MS = [20_000, 50_000]; // when one learns to be contaminated, at the earliest and at the latest
export const COLD_SHARE = 0.95; // of the tasks of all but the source: enough to reach 4 °C

export const WAVE_RANGE = KILL_RANGE; // the same button does both: it must not give away which one
export const WAVE_MS = 1_500; // how long the hand stays up

export const REPORT_RANGE = 3 * TILE;
export const BELL_RANGE = 3.5 * TILE;
export const BELLS = 1; // meetings each player can call without a body
export const BELL_DELAY_MS = 15_000; // after the start and after each meeting

export const FIRST_SABOTAGE_MS = 10_000; // after the start and after each meeting
export const SABOTAGE_MS = 15_000; // after each repair, for all the moulds together
export const DOOR_PUSH_MS = 3_000; // both handles at once
export const DOOR_WARMS_MS = 30_000; // left open, the door undoes one task of everybody…
export const DOOR_AGAIN_MS = 15_000; // …then another…
export const DOOR_SHUTS_MS = 60_000; // …until it closes by itself: a round must always be able to end

export const MEETING_MS = 75_000; // cut short once everyone has voted
export const VERDICT_MS = 9_500;
export const VOTES_SHOWN_MS = 4_000; // of which: who voted for whom, before what it leads to
export const BLANK = 0; // a vote against nobody
export const SAY_EACH = 5; // sentences per meeting; answering « Où étais-tu ? » is free
export const SAY_GAP_MS = 2_000; // between two sentences
export const ANSWER_GAP_MS = 500; // between two « C’est vrai » or « C’est faux »

export const TASKS_EACH = 6; // out of the eight in tasks.js
export const WORK_RANGE = 4.25 * TILE; // enough to work from behind the object
export const MIN_WORK_MS = 1_500; // nobody finishes a task faster than this
export const ICE_MS = 20_000; // the short way takes about 9 seconds, the long one 14
export const WARM = 12; // °C at the start of a round
export const COLD = 4; // the healthy win when the fridge gets there
// Live, the thermometer betrays whoever pretends: nothing moves when they "finish" a task.
export const LIVE_TEMPERATURE = false; // false: it is only read at each meeting

export const RESULT_MS = 9_000;

// Appearance of a player in a snapshot
export const LOOK = { normal: 0, attacking: 1, ghost: 2, frozen: 3 };
