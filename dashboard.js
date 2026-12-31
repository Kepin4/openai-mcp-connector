import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { billedCosts, creditLeft } from './openai.js';
import { STYLE } from './style.js';

const DAYS = 30;
const DAY_MS = 86_400_000;

const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (n) => Number(n).toLocaleString('en-US');
const usd = (n) => (n > 0 && n < 0.0001 ? 'under $0.0001' : `$${Number(n).toFixed(n >= 1 ? 2 : 4)}`);
const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
const percent = (part, whole) => `${whole ? Math.min(100, (part / whole) * 100).toFixed(2) : 0}%`;
const dayKey = (time) => new Date(time).toISOString().slice(0, 10);
const shortDate = (day) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const isDocument = (row) => row.size === 'document';
// History uses the server's time zone; billing and the daily cap stay on UTC days.
const localDay = (time) => new Date(time).toLocaleDateString('en-CA');
const modelName = (model) => model.replace(/^gpt-(image-)?/, '').replace('-', ' ');
const SIZES = { '1024x1024': 'square', '1536x1024': 'landscape', '1024x1536': 'portrait', auto: 'auto size' };

const sum = (rows) =>
  rows.reduce(
    (t, r) => ({
      calls: t.calls + 1,
      input: t.input + r.text_tokens + r.image_tokens,
      output: t.output + r.output_tokens,
      cost: t.cost + r.cost_usd,
    }),
    { calls: 0, input: 0, output: 0, cost: 0 },
  );

// Totals per key, most expensive first.
const totalsBy = (rows, keyOf) =>
  [...Map.groupBy(rows, keyOf)]
    .map(([key, group]) => ({ key, ...sum(group) }))
    .sort((a, b) => b.cost - a.cost || b.calls - a.calls);

// Cells are HTML: escape anything that is not a number before passing it in.
const table = (caption, head, rows, numeric = []) => {
  const cell = (tag, content, i, attrs = '') => `<${tag}${numeric.includes(i) ? ' class="n"' : ''}${attrs}>${content}</${tag}>`;
  return `<div class="scroll" tabindex="0" role="region" aria-label="${caption}"><table>
<caption>${caption}</caption>
<thead><tr>${head.map((h, i) => cell('th', h, i, ' scope="col"')).join('')}</tr></thead>
<tbody>${rows.map((r) => `<tr>${r.map((c, i) => cell('td', c, i)).join('')}</tr>`).join('') || `<tr><td colspan="${head.length}">Nothing yet.</td></tr>`}</tbody>
</table></div>`;
};

const totalsTable = (caption, label, rows) =>
  table(
    caption,
    [label, 'Calls', 'Input tokens', 'Output tokens', 'Estimated cost'],
    rows.map((r) => [esc(r.key), num(r.calls), num(r.input), num(r.output), usd(r.cost)]),
    [1, 2, 3, 4],
  );

// A panel drawn as a window: title strip, then the body.
const win = (name, title, body, tools = '') => `<section class="win ${name}" aria-labelledby="h-${name}">
<div class="title"><h2 id="h-${name}">${title}</h2>${tools}</div>
<div class="body">${body}</div>
</section>`;

// Each row's share is the line under it.
const barList = (rows) => {
  const max = Math.max(0, ...rows.map((r) => r.cost));
  const items = rows.map(
    (r) => `<li><span class="fill" style="width:${percent(r.cost, max)}"></span>
<span class="name">${esc(r.key)}</span><span>${usd(r.cost)}, ${plural(r.calls, 'call')}</span></li>`,
  );
  return items.length ? `<ul class="bars">${items.join('')}</ul>` : '<p class="quiet">Nothing yet.</p>';
};

// The total, split by model in one bar, most expensive first. The list under it is the legend.
function spendBlock(total, byModel) {
  if (!total.calls) return '<p class="figure">$0.00</p><p class="quiet">Nothing spent yet. Ask Claude to make an image.</p>';
  const shade = (i) => `s${Math.min(i, 4)}`;
  const parts = byModel.map((m, i) => (m.cost ? `<span class="${shade(i)}" style="width:${percent(m.cost, total.cost)}"></span>` : ''));
  const rows = byModel.map(
    (m, i) => `<li><span class="key ${shade(i)}"></span><span class="name">${esc(m.key)}</span><span class="quiet">${plural(m.calls, 'call')}</span><span>${usd(m.cost)}</span></li>`,
  );
  return `<p class="figure">${usd(total.cost)}</p>
<p class="quiet">${plural(total.calls, 'call')}, ${num(total.input)} tokens in, ${num(total.output)} out</p>
<div class="stack" aria-hidden="true">${parts.join('')}</div>
<ul class="models">${rows.join('')}</ul>`;
}

