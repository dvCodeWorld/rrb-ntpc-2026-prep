#!/usr/bin/env node
/**
 * Translate every PYQ into the other language (English <-> Hindi) with Claude, so each question can be
 * shown in Hindi, English or both.
 *
 * Output: public/pyq/t/<chunk>.json  { "<question id>": { q, o, p?, e?, s } }
 *   - the text is in the language the question body (c/<chunk>.json) is NOT in
 *   - s = "paper" (official twin, scripts/pair_pyq_twins.py) | "ai" (Claude) | "same" (nothing to translate)
 *
 * Commands (run from the project root; needs ANTHROPIC_API_KEY, or a profile from `ant auth login`):
 *   node scripts/translate_pyq.mjs status            counts + rough cost of what is left
 *   node scripts/translate_pyq.mjs sample [n]        translate n questions now (no batch) and print them to check quality
 *   node scripts/translate_pyq.mjs submit [--limit N] send everything still missing as Message Batches (50% price)
 *   node scripts/translate_pyq.mjs collect [--wait]  download finished batches into public/pyq/t/ (--wait: poll until done)
 *
 * Re-running is safe: questions that already have a translation, or are in a batch still running, are skipped.
 * Batch ids live in scripts/.translate/state.json (git-ignored).
 */
import fs from 'node:fs';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';

const ROOT = path.resolve(import.meta.dirname, '..');
const PYQ = path.join(ROOT, 'public', 'pyq');
const TDIR = path.join(PYQ, 't');
const STATE_DIR = path.join(ROOT, 'scripts', '.translate');
const STATE_FILE = path.join(STATE_DIR, 'state.json');

const MODEL = 'claude-sonnet-5-5';
const PER_REQUEST = 12; // questions per API request
const MAX_REQUESTS_PER_BATCH = 5000;
const MAX_ATTEMPTS = 3; // after this, a translation that fails the number check is kept anyway

const IMAGE_OPTION = /^\[Option \d+: see image\]$/;
const LATIN = /[A-Za-z]/;
const DEVANAGARI = /[ऀ-ॿ]/;
const NUMBER = /\d+(?:[.,]\d+)*/g;

// ------------------------------------------------------------------ data
function readJson(file, fallback) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback;
}

function loadBank() {
  const index = readJson(path.join(PYQ, 'index.json'));
  const chunks = index.chunks.map((name) => ({
    name,
    bodies: readJson(path.join(PYQ, 'c', `${name}.json`)),
    tr: readJson(path.join(TDIR, `${name}.json`), {}),
    dirty: false,
  }));
  return chunks;
}

function saveChunks(chunks) {
  fs.mkdirSync(TDIR, { recursive: true });
  for (const c of chunks) {
    if (!c.dirty) continue;
    const sorted = Object.fromEntries(Object.entries(c.tr).sort(([a], [b]) => a.localeCompare(b)));
    fs.writeFileSync(path.join(TDIR, `${c.name}.json`), JSON.stringify(sorted));
    c.dirty = false;
  }
}

function loadState() {
  return readJson(STATE_FILE, { batches: [], attempts: {} });
}

function saveState(state) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 1));
}

/** Text written in the question's own script, i.e. something that needs translating. */
function needsTranslation(text, lang) {
  if (!text || IMAGE_OPTION.test(text.trim())) return false;
  return (lang === 'en' ? LATIN : DEVANAGARI).test(text);
}

function isNeutral(body) {
  return (
    !needsTranslation(body.q, body.l) &&
    body.o.every((o) => !needsTranslation(o, body.l)) &&
    !needsTranslation(body.p, body.l) &&
    !needsTranslation(body.e, body.l)
  );
}

/** Fill questions that have nothing to translate (pure numbers / formulas / images). */
function fillNeutral(chunks) {
  let n = 0;
  for (const c of chunks) {
    for (const b of c.bodies) {
      if (c.tr[b.id] || !isNeutral(b)) continue;
      c.tr[b.id] = { q: b.q, o: b.o, ...(b.p ? { p: b.p } : {}), ...(b.e ? { e: b.e } : {}), s: 'same' };
      c.dirty = true;
      n += 1;
    }
  }
  return n;
}

