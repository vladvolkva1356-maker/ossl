'use strict';
/* Учу языки — PWA без сервера. Весь прогресс хранится в localStorage телефона. */

const LANGS = {
  en: { name: 'Английский', short: 'EN', flag: '🇬🇧', tts: 'en-US', letters: [] },
  pl: { name: 'Польский', short: 'PL', flag: '🇵🇱', tts: 'pl-PL', letters: ['ą', 'ć', 'ę', 'ł', 'ń', 'ó', 'ś', 'ź', 'ż'] },
};
const STORE_KEY = 'uchu-v1';
const INTERVALS = [1, 1, 3, 7, 14, 30, 60]; // индекс = «коробка» Лейтнера: 1→1 день, 2→3, 3→7, 4→14, 5→30, 6→60
const LEARNED_BOX = 4;   // с этой коробки слово считается выученным (интервал ≥ 14 дней)
const POS_RU = { n: 'сущ.', v: 'глагол', adj: 'прил.', adv: 'наречие', pron: 'местоим.', num: 'числит.', prep: 'предлог', conj: 'союз', int: 'междомет.', phr: 'фраза', part: 'частица', art: 'артикль', x: 'моё слово' };
const LEVEL_RU = { 1: 'уровень 1 · лёгкий', 2: 'уровень 2 · средний', 3: 'уровень 3 · сложный' };
const GENDER_RU = { m: 'м. р.', f: 'ж. р.', n: 'ср. р.', pl: 'мн. ч.' };
const PUNCT = /^[.,!?;:"«»()…—–\-]+|[.,!?;:"«»()…—–\-]+$/g;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = (n) => Math.floor(Math.random() * n);
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a) => a[rnd(a.length)];

/* ---------- дни ---------- */
const shift = Number(sessionStorage.getItem('dayShift') || 0); // только для проверки: ?shift=1 в адресе
function dayNum(d = new Date()) { return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) + shift; }
let TODAY = dayNum();
function dayDate(n) { return new Date(n * 864e5); }

/* ---------- состояние ---------- */
let S;
function langState() { return { cards: {}, custom: {}, lessons: {}, pairsBest: null, listenBest: 0 }; }
function defaultState() {
  return { v: 1, lang: 'en', theme: 'dark', newPerDay: 15, rate: 0.7, voice: {}, lastBackup: 0, created: TODAY, activity: {}, bestStreak: 0, L: { en: langState(), pl: langState() } };
}
function load() {
  try { S = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { S = null; }
  if (!S || !S.L) S = defaultState();
  for (const l of Object.keys(LANGS)) S.L[l] = Object.assign(langState(), S.L[l] || {});
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }
  catch (e) { toast('Не удалось сохранить прогресс — память переполнена?'); }
}
const LS = (lang = S.lang) => S.L[lang];
function act(lang, day = TODAY) {
  const a = (S.activity[day] = S.activity[day] || {});
  return (a[lang] = a[lang] || { n: 0, r: 0, s: 0, g: 0 });
}

/* ---------- данные ---------- */
const DATA = {};
async function loadData() {
  const get = (f) => fetch('data/' + f).then((r) => { if (!r.ok) throw new Error(f); return r.json(); });
  for (const lang of Object.keys(LANGS)) {
    const [words, sentences, lessons, registers, ff, dialogs, stories, pron] = await Promise.all(['words', 'sentences', 'lessons', 'registers', 'false_friends', 'dialogs', 'stories', 'pron'].map((n) => get(`${lang}_${n}.json`)));
    const D = { words, sentences, lessons: lessons.lessons, glossary: {}, byId: {}, byWord: {}, idx: {}, lemmas: {}, groups: {}, proper: new Set(['I']), registers, ff: ff.items, dialogs: dialogs.items, stories: stories.items, pron, regMap: {} };
    registers.groups.forEach((g, gi) => g.items.forEach((item) => { const k = item.t.toLowerCase().replace(/[?!.…]+$/, ''); if (!D.regMap[k]) D.regMap[k] = { g: gi, item }; }));
    for (const [k, v] of Object.entries(lessons.glossary || {})) D.glossary[k.toLowerCase()] = v;
    words.forEach((w, i) => {
      w.order = i; D.byId[w.id] = w;
      const lw = w.word.toLowerCase();
      D.byWord[lw] = D.byWord[lw] || w;
      if (!lw.includes(' ')) { (D.idx[lw] = D.idx[lw] || []).push(w.id); }
      if (/^[A-ZĄĆĘŁŃÓŚŹŻ]/.test(w.word) && w.word !== 'I') D.proper.add(w.word);
      (D.groups[w.pos + '|' + w.level] = D.groups[w.pos + '|' + w.level] || []).push(w);
      (D.groups[w.pos] = D.groups[w.pos] || []).push(w);
    });
    for (const l of Object.keys(D.idx)) if (l.length >= 3) (D.lemmas[l[0]] = D.lemmas[l[0]] || []).push(l);
    // имена собственные: слова с большой буквы не в начале предложения
    for (const s of sentences) tokens(s.correct).forEach((t, i) => { if (i > 0 && /^[A-ZĄĆĘŁŃÓŚŹŻ]/.test(t)) D.proper.add(t); });
    for (const [k, v] of Object.entries(D.glossary)) if (/имя|Россия|Польша|Варшав|Москв|Краков|Киев|Париж|Лондон|Анн|Ол[яюи]|Томек/.test(v)) D.proper.add(k[0].toUpperCase() + k.slice(1));
    for (const s of sentences) prepSentence(D, s);
    DATA[lang] = D;
  }
}

/* ---------- разбор слов в предложениях (как в tools/build.py) ---------- */
function norm(t) { return String(t).toLowerCase().replace(/’/g, "'").replace(PUNCT, '').trim(); }
function tokens(s) { return s.split(/\s+/).map((t) => t.replace(/^[.,!?;:"«»()…]+|[.,!?;:"«»()…]+$/g, '')).filter((t) => t && !/^[—–-]$/.test(t)); }
function normSentence(s) { return tokens(s).map(norm).join(' '); }
function commonPrefix(a, b) { let n = 0; while (n < a.length && n < b.length && a[n] === b[n]) n++; return n; }
function enCandidates(t) {
  const c = [];
  const E = (s) => t.endsWith(s);
  if (E("'s")) c.push(t.slice(0, -2));
  if (E('ies')) c.push(t.slice(0, -3) + 'y');
  if (E('es')) c.push(t.slice(0, -2));
  if (E('s')) c.push(t.slice(0, -1));
  if (E('ied')) c.push(t.slice(0, -3) + 'y');
  if (E('ed')) c.push(t.slice(0, -2), t.slice(0, -1));
  if (t.length > 4 && E('ed') && t.at(-3) === t.at(-4)) c.push(t.slice(0, -3));
  if (E('ing')) c.push(t.slice(0, -3), t.slice(0, -3) + 'e');
  if (t.length > 5 && E('ing') && t.at(-4) === t.at(-5)) c.push(t.slice(0, -4));
  if (E('ier')) c.push(t.slice(0, -3) + 'y');
  if (E('iest')) c.push(t.slice(0, -4) + 'y');
  if (E('er')) c.push(t.slice(0, -2), t.slice(0, -1));
  if (E('est')) c.push(t.slice(0, -3), t.slice(0, -2));
  if (t.length > 4 && E('er') && t.at(-3) === t.at(-4)) c.push(t.slice(0, -3));
  if (t.length > 5 && E('est') && t.at(-4) === t.at(-5)) c.push(t.slice(0, -4));
  return c.filter((x) => x.length >= 2);
}
/** Что за слово на плитке: {ru, wordId, lemma} */
function lookup(D, lang, tok) {
  const t = norm(tok);
  const g = D.glossary[t];
  if (g) {
    const [ru, lemma] = g.split('|');
    const w = lemma ? D.byWord[lemma.toLowerCase()] : null;
    return { ru, wordId: w ? w.id : null, lemma: w ? w.word : null, gloss: true };
  }
  let id = D.idx[t] && D.idx[t][0];
  if (!id && lang === 'en') { for (const c of enCandidates(t)) if (D.idx[c]) { id = D.idx[c][0]; break; } }
  if (!id && lang !== 'en') {
    let best = null, score = 0;
    for (const l of D.lemmas[t[0]] || []) {
      let s = 0;
      if (t.startsWith(l) && t.length - l.length <= 3) s = l.length + 0.5;
      else if (l.length >= 4 && t.length >= l.length - 1) { const cp = commonPrefix(t, l); if (cp >= Math.max(3, l.length - 2)) s = cp; }
      if (s > score) { best = l; score = s; }
    }
    if (best) id = D.idx[best][0];
  }
  if (id) { const w = D.byId[id]; return { ru: w.translation.join(', '), wordId: id, lemma: w.word.toLowerCase() !== t ? w.word : null }; }
  return { ru: '—', wordId: null, lemma: null };
}
function prepSentence(D, s) {
  const lang = s.id.slice(0, 2);
  const ct = tokens(s.correct);
  s._ids = [...new Set(ct.map((t) => lookup(D, lang, t)).filter((r) => r.wordId && !r.gloss).map((r) => r.wordId))];
  s._accepted = [s.correct, ...(s.alternatives || [])].map(normSentence);
  const tiles = ct.map((t, i) => ({ text: i === 0 && !D.proper.has(t) ? t[0].toLowerCase() + t.slice(1) : t }));
  for (const e of s.extra || []) tiles.push({ text: e });
  s._tiles = tiles.map((t) => t.text);
}

