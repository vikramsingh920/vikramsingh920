// Builds the cards in assets/stats from the GitHub GraphQL API.
// Usage: GITHUB_TOKEN=<token> node scripts/generate-stats.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import { card, escape, theme } from './theme.mjs';

const login = process.env.GH_LOGIN || 'vikramsingh920';
const email = 'rachitvikramsingh@gmail.com';
const token = process.env.GITHUB_TOKEN;
const outDir = new URL('../assets/stats/', import.meta.url);

async function graphql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'User-Agent': 'profile-stats' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(30_000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.errors || !body.data?.user) {
    throw new Error(`GitHub API ${res.status}: ${JSON.stringify(body.errors ?? body.message)}`);
  }
  return body.data.user;
}

async function fetchData() {
  if (!token) throw new Error('GITHUB_TOKEN is not set');
  const user = await graphql(`query($login: String!) {
    user(login: $login) {
      name createdAt
      repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
        totalCount
        nodes { name primaryLanguage { name color } }
      }
    }
  }`, { login });

  // The API returns at most one year at a time, so ask for each year since joining.
  const now = new Date();
  const years = [];
  for (let y = new Date(user.createdAt).getUTCFullYear(); y <= now.getUTCFullYear(); y++) years.push(y);
  const collections = Object.values(await graphql(`query($login: String!) { user(login: $login) {
    ${years.map((y) => `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${
      y === now.getUTCFullYear() ? now.toISOString() : `${y}-12-31T23:59:59Z`}") {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
      commitContributionsByRepository(maxRepositories: 100) {
        repository { nameWithOwner isPrivate primaryLanguage { name color } }
        contributions { totalCount }
      }
    }`).join('\n')}
  } }`, { login }));

  const byDate = new Map(collections.flatMap((c) => c.contributionCalendar.weeks)
    .flatMap((w) => w.contributionDays).map((d) => [d.date, d.contributionCount]));
  const days = [...byDate].map(([date, count]) => ({ date, count })).sort((a, b) => a.date.localeCompare(b.date));
  return { user, days, commits: collections.flatMap((c) => c.commitContributionsByRepository) };
}

const format = (iso, options) => new Date(`${iso.slice(0, 10)}T00:00:00Z`)
  .toLocaleDateString('en-GB', { timeZone: 'UTC', ...options });
const dayMonth = (iso) => format(iso, { day: 'numeric', month: 'short' });

function streaks(days) {
  let run = { length: 0 }, longest = run, current = run;
  days.forEach(({ date, count }, i) => {
    run = count > 0 ? { length: run.length + 1, from: run.from ?? date, to: date } : { length: 0 };
    if (run.length > longest.length) longest = run;
    // An empty last day (today) does not break the current streak yet.
    if (i < days.length - 1 || count > 0) current = run;
  });
  return { current, longest };
}

function streakCard({ user, days }, total) {
  const { current, longest } = streaks(days);
  const range = (s) => (s.length ? `${dayMonth(s.from)} - ${dayMonth(s.to)}` : 'No active streak');
  const side = (x, value, label, note) => `<text class="big" x="${x}" y="82" text-anchor="middle">${value}</text>
<text x="${x}" y="116" text-anchor="middle" style="fill:${theme.title};font-size:14px">${label}</text>
<text class="small" x="${x}" y="144" text-anchor="middle">${note}</text>`;
  return card(500, 195, `${total} total contributions, current streak ${current.length} days, longest streak ${longest.length} days`,
    `<path d="M167 28V167M333 28V167" stroke="${theme.line}"/>
${side(84, total, 'Total Contributions', `${format(user.createdAt, { day: 'numeric', month: 'short', year: 'numeric' })} - Present`)}
<circle cx="250" cy="72" r="40" fill="none" stroke="${theme.title}" stroke-width="5"/>
<circle cx="250" cy="32" r="13" fill="${theme.bg}"/>
<path d="M250 20c1 5 8 8 8 15a8 8 0 0 1-16 0c0-3 2-5 3-7 1 2 2 3 3 3 1-3 0-7 2-11z" fill="${theme.title}"/>
<text class="big" x="250" y="82" text-anchor="middle" style="fill:${theme.accent}">${current.length}</text>
<text x="250" y="142" text-anchor="middle" style="fill:${theme.accent};font-size:14px;font-weight:700">Current Streak</text>
<text class="small" x="250" y="165" text-anchor="middle">${range(current)}</text>
${side(416, longest.length, 'Longest Streak', range(longest))}`);
}

