/**
 * Each subject has one flat colour, like the cover of an exercise book, so a class is
 * recognised by colour before its name is read. Unknown subjects share the school green.
 */
const SUBJECT_COLOURS: [RegExp, string][] = [
  [/math/i, '#2e5aa8'],
  [/english|literature/i, '#a23b4e'],
  [/physics/i, '#6a4c93'],
  [/chemistry/i, '#b5651d'],
  [/biology|science/i, '#3f7d3a'],
  [/history|social|geography/i, '#8a6a1f'],
  [/spanish|french|language/i, '#1f7a8c'],
];

export function subjectColour(subject: string): string {
  return SUBJECT_COLOURS.find(([pattern]) => pattern.test(subject))?.[1] ?? '#23664f';
}