/* ---------- слова и карточки ---------- */
function getWord(lang, id) {
  if (id.startsWith('c_')) {
    const c = LS(lang).custom[id] || { word: id.slice(2), tr: '' };
    return { id, word: c.word, translation: [c.tr || '—'], pos: 'x', gender: '', example: c.ex || '', example_ru: c.exru || '', level: '', custom: true };
  }
  return DATA[lang].byId[id];
}
function dueIds(lang = S.lang) {
  return Object.entries(LS(lang).cards).filter(([, c]) => c.due <= TODAY && !c.off).map(([id]) => id);
}
function newLeft(lang = S.lang) {
  const used = act(lang).n;
  const remain = DATA[lang].words.length - Object.keys(LS(lang).cards).filter((id) => !id.startsWith('c_')).length;
  return Math.max(0, Math.min(S.newPerDay - used, remain));
}
function nextNewWords(lang, k) {
  const cards = LS(lang).cards, out = [];
  for (const w of DATA[lang].words) { if (out.length >= k) break; if (!cards[w.id]) out.push(w.id); }
  return out;
}
function goalDone(lang) {
  const fresh = Object.values(LS(lang).cards).some((c) => c.first === TODAY && c.n === 0 && !c.hard);
  return newLeft(lang) === 0 && dueIds(lang).length === 0 && !fresh;
}
function checkGoal(lang) {
  const a = act(lang);
  if (!a.g && goalDone(lang) && (a.n > 0 || a.r > 0)) {
    a.g = 1; save(); updateStreak(); celebrate();
    toast(`${LANGS[lang].flag} Цель на сегодня выполнена! 🎉`);
  }
}
function introduce(lang, id, { countNew = true, hard = false } = {}) {
  const cards = LS(lang).cards;
  if (!cards[id]) {
    cards[id] = { b: 0, due: TODAY + 1, first: TODAY, n: 0, l: 0 };
    if (countNew) act(lang).n++;
  }
  if (hard) cards[id].hard = true;
  save();
}
/** ok: true / false / 'almost'. practice — повтор трудных: правильный ответ не сдвигает интервал. */
function answerCard(lang, id, ok, practice = false) {
  const c = LS(lang).cards[id];
  if (!c) return;
  const wasReview = c.b > 0 && c.first !== TODAY;
  c.n++;
  if (ok === true) {
    if (!practice || c.b === 0) { c.b = Math.min(c.b + 1, 6); c.due = TODAY + INTERVALS[c.b]; }
  } else if (ok === 'almost') {
    c.due = TODAY + 1;
  } else {
    c.l++; c.b = 1; c.due = TODAY + 1; // ошибка или «Не знаю» → повтор завтра
  }
  c.last = TODAY;
  if (wasReview && !practice) act(lang).r++;
  save(); updateStreak(); checkGoal(lang);
}

/* ---------- серия дней ---------- */
function dayActive(d) { const a = S.activity[d]; return !!(a && Object.values(a).some((x) => x.g)); }
function streak() {
  let d = TODAY, n = 0;
  if (!dayActive(d)) d--;
  while (dayActive(d)) { n++; d--; }
  return n;
}
function updateStreak() {
  const n = streak();
  if (n > (S.bestStreak || 0)) { S.bestStreak = n; save(); }
  $('#streak').textContent = '🔥 ' + n;
}

/* ---------- озвучка ---------- */
let voices = [];
function refreshVoices() {
  voices = 'speechSynthesis' in window ? speechSynthesis.getVoices() : [];
  document.body.classList.toggle('no-tts', !!S.muted || !hasVoice(S.lang));
}
/* Голос выбирается сам: родной для языка (en-US / pl-PL, без акцента), предпочтительно женский.
   Браузер не сообщает пол голоса, поэтому смотрим на имя: у Google TTS на Android это коды вроде en-us-x-sfg. */
const FEMALE = /female|woman|hazel|libby|sonia|catherine|linda|heera|natasha|clara|michelle|samantha|zira|aria|jenny|ava|allison|susan|karen|moira|tessa|serena|emma|joanna|salli|kendra|kimberly|google us english|zosia|ewa|paulina|agnieszka|maja|x-sfg|x-tpf|x-tpc|x-iog|x-iol|x-oda|x-afb|x-zfg/i;
const MALE = /\bmale\b|george|ryan|brian|christopher|eric|roger|steffan|marek|david|mark|guy|alex\b|daniel|fred|tom\b|aaron|jacek|krzysztof|adam|x-iom|x-tpd|x-iob|x-jmk|x-bmg/i;
const normLang = (v) => v.lang.toLowerCase().replace('_', '-');
function langVoices(lang) {
  const pre = LANGS[lang].tts.slice(0, 2).toLowerCase();
  return voices.filter((v) => normLang(v).startsWith(pre));
}
function voiceScore(v, lang) {
  let s = 0;
  if (normLang(v) === LANGS[lang].tts.toLowerCase()) s += 4; // родной акцент: en-US, pl-PL
  if (FEMALE.test(v.name)) s += 6; else if (MALE.test(v.name)) s -= 6;
  if (/google|natural|neural|online/i.test(v.name)) s += 1;  // обычно звучат живее
  return s;
}
function voiceFor(lang) {
  const vs = langVoices(lang);
  const chosen = S.voice && S.voice[lang] && vs.find((v) => v.name === S.voice[lang]);
  if (chosen) return chosen;
  return vs.sort((a, b) => voiceScore(b, lang) - voiceScore(a, lang))[0] || null;
}
function hasVoice(lang) { return !!voiceFor(lang); }
function stopSpeech() { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} }
/** rate — относительная скорость (1 = обычная для приложения); общий ползунок «Скорость речи» в настройках. */
function speak(text, lang = S.lang, rate = 1) {
  if (S.muted) return;
  const v = voiceFor(lang);
  if (!v) return;
  stopSpeech();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = v; u.lang = v.lang;
  u.rate = Math.max(0.3, (S.rate || 0.7) * rate);
  u.pitch = 1.05;
  speechSynthesis.speak(u);
}
const ttsBtn = (text, cls = '') => `<button class="tts-btn ${cls}" data-say="${esc(text)}" aria-label="Озвучить">🔊</button>`;
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-say]');
  if (b) { e.stopPropagation(); speak(b.dataset.say, b.dataset.lang || S.lang, Number(b.dataset.rate || 1)); }
});

/* ---------- мелочи интерфейса ---------- */
let toastTimer;
function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), ms);
}
function celebrate() {
  const b = document.createElement('div'); b.className = 'burst';
  for (let i = 0; i < 26; i++) {
    const s = document.createElement('span'); s.textContent = pick(['💗', '🌸', '✨', '🎉', '💖', '⭐']);
    s.style.left = rnd(100) + 'vw'; s.style.animationDelay = Math.random() * 0.6 + 's'; b.appendChild(s);
  }
  document.body.appendChild(b); setTimeout(() => b.remove(), 2600);
}
function openSheet(html, onMount) {
  const w = $('#sheet');
  w.innerHTML = `<div class="sheet"><div class="grab"></div>${html}</div>`;
  w.hidden = false;
  w.onclick = (e) => { if (e.target === w || e.target.closest('[data-close]')) closeSheet(); };
  if (onMount) onMount($('.sheet', w));
}
function closeSheet() { const w = $('#sheet'); w.hidden = true; w.innerHTML = ''; }
function confirmSheet(text, yes, onYes) {
  openSheet(`<p style="font-size:18px">${text}</p><div class="stack"><button class="btn danger" id="cfYes">${yes}</button><button class="btn ghost" data-close>Отмена</button></div>`,
    (s) => { $('#cfYes', s).onclick = () => { closeSheet(); onYes(); }; });
}
function applyTheme() {
  let t = S.theme;
  if (t === 'auto') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
  $('#themeBtn').textContent = t === 'dark' ? '☀️' : '🌙';
  $('meta[name=theme-color]').content = t === 'dark' ? '#1D0F16' : '#F6E7E0';
}
function langTabs() {
  const inDict = location.hash.startsWith('#/dict');
  return `<div class="seg" id="langTabs">${Object.entries(LANGS).map(([k, v]) => `<button data-lang="${k}" class="${S.lang === k && !inDict ? 'on' : ''}">${v.flag} ${v.name}</button>`).join('')}<button data-go="#/dict" class="${inDict ? 'on' : ''}">📖 Словарь</button></div>`;
}
function bindLangTabs(rerender) {
  $$('#langTabs button').forEach((b) => (b.onclick = () => {
    if (b.dataset.go) return go(b.dataset.go);
    S.lang = b.dataset.lang; save(); refreshVoices();
    if (location.hash.startsWith('#/dict')) go('#/home'); else rerender();
  }));
}
function wordMeta(w) {
  return [POS_RU[w.pos] || w.pos, GENDER_RU[w.gender], LEVEL_RU[w.level]].filter(Boolean).join(' · ');
}
function exampleBox(w, withRu = true) {
  if (!w.example) return '';
  return `<div class="example"><div class="row"><div class="spacer"><div class="ex">${esc(w.example)}</div>${trLine(S.lang, w.example)}${withRu ? `<div class="exru">${esc(w.example_ru)}</div>` : ''}</div>${ttsBtn(w.example, 'sm')}</div></div>`;
}

