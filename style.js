// One sheet for both pages: grays, window panels and dark-header tables. Solid surfaces only, no blur.
export const STYLE = `
:root {
  color-scheme: light dark;
  --page: #f7f7f7; --card: #fff; --head: #f2f2f2; --tint: #e6e6e6; --hover: #ebebeb; --line: #d4d4d4; --hair: #e5e5e5;
  --ink: #262626; --muted: #6b6b6b; --field: #8a8a8a; --brand: #404040; --button: #5c5c5c; --on-button: #fff;
  --thead: #5c5c5c; --doc: #949494; --danger: #c0403f; --ok: #2f855a;
  --s0: #262626; --s1: #5c5c5c; --s2: #8a8a8a; --s3: #aeaeae; --s4: #cccccc;
}
@media screen and (prefers-color-scheme: dark) {
  :root {
    --page: #1c1c1c; --card: #262626; --head: #303030; --tint: #3a3a3a; --hover: #363636; --line: #404040; --hair: #383838;
    --ink: #f2f2f2; --muted: #a8a8a8; --field: #7a7a7a; --brand: #e0e0e0; --button: #e0e0e0; --on-button: #262626;
    --thead: #404040; --doc: #7a7a7a; --danger: #ff9a90; --ok: #68d391;
    --s0: #f2f2f2; --s1: #c4c4c4; --s2: #989898; --s3: #707070; --s4: #525252;
  }
}
* { box-sizing: border-box; }
body { margin: 0 auto; background: var(--page); color: var(--ink);
  font: 14px/1.45 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Helvetica, Arial, sans-serif;
  font-variant-numeric: tabular-nums; -webkit-font-smoothing: antialiased; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
h1, h2, h3, p, ul, ol, dl, dd { margin: 0; padding: 0; }
ul, ol { list-style: none; }
h1, h2, h3 { font-size: 13px; font-weight: 700; }
a { color: inherit; text-underline-offset: 3px; }
summary { cursor: pointer; }
:focus-visible { outline: 2px solid var(--brand); outline-offset: 2px; }
.quiet { color: var(--muted); }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

.win { min-width: 0; background: var(--card); border: 1px solid var(--line); border-radius: 12px; }
.title { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 6px 16px; min-height: 40px;
  padding: 5px 6px 5px 16px; background: var(--head); border-bottom: 1px solid var(--line); border-radius: 11px 11px 0 0; }
.body { padding: 16px; }

input:not([type=radio]) { min-width: 0; height: 38px; padding: 0 12px; font: inherit; color: inherit; background: var(--card);
  border: 1px solid var(--line); border-radius: 8px; transition: border-color .15s, box-shadow .15s; }
input:not([type=radio]):hover { border-color: var(--field); }
input:not([type=radio]):focus-visible { outline: 1px solid transparent; border-color: var(--brand); box-shadow: 0 0 0 1px var(--brand); }
.button { display: inline-flex; align-items: center; justify-content: center; height: 38px; padding: 0 18px; font: inherit; font-size: 13.5px;
  font-weight: 500; white-space: nowrap; color: var(--on-button); background: var(--button); border: 1px solid transparent;
  border-radius: 8px; cursor: pointer; transition: opacity .15s, transform .15s, background-color .15s; }
.button:hover { opacity: .88; }
.button:active { transform: scale(.98); }
.button.outline { height: 30px; padding: 0 12px; font-size: 12.5px; color: var(--ink); background: var(--card); border-color: var(--line); }
.button.outline:hover { opacity: 1; background: var(--hover); }

.dash { max-width: 74rem; padding: 0 clamp(12px, 3vw, 28px) 48px; }
.top { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; padding: 18px 2px; }
.top h1 { font-size: 17px; }
.top form { margin-left: auto; }
.grid { display: grid; grid-template-columns: minmax(0, 1.8fr) minmax(0, 1fr); gap: 16px;
  grid-template-areas: 'spend account' 'daily people' 'report report'; }
.spend { grid-area: spend; } .account { grid-area: account; } .daily { grid-area: daily; }
.people { grid-area: people; } .report { grid-area: report; }

.figure { font-size: 40px; font-weight: 600; line-height: 1.15; letter-spacing: -.02em; overflow-wrap: anywhere; }
.stack { display: flex; gap: 2px; height: 16px; margin: 18px 0 8px; overflow: hidden; background: var(--tint); border-radius: 6px;
  animation: wipe .6s ease-out; }
.stack span { min-width: 4px; background: var(--c); }
.s0 { --c: var(--s0); } .s1 { --c: var(--s1); } .s2 { --c: var(--s2); } .s3 { --c: var(--s3); } .s4 { --c: var(--s4); }
.key { display: inline-block; flex: none; width: 10px; height: 10px; background: var(--c); border-radius: 3px; }
.models li { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-top: 1px solid var(--hair); }
.models li:first-child { border-top: 0; }
.models li:last-child { padding-bottom: 0; }
.name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.models li > :last-child { min-width: 4.5rem; text-align: right; font-weight: 600; }

.account .body { padding: 0; }
.account dl > div { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 2px 12px;
  padding: 12px 16px; border-top: 1px solid var(--hair); }
.account dl > div:first-child { border-top: 0; }
.account dt { color: var(--muted); }
.account dd { font-weight: 500; overflow-wrap: anywhere; }
.account .figure, .account .extra, .account .meter { flex-basis: 100%; }
.account .figure { font-weight: 600; }
.account .extra { font-size: 12.5px; font-weight: 400; }
.extra details { margin-top: 6px; }
.extra form { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px; margin: 8px 0; }
.extra label { grid-column: 1 / -1; }
.meter { height: 6px; margin-top: 8px; overflow: hidden; background: var(--tint); border-radius: 3px; }
.meter span { display: block; height: 100%; background: var(--brand); }
.meter.full span { background: var(--danger); }

.bars li { position: relative; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 12px; padding: 4px 0 14px; }
.bars li:last-child { padding-bottom: 8px; }
.fill { position: absolute; left: 0; bottom: 4px; height: 4px; min-width: 4px; background: var(--brand); border-radius: 2px; }
.bars li:last-child .fill { bottom: 0; }

.image { --c: var(--brand); }
.doc { --c: var(--doc); }
.legend { display: flex; flex-wrap: wrap; gap: 4px 18px; margin-bottom: 26px; font-size: 12.5px; color: var(--muted); }
.legend li { display: flex; align-items: center; gap: 6px; }
.key.tick { width: 14px; height: 2px; border-radius: 0; background: var(--ok); }
.plot, .axis { margin-left: 3.25rem; }
.plot { position: relative; height: 13rem; border-bottom: 1px solid var(--line); }
.guide { position: absolute; inset-inline: 0; border-top: 1px solid var(--hair); }
.guide span { position: absolute; right: calc(100% + 8px); top: 0; translate: 0 -50%; font-size: 11px; color: var(--muted); }
.cols { position: absolute; inset: 0; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
.col { position: relative; display: flex; justify-content: center; align-items: flex-end; }
.col:hover { background: var(--hover); }
.col:hover::after { content: attr(data-tip); position: absolute; z-index: 1; bottom: calc(100% + 4px); left: 50%; translate: -50% 0;
  width: max-content; max-width: 14rem; padding: 4px 8px; background: var(--ink); color: var(--card); border-radius: 6px;
  font-size: 12px; pointer-events: none; }
.col:nth-child(-n+6):hover::after { left: 0; translate: 0; }
.col:nth-last-child(-n+6):hover::after { left: auto; right: 0; translate: 0; }
.bar { display: flex; flex-direction: column; gap: 2px; width: min(70%, 14px); }
.bar > span { min-height: 3px; background: var(--c); }
.bar > span:first-child { border-radius: 4px 4px 0 0; }
.billed { position: absolute; left: 50%; width: min(90%, 18px); height: 2px; translate: -50% 50%; background: var(--ok); box-shadow: 0 0 0 1px var(--card); }
.axis { display: flex; justify-content: space-between; margin-top: 8px; font-size: 11px; color: var(--muted); }
.note { margin-top: 14px; font-size: 12.5px; }

.seg { display: flex; flex-wrap: wrap; gap: 2px; min-width: 0; margin: 0; padding: 2px; border: 0; background: var(--tint); border-radius: 8px; }
.seg label { position: relative; }
.seg input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.seg span { display: block; padding: 3px 12px; border-radius: 6px; font-size: 12.5px; font-weight: 500; color: var(--muted);
  transition: background-color .15s, color .15s; }
.seg input:hover + span { color: var(--ink); }
.seg input:checked + span { background: var(--card); color: var(--ink); box-shadow: 0 0 0 1px var(--line); }
.seg input:focus-visible + span { outline: 2px solid var(--brand); outline-offset: 1px; }
.view { display: none; }
.report:has(#v-calls:checked) .view-calls, .report:has(#v-days:checked) .view-days,
.report:has(#v-models:checked) .view-models, .report:has(#v-users:checked) .view-users { display: block; }

.day { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 12px; margin: 24px 0 12px; padding-bottom: 6px; border-bottom: 1px solid var(--hair); }
.day span { font-weight: 400; }
.sheet { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(11rem, 100%), 1fr)); gap: 20px 12px; }
.sheet li { min-width: 0; overflow-wrap: anywhere; font-size: 12.5px; }
.frame { display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); place-items: center; aspect-ratio: 1; margin-bottom: 8px; overflow: hidden;
  background: var(--head); border: 1px solid var(--hair); border-radius: 8px; color: var(--muted); transition: border-color .15s; }
a.frame:hover { border-color: var(--field); }
.frame img { width: 100%; height: 100%; object-fit: contain; }
.price { display: flex; justify-content: space-between; gap: 8px; }
.sheet summary { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.sheet details[open] summary { display: block; }
.meta { margin-top: 2px; font-size: 11.5px; }
.more { margin-top: 20px; }
.more > summary { list-style: none; }
.more > summary::-webkit-details-marker { display: none; }

.scroll { overflow-x: auto; border: 1px solid var(--line); border-radius: 12px; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
caption { padding: 8px 12px; text-align: left; font-size: 12.5px; color: var(--muted); }
th, td { text-align: left; vertical-align: top; padding: 7px 12px; }
th { background: var(--thead); color: #fff; font-weight: 600; white-space: nowrap; }
th:not(:last-child) { border-right: 1px solid rgb(255 255 255 / .2); }
td { border-bottom: 1px solid var(--hair); }
td:not(:last-child) { border-right: 1px solid var(--hair); }
tbody tr:nth-child(odd) { background: var(--page); }
tbody tr:hover { background: var(--hover); }
tbody tr:last-child td { border-bottom: 0; }
.n { text-align: right; white-space: nowrap; }
td:first-child { white-space: nowrap; }

.login { display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 36px; min-height: 100dvh; padding: 24px; }
.login main { width: min(100%, 22rem); box-shadow: 0 12px 20px -4px rgb(0 0 0 / .18), 0 4px 8px -4px rgb(0 0 0 / .18); animation: pop .15s ease-out; }
.login main:has([aria-invalid]) { animation: shake .4s ease-in-out; }
.login form { display: flex; flex-direction: column; gap: 6px; padding: 20px; }
.login .logo { align-self: center; margin-bottom: 8px; }
.login form > .quiet { text-align: center; }
.login label { margin-top: 14px; font-size: 13px; font-weight: 500; }
.login .button { margin-top: 14px; }
.login input[aria-invalid] { border-color: var(--danger); }
.login input[aria-invalid]:focus-visible { border-color: var(--danger); box-shadow: 0 0 0 1px var(--danger); }
.alert { color: var(--danger); font-size: 12.5px; }
.flow { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); width: min(100%, 30rem); text-align: center; font-size: 12px; }
.flow li { position: relative; padding: 18px 4px 0; }
.flow li::before { content: ''; position: absolute; top: 0; left: 50%; width: 9px; height: 9px; translate: -50% 0; border: 2px solid var(--field); border-radius: 50%; }
.flow li:not(:last-child)::after { content: ''; position: absolute; top: 4px; left: calc(50% + 10px); width: calc(100% - 20px); height: 1px; background: var(--line); }
.flow strong { display: block; }

@keyframes wipe { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0); } }
@keyframes pop { from { opacity: 0; transform: scale(.98); } }
@keyframes shake { 20%, 60% { transform: translateX(-8px); } 40%, 80% { transform: translateX(8px); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }

@media (max-width: 56rem) {
  .grid { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'spend' 'account' 'daily' 'people' 'report'; }
}
@media (max-width: 40rem) {
  .plot { height: 10rem; }
  .sheet { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media print {
  .top form, .seg, .more > summary { display: none; }
  .grid { display: block; }
  .win { margin-bottom: 12px; }
  .spend, .account, .daily, .people, .sheet li { break-inside: avoid; }
  .view { display: block; margin-bottom: 16px; }
  .scroll { overflow: visible; }
}`;
