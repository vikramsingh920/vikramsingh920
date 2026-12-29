// Builds the profile cards in assets/stats from the GitHub GraphQL API.
// Usage: GITHUB_TOKEN=<token> node scripts/generate-stats.mjs
import { mkdir, writeFile } from 'node:fs/promises';

const login = process.env.GH_LOGIN || 'vikramsingh920';
const token = process.env.GITHUB_TOKEN;
const outDir = new URL('../assets/stats/', import.meta.url);

const themes = {
  light: { bg: '#ffffff', border: '#d0d7de', title: '#1f2328', text: '#59636e', accent: '#0969da',
           levels: ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'] },
  dark:  { bg: '#0d1117', border: '#30363d', title: '#f0f6fc', text: '#9198a1', accent: '#4493f8',
           levels: ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'] },
};

const query = `query($login: String!, $prSearch: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date weekday contributionCount contributionLevel } }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
      totalCount
      nodes { name languages(first: 20) { edges { size node { name color } } } }
    }
    repositoriesContributedTo(privacy: PUBLIC, contributionTypes: [COMMIT, PULL_REQUEST]) { totalCount }
  }
  pullRequests: search(query: $prSearch, type: ISSUE) { issueCount }
}`;

async function fetchData() {
  if (!token) throw new Error('GITHUB_TOKEN is not set');
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'User-Agent': 'profile-stats' },
    body: JSON.stringify({ query, variables: { login, prSearch: `author:${login} is:pr is:public` } }),
    signal: AbortSignal.timeout(30_000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.errors || !body.data?.user) {
    throw new Error(`GitHub API ${res.status}: ${JSON.stringify(body.errors ?? body.message)}`);
  }
  return body.data;
}

const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const shortDate = (iso) => new Date(`${iso}T00:00:00Z`)
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function card(t, width, height, title, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escape(title)}">
<style>text{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:13px;fill:${t.text}}.title{font-size:15px;font-weight:600;fill:${t.title}}.big{font-size:28px;font-weight:700;fill:${t.accent}}.value{font-weight:600;fill:${t.title}}</style>
<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="8" fill="${t.bg}" stroke="${t.border}"/>
<text class="title" x="20" y="30">${escape(title)}</text>
${body}
</svg>
`;
}

function overview(t, data) {
  const { user, pullRequests } = data;
  const rows = [
    ['Contributions, last 12 months', user.contributionsCollection.contributionCalendar.totalContributions],
    ['Public pull requests opened', pullRequests.issueCount],
    ['Own public repositories', user.repositories.totalCount],
    ['Recently contributed to', `${user.repositoriesContributedTo.totalCount} repositories`],
  ];
  const body = rows.map(([label, value], i) =>
    `<text x="20" y="${64 + i * 28}">${label}</text><text class="value" x="400" y="${64 + i * 28}" text-anchor="end">${value}</text>`).join('\n');
  return card(t, 420, 170, 'GitHub overview', body);
}

function streaks(days) {
  let run = { length: 0 };
  let longest = { length: 0 };
  let current = { length: 0 };
  days.forEach((day, i) => {
    if (day.contributionCount > 0) {
      run = { length: run.length + 1, from: run.length ? run.from : day.date, to: day.date };
      if (run.length > longest.length) longest = run;
    } else {
      run = { length: 0 };
    }
    // An empty last day (today) does not break the current streak yet.
    if (i < days.length - 1 || day.contributionCount > 0) current = run;
  });
  return { current, longest };
}

function streakCard(t, days) {
  const { current, longest } = streaks(days);
  const column = (x, label, s) => {
    const range = s.length ? `${shortDate(s.from)} to ${shortDate(s.to)}` : 'No active streak';
    return `<text class="big" x="${x}" y="90" text-anchor="middle">${s.length}</text>
<text class="value" x="${x}" y="115" text-anchor="middle">${label}</text>
<text x="${x}" y="137" text-anchor="middle">${range}</text>`;
  };
  return card(t, 420, 170, 'Streak (days), last 12 months',
    `${column(110, 'Current', current)}\n${column(310, 'Longest', longest)}`);
}

function languages(t, repos) {
  const totals = new Map();
  for (const repo of repos) {
    // The profile repository only holds this tooling; notebook output would swamp the chart.
    if (repo.name === login) continue;
    for (const { size, node } of repo.languages.edges) {
      if (node.name === 'Jupyter Notebook') continue;
      const entry = totals.get(node.name) ?? { size: 0, color: node.color || t.accent };
      entry.size += size;
      totals.set(node.name, entry);
    }
  }
  const top = [...totals].sort((a, b) => b[1].size - a[1].size).slice(0, 6);
  const sum = top.reduce((n, [, v]) => n + v.size, 0) || 1;
  let x = 20;
  const bar = top.map(([, v]) => {
    const w = (v.size / sum) * 380;
    const rect = `<rect x="${x.toFixed(2)}" y="46" width="${w.toFixed(2)}" height="10" fill="${v.color}"/>`;
    x += w;
    return rect;
  }).join('');
  const legend = top.map(([name, v], i) => {
    const cx = 26 + (i % 2) * 195;
    const cy = 86 + Math.floor(i / 2) * 28;
    return `<circle cx="${cx}" cy="${cy - 4}" r="5" fill="${v.color}"/><text x="${cx + 12}" y="${cy}">${escape(name)} ${((v.size / sum) * 100).toFixed(1)}%</text>`;
  }).join('\n');
  return card(t, 420, 170, 'Top languages in my repositories', `${bar}\n${legend}`);
}

function graph(t, calendar) {
  const names = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
  let month = '';
  let lastLabel = -3;
  const cells = calendar.weeks.map((week, w) => {
    const x = 30 + w * 15;
    let out = '';
    const first = week.contributionDays[0].date;
    const name = new Date(`${first}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
    if (name !== month) {
      // Skip a label that would collide with the previous one.
      // A first month with under three weeks showing gets no label, so the next one can.
      const stub = w === 0 && calendar.weeks[2]?.contributionDays[0].date.slice(0, 7) !== first.slice(0, 7);
      if (!stub && w - lastLabel >= 3 && w < calendar.weeks.length - 2) {
        out += `<text x="${x}" y="54">${name}</text>`;
        lastLabel = w;
      }
      month = name;
    }
    for (const day of week.contributionDays) {
      out += `<rect x="${x}" y="${64 + day.weekday * 15}" width="12" height="12" rx="2" fill="${t.levels[names.indexOf(day.contributionLevel)]}"><title>${day.date}: ${day.contributionCount}</title></rect>`;
    }
    return out;
  }).join('\n');
  return card(t, 850, 185, `${calendar.totalContributions} contributions in the last 12 months`, cells);
}

const data = await fetchData();
const calendar = data.user.contributionsCollection.contributionCalendar;
const days = calendar.weeks.flatMap((w) => w.contributionDays);

// Build every card before writing any, so a failure keeps the previous set intact.
const files = Object.entries(themes).flatMap(([mode, t]) => [
  [`overview-${mode}.svg`, overview(t, data)],
  [`streak-${mode}.svg`, streakCard(t, days)],
  [`languages-${mode}.svg`, languages(t, data.user.repositories.nodes)],
  [`graph-${mode}.svg`, graph(t, calendar)],
]);
await mkdir(outDir, { recursive: true });
await Promise.all(files.map(([name, svg]) => writeFile(new URL(name, outDir), svg)));
console.log(`Wrote ${files.length} cards to assets/stats`);