/* ================= ЭКРАНЫ ================= */
const app = () => $('#app');
const routes = {};
function go(h) { if (location.hash === h) render(); else location.hash = h; }
function render() {
  closeSheet();
  stopSpeech();
  const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
  const fn = routes[name] || routes.home;
  document.body.classList.toggle('immersive', ['learn', 'lesson', 'listen', 'pairs', 'practice', 'ff', 'dialog', 'story'].includes(name));
  $$('#bottomnav a').forEach((a) => a.classList.toggle('active', a.dataset.tab === (name || 'home') || (a.dataset.tab === 'games' && ['ff', 'dialogs', 'dialog', 'stories', 'story', 'registers', 'listen', 'pairs'].includes(name))));
  CURRENT_WORD = ''; updateDropbar(name);
  refreshVoices(); updateStreak();
  fn(arg);
  window.scrollTo(0, 0);
}

/* ---------- Сегодня ---------- */
routes.home = () => {
  const lang = S.lang, a = act(lang), due = dueIds(lang).length, nl = newLeft(lang);
  const target = Math.min(S.newPerDay, a.n + nl);
  const total = a.n + a.r + due + nl;
  const pct = total ? Math.round(((a.n + a.r) / total) * 100) : 100;
  const done = goalDone(lang) && (a.n > 0 || a.r > 0);
  const needBackup = Object.keys(LS('en').cards).length + Object.keys(LS('pl').cards).length > 20 && TODAY - (S.lastBackup || S.created || TODAY) >= 7;
  const other = lang === 'en' ? 'pl' : 'en';
  app().innerHTML = `
    ${langTabs()}
    ${needBackup ? `<div class="banner">💾 Давно не было резервной копии. Если очистить данные Chrome, прогресс пропадёт.<a class="btn small soft" href="#/settings">Сделать бэкап</a></div>` : ''}
    ${levelCard(lang)}
    <div class="card">
      <div class="goal-head"><h2>Цель на сегодня</h2><span class="muted">${LANGS[lang].flag} ${pct}%</span></div>
      <div class="progress"><i style="width:${pct}%"></i></div>
      <div class="row" style="margin:14px 0 16px; justify-content:space-around; text-align:center">
        <div><b style="font-size:24px">${a.n}/${target}</b><div class="muted small">новых слов</div></div>
        <div><b style="font-size:24px">${due}</b><div class="muted small">на повторение</div></div>
        <div><b style="font-size:24px">${a.s}</b><div class="muted small">предложений</div></div>
      </div>
      ${done ? `<div class="goal-done">✅ Цель выполнена! Можно поиграть или собрать фразы.</div>`
        : `<button class="btn" id="startLearn">${a.n + a.r === 0 ? '▶ Начать' : '▶ Продолжить'} · ${due + nl} карточ${plural(due + nl, 'ка', 'ки', 'ек')}</button>`}
    </div>
    ${!goalDone(other) ? `<div class="card milk small">${LANGS[other].flag} ${LANGS[other].name}: ещё ${dueIds(other).length + newLeft(other)} карточ${plural(dueIds(other).length + newLeft(other), 'ка', 'ки', 'ек')} на сегодня. <a href="#/home" id="switchLang">Переключиться</a></div>` : ''}
    <div class="tiles-grid">
      <a class="tile-link" href="#/lessons"><span class="emoji">🧩</span><b>Предложения</b><span class="muted">Собери фразу из слов</span></a>
      <a class="tile-link" href="#/dialogs"><span class="emoji">☕</span><b>Диалоги</b><span class="muted">Кафе, магазин, врач…</span></a>
      <a class="tile-link" href="#/stories"><span class="emoji">📖</span><b>Мини-истории</b><span class="muted">Читай и понимай</span></a>
      <a class="tile-link" href="#/ff"><span class="emoji">⚠️</span><b>Ложные друзья</b><span class="muted">Похоже, но не то</span></a>
    </div>`;
  bindLangTabs(render);
  const sb = $('#startLearn'); if (sb) sb.onclick = () => go('#/learn');
  const sw = $('#switchLang'); if (sw) sw.onclick = (e) => { e.preventDefault(); S.lang = other; save(); render(); };
};
function levelCard(lang) {
  const cards = LS(lang).cards, words = DATA[lang].words;
  const next = words.find((w) => !cards[w.id]);
  const cur = next ? next.level : 3;
  const inLevel = words.filter((w) => w.level === cur), seen = inLevel.filter((w) => cards[w.id]).length;
  const names = { 1: 'Лёгкий', 2: 'Средний', 3: 'Сложный' };
  return `<div class="card milk small"><div class="goal-head"><b>🌱 Уровень ${cur} из 3 · ${names[cur]}</b><span class="muted">${seen}/${inLevel.length}</span></div>
    <div class="progress"><i style="width:${Math.round((seen / inLevel.length) * 100)}%"></i></div>
    <div class="muted" style="margin-top:6px">Слова идут от простых к сложным: сначала самые нужные в жизни.</div></div>`;
}
function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}

