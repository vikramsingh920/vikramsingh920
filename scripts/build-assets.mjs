// Rebuilds the typing animation in assets/.
// Usage: node scripts/build-assets.mjs
import { mkdir, writeFile } from 'node:fs/promises';

const titles = ['Full-Stack Developer', 'Open-Source Contributor', 'AI/ML Enthusiast', 'Software Developer'];

function typing(color) {
  const width = 600, char = 13.2, seconds = 3.2;
  const total = seconds * titles.length;
  const frames = titles.map((title, i) => {
    const w = title.length * char;
    const x = (width - w) / 2;
    const start = i / titles.length;
    const at = (part) => (start + part / titles.length).toFixed(4);
    // type, hold, erase, then stay hidden until the next turn
    const times = [0, start.toFixed(4), at(0.35), at(0.8), at(0.95), 1];
    const widths = [0, 0, w, w, 0, 0];
    if (i === 0) { times.shift(); widths.shift(); }
    const anim = (attr, values) =>
      `<animate attributeName="${attr}" dur="${total}s" repeatCount="indefinite" keyTimes="${times.join(';')}" values="${values.join(';')}"/>`;
    return `<clipPath id="c${i}"><rect x="${x}" y="0" width="0" height="40">${anim('width', widths)}</rect></clipPath>
<text x="${x}" y="28" textLength="${w}" lengthAdjust="spacingAndGlyphs" clip-path="url(#c${i})">${title}</text>`;
  }).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="40" viewBox="0 0 ${width} 40" role="img" aria-label="${titles.join(', ')}">
<style>text{font:600 22px ui-monospace,SFMono-Regular,Consolas,monospace;fill:${color}}.still{display:none}@media (prefers-reduced-motion:reduce){.moving{display:none}.still{display:inline}}</style>
<g class="moving">
${frames}
</g>
<text class="still" x="${width / 2}" y="28" text-anchor="middle">${titles[0]}</text>
</svg>
`;
}

await mkdir(new URL('../assets/', import.meta.url), { recursive: true });
const save = (path, text) => writeFile(new URL(`../assets/${path}`, import.meta.url), text);

await save('typing-light.svg', typing('#0969da'));
await save('typing-dark.svg', typing('#4493f8'));
console.log('Assets written');