// Round up to 1, 2, 2.5 or 5 times a power of ten, for a readable axis.
const niceMax = (value) => {
  const unit = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 2.5, 5, 10].map((m) => m * unit).find((m) => m >= value);
};

function costChart(days, hasBilled, images, documents) {
  const top = niceMax(Math.max(0.01, ...days.map((d) => Math.max(d.cost, d.billed ?? 0))));
  const columns = days.map((d) => {
    const title = `${shortDate(d.day)}: ${plural(d.calls, 'call')}, ${usd(d.cost)} estimated${hasBilled ? `, ${usd(d.billed)} billed` : ''}`;
    const part = (kind, cost) => (cost > 1e-9 ? `<span class="${kind}" style="height:${percent(cost, d.cost)}"></span>` : '');
    const bar = d.calls
      ? `<span class="bar" style="height:${percent(d.cost, top)}">${part('doc', d.documents)}${part('image', d.cost - d.documents)}</span>`
      : '';
    const billed = d.billed ? `<span class="billed" style="bottom:${percent(d.billed, top)}"></span>` : '';
    return `<div class="col" data-tip="${title}">${bar}${billed}</div>`;
  });
  const peak = days.reduce((a, b) => (b.cost > a.cost ? b : a));
  const summary = `Estimated cost per day, last ${DAYS} days. Highest: ${usd(peak.cost)} on ${shortDate(peak.day)}. The figures are in the report, under By day.`;
  return `<ul class="legend">
<li><span class="key image"></span>Images: ${plural(images.calls, 'call')}, ${usd(images.cost)}</li>
<li><span class="key doc"></span>Documents: ${plural(documents.calls, 'call')}, ${usd(documents.cost)}</li>
${hasBilled ? '<li><span class="key tick"></span>Billed by OpenAI</li>' : ''}
</ul>
<div class="plot" role="img" aria-label="${summary}">
<div class="guide" style="bottom:100%"><span>$${Number(top.toFixed(4))}</span></div>
<div class="guide" style="bottom:50%"><span>$${Number((top / 2).toFixed(4))}</span></div>
<div class="cols">${columns.join('')}</div>
</div>
<div class="axis"><span>${shortDate(days[0].day)}</span><span>${shortDate(days[DAYS / 2].day)}</span><span>${shortDate(days.at(-1).day)}</span></div>`;
}

const dayTitle = (time) => {
  const date = new Date(time).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  if (localDay(time) === localDay(Date.now())) return `Today, ${date}`;
  return localDay(time) === localDay(Date.now() - DAY_MS) ? `Yesterday, ${date}` : date;
};

