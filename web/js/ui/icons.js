/* Icon einer Übung nach ihrem Gerät, eingefärbt nach Muskelgruppe. */
import { EQUIPMENT, EQUIPMENT_OF, EXERCISE_GROUPS, exerciseGroup } from '../data/exercises.js';

export const exerciseIcon = (id) =>
  `<span class="ico" style="--gc:${EXERCISE_GROUPS[exerciseGroup(id)][1]}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${EQUIPMENT[EQUIPMENT_OF[id] || 'koerper'][1]}"/></svg></span>`;
