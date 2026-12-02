/** Course banners keep to the blue scheme with a little variety, so classes are easy to tell apart at a glance. */
const GRADIENTS = [
  'from-blue-600 to-blue-800',
  'from-sky-500 to-blue-700',
  'from-indigo-500 to-blue-800',
  'from-cyan-600 to-blue-700',
  'from-blue-500 to-indigo-700',
  'from-blue-700 to-slate-800',
];

export function courseGradient(id: number): string {
  return GRADIENTS[Math.abs(id) % GRADIENTS.length];
}

/** "Form 4 Mathematics" -> "MATHEMATICS" style label for the banner watermark. */
export function subjectLabel(subject: string): string {
  return subject.trim().slice(0, 14).toUpperCase();
}