function callTile(r, { imagesDir, showUser }) {
  const link = `/images/${esc(r.id)}.png`;
  let frame = '<span class="frame">Not finished</span>';
  if (r.deleted_at) frame = `<span class="frame">${r.prompt === null ? 'Deleted' : 'Failed'}</span>`;
  else if (isDocument(r)) frame = r.cost_usd ? '<span class="frame">Document</span>' : frame;
  else if (existsSync(join(imagesDir, `${r.id}.png`)))
    frame = `<a class="frame" href="${link}"><img src="${link}" alt="Open image: ${esc((r.prompt ?? '').slice(0, 60))}" loading="lazy"></a>`;
  const prompt = esc(r.prompt ?? 'Prompt deleted');
  const meta = [
    modelName(r.model),
    ...(isDocument(r) ? ['question'] : [`${r.quality} quality`, SIZES[r.size] ?? r.size]),
    ...(showUser ? [`by ${r.user}`] : []),
  ];
  const time = new Date(r.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `<li>${frame}
<p class="price"><strong>${r.cost_usd ? usd(r.cost_usd) : ''}</strong><span class="quiet">${time}</span></p>
${prompt.length > 80 ? `<details><summary>${prompt}</summary></details>` : `<p>${prompt}</p>`}
<p class="quiet meta">${esc(meta.join(', '))}</p></li>`;
}

// What was asked, what came back and what it cost, newest first, one block per day.
const history = (calls, view) =>
  [...Map.groupBy(calls, (r) => localDay(r.created_at))]
    .map(([day, group]) => {
      const total = view.totals.get(day);
      return `<h3 class="day">${dayTitle(group[0].created_at)}<span class="quiet">${plural(total.calls, 'call')}, ${usd(total.cost)}</span></h3>
<ul class="sheet">${group.map((r) => callTile(r, view)).join('')}</ul>`;
    })
    .join('');

// OpenAI has no balance API, so count down from the figure typed in.
function creditRow(saved, left, problem) {
  const form = `<form method="post" action="/balance">
<label for="amount">Balance on OpenAI's Billing page, in USD</label>
<input id="amount" name="amount" type="number" inputmode="decimal" min="0" max="999999" step="0.01" required>
<button class="button">Save</button>
</form>
<a href="https://platform.openai.com/settings/organization/billing/overview" target="_blank" rel="noreferrer">Open OpenAI Billing</a>`;
  let value = 'Not set';
  let extra = `<details><summary>Set balance</summary><p class="quiet">OpenAI does not let apps read it. Type it once and this page counts down.</p>${form}</details>`;
  if (problem) {
    value = 'Unknown';
    extra = `<p class="quiet">${problem}</p>`;
  } else if (saved) {
    value = `$${left.toFixed(2)}`;
    extra = `<p class="quiet">$${saved.amount.toFixed(2)} on ${shortDate(localDay(saved.at))}, minus billed since (can arrive late).</p>
<details><summary>Update balance</summary>${form}</details>`;
  }
  return `<div><dt>Credit left</dt><dd class="figure">${value}</dd><dd class="extra">${extra}</dd></div>`;
}

const accountList = ({ balance, left, creditProblem, today, cap, stored, retentionDays }) => `<dl>
${creditRow(balance, left, creditProblem)}
<div><dt>Used today (UTC)</dt><dd>${num(today)} of ${num(cap)} calls</dd><dd class="meter${today >= cap ? ' full' : ''}" aria-hidden="true"><span style="width:${percent(today, cap)}"></span></dd></div>
<div><dt>Stored here</dt><dd>${plural(stored.images, 'image')}, ${plural(stored.uploads, 'upload')}</dd></div>
<div><dt>Files deleted after</dt><dd>${plural(retentionDays, 'day')}</dd></div>
</dl>`;

const VIEWS = [['calls', 'Calls'], ['days', 'By day'], ['models', 'By model'], ['users', 'By user']];
// Radios, not script: the style sheet shows the view whose radio is checked.
const viewPicker = `<fieldset class="seg"><legend class="sr">Report view</legend>${VIEWS.map(
  ([id, label], i) => `<label><input type="radio" name="view" id="v-${id}"${i ? '' : ' checked'}><span>${label}</span></label>`,
).join('')}</fieldset>`;

const page = (title, bodyClass, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="icon" href="/logo.png">
<style>${STYLE}</style>
</head>
<body class="${bodyClass}">
${body}
</body>
</html>`;

export const loginPage = ({ error } = {}) =>
  page(
    'Sign in',
    'login',
    `<main class="win">
<div class="title"><h1>OpenAI connector</h1></div>
<form method="post" action="/login">
<img class="logo" src="/logo.png" alt="" width="72" height="72">
<p class="quiet">Sign in to see usage and cost.</p>
<label for="password">Password</label>
<input id="password" name="password" type="password" autocomplete="current-password" required autofocus${error ? ' aria-invalid="true" aria-describedby="error"' : ''}>
${error ? `<p class="alert" id="error" role="alert">${esc(error)}</p>` : ''}
<button class="button">Sign in</button>
</form>
</main>
<ol class="flow" aria-label="How a request travels">
<li><strong>Claude</strong><span class="quiet">Asks for an image or an answer</span></li>
<li><strong>This server</strong><span class="quiet">Logs the call and its cost</span></li>
<li><strong>OpenAI</strong><span class="quiet">Does the work</span></li>
</ol>`,
  );

export async function renderDashboard({ db, today, cap, adminKey, projectId, host, retentionDays, stored, imagesDir, balance }) {
  const since = new Date().setUTCHours(0, 0, 0, 0) - (DAYS - 1) * DAY_MS;
  const rows = db
    .prepare('SELECT * FROM images WHERE created_at >= ? ORDER BY created_at DESC')
    .all(since);

  let billed = null; // Map of day -> USD when OpenAI answers
  let billedNote = 'Billed cost is off: set OPENAI_ADMIN_KEY and OPENAI_PROJECT_ID in .env.';
  if (adminKey && projectId) {
    try {
      billed = new Map((await billedCosts(adminKey, projectId, since)).map((d) => [d.day, d.cost]));
      billedNote = `OpenAI has billed ${usd([...billed.values()].reduce((a, b) => a + b, 0))}; its figures can arrive late.`;
    } catch (err) {
      billedNote = `Could not load the billed cost from OpenAI: ${esc(err.message)}`;
    }
  }

  const total = sum(rows);
  const images = sum(rows.filter((r) => !isDocument(r)));
  const documents = sum(rows.filter(isDocument));
  const byModel = totalsBy(rows, (r) => r.model);
  const byUser = totalsBy(rows, (r) => r.user);
  const rowsByDay = Map.groupBy(rows, (r) => dayKey(r.created_at));
  const days = Array.from({ length: DAYS }, (_, i) => {
    const day = dayKey(since + i * DAY_MS);
    const group = rowsByDay.get(day) ?? [];
    return { day, ...sum(group), documents: sum(group.filter(isDocument)).cost, billed: billed?.get(day) ?? 0 };
  });
  const localTotals = new Map([...Map.groupBy(rows, (r) => localDay(r.created_at))].map(([day, group]) => [day, sum(group)]));
  const busiest = [...localTotals].reduce((a, b) => (b[1].calls > a[1].calls ? b : a), ['', { calls: 0 }]);

  let left = 0;
  let creditProblem = adminKey ? '' : 'Set OPENAI_ADMIN_KEY in .env to track it.';
  if (adminKey && balance) {
    try {
      left = await creditLeft(adminKey, balance);
    } catch (err) {
      creditProblem = `Could not load the billed cost from OpenAI: ${esc(err.message)}`;
    }
  }

  const recent = rows.slice(0, 50);
  const view = {
    imagesDir,
    showUser: byUser.length > 1,
    totals: localTotals,
  };
  const shown = 8;

  const busiestNote = total.calls ? `Busiest day ${shortDate(busiest[0])}, with ${plural(busiest[1].calls, 'call')}. ` : '';
  const callsNote = recent.length
    ? `What you asked for and what it cost. Times are ${Intl.DateTimeFormat().resolvedOptions().timeZone} time.`
    : 'Nothing yet. Ask Claude to make an image.';
  const report = `<div class="view view-calls">
<p class="quiet">${callsNote}</p>
${history(recent.slice(0, shown), view)}
${recent.length > shown ? `<details class="more"><summary class="button outline">Show ${recent.length - shown} older calls</summary>${history(recent.slice(shown), view)}</details>` : ''}
</div>
<div class="view view-days">${table(
  'By day (UTC)',
  ['Day', 'Calls', 'Input tokens', 'Output tokens', 'Estimated cost', 'Billed cost'],
  days
    .filter((d) => d.calls || d.billed)
    .reverse()
    .map((d) => [shortDate(d.day), num(d.calls), num(d.input), num(d.output), usd(d.cost), billed ? usd(d.billed) : 'n/a']),
  [1, 2, 3, 4, 5],
)}</div>
<div class="view view-models">${totalsTable('By model', 'Model', byModel)}</div>
<div class="view view-users">${totalsTable('By user', 'User', byUser)}</div>`;

  return page(
    'OpenAI connector usage',
    'dash',
    `<header class="top"><img src="/logo.png" alt="" width="28" height="28"><h1>OpenAI connector</h1><span class="quiet">${esc(host)}</span><form method="post" action="/logout"><button class="button outline">Sign out</button></form></header>
<main class="grid">
${win('spend', `Cost, last ${DAYS} days`, spendBlock(total, byModel))}
${win('account', 'Account', accountList({ balance, left, creditProblem, today, cap, stored, retentionDays }))}
${win('daily', 'Cost per day (UTC)', `${costChart(days, Boolean(billed), images, documents)}
<p class="quiet note">${busiestNote}${billedNote}</p>`)}
${win('people', 'Cost by user', barList(byUser))}
${win('report', 'Report', report, viewPicker)}
</main>`,
  );
}
