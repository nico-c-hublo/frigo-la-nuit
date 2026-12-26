import { classic } from './classic.js';
import { createContamination } from './contamination.js';

/** By the names of shared/modes.js. A function each, because a mode may remember things about its rounds. */
export const RULES = { classic: () => classic, contamination: () => createContamination() };