function pendingBodies(chunks, state) {
  const inFlight = new Set();
  for (const batch of state.batches) {
    if (batch.collected) continue;
    for (const ids of Object.values(batch.requests)) ids.forEach((id) => inFlight.add(id));
  }
  const out = [];
  for (const c of chunks) {
    for (const b of c.bodies) if (!c.tr[b.id] && !inFlight.has(b.id)) out.push({ chunk: c, body: b });
  }
  return out;
}

// ------------------------------------------------------------------ prompt
const SYSTEM = `You translate questions from Indian Railway (RRB NTPC) recruitment exam papers between English and Hindi, so that a candidate can read every question in either language.

Rules:
- Translate the question text, every option, and the passage / explanation if given. Keep the meaning exact: a candidate must reach the same correct answer from your translation.
- Hindi: write the formal standard Hindi used in official RRB / SSC bilingual papers (e.g. "निम्नलिखित में से कौन-सा", "ज्ञात कीजिए", "अनुच्छेद 21", "सर्वोच्च न्यायालय"). Use common Devanagari spellings of names, places and schemes as printed by RRB (e.g. "प्रधानमंत्री आवास योजना"); you may add the English term in brackets when an acronym or technical term is usually written in English, e.g. "बीजेपी (BJP)".
- English: write clear, natural exam English. Use the established English names of schemes, places, people and institutions (e.g. "सर्वोच्च न्यायालय" -> "Supreme Court").
- Keep all numbers, units, currency (₹), dates, mathematical expressions, symbols and blanks (____) exactly as they are. Do not solve or simplify anything.
- Reasoning questions: keep letter series, coded words, symbols, letters used as labels (A, B, P, Q), and English words that are being coded or arranged exactly as they are; translate only the instructions around them.
- Options: return exactly as many options as given, in the same order. An option that is only a number, a formula, letters, or text like "[Option 2: see image]" stays unchanged. Proper names stay names (transliterate them, do not translate their meaning).
- The source text may contain small OCR errors; translate what was clearly meant, but do not add, drop or answer anything.
- Return one item per input question with the same id. Leave "p" / "e" out when the input has none.`;

function requestParams(items, to) {
  const payload = items.map(({ body }) => ({
    id: body.id,
    q: body.q,
    o: body.o,
    ...(body.p ? { p: body.p } : {}),
    ...(body.e ? { e: body.e } : {}),
  }));
  const direction = to === 'hi' ? 'English to Hindi' : 'Hindi to English';
  return {
    model: MODEL,
    max_tokens: 16000,
    system: SYSTEM,
    output_config: {
      effort: 'low',
      format: {
        type: 'json_schema',
        schema: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  q: { type: 'string' },
                  o: { type: 'array', items: { type: 'string' } },
                  p: { type: 'string' },
                  e: { type: 'string' },
                },
                required: ['id', 'q', 'o'],
                additionalProperties: false,
              },
            },
          },
          required: ['items'],
          additionalProperties: false,
        },
      },
    },
    messages: [
      {
        role: 'user',
        content: `Translate these ${items.length} questions from ${direction}.\n\n${JSON.stringify(payload)}`,
      },
    ],
  };
}

function groupRequests(pending) {
  const byDir = { hi: [], en: [] };
  for (const item of pending) byDir[item.body.l === 'en' ? 'hi' : 'en'].push(item);
  const out = [];
  for (const [to, list] of Object.entries(byDir)) {
    for (let i = 0; i < list.length; i += PER_REQUEST) out.push({ to, items: list.slice(i, i + PER_REQUEST) });
  }
  return out;
}

// ------------------------------------------------------------------ results
function numbers(text) {
  return (text ?? '').match(NUMBER)?.map((n) => n.replace(/,/g, '')).sort() ?? [];
}

/** Check a translation and return the entry to store, or a reason it was rejected. */
function checkItem(body, out, attempts) {
  if (!out || typeof out.q !== 'string' || !Array.isArray(out.o)) return { reason: 'missing' };
  if (out.o.length !== body.o.length) return { reason: 'option count' };
  // options with nothing to translate are copied from the source, whatever the model wrote
  const o = body.o.map((src, i) => (needsTranslation(src, body.l) ? String(out.o[i]).trim() : src));
  if (o.some((x) => !x)) return { reason: 'empty option' };
  if (body.q.trim() && !out.q.trim()) return { reason: 'empty question' };
  const same = (a, b) => a.join('|') === b.join('|');
  const numbersOk =
    same(numbers(body.q), numbers(out.q)) &&
    body.o.every((src, i) => same(numbers(src), numbers(o[i])));
  if (!numbersOk && attempts < MAX_ATTEMPTS) return { reason: 'numbers changed' };
  const entry = { q: out.q.trim(), o, s: 'ai' };
  if (body.p) entry.p = needsTranslation(body.p, body.l) && out.p?.trim() ? out.p.trim() : body.p;
  if (body.e) entry.e = needsTranslation(body.e, body.l) && out.e?.trim() ? out.e.trim() : body.e;
  return { entry };
}