/* ---------- Сессия карточек ---------- */
let SES = null;
function buildDaily(lang) {
  const cards = LS(lang).cards;
  const due = shuffle(dueIds(lang));
  const reviews = [], seq = [];
  for (const id of due) {
    if (cards[id].b === 0) { seq.push({ t: 'intro', id, counted: true }); seq.push({ t: 'quiz', id }); }
    else reviews.push({ t: 'quiz', id });
  }
  // слова, которые сегодня показали, но выйти успели до вопроса по ним
  for (const [id, c] of Object.entries(cards)) if (c.first === TODAY && c.n === 0 && c.due > TODAY && !c.hard) { seq.push({ t: 'intro', id }); seq.push({ t: 'quiz', id }); }
  const fresh = nextNewWords(lang, newLeft(lang));
  fresh.forEach((id, i) => { seq.push({ t: 'intro', id }); if (i > 0) seq.push({ t: 'quiz', id: fresh[i - 1] }); });
  if (fresh.length) seq.push({ t: 'quiz', id: fresh[fresh.length - 1] });
  const items = [];
  while (reviews.length || seq.length) {
    if (seq.length) items.push(seq.shift());
    if (seq.length && seq[0].t === 'quiz') items.push(seq.shift());
    if (reviews.length) items.push(reviews.shift());
  }
  return items;
}
routes.learn = () => {
  const lang = S.lang;
  const items = buildDaily(lang);
  if (!items.length) {
    app().innerHTML = `<div class="card center"><h2>На сегодня всё! 🌸</h2><p class="muted">Новые слова и повторения закончились. Приходи завтра — появятся повторения.</p><a class="btn" href="#/lessons">🧩 Собрать предложения</a><p></p><a class="btn ghost" href="#/home">На главную</a></div>`;
    return;
  }
  SES = { lang, items, i: 0, ok: 0, bad: 0, fresh: 0, retries: {}, practice: false, total: items.length };
  showItem();
};
routes.practice = () => {
  const lang = S.lang;
  const ids = shuffle(Object.entries(LS(lang).cards).filter(([, c]) => c.hard).map(([id]) => id));
  if (!ids.length) return go('#/hard');
  SES = { lang, items: ids.map((id) => ({ t: 'quiz', id })), i: 0, ok: 0, bad: 0, fresh: 0, retries: {}, practice: true, total: ids.length };
  showItem();
};
function sessionTop() {
  const pct = Math.round((SES.i / Math.max(SES.items.length, 1)) * 100);
  return `<div class="session-top"><button class="close-x" id="quit" aria-label="Выйти">✕</button><div class="progress"><i style="width:${pct}%"></i></div><span class="muted small">${SES.i}/${SES.items.length}</span></div>`;
}
function bindQuit() { $('#quit').onclick = () => go(SES && SES.practice ? '#/hard' : '#/home'); }
function nextItem() { SES.i++; showItem(); }
function showItem() {
  if (location.hash.indexOf('learn') < 0 && location.hash.indexOf('practice') < 0) return;
  if (SES.i >= SES.items.length) return sessionEnd();
  const it = SES.items[SES.i];
  if (it.t === 'intro') return showIntro(it);
  return showQuiz(it);
}
function starBtn(lang, id) {
  const c = LS(lang).cards[id];
  return `<button class="star" data-star="${id}" aria-label="В трудные">${c && c.hard ? '⭐' : '☆'}</button>`;
}
function bindStar(lang) {
  $$('[data-star]').forEach((b) => (b.onclick = () => {
    const id = b.dataset.star; const c = LS(lang).cards[id]; if (!c) return;
    c.hard = !c.hard; save(); b.textContent = c.hard ? '⭐' : '☆';
    toast(c.hard ? 'Добавлено в «Мои трудные слова»' : 'Убрано из трудных');
  }));
}
function showIntro(it) {
  const { lang } = SES, w = getWord(lang, it.id);
  if (!LS(lang).cards[it.id]) { introduce(lang, it.id); SES.fresh++; }
  app().innerHTML = `${sessionTop()}
    <div class="card qcard">
      <div class="row"><span class="qlabel">✨ Новое слово</span><span class="spacer"></span>${starBtn(lang, it.id)}</div>
      <div class="qword" data-drag="${esc(w.word)}">${esc(w.word)} ${ttsBtn(w.word)}</div>${trLine(lang, w.word)}
      <div class="qmeta">${esc(wordMeta(w))}</div>${regBadge(lang, w.word)}
      <div class="qword ru" style="color:var(--primary)">${esc(w.translation.join(', '))}</div>
      ${exampleBox(w)}
    </div>
    <button class="btn" id="gotIt">Запомнила →</button>`;
  bindQuit(); bindStar(lang); CURRENT_WORD = w.word;
  $('#gotIt').onclick = nextItem;
  setTimeout(() => speak(w.word, lang), 250);
}
function distractors(lang, w, n) {
  const D = DATA[lang];
  const seen = new Set([w.translation.join(', ').toLowerCase(), w.word.toLowerCase()]);
  const out = [];
  const pools = w.custom ? [D.words] : [D.groups[w.pos + '|' + w.level] || [], D.groups[w.pos] || [], D.words];
  for (const pool of pools) {
    for (const d of shuffle(pool)) {
      if (out.length >= n) return out;
      const tr = d.translation.join(', ').toLowerCase(), wd = d.word.toLowerCase();
      if (d.id === w.id || seen.has(tr) || seen.has(wd)) continue;
      if (w.translation.some((t) => d.translation.includes(t))) continue;
      seen.add(tr); seen.add(wd); out.push(d);
    }
  }
  return out;
}
function showQuiz(it) {
  const { lang } = SES, w = getWord(lang, it.id), c = LS(lang).cards[it.id] || { b: 0 };
  let mode = 'fwd';
  if (c.b >= 3 && Math.random() < 0.3) mode = 'type';
  else if (c.b >= 2 && Math.random() < 0.5) mode = 'rev';
  if (it.retry) mode = 'fwd';
  if (mode === 'type') return showTyping(it, w);
  const opts = shuffle([w, ...distractors(lang, w, 4)]);
  const label = (d) => (mode === 'fwd' ? d.translation.join(', ') : d.word);
  app().innerHTML = `${sessionTop()}
    <div class="card qcard">
      <div class="row"><span class="qlabel">${mode === 'fwd' ? 'Выбери перевод' : 'Как это сказать?'}${c.b === 0 ? '' : ' · повтор'}</span><span class="spacer"></span>${starBtn(lang, it.id)}</div>
      ${mode === 'fwd' ? `<div class="qword" data-drag="${esc(w.word)}">${esc(w.word)} ${ttsBtn(w.word)}</div>${trLine(lang, w.word)}<div class="qmeta">${esc(wordMeta(w))}</div>` + (w.example ? `<div class="example"><div class="ex">${esc(w.example)}</div></div>` : '')
        : `<div class="qword ru">${esc(w.translation.join(', '))}</div><div class="qmeta">${esc(wordMeta(w))}</div>`}
      <div class="options">${opts.map((o) => `<button class="opt" data-id="${o.id}">${esc(label(o))}</button>`).join('')}</div>
      <div id="fb"></div>
    </div>
    <div id="after"><button class="btn ghost" id="dontKnow">🤷 Не знаю</button></div>`;
  bindQuit(); bindStar(lang); CURRENT_WORD = w.word;
  if (mode === 'fwd') setTimeout(() => speak(w.word, lang), 200);
  const finish = (ok) => {
    $$('.opt').forEach((b) => { b.disabled = true; if (b.dataset.id === w.id) b.classList.add('right'); });
    resolveQuiz(it, w, ok);
  };
  $$('.opt').forEach((b) => (b.onclick = () => {
    const ok = b.dataset.id === w.id;
    if (!ok) b.classList.add('wrong');
    finish(ok);
  }));
  $('#dontKnow').onclick = () => finish(false);
}
function resolveQuiz(it, w, ok) {
  const { lang } = SES;
  answerCard(lang, it.id, ok, SES.practice || !!it.retry); // повтор после ошибки в той же сессии не двигает интервал
  if (ok === true) SES.ok++; else SES.bad++;
  if (ok !== true) {
    const r = (SES.retries[it.id] = (SES.retries[it.id] || 0) + 1);
    if (r <= 2) SES.items.splice(Math.min(SES.i + 4, SES.items.length), 0, { t: 'quiz', id: it.id, retry: true });
  }
  const msg = ok === true ? `<div class="feedback ok">Верно! ${pick(['🎉', '💖', '✨', '👏', '🌸'])}</div>`
    : ok === 'almost' ? `<div class="feedback bad" style="background:var(--warn-bg);color:inherit">Почти! Правильно: <b>${esc(w.word)}</b> — проверь буквы.</div>`
    : `<div class="feedback bad">Правильно: <b>${esc(w.word)}</b> — ${esc(w.translation.join(', '))}. Повторим ещё ${SES.practice ? 'разок' : 'сегодня и завтра'}.</div>`;
  $('#fb').innerHTML = msg + `<div class="center">${trLine(lang, w.word)}${regBadge(lang, w.word)}</div>` + exampleBox(w);
  autoNext(ok, nextItem);
  if (ok !== true || Math.random() < 0.5) speak(w.word, lang);
}
function showTyping(it, w) {
  const { lang } = SES;
  app().innerHTML = `${sessionTop()}
    <div class="card qcard">
      <div class="row"><span class="qlabel">Напиши на ${lang === 'pl' ? 'польском' : 'английском'}</span><span class="spacer"></span>${starBtn(lang, it.id)}</div>
      <div class="qword ru">${esc(w.translation.join(', '))}</div>
      <div class="qmeta">${esc(wordMeta(w))}</div>
      <input class="answer-input" id="typed" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" lang="${lang}">
      ${LANGS[lang].letters.length ? `<div class="letters">${LANGS[lang].letters.map((l) => `<button data-l="${l}">${l}</button>`).join('')}</div>` : ''}
      <div id="fb"></div>
    </div>
    <div id="after" class="stack"><button class="btn" id="check">Проверить</button><button class="btn ghost" id="dontKnow">🤷 Не знаю</button></div>`;
  bindQuit(); bindStar(lang);
  const inp = $('#typed');
  setTimeout(() => inp.focus(), 50);
  $$('.letters button').forEach((b) => {
    b.addEventListener('pointerdown', (e) => e.preventDefault());
    b.onclick = () => {
      const s = inp.selectionStart ?? inp.value.length, e2 = inp.selectionEnd ?? inp.value.length;
      inp.value = inp.value.slice(0, s) + b.dataset.l + inp.value.slice(e2);
      inp.setSelectionRange(s + 1, s + 1); inp.focus();
    };
  });
  const strip = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l');
  const check = () => {
    const v = norm(inp.value).replace(/\s+/g, ' '), target = norm(w.word);
    if (!v) return inp.focus();
    let ok = v === target ? true : strip(v) === strip(target) ? 'almost' : false;
    inp.disabled = true; inp.style.borderColor = ok === true ? 'var(--ok)' : 'var(--bad)';
    $$('.letters button').forEach((b) => (b.disabled = true));
    resolveQuiz(it, w, ok);
  };
  $('#check').onclick = check;
  inp.onkeydown = (e) => { if (e.key === 'Enter') check(); };
  $('#dontKnow').onclick = () => { inp.disabled = true; resolveQuiz(it, w, false); };
}
function sessionEnd() {
  const { lang } = SES, a = act(lang), done = goalDone(lang);
  app().innerHTML = `<div class="card center">
      <div style="font-size:56px">${done ? '🏆' : '🌸'}</div>
      <h2>${SES.practice ? 'Словарь повторён!' : done ? 'Цель на сегодня выполнена!' : 'Отличная работа!'}</h2>
      <p class="muted">Правильно: <b>${SES.ok}</b> · ошибок: <b>${SES.bad}</b>${SES.fresh ? ` · новых слов: <b>${SES.fresh}</b>` : ''}</p>
      <p class="muted small">Сегодня · ${LANGS[lang].flag} ${LANGS[lang].name}: ${a.n} новых, ${a.r} повторений.</p>
    </div>
    <div class="stack">
      <a class="btn" href="#/lessons">🧩 Собрать предложения</a>
      <a class="btn ghost" href="#/home">На главную</a>
    </div>`;
  if (done) celebrate();
  SES = null;
}