// Smooth curve that never overshoots its points, so it cannot dip below zero.
function curve(points) {
  const slope = points.slice(1).map((p, i) => (p[1] - points[i][1]) / (p[0] - points[i][0]));
  const tangent = points.map((_, i) => {
    const a = slope[i - 1], b = slope[i];
    if (a === undefined || b === undefined || a * b <= 0) return 0;
    return (2 * a * b) / (a + b);
  });
  return points.map(([x, y], i) => {
    if (!i) return `M${x.toFixed(1)} ${y.toFixed(1)}`;
    const [px, py] = points[i - 1];
    const h = (x - px) / 3;
    return `C${(px + h).toFixed(1)} ${(py + tangent[i - 1] * h).toFixed(1)} ${(x - h).toFixed(1)} ${(y - tangent[i] * h).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join('');
}

function scale(values, ticks) {
  const step = Math.max(1, Math.ceil(Math.max(...values) / ticks));
  const top = Math.max(step, Math.ceil(Math.max(...values) / step) * step);
  return { top, marks: Array.from({ length: top / step + 1 }, (_, i) => i * step) };
}

function activityCard({ user, days }) {
  const recent = days.slice(-31);
  const { top, marks } = scale(recent.map((d) => d.count), 6);
  const x = (i) => 65 + (i * 755) / (recent.length - 1);
  const y = (v) => 245 - (v * 185) / top;
  const points = recent.map((d, i) => [x(i), y(d.count)]);
  const line = curve(points);
  const grid = marks.map((m) => `<path d="M65 ${y(m).toFixed(1)}H820" stroke="${theme.line}" stroke-dasharray="3 3"/><text class="small" x="52" y="${(y(m) + 4).toFixed(1)}" text-anchor="end">${m}</text>`).join('\n');
  const labels = recent.map((d, i) => `<text class="small" x="${x(i).toFixed(1)}" y="264" text-anchor="middle">${Number(d.date.slice(8))}</text>`).join('');
  const dots = points.map(([px, py], i) => `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.5" fill="${theme.body}"><title>${dayMonth(recent[i].date)}: ${recent[i].count}</title></circle>`).join('');
  return card(850, 300, 'Contributions per day over the last 31 days', `<text x="425" y="30" text-anchor="middle" style="fill:${theme.title};font-size:16px;font-weight:600">${escape(user.name)}'s Contribution Graph</text>
${grid}
<path d="${line}V245H65Z" fill="${theme.title}" opacity="0.15"/>
<path d="${line}" fill="none" stroke="${theme.title}" stroke-width="3"/>
${dots}
${labels}
<text class="small" x="425" y="287" text-anchor="middle">${dayMonth(recent[0].date)} to ${dayMonth(recent.at(-1).date)}</text>
<text class="small" transform="translate(24 152) rotate(-90)" text-anchor="middle">Contributions</text>`);
}

function overviewCard({ user, days }, total) {
  const months = new Map();
  for (const d of days) months.set(d.date.slice(0, 7), (months.get(d.date.slice(0, 7)) ?? 0) + d.count);
  const recent = [...months].slice(-12);
  const { top, marks } = scale(recent.map(([, v]) => v), 5);
  const x = (i) => 345 + (i * 300) / (recent.length - 1);
  const y = (v) => 160 - (v * 105) / top;
  const line = curve(recent.map(([, v], i) => [x(i), y(v)]));
  const rows = [
    ['M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm0 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z', `${total} Contributions on GitHub`],
    ['M3 1h11v14H3a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2zm0 10h9V3H4v8z', `${user.repositories.totalCount} Public Repos`],
    ['M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm-.8 3h1.6v3.6l2.6 1.6-.8 1.3-3.4-2.1z', `Joined GitHub in ${format(user.createdAt, { month: 'long', year: 'numeric' })}`],
    ['M1 3h14v10H1zm2 1.8 5 3.8 5-3.8z', email],
  ].map(([icon, label], i) => `<path transform="translate(28 ${64 + i * 30})" d="${icon}" fill="${theme.accent}" fill-rule="evenodd"/><text x="54" y="${77 + i * 30}">${escape(label)}</text>`).join('\n');
  return card(700, 200, `GitHub overview: ${total} contributions, ${user.repositories.totalCount} public repositories`, `<text class="title" x="28" y="40">${escape(login)} (${escape(user.name)})</text>
${rows}
<text class="small" x="672" y="40" text-anchor="end">contributions per month, last 12 months</text>
<path d="${line}V160H345Z" fill="${theme.accent}"/>
<path d="M345 160H652V${y(top).toFixed(1)}" fill="none" stroke="${theme.text}"/>
${marks.map((m) => `<text class="small" x="658" y="${(y(m) + 4).toFixed(1)}">${m}</text>`).join('')}
${recent.map(([month], i) => (i % 2 ? '' : `<text class="small" x="${x(i).toFixed(1)}" y="178" text-anchor="middle">${format(`${month}-01`, { month: 'short' })}</text>`)).join('')}`);
}

function donutCard(title, note, entries) {
  const totals = new Map();
  for (const { language, amount } of entries) {
    if (!language) continue;
    // Notebooks here are Python code, so count them as Python.
    const { name, color } = language.name === 'Jupyter Notebook' ? { name: 'Python', color: '#3572A5' } : language;
    const entry = totals.get(name) ?? { color: color ?? theme.title, amount: 0 };
    entry.amount += amount;
    totals.set(name, entry);
  }
  const top = [...totals].sort((a, b) => b[1].amount - a[1].amount || a[0].localeCompare(b[0])).slice(0, 5);
  const sum = top.reduce((n, [, v]) => n + v.amount, 0) || 1;
  const around = 2 * Math.PI * 44;
  let used = 0;
  const ring = top.map(([, v]) => {
    const length = (v.amount / sum) * around;
    const part = `<circle cx="258" cy="108" r="44" fill="none" stroke="${v.color}" stroke-width="22" stroke-dasharray="${length.toFixed(2)} ${(around - length).toFixed(2)}" stroke-dashoffset="${(-used).toFixed(2)}" transform="rotate(-90 258 108)"/>`;
    used += length;
    return part;
  }).join('\n');
  const legend = top.map(([name, v], i) => `<rect x="28" y="${59 + i * 23}" width="13" height="13" fill="${v.color}"/><text x="48" y="${70 + i * 23}">${escape(name)} ${Math.round((v.amount / sum) * 100)}%</text>`).join('\n');
  return card(345, 200, title, `<text class="title" x="28" y="38">${title}</text>
${legend}
${ring}
<text class="small body" x="28" y="186">${note}</text>`);
}

const data = await fetchData();
const total = data.days.reduce((n, d) => n + d.count, 0);
// The profile repository only holds this tooling, so it is left out of the language charts.
const repos = data.user.repositories.nodes.filter((r) => r.name !== login);
const commits = data.commits.filter((c) => !c.repository.isPrivate && c.repository.nameWithOwner !== `${login}/${login}`);

// Build every card before writing any, so a failure keeps the previous set intact.
const files = {
  'streak.svg': streakCard(data, total),
  'activity.svg': activityCard(data),
  'overview.svg': overviewCard(data, total),
  'languages-repo.svg': donutCard('Top Languages by Repo', 'Python includes Jupyter notebooks',
    repos.map((r) => ({ language: r.primaryLanguage, amount: 1 }))),
  'languages-commit.svg': donutCard('Top Languages by Commit', 'Python includes Jupyter notebooks',
    commits.map((c) => ({ language: c.repository.primaryLanguage, amount: c.contributions.totalCount }))),
};
await mkdir(outDir, { recursive: true });
await Promise.all(Object.entries(files).map(([name, svg]) => writeFile(new URL(name, outDir), svg)));
console.log(`Wrote ${Object.keys(files).length} cards to assets/stats (${total} contributions)`);