function parseMessage(message) {
  if (message.stop_reason === 'refusal') throw new Error('refused');
  if (message.stop_reason === 'max_tokens') throw new Error('output cut off');
  const text = message.content.find((b) => b.type === 'text')?.text;
  if (!text) throw new Error('no text');
  return JSON.parse(text).items ?? [];
}

function applyResult(chunks, state, ids, items, stats) {
  const byChunk = new Map();
  for (const c of chunks) for (const b of c.bodies) byChunk.set(b.id, { c, b });
  const got = new Map(items.map((it) => [it.id, it]));
  for (const id of ids) {
    const hit = byChunk.get(id);
    if (!hit) continue;
    const attempts = (state.attempts[id] ?? 0) + 1;
    const res = checkItem(hit.b, got.get(id), attempts);
    if (res.entry) {
      hit.c.tr[id] = res.entry;
      hit.c.dirty = true;
      delete state.attempts[id];
      stats.ok += 1;
    } else {
      state.attempts[id] = attempts;
      stats.rejected[res.reason] = (stats.rejected[res.reason] ?? 0) + 1;
    }
  }
}

// ------------------------------------------------------------------ commands
function summary(chunks, state) {
  const count = { en: { done: 0, todo: 0, chars: 0 }, hi: { done: 0, todo: 0, chars: 0 } };
  const src = { paper: 0, ai: 0, same: 0 };
  for (const c of chunks) {
    for (const b of c.bodies) {
      const t = c.tr[b.id];
      if (t) {
        count[b.l].done += 1;
        src[t.s] = (src[t.s] ?? 0) + 1;
      } else {
        count[b.l].todo += 1;
        count[b.l].chars += b.q.length + b.o.join('').length + (b.p?.length ?? 0) + (b.e?.length ?? 0);
      }
    }
  }
  const open = state.batches.filter((b) => !b.collected);
  return { count, src, openBatches: open.map((b) => b.id) };
}

function printStatus(chunks, state) {
  const { count, src, openBatches } = summary(chunks, state);
  const todo = count.en.todo + count.hi.todo;
  console.log(`English questions: ${count.en.done} translated to Hindi, ${count.en.todo} left`);
  console.log(`Hindi questions:   ${count.hi.done} translated to English, ${count.hi.todo} left`);
  console.log(`Sources: ${src.paper} official twin, ${src.ai} Claude, ${src.same} nothing to translate`);
  if (openBatches.length) console.log(`Batches still open: ${openBatches.join(', ')} (run: collect)`);
  if (todo) {
    // ~3.2 chars/token for English, ~2 chars/token for Hindi; output about the size of the input
    const tokIn = count.en.chars / 3.2 + count.hi.chars / 2 + todo * 80;
    const tokOut = count.en.chars / 2 + count.hi.chars / 3.2;
    const usd = (tokIn * 2 + tokOut * 10) / 1e6 / 2; // Sonnet 5.5, batch = half price
    console.log(`Rough batch cost for what is left: ~$${Math.round(usd)} (${MODEL})`);
  }
}