/* ---------- Трудные слова ---------- */
routes.hard = () => {
  const lang = S.lang, cards = LS(lang).cards;
  const ids = Object.entries(cards).filter(([, c]) => c.hard).sort((a, b) => (b[1].first || 0) - (a[1].first || 0)).map(([id]) => id);
  app().innerHTML = `${langTabs()}
    <div class="card">
      <h2>⭐ Мои трудные слова</h2>
      <p class="muted small">Сюда попадают слова, которые ты добавила сама: из предложений (кнопка «?» на плитке) или звёздочкой на карточке.</p>
      ${ids.length ? `<button class="btn" id="practice">Повторить трудные (${ids.length})</button>` : ''}
    </div>
    <div class="card">${ids.length ? ids.map((id) => {
      const w = getWord(lang, id), c = cards[id];
      return `<div class="word-row"><div class="grow"><b>${esc(w.word)}</b> <span class="muted">— ${esc(w.translation.join(', '))}</span><div class="small muted">${c.b === 0 ? 'появится в карточках ' + (c.due <= TODAY ? 'сегодня' : 'завтра') : 'уровень ' + c.b + ' из 6'}</div></div>${ttsBtn(w.word, 'sm')}<button class="star" data-unstar="${id}">⭐</button></div>`;
    }).join('') : '<p class="muted center">Пока пусто. Собирай предложения и нажимай «?» на незнакомом слове 💗</p>'}</div>`;
  bindLangTabs(render);
  const p = $('#practice'); if (p) p.onclick = () => go('#/practice');
  $$('[data-unstar]').forEach((b) => (b.onclick = () => { cards[b.dataset.unstar].hard = false; save(); render(); }));
};

