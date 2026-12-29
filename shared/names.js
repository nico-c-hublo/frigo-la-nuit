/** « LEA » and « Léa » would be taken for the same person. */
export const plainName = (name) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
