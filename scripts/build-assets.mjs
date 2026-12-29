// Rebuilds the typing animation and the technology icons in assets/.
// Usage: node scripts/build-assets.mjs
// Icons come from Devicon (MIT licence): https://github.com/devicons/devicon
import { mkdir, writeFile } from 'node:fs/promises';

const titles = ['Full-Stack Developer', 'Open-Source Contributor', 'AI/ML Enthusiast', 'Software Developer'];

const icons = {
  python: 'python/python-original', javascript: 'javascript/javascript-original',
  typescript: 'typescript/typescript-original', dart: 'dart/dart-original',
  go: 'go/go-original', cplusplus: 'cplusplus/cplusplus-original',
  react: 'react/react-original', vite: 'vitejs/vitejs-original',
  tailwind: 'tailwindcss/tailwindcss-original', nodejs: 'nodejs/nodejs-original',
  express: 'express/express-original', fastapi: 'fastapi/fastapi-original',
  mongodb: 'mongodb/mongodb-original', numpy: 'numpy/numpy-original',
  pandas: 'pandas/pandas-original', scikitlearn: 'scikitlearn/scikitlearn-original',
  matplotlib: 'matplotlib/matplotlib-original', git: 'git/git-original',
  github: 'github/github-original', docker: 'docker/docker-original', linux: 'linux/linux-original',
};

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

// Each icon sits on a light tile so dark logos stay visible on a dark page.
const tile = (svg) => `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
<rect x="0.5" y="0.5" width="47" height="47" rx="10" fill="#f6f8fa" stroke="#d0d7de"/>
<image x="8" y="8" width="32" height="32" href="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"/>
</svg>
`;

await mkdir(new URL('../assets/icons/', import.meta.url), { recursive: true });
const save = (path, text) => writeFile(new URL(`../assets/${path}`, import.meta.url), text);

await save('typing-light.svg', typing('#0969da'));
await save('typing-dark.svg', typing('#4493f8'));
const base = 'https://cdn.jsdelivr.net/gh/devicons/devicon@v2.16.0';
await Promise.all(Object.entries(icons).map(async ([name, path]) => {
  const res = await fetch(`${base}/icons/${path}.svg`, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  const svg = await res.text();
  if (/<script|\son\w+=/i.test(svg)) throw new Error(`${name}: unexpected script in SVG`);
  await save(`icons/${name}.svg`, tile(svg));
}));
const licence = await fetch(`${base}/LICENSE`, { signal: AbortSignal.timeout(20_000) });
if (!licence.ok) throw new Error(`licence: HTTP ${licence.status}`);
await save('icons/LICENSE-devicon.txt', await licence.text());
console.log('Assets written');