/* ---------- Предложения ---------- */
function lessonState(lang, lid) { const L = LS(lang).lessons; return (L[lid] = L[lid] || { solved: [], seenCheat: false }); }
function lessonUnlocked(lang, idx) {
  if (idx === 0) return true;
  const prev = DATA[lang].lessons[idx - 1];
  return lessonState(lang, prev.id).solved.length >= 10;
}
function unknownCount(lang, s) { const cards = LS(lang).cards; return s._ids.filter((id) => !cards[id]).length; }
routes.lessons = () => {
  const lang = S.lang, D = DATA[lang];
  app().innerHTML = `${langTabs()}
    <div class="card milk small">Собирай предложения из плиток. В заданиях только слова, которые ты уже видела, и максимум одно новое. Следующий урок открывается после 10 собранных фраз.</div>
    ${D.lessons.map((l, i) => {
      const head = i === 0 || D.lessons[i - 1].level !== l.level ? `<h3 style="margin:18px 4px 10px">${['', '🌱 Уровень 1 · лёгкий', '🌿 Уровень 2 · средний', '🌳 Уровень 3 · сложный'][l.level || 1]}</h3>` : '';
      const total = D.sentences.filter((s) => s.lesson === l.id).length, solved = lessonState(lang, l.id).solved.length;
      const open = lessonUnlocked(lang, i);
      return head + `<div class="card lesson-item ${open ? '' : 'locked'}" data-lesson="${l.id}" data-open="${open ? 1 : 0}" role="button">
        <div class="lesson-num">${open ? i + 1 : '🔒'}</div>
        <div class="grow"><b>${esc(l.title)}</b><div class="small muted">${solved} из ${total} фраз</div><div class="progress"><i style="width:${Math.round((solved / total) * 100)}%"></i></div></div>
        <button class="icon-btn" data-cheat="${l.id}" aria-label="Шпаргалка">📖</button>
      </div>`;
    }).join('')}`;
  bindLangTabs(render);
  $$('[data-cheat]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); showCheat(lang, b.dataset.cheat); }));
  $$('[data-lesson]').forEach((el) => (el.onclick = () => {
    if (el.dataset.open !== '1') return toast('Сначала собери 10 фраз в предыдущем уроке 💪');
    go('#/lesson/' + el.dataset.lesson);
  }));
};
function showCheat(lang, lid, onStart) {
  const l = DATA[lang].lessons.find((x) => x.id === lid);
  openSheet(`<h2>📖 ${esc(l.title)}</h2><ul class="cheat">${l.cheat.map((c) => `<li>${c}</li>`).join('')}</ul>
    <button class="btn" data-close id="cheatGo">${onStart ? 'Начать урок' : 'Понятно'}</button>`, (s) => {
    if (onStart) $('#cheatGo', s).addEventListener('click', onStart);
  });
}
let LES = null;
routes.lesson = (lid, force) => {
  const lang = S.lang, D = DATA[lang];
  const l = D.lessons.find((x) => x.id === lid);
  if (!l) return go('#/lessons');
  const st = lessonState(lang, lid);
  const all = D.sentences.filter((s) => s.lesson === lid);
  const scored = shuffle(all).map((s) => ({ s, u: unknownCount(lang, s), done: st.solved.includes(s.id) }));
  let avail = scored.filter((x) => x.u <= 1);
  if (avail.length < 3 && !force) {
    app().innerHTML = `<div class="session-top"><button class="close-x" id="quit">✕</button><b>${esc(l.title)}</b></div>
      <div class="card center"><div style="font-size:48px">🌱</div><h2>Пока мало знакомых слов</h2>
      <p class="muted">Здесь доступно ${avail.length} фраз из ${all.length}: в остальных больше одного нового слова. Поучи карточки — и фраз станет больше.</p>
      <div class="stack"><button class="btn" id="anyway">Всё равно потренироваться</button><a class="btn ghost" href="#/learn">Учить карточки</a></div></div>`;
    $('#quit').onclick = () => go('#/lessons');
    $('#anyway').onclick = () => routes.lesson(lid, true);
    return;
  }
  if (avail.length < 10 && force) avail = scored.sort((a, b) => a.u - b.u);
  avail.sort((a, b) => (a.done - b.done) || (a.u - b.u));
  LES = { lang, lid, list: avail.slice(0, 10).map((x) => x.s), i: 0, ok: 0 };
  showSentence();
  if (!st.seenCheat) { st.seenCheat = true; save(); showCheat(lang, lid, () => {}); }
};
function showSentence() {
  if (location.hash.indexOf('lesson/') < 0 || !LES) return;
  const { lang, list } = LES, D = DATA[lang];
  if (LES.i >= list.length) return lessonEnd();
  const s = list[LES.i];
  const tiles = shuffle(s._tiles.map((text, k) => ({ text, k })));
  let placed = [];
  const l = D.lessons.find((x) => x.id === LES.lid);
  app().innerHTML = `<div class="session-top"><button class="close-x" id="quit">✕</button><div class="progress"><i style="width:${(LES.i / list.length) * 100}%"></i></div><button class="icon-btn" id="cheat" aria-label="Шпаргалка">📖</button></div>
    <div class="card">
      <div class="qlabel center">${esc(l.title)}</div>
      <div class="ru-sentence">${esc(s.ru)}</div>
      <div class="answer-zone" id="zone"></div>
      <div class="bank" id="bank"></div>
      <div id="fb"></div>
    </div>
    <div id="after"><button class="btn" id="check" disabled>Проверить</button></div>
    <p class="muted small center">Нажми «?» или удерживай плитку — увидишь перевод слова</p>`;
  $('#quit').onclick = () => go('#/lessons');
  $('#cheat').onclick = () => showCheat(lang, LES.lid);
  const tileHtml = (t, where) => `<span class="wtile" data-drag="${esc(t.text)}" data-k="${t.k}" data-where="${where}">${esc(t.text)}<button class="q" data-q="${t.k}" aria-label="Перевод">?</button></span>`;
  let checked = false;
  const draw = () => {
    $('#zone').innerHTML = placed.map((t) => tileHtml(t, 'zone')).join('');
    $('#bank').innerHTML = tiles.map((t) => tileHtml(t, 'bank').replace('class="wtile"', `class="wtile${placed.includes(t) ? ' used' : ''}"`)).join('');
    $('#check') && ($('#check').disabled = !placed.length);
    bindTiles();
  };
  const bindTiles = () => {
    $$('.wtile').forEach((el) => {
      const t = tiles.find((x) => x.k === Number(el.dataset.k));
      let timer, long = false;
      el.addEventListener('pointerdown', () => { long = false; timer = setTimeout(() => { long = true; tileInfo(lang, t.text); }, 480); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => el.addEventListener(ev, () => clearTimeout(timer)));
      el.addEventListener('contextmenu', (e) => e.preventDefault());
      el.onclick = (e) => {
        if (e.target.closest('[data-q]')) { e.stopPropagation(); return tileInfo(lang, t.text); }
        if (long || checked) return;
        if (el.dataset.where === 'zone') placed = placed.filter((x) => x !== t);
        else if (!placed.includes(t)) { placed.push(t); speakTile(lang, t.text); }
        draw();
      };
    });
  };
  draw();
  $('#check').onclick = () => {
    checked = true;
    const built = placed.map((t) => norm(t.text)).join(' ');
    const ok = s._accepted.includes(built);
    const target = s._accepted.map((a) => a.split(' ')).sort((a, b) => score(b) - score(a))[0];
    function score(arr) { return arr.reduce((n, w, i) => n + (placed[i] && norm(placed[i].text) === w ? 1 : 0), 0); }
    $$('#zone .wtile').forEach((el, i) => el.classList.add(ok || norm(placed[i].text) === target[i] ? 'right' : 'wrong'));
    $('#zone').classList.add(ok ? 'ok' : 'bad');
    if (ok) {
      LES.ok++;
      const st = lessonState(lang, LES.lid);
      if (!st.solved.includes(s.id)) st.solved.push(s.id);
      act(lang).s++; save();
      $('#fb').innerHTML = `<div class="feedback ok">Верно! ${pick(['🎉', '💖', '✨', '👏'])}<div class="correct-line">${esc(s.correct)} ${ttsBtn(s.correct, 'sm')}</div>${trLine(lang, s.correct)}${s.alternatives.length ? `<div class="small" style="font-weight:600;margin-top:4px">Можно и так: ${s.alternatives.map(esc).join(' / ')}</div>` : ''}</div>`;
    } else {
      $('#fb').innerHTML = `<div class="feedback bad">Не совсем. Правильно:<div class="correct-line">${esc(s.correct)} ${ttsBtn(s.correct, 'sm')}</div>${trLine(lang, s.correct)}</div>`;
      LES.list.push(s); // вернёмся к этой фразе в конце урока
    }
    speak(s.correct, lang, 1.05);
    $('#after').innerHTML = `<button class="btn" id="next">Дальше →</button>`;
    $('#next').onclick = () => { LES.i++; showSentence(); };
  };
}
function speakTile(lang, text) { speak(text, lang, 1.1); }
function tileInfo(lang, text) {
  const D = DATA[lang], r = lookup(D, lang, text);
  const cards = LS(lang).cards;
  const id = r.wordId || 'c_' + norm(text);
  const inDeck = cards[id];
  openSheet(`<div class="row"><div class="qword" style="justify-content:flex-start;margin:0">${esc(text)}</div><span class="spacer"></span>${ttsBtn(text)}</div>${trLine(lang, text)}
    <p style="font-size:20px;margin:8px 0">${esc(r.ru)}</p>
    ${r.lemma ? `<p class="muted small">Словарная форма: <b>${esc(r.lemma)}</b> — ${esc(D.byWord[r.lemma.toLowerCase()].translation.join(', '))}</p>` : ''}
    <div class="stack">
      ${dictFind(lang, r.lemma || text) ? `<div class="goal-done">📖 Уже в твоём словаре</div>` : `<button class="btn" id="addCard">➕ В словарь</button>`}
      <button class="btn ghost" data-close>Закрыть</button>
    </div>`, (sh) => {
    const b = $('#addCard', sh);
    if (b) b.onclick = () => dictForm(lang, null, r.lemma || norm(text));
  });
}
function lessonEnd() {
  const { lang, lid } = LES, D = DATA[lang];
  const idx = D.lessons.findIndex((l) => l.id === lid), st = lessonState(lang, lid);
  const nextL = D.lessons[idx + 1];
  const unlockedNow = nextL && st.solved.length >= 10;
  app().innerHTML = `<div class="card center"><div style="font-size:56px">🧩</div><h2>Урок пройден!</h2>
    <p class="muted">Собрано верно: <b>${LES.ok}</b>. Всего в уроке: ${st.solved.length} из ${D.sentences.filter((s) => s.lesson === lid).length}.</p>
    ${unlockedNow ? `<p>🔓 Открыт следующий урок: <b>${esc(nextL.title)}</b></p>` : ''}</div>
    <div class="stack"><button class="btn" id="again">Ещё 10 фраз</button>${unlockedNow ? `<a class="btn soft" href="#/lesson/${nextL.id}">Следующий урок →</a>` : ''}<a class="btn ghost" href="#/lessons">К урокам</a></div>`;
  $('#again').onclick = () => routes.lesson(lid);
  celebrate();
}

/* ---------- Игры ---------- */
routes.games = () => {
  app().innerHTML = `${langTabs()}
    <div class="tiles-grid">
      <a class="tile-link" href="#/listen"><span class="emoji">🎧</span><b>Аудирование</b><span class="muted">Лучший счёт: ${LS().listenBest || 0}/10</span></a>
      <a class="tile-link" href="#/pairs"><span class="emoji">🃏</span><b>Пары</b><span class="muted">Рекорд: ${LS().pairsBest ? fmtTime(LS().pairsBest) : '—'}</span></a>
      <a class="tile-link" href="#/hard"><span class="emoji">⭐</span><b>Трудные слова</b><span class="muted">Повтори отдельно</span></a>
      <a class="tile-link" href="#/learn"><span class="emoji">📚</span><b>Карточки</b><span class="muted">Новые + повтор</span></a>
    </div>`;
  bindLangTabs(render);
};
function gamePool(lang, n) {
  const cards = LS(lang).cards;
  const known = Object.keys(cards).filter((id) => !id.startsWith('c_') && cards[id].b >= 1).map((id) => DATA[lang].byId[id]);
  const seen = Object.keys(cards).filter((id) => !id.startsWith('c_')).map((id) => DATA[lang].byId[id]);
  if (known.length >= n) return known;
  if (seen.length >= n) return seen;
  return DATA[lang].words.slice(0, Math.max(n, 30));
}
function fmtTime(ms) { const s = ms / 1000; return s < 60 ? s.toFixed(1) + ' с' : Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); }

let LIS = null;
routes.listen = () => {
  const lang = S.lang;
  if (S.muted) {
    app().innerHTML = `<div class="session-top"><button class="close-x" id="quit">✕</button><b>Аудирование</b></div><div class="card center"><div style="font-size:48px">🔇</div><h2>Звук выключен</h2><p class="muted">Включи звук кнопкой 🔇 вверху, чтобы слушать.</p></div>`;
    $('#quit').onclick = () => go('#/games');
    return;
  }
  if (!hasVoice(lang)) {
    app().innerHTML = `<div class="session-top"><button class="close-x" id="quit">✕</button><b>Аудирование</b></div>
      <div class="card center"><div style="font-size:48px">🔇</div><h2>Нет голоса для языка</h2>
      <p class="muted">В телефоне не найден голос «${LANGS[lang].name}». Открой Настройки Android → Система → Язык и ввод → Синтез речи → Google → Установить голосовые данные и скачай ${lang === 'pl' ? 'польский' : 'английский'}. Потом перезапусти приложение.</p></div>`;
    $('#quit').onclick = () => go('#/games');
    return;
  }
  const pool = shuffle(gamePool(lang, 5));
  LIS = { lang, rounds: pool.slice(0, 10), i: 0, ok: 0 };
  listenRound();
};
function listenRound() {
  if (!LIS || location.hash.indexOf('listen') < 0) return;
  const { lang } = LIS;
  if (LIS.i >= LIS.rounds.length) {
    if (LIS.ok > (LS(lang).listenBest || 0)) { LS(lang).listenBest = LIS.ok; save(); }
    app().innerHTML = `<div class="card center"><div style="font-size:56px">🎧</div><h2>${LIS.ok} из ${LIS.rounds.length}</h2><p class="muted">${LIS.ok >= 8 ? 'Отличный слух! 💖' : 'Слушай чаще — станет легче 🌸'}</p></div>
      <div class="stack"><button class="btn" id="again">Ещё раз</button><a class="btn ghost" href="#/games">К играм</a></div>`;
    $('#again').onclick = routes.listen;
    return;
  }
  const w = LIS.rounds[LIS.i];
  const phrase = !!w.example && Math.random() < 0.35;
  const say = phrase ? w.example : w.word;
  const others = phrase ? shuffle(DATA[lang].words.filter((d) => d.id !== w.id && d.example_ru)).slice(0, 4) : distractors(lang, w, 4);
  const opts = shuffle([w, ...others]);
  const label = (d) => (phrase ? d.example_ru : d.translation.join(', '));
  app().innerHTML = `<div class="session-top"><button class="close-x" id="quit">✕</button><div class="progress"><i style="width:${(LIS.i / LIS.rounds.length) * 100}%"></i></div><span class="muted small">${LIS.i + 1}/${LIS.rounds.length}</span></div>
    <div class="card qcard"><div class="qlabel">${phrase ? 'Послушай фразу' : 'Послушай слово'}</div>
      <div class="row" style="justify-content:center;margin:16px 0"><button class="tts-btn" style="width:84px;height:84px;font-size:38px" data-say="${esc(say)}">🔊</button><button class="tts-btn" data-say="${esc(say)}" data-rate="0.65" aria-label="Медленно">🐢</button></div>
      <div class="options">${opts.map((o) => `<button class="opt" data-id="${o.id}">${esc(label(o))}</button>`).join('')}</div><div id="fb"></div></div>
    <div id="after"></div>`;
  $('#quit').onclick = () => go('#/games');
  setTimeout(() => speak(say, lang), 300);
  $$('.opt').forEach((b) => (b.onclick = () => {
    const ok = b.dataset.id === w.id;
    $$('.opt').forEach((x) => { x.disabled = true; if (x.dataset.id === w.id) x.classList.add('right'); });
    if (!ok) b.classList.add('wrong'); else LIS.ok++;
    $('#fb').innerHTML = `<div class="feedback ${ok ? 'ok' : 'bad'}">${ok ? 'Верно!' : 'Это было:'} <b>${esc(say)}</b></div>`;
    $('#after').innerHTML = `<button class="btn" id="next">Дальше →</button>`;
    $('#next').onclick = () => { LIS.i++; listenRound(); };
  }));
}

let PAIRS = null;
routes.pairs = () => {
  const lang = S.lang;
  const pool = shuffle(gamePool(lang, 6));
  const set = [], usedTr = new Set();
  for (const w of pool) { const tr = w.translation[0]; if (usedTr.has(tr)) continue; usedTr.add(tr); set.push(w); if (set.length === 6) break; }
  PAIRS = { lang, set, left: shuffle(set), right: shuffle(set), sel: null, done: 0, start: 0, timer: null, miss: 0 };
  app().innerHTML = `<div class="session-top"><button class="close-x" id="quit">✕</button><div class="timer spacer" id="timer">0.0 с</div><span class="muted small">Рекорд: ${LS(lang).pairsBest ? fmtTime(LS(lang).pairsBest) : '—'}</span></div>
    <p class="muted small center">Найди 6 пар: слово — перевод. Время пойдёт с первого нажатия.</p>
    <div class="pairs"><div class="col">${PAIRS.left.map((w) => `<button class="pbtn" data-drag="${esc(w.word)}" data-side="L" data-id="${w.id}">${esc(w.word)}</button>`).join('')}</div>
    <div class="col">${PAIRS.right.map((w) => `<button class="pbtn" data-side="R" data-id="${w.id}">${esc(w.translation[0])}</button>`).join('')}</div></div>`;
  $('#quit').onclick = () => { clearInterval(PAIRS.timer); go('#/games'); };
  $$('.pbtn').forEach((b) => (b.onclick = () => pairTap(b)));
};
function pairTap(b) {
  const P = PAIRS;
  if (!P.start) { P.start = Date.now(); P.timer = setInterval(() => { const t = $('#timer'); if (t) t.textContent = fmtTime(Date.now() - P.start); else clearInterval(P.timer); }, 100); }
  if (b.dataset.side === 'L') speak(b.textContent, P.lang, 1.1);
  if (!P.sel || P.sel.dataset.side === b.dataset.side) {
    if (P.sel) P.sel.classList.remove('sel');
    P.sel = b; b.classList.add('sel'); return;
  }
  const a = P.sel; P.sel = null; a.classList.remove('sel');
  if (a.dataset.id === b.dataset.id) {
    a.classList.add('done'); b.classList.add('done'); P.done++;
    if (P.done === 6) {
      clearInterval(P.timer);
      const ms = Date.now() - P.start, best = LS(P.lang).pairsBest, rec = !best || ms < best;
      if (rec) { LS(P.lang).pairsBest = ms; save(); }
      setTimeout(() => {
        app().innerHTML = `<div class="card center"><div style="font-size:56px">${rec ? '🏆' : '🃏'}</div><h2>${fmtTime(ms)}</h2><p class="muted">${rec ? 'Новый рекорд!' : 'Рекорд: ' + fmtTime(best)} · ошибок: ${P.miss}</p></div>
          <div class="stack"><button class="btn" id="again">Ещё раз</button><a class="btn ghost" href="#/games">К играм</a></div>`;
        $('#again').onclick = routes.pairs;
        if (rec) celebrate();
      }, 300);
    }
  } else {
    P.miss++;
    [a, b].forEach((x) => { x.classList.add('shake'); setTimeout(() => x.classList.remove('shake'), 350); });
  }
}

/* ---------- Прогресс ---------- */
function ring(pct, label) {
  const r = 52, c = 2 * Math.PI * r;
  return `<svg class="ring" viewBox="0 0 130 130"><circle class="bg" cx="65" cy="65" r="${r}" fill="none" stroke-width="13"/>
    <circle class="fg" cx="65" cy="65" r="${r}" fill="none" stroke-width="13" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}" transform="rotate(-90 65 65)"/>
    <text x="65" y="62" text-anchor="middle" font-size="24">${Math.round(pct * 100)}%</text><text x="65" y="84" text-anchor="middle" font-size="12" style="font-weight:600;fill:var(--muted)">${label}</text></svg>`;
}
routes.progress = () => {
  const langStats = Object.keys(LANGS).map((lang) => {
    const cards = Object.entries(LS(lang).cards).filter(([id]) => !id.startsWith('c_')).map(([, c]) => c);
    const learned = cards.filter((c) => c.b >= LEARNED_BOX).length;
    const total = DATA[lang].words.length;
    const sents = Object.values(LS(lang).lessons).reduce((n, l) => n + l.solved.length, 0);
    return { lang, seen: cards.length, learned, total, sents };
  });
  const weeks = 13; // колонки — недели (пн…вс)
  const first = TODAY - ((dayDate(TODAY).getUTCDay() + 6) % 7) - (weeks - 1) * 7;
  const cells = [];
  for (let d = first; d < first + weeks * 7; d++) {
    const a = S.activity[d] || {};
    const goals = Object.values(a).filter((x) => x.g).length, any = Object.values(a).some((x) => x.n || x.r || x.s);
    const lvl = goals >= 2 ? 3 : goals === 1 ? 2 : any ? 1 : 0;
    cells.push(`<i class="${lvl ? 'l' + lvl : ''} ${d === TODAY ? 'today' : ''}" style="${d > TODAY ? 'opacity:.25' : ''}" title="${dayDate(d).toISOString().slice(0, 10)}"></i>`);
  }
  app().innerHTML = `
    <div class="card"><div class="stats">
      <div><b>🔥 ${streak()}</b><span class="small muted">дней подряд</span></div>
      <div><b>${S.bestStreak || 0}</b><span class="small muted">лучшая серия</span></div>
      <div><b>${Object.keys(S.activity).filter((d) => dayActive(Number(d))).length}</b><span class="small muted">дней с целью</span></div>
    </div></div>
    <div class="rings">${langStats.map((s) => `<div class="card ring-card">${ring(s.learned / s.total, 'выучено')}
      <b>${LANGS[s.lang].flag} ${LANGS[s.lang].name}</b>
      <div class="small muted">выучено ${s.learned} · начато ${s.seen} из ${s.total}<br>фраз собрано: ${s.sents}</div></div>`).join('')}</div>
    <div class="card"><h3>Календарь активности</h3><div class="heat">${cells.join('')}</div>
      <div class="legend"><i style="background:var(--surface2)"></i>нет <i style="background:var(--accent)"></i>занималась <i style="background:var(--primary2)"></i>цель 1 языка <i style="background:var(--primary)"></i>оба</div></div>
    <p class="muted small center">«Выучено» — слово, которое ты верно вспомнила несколько раз подряд и следующий повтор не раньше чем через 2 недели.</p>`;
};

/* ---------- Настройки и бэкап ---------- */
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
routes.settings = () => {
  const vEn = hasVoice('en'), vPl = hasVoice('pl');
  app().innerHTML = `
    <div class="card"><h3>Тема</h3><div class="seg" id="themeSeg">${[['dark', '🌙 Розовый вечер'], ['light', '☀️ Молочная'], ['auto', '📱 Как в системе']].map(([k, t]) => `<button data-t="${k}" class="${S.theme === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <h3>Новых слов в день (на каждый язык)</h3><div class="seg" id="perDay">${[5, 10, 15, 20].map((n) => `<button data-n="${n}" class="${S.newPerDay === n ? 'on' : ''}">${n}</button>`).join('')}</div></div>
    <div class="card"><h3>💾 Резервная копия</h3>
      <p class="small muted">Прогресс хранится только в этом телефоне. Если очистить данные Chrome или удалить приложение — он пропадёт. Раз в неделю сохраняй файл (например, в Google Диск или Telegram «Избранное»).</p>
      <p class="small">Последний бэкап: <b>${S.lastBackup ? dayDate(S.lastBackup).toLocaleDateString('ru-RU') : 'ещё не было'}</b></p>
      <div class="stack"><button class="btn" id="exp">⬇️ Экспорт прогресса в файл</button>
      <label class="btn ghost" for="impFile">⬆️ Импорт из файла</label><input type="file" id="impFile" accept=".json,application/json" hidden></div></div>
    <div class="card"><h3>🔊 Озвучка</h3>
      <label class="row" style="margin-bottom:12px"><input type="checkbox" id="muteChk" ${S.muted ? 'checked' : ''} style="width:24px;height:24px;accent-color:var(--primary)"> <b>Выключить звук полностью</b></label>
      <p class="small"><b>Скорость речи:</b> <span id="rateVal">${Math.round((S.rate || 0.7) * 100)}%</span></p>
      <input type="range" id="rate" min="0.4" max="1.1" step="0.05" value="${S.rate || 0.7}" style="width:100%;accent-color:var(--primary)">
      ${[['en', '🇬🇧 Английский', 'Hello! How are you today?'], ['pl', '🇵🇱 Польский', 'Cześć! Jak się masz?']].map(([l, name, test]) => {
        const vs = langVoices(l), cur = voiceFor(l);
        return `<p class="small" style="margin-top:14px"><b>${name}:</b> ${vs.length ? '' : '❌ нет голоса'}</p>
        ${vs.length ? `<div class="row"><select class="answer-input" data-voice="${l}" style="font-size:15px;margin:0;text-align:left;padding:10px">${vs.sort((a, b) => voiceScore(b, l) - voiceScore(a, l)).map((v) => `<option value="${esc(v.name)}" ${cur && cur.name === v.name ? 'selected' : ''}>${esc(v.name)} (${v.lang})${FEMALE.test(v.name) ? ' ♀' : ''}</option>`).join('')}</select>
        <button class="tts-btn" data-say="${test}" data-lang="${l}" aria-label="Послушать">🔊</button></div>` : ''}`;
      }).join('')}
      <p class="small muted">Приложение само берёт женский голос с родным произношением. Не нравится — выбери другой из списка и послушай 🔊.</p>
      ${vEn && vPl ? '' : '<p class="small muted">Голоса ставятся в Android: Настройки → Система → Язык и ввод → Синтез речи → Google → Установить голосовые данные.</p>'}</div>
    <div class="card"><h3>📲 Приложение</h3>
      ${installEvt ? '<button class="btn" id="install">Установить на главный экран</button>' : '<p class="small muted">Чтобы установить: меню Chrome ⋮ → «Добавить на главный экран» / «Установить приложение». Работает без интернета.</p>'}
      <p class="small muted">Версия данных: EN ${DATA.en.words.length} слов, ${DATA.en.sentences.length} фраз · PL ${DATA.pl.words.length} слов, ${DATA.pl.sentences.length} фраз.</p></div>
    <div class="card"><h3>Сброс</h3><button class="btn danger" id="reset">Стереть весь прогресс</button></div>`;
  $$('#themeSeg button').forEach((b) => (b.onclick = () => { S.theme = b.dataset.t; save(); applyTheme(); render(); }));
  $$('#perDay button').forEach((b) => (b.onclick = () => { S.newPerDay = Number(b.dataset.n); save(); render(); }));
  $('#exp').onclick = exportProgress;
  $('#impFile').onchange = (e) => importProgress(e.target.files[0]);
  $('#muteChk').onchange = (e) => { S.muted = e.target.checked; save(); applyMute(); };
  const rate = $('#rate');
  rate.oninput = () => { S.rate = Number(rate.value); $('#rateVal').textContent = Math.round(S.rate * 100) + '%'; };
  rate.onchange = () => { save(); speak(S.lang === 'pl' ? 'Dzień dobry' : 'Good morning'); };
  $$('[data-voice]').forEach((sel) => (sel.onchange = () => {
    S.voice = S.voice || {}; S.voice[sel.dataset.voice] = sel.value; save();
    speak(sel.dataset.voice === 'pl' ? 'Cześć! Jak się masz?' : 'Hello! How are you today?', sel.dataset.voice);
  }));
  const ib = $('#install'); if (ib) ib.onclick = async () => { installEvt.prompt(); await installEvt.userChoice; installEvt = null; render(); };
  $('#reset').onclick = () => confirmSheet('Точно стереть весь прогресс по обоим языкам? Это нельзя отменить. Сначала сделай экспорт!', 'Да, стереть всё', () => {
    const theme = S.theme; S = defaultState(); S.theme = theme; save(); toast('Прогресс стёрт'); go('#/home');
  });
};
function exportProgress() {
  S.lastBackup = TODAY; save();
  const blob = new Blob([JSON.stringify({ app: 'uchu-yazyki', exported: new Date().toISOString(), state: S }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `uchu-yazyki-backup-${dayDate(TODAY).toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Файл сохранён в «Загрузки» 💾');
  render();
}
function importProgress(file) {
  if (!file) return;
  const rd = new FileReader();
  rd.onload = () => {
    let data;
    try { data = JSON.parse(rd.result); } catch (e) { return toast('Это не файл бэкапа'); }
    const st = data.state || data;
    if (!st || !st.L || !st.L.en || !st.L.pl) return toast('В файле нет прогресса');
    const n = Object.keys(st.L.en.cards || {}).length + Object.keys(st.L.pl.cards || {}).length;
    confirmSheet(`Загрузить прогресс из файла (${n} слов в карточках)? Текущий прогресс на телефоне будет заменён.`, 'Да, загрузить', () => {
      S = st; load2(); save(); applyTheme(); toast('Прогресс восстановлен 💖'); go('#/home');
    });
  };
  rd.readAsText(file);
}
function load2() { for (const l of Object.keys(LANGS)) S.L[l] = Object.assign(langState(), S.L[l] || {}); S.activity = S.activity || {}; }

/* ---------- запуск ---------- */
async function start() {
  const p = new URLSearchParams(location.search).get('shift');
  if (p !== null) { sessionStorage.setItem('dayShift', p); location.replace(location.pathname + location.hash); return; }
  load(); applyTheme();
  $('#themeBtn').onclick = () => {
    const cur = document.documentElement.dataset.theme;
    S.theme = cur === 'dark' ? 'light' : 'dark'; save(); applyTheme();
  };
  try { await loadData(); }
  catch (e) { app().innerHTML = `<div class="card center"><h2>Не удалось загрузить слова</h2><p class="muted">Проверь интернет при первом запуске и обнови страницу.</p></div>`; return; }
  if ('speechSynthesis' in window) { speechSynthesis.onvoiceschanged = () => { refreshVoices(); if (/settings|listen/.test(location.hash)) render(); }; }
  featuresInit();
  refreshVoices();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  window.addEventListener('hashchange', render);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && dayNum() !== TODAY) { TODAY = dayNum(); if (!/learn|lesson|listen|pairs|practice/.test(location.hash)) render(); }
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  render();
  if (shift) toast(`Тестовый режим: сдвиг дня ${shift > 0 ? '+' : ''}${shift}`);
}
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
window.addEventListener('DOMContentLoaded', start);