async function cmdSample(n) {
  const client = new Anthropic();
  const chunks = loadBank();
  const state = loadState();
  if (fillNeutral(chunks)) saveChunks(chunks);
  const pending = pendingBodies(chunks, state);
  // a spread of sections and both languages
  const pick = [];
  const step = Math.max(1, Math.floor(pending.length / n));
  for (let i = 0; i < pending.length && pick.length < n; i += step) pick.push(pending[i]);
  const stats = { ok: 0, rejected: {} };
  for (const { to, items } of groupRequests(pick)) {
    const message = await client.messages.create(requestParams(items, to));
    const out = parseMessage(message);
    applyResult(chunks, state, items.map((x) => x.body.id), out, stats);
    const got = new Map(out.map((x) => [x.id, x]));
    for (const { body } of items) {
      const t = got.get(body.id);
      console.log(`\n${body.id} (${body.l} -> ${to})\n  ${body.q}\n  ${body.o.join(' | ')}`);
      if (t) console.log(`  ${t.q}\n  ${t.o.join(' | ')}`);
    }
    console.log(`  [usage: in ${message.usage.input_tokens}, out ${message.usage.output_tokens}]`);
  }
  saveChunks(chunks);
  saveState(state);
  console.log(`\nstored ${stats.ok}, rejected ${JSON.stringify(stats.rejected)}`);
}

async function cmdSubmit(limit) {
  const client = new Anthropic();
  const chunks = loadBank();
  const state = loadState();
  const neutral = fillNeutral(chunks);
  saveChunks(chunks);
  if (neutral) console.log(`${neutral} questions have nothing to translate - copied as they are`);
  let pending = pendingBodies(chunks, state);
  if (limit) pending = pending.slice(0, limit);
  const requests = groupRequests(pending);
  if (!requests.length) return console.log('Nothing left to translate.');
  let seq = state.batches.reduce((n, b) => n + Object.keys(b.requests).length, 0);
  for (let i = 0; i < requests.length; i += MAX_REQUESTS_PER_BATCH) {
    const slice = requests.slice(i, i + MAX_REQUESTS_PER_BATCH);
    const map = {};
    const batchRequests = slice.map(({ to, items }) => {
      const customId = `r${(seq += 1)}`;
      map[customId] = items.map((x) => x.body.id);
      return { custom_id: customId, params: requestParams(items, to) };
    });
    const batch = await client.messages.batches.create({ requests: batchRequests });
    state.batches.push({ id: batch.id, created: new Date().toISOString(), requests: map, collected: false });
    saveState(state);
    const qs = Object.values(map).reduce((n, ids) => n + ids.length, 0);
    console.log(`Submitted ${batch.id}: ${slice.length} requests, ${qs} questions`);
  }
  console.log('Most batches finish within an hour. Then run: node scripts/translate_pyq.mjs collect');
}

async function cmdCollect(wait) {
  const client = new Anthropic();
  for (;;) {
    const chunks = loadBank();
    const state = loadState();
    let open = 0;
    for (const entry of state.batches.filter((b) => !b.collected)) {
      const batch = await client.messages.batches.retrieve(entry.id);
      if (batch.processing_status !== 'ended') {
        const c = batch.request_counts;
        console.log(`${entry.id}: ${batch.processing_status} (done ${c.succeeded + c.errored}, running ${c.processing})`);
        open += 1;
        continue;
      }
      const stats = { ok: 0, rejected: {}, failed: 0 };
      for await (const r of await client.messages.batches.results(entry.id)) {
        const ids = entry.requests[r.custom_id] ?? [];
        if (r.result.type !== 'succeeded') {
          stats.failed += 1;
          continue;
        }
        try {
          applyResult(chunks, state, ids, parseMessage(r.result.message), stats);
        } catch {
          stats.failed += 1;
        }
      }
      entry.collected = true;
      saveChunks(chunks);
      saveState(state);
      console.log(
        `${entry.id}: stored ${stats.ok}, rejected ${JSON.stringify(stats.rejected)}, failed requests ${stats.failed}`,
      );
    }
    printStatus(chunks, state);
    if (!wait || !open) {
      if (!open) console.log('Anything rejected or failed is sent again by the next: submit');
      return;
    }
    await new Promise((res) => setTimeout(res, 120_000));
  }
}

const [cmd = 'status', ...rest] = process.argv.slice(2);
const flag = (name) => {
  const i = rest.indexOf(name);
  return i >= 0 ? Number(rest[i + 1]) : undefined;
};
if (cmd === 'status') printStatus(loadBank(), loadState());
else if (cmd === 'sample') await cmdSample(Number(rest[0]) || 24);
else if (cmd === 'submit') await cmdSubmit(flag('--limit'));
else if (cmd === 'collect') await cmdCollect(rest.includes('--wait'));
else {
  console.error('Usage: node scripts/translate_pyq.mjs status | sample [n] | submit [--limit N] | collect [--wait]');
  process.exit(1);
}
