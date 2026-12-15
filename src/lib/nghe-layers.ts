// Turns a depth-sorted list of marks into a few SVG layers: runs of ink and runs of colour
// each get one group and one filter, instead of a filter on every single stroke.
import type { Mark } from './nghe-skin';

export function layers(marks: Mark[], id: string): string {
  const out: string[] = [];
  let run: Mark[] = [];
  let colour = false;
  const flush = () => {
    if (!run.length) return;
    if (colour) {
      const blocks = run.map((m) => `<path d="${m.d}" class="block"/>`).join('');
      const washes = run.map((m) => `<path d="${m.d}" class="${m.tone}"/>`).join('');
      out.push(`${blocks}<g filter="url(#${id}-wc)" transform="translate(1.6 1.2)">${washes}</g>`);
    } else {
      out.push(`<g filter="url(#${id}-ink)">${run.map((m) => `<path d="${m.d}" class="${m.tone}"/>`).join('')}</g>`);
    }
    run = [];
  };
  for (const m of marks) {
    const isColour = m.tone === 'fill' || m.tone === 'tail';
    if (isColour !== colour) {
      flush();
      colour = isColour;
    }
    run.push(m);
  }
  flush();
  return out.join('');
}
