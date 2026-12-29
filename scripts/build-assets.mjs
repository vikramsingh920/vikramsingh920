// Builds the typing animation, technology icons and project cards in assets/.
// Usage: node scripts/build-assets.mjs
// Icons: Skill Icons (MIT, https://github.com/tandpfun/skill-icons) and
// Devicon (MIT, https://github.com/devicons/devicon).
import { mkdir, writeFile } from 'node:fs/promises';
import { card, escape, theme } from './theme.mjs';

const titles = ['Full-Stack Developer', 'Open-Source Contributor', 'AI/ML Enthusiast', 'Software Developer'];

// File name in assets/icons -> name on skillicons.dev
const skillIcons = {
  python: 'py', javascript: 'js', typescript: 'ts', dart: 'dart', go: 'go', cplusplus: 'cpp',
  react: 'react', vite: 'vite', tailwind: 'tailwind', nodejs: 'nodejs', express: 'express',
  fastapi: 'fastapi', mongodb: 'mongodb', scikitlearn: 'sklearn', git: 'git', github: 'github',
  docker: 'docker', linux: 'linux', linkedin: 'linkedin', gmail: 'gmail',
};
// Missing from Skill Icons, so drawn on a matching tile.
const devicons = ['numpy', 'pandas', 'matplotlib'];

const projects = [
  { file: 'predictive-maintenance', title: 'Industrial Predictive Maintenance',
    text: ['Predicts machine failure risk from sensor', 'readings and explains each prediction.'],
    stack: [['Python', '#3572A5'], ['scikit-learn', '#F7931E'], ['Streamlit', '#FF4B4B']] },
  { file: 'runtrack', title: 'RunTrack',
    text: ['Android running tracker with GPS, splits, best', 'times and streaks. Data stays on the phone.'],
    stack: [['Dart', '#00B4AB'], ['Kotlin', '#A97BFF'], ['SQLite', '#0F80CC']] },
  { file: 'calorie-burn', title: 'Calorie Burn Predictor',
    text: ['Estimates calories burned during exercise with', 'a Random Forest model and a web dashboard.'],
    stack: [['Python', '#3572A5'], ['FastAPI', '#009688'], ['React', '#61DAFB']] },
  { file: 'snippet-hub', title: 'Snippet Hub',
    text: ['Save, organise and share code snippets, with', 'sign-in and persistent storage.'],
    stack: [['React', '#61DAFB'], ['Express', '#a9b1d6'], ['MongoDB', '#47A248']] },
];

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

const projectCard = ({ title, text, stack }) => card(400, 150, `${title}: ${text.join(' ')}`,
  `<text class="title" x="24" y="38" style="font-size:17px;font-weight:600">${escape(title)}</text>
${text.map((line, i) => `<text class="body" x="24" y="${68 + i * 20}">${escape(line)}</text>`).join('\n')}
${stack.map(([name, color], i) => `<circle cx="${30 + i * 115}" cy="122" r="6" fill="${color}"/><text x="${42 + i * 115}" y="127">${escape(name)}</text>`).join('\n')}`);

const tile = (svg) => `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 256 256">
<rect width="256" height="256" rx="60" fill="#F4F2ED"/>
<image x="38" y="38" width="180" height="180" href="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"/>
</svg>
`;

async function download(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.text();
}
async function downloadSvg(url) {
  const svg = await download(url);
  if (svg.length < 300 || /<script|\son\w+=/i.test(svg)) throw new Error(`${url}: empty or unexpected SVG`);
  return svg;
}

const devicon = 'https://cdn.jsdelivr.net/gh/devicons/devicon@v2.16.0';
const files = Object.fromEntries(await Promise.all([
  ['typing-light.svg', typing('#0969da')],
  ['typing-dark.svg', typing(theme.title)],
  ...projects.map((p) => [`projects/${p.file}.svg`, projectCard(p)]),
  ...Object.entries(skillIcons).map(async ([file, name]) =>
    [`icons/${file}.svg`, await downloadSvg(`https://skillicons.dev/icons?i=${name}`)]),
  ...devicons.map(async (name) =>
    [`icons/${name}.svg`, tile(await downloadSvg(`${devicon}/icons/${name}/${name}-original.svg`))]),
  download(`${devicon}/LICENSE`).then((text) => ['icons/LICENSE-devicon.txt', text]),
  download('https://cdn.jsdelivr.net/gh/tandpfun/skill-icons@main/LICENSE').then((text) => ['icons/LICENSE-skill-icons.txt', text]),
]));

const assets = new URL('../assets/', import.meta.url);
await Promise.all(['icons/', 'projects/'].map((dir) => mkdir(new URL(dir, assets), { recursive: true })));
await Promise.all(Object.entries(files).map(([name, text]) => writeFile(new URL(name, assets), text)));
console.log(`Wrote ${Object.keys(files).length} files to assets`);
