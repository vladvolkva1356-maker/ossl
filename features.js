'use strict';
/* Дополнения: транскрипция, Словарь (+ плашка «В словарь» с перетаскиванием), вежливо/по-дружески,
   игры «Ложные друзья», «Диалоги», «Мини-истории». Подключается после app.js. */

const REG = { f: '🎩 вежливо', n: '🙂 нейтрально', i: '🤙 по-дружески', s: '🧢 сленг', a: '💕 ласково' };
const LEVEL_NAMES = { 1: '🌱 Лёгкий', 2: '🌿 Средний', 3: '🌳 Сложный' };

/* ================= Транскрипция ================= */
// Польский читается по правилам — для слов, которых нет в готовом словаре (например, записанных в Словарь), считаем на лету.
const PLV = 'aąeęioóuy';
function plTranslit(w) {
  w = w.toLowerCase();
  if (!/[a-ząćęłńóśźż]/.test(w)) return w;
  const s = w, n = s.length, out = [];
  const VL = new Set(['p', 't', 'k', 'f', 's', 'c', 'ś', 'ć', 'h', 'ch', 'sz', 'cz']);
  const iot = (v) => ({ a: 'я', e: 'е', o: 'ё', ó: 'ю', u: 'ю', y: 'и', i: 'и' }[v]);
  const vowel = (v, k) => {
    if (v === 'ą' || v === 'ę') {
      const base = v === 'ą' ? 'о' : 'е', nx = s[k] || '';
      if (k >= n) return v === 'ą' ? 'ом' : 'е';
      if ('pb'.includes(nx)) return base + 'м';
      if ('lł'.includes(nx)) return base;
      if ('kg'.includes(nx)) return v === 'ę' ? base + 'нь' : base + 'н';
      return base + 'н';
    }
    return { a: 'а', e: 'е', i: 'и', o: 'о', ó: 'у', u: 'у', y: 'ы' }[v];
  };
  const nasalIot = (v, k) => (v === 'ą' ? 'ё' : 'е') + vowel(v, k).slice(1);
  let prev = '', i = 0;
  while (i < n) {
    const c = s[i], two = s.slice(i, i + 2);
    if (PLV.includes(c)) {
      let cy = vowel(c, i + 1);
      if (c === 'e' && !out.length) cy = 'э';
      out.push([cy, true]); i++; prev = ''; continue;
    }
    const softs = [['dzi', 'дз'], ['ci', 'ч'], ['si', 'щ'], ['zi', 'жь'], ['ni', 'н']];
    const hit = softs.find(([k]) => s.startsWith(k, i));
    if (hit) {
      const [k, base] = hit, j = i + k.length;
      if (j < n && PLV.includes(s[j]) && s[j] !== 'i') {
        const v = s[j];
        let vv;
        if (base === 'ч' || base === 'щ') vv = v === 'ą' || v === 'ę' ? vowel(v, j + 1) : { a: 'а', e: 'е', o: 'о', ó: 'у', u: 'у', y: 'ы' }[v];
        else vv = v === 'ą' || v === 'ę' ? nasalIot(v, j + 1) : iot(v);
        out.push([base === 'жь' ? 'ж' : base, false]); out.push([vv, true]); i = j + 1; prev = ''; continue;
      }
      out.push([base === 'жь' ? 'ж' : base, false]); out.push(['и', true]); i = j; prev = ''; continue;
    }
    const lab = { p: 'п', b: 'б', m: 'м', w: 'в', f: 'ф', k: 'к', g: 'г', l: 'л', r: 'р', t: 'т', d: 'д', h: 'х', c: 'ц', z: 'з', s: 'с' }[c];
    if (lab && s[i + 1] === 'i' && i + 2 < n && PLV.includes(s[i + 2]) && s[i + 2] !== 'i') {
      const v = s[i + 2], m = c === 'w' && VL.has(prev) ? 'ф' : lab;
      out.push([m, false]); out.push([v === 'ą' || v === 'ę' ? nasalIot(v, i + 3) : iot(v), true]); i += 3; prev = ''; continue;
    }
    let cy;
    if (two === 'ch') { cy = 'х'; i += 2; prev = 'ch'; }
    else if (two === 'cz') { cy = 'ч'; i += 2; prev = 'cz'; }
    else if (two === 'sz') { cy = 'ш'; i += 2; prev = 'sz'; }
    else if (two === 'rz') { cy = ['p', 't', 'k', 'ch'].includes(prev) ? 'ш' : 'ж'; i += 2; prev = 'rz'; }
    else if (two === 'dż') { cy = 'дж'; i += 2; prev = 'dż'; }
    else if (two === 'dź') { cy = 'дзь'; i += 2; prev = 'dź'; }
    else if (two === 'dz') { cy = 'дз'; i += 2; prev = 'dz'; }
    else {
      const m = { b: 'б', c: 'ц', ć: 'чь', d: 'д', f: 'ф', g: 'г', h: 'х', j: 'й', k: 'к', l: 'ль', ł: 'ў', m: 'м', n: 'н', ń: 'нь', p: 'п', r: 'р', s: 'с', ś: 'щ', t: 'т', w: 'в', z: 'з', ź: 'жь', ż: 'ж', x: 'кс', v: 'в', q: 'к' }[c];
      if (!m) { out.push([c, false]); i++; continue; }
      if (c === 'j' && i + 1 < n && PLV.includes(s[i + 1])) {
        const v = s[i + 1];
        out.push([v === 'ą' || v === 'ę' ? nasalIot(v, i + 2) : iot(v), true]); i += 2; prev = ''; continue;
      }
      cy = c === 'l' && PLV.includes(s[i + 1] || '') ? 'л' : c === 'w' && VL.has(prev) ? 'ф' : m;
      i++; prev = c;
    }
    out.push([cy, false]);
  }
  if (out.length && !out[out.length - 1][1]) {
    const dev = { б: 'п', в: 'ф', г: 'к', д: 'т', з: 'с', ж: 'ш', дз: 'ц', дж: 'ч', дзь: 'ць', жь: 'щ' }[out[out.length - 1][0]];
    if (dev) out[out.length - 1][0] = dev;
  }
  const vi = out.map((x, k) => (x[1] ? k : -1)).filter((k) => k >= 0);
  if (vi.length >= 2) {
    let pos = -2;
    if ((/(liśmy|łyśmy|liście|łyście|łabym|łbym|łaby|łoby)$/.test(w) || /[yi]k[aiu]$|[yi]ce$/.test(w)) && vi.length >= 3) pos = -3;
    const k = vi[vi.length + pos];
    out[k][0] = out[k][0][0] + '́' + out[k][0].slice(1);
  }
  return out.map((x) => x[0]).join('');
}
function trWord(lang, tok) {
  const core = tok.toLowerCase().replace(/’/g, "'").replace(/^[.,!?;:"«»()…—–-]+|[.,!?;:"«»()…—–-]+$/g, '');
  if (!core) return tok;
  const p = DATA[lang].pron[core];
  if (p) return tok.replace(new RegExp(core.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), p);
  if (lang === 'pl') return tok.toLowerCase().replace(core, plTranslit(core));
  return null;
}
/** Транскрипция фразы русскими буквами; null, если не получилось. */
function trText(lang, text) {
  if (!text) return null;
  const parts = String(text).split(/\s+/).map((t) => trWord(lang, t));
  if (parts.some((p) => p === null)) return lang === 'en' && parts.filter((p) => p === null).length < parts.length / 3 ? parts.map((p, i) => p ?? String(text).split(/\s+/)[i]).join(' ') : null;
  return parts.join(' ');
}
function trLine(lang, text, cls = '') {
  const t = trText(lang, text);
  return t ? `<div class="tr ${cls}">[${esc(t)}]</div>` : '';
}

/* ================= Вежливо / по-дружески ================= */
function regFor(lang, word) {
  const D = DATA[lang], k = String(word).toLowerCase().replace(/[?!.…]+$/, '');
  return D.regMap[k] || null;
}
function regBadge(lang, word) {
  const r = regFor(lang, word);
  if (!r) return '';
  return `<button class="reg-badge" data-reg="${r.g}" data-lang="${lang}">${REG[r.item.reg]} · ещё варианты ›</button>`;
}
function showRegGroup(lang, gi) {
  const g = DATA[lang].registers.groups[gi];
  openSheet(`<h2>«${esc(g.title)}» — как сказать</h2>
    <p class="muted small">Одно и то же можно сказать по-разному: смотри, кому и когда.</p>
    ${g.items.map((it) => `<div class="word-row"><div class="grow"><b>${esc(it.t)}</b> <span class="muted">— ${esc(it.ru)}</span>${trLine(lang, it.t)}<div class="small"><span class="pill">${REG[it.reg]}</span> <span class="muted">${esc(it.note)}</span></div></div>${ttsBtn(it.t, 'sm').replace('data-say', `data-lang="${lang}" data-say`)}</div>`).join('')}
    <p></p><button class="btn ghost" data-close>Понятно</button>`);
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-reg]');
  if (b) { e.stopPropagation(); showRegGroup(b.dataset.lang || S.lang, Number(b.dataset.reg)); }
});
routes.registers = () => {
  const lang = S.lang, D = DATA[lang];
  app().innerHTML = `${langTabs()}
    <div class="card milk small">В ${lang === 'pl' ? 'польском' : 'английском'} одно и то же говорят по-разному: незнакомым — вежливо, своим — проще. Нажми на тему, чтобы увидеть все варианты.</div>
    <div class="card"><div class="legend" style="flex-wrap:wrap;justify-content:flex-start">${Object.values(REG).map((r) => `<span class="pill">${r}</span>`).join(' ')}</div></div>
    ${D.registers.groups.map((g, i) => `<div class="card lesson-item" role="button" data-reg="${i}" data-lang="${lang}"><div class="lesson-num">${i + 1}</div><div class="grow"><b>${esc(g.title)}</b><div class="small muted">${g.items.map((x) => esc(x.t)).join(' · ')}</div></div></div>`).join('')}`;
  bindLangTabs(render);
};

/* ================= Словарь ================= */
function dictList(lang) { const L = LS(lang); return (L.dict = L.dict || []); }
function dictFind(lang, word) { const w = String(word).trim().toLowerCase(); return dictList(lang).find((e) => e.w.toLowerCase() === w); }
function baseLookup(lang, word) {
  const D = DATA[lang], w = String(word).trim().toLowerCase();
  if (!w) return null;
  if (D.byWord[w]) return { id: D.byWord[w].id, tr: D.byWord[w].translation.join(', ') };
  const r = lookup(D, lang, w);
  return r && r.ru !== '—' ? { id: r.wordId, tr: r.ru, lemma: r.lemma } : null;
}
function dictCardId(lang, e) { return e.ref || ('c_' + e.id); }
function dictSave(lang, entry) {
  const L = LS(lang), list = dictList(lang);
  if (!entry.id) { entry.id = Date.now().toString(36) + rnd(1e4).toString(36); entry.created = TODAY; list.unshift(entry); }
  const base = DATA[lang].byWord[entry.w.toLowerCase()];
  entry.ref = base ? base.id : null;
  const cid = dictCardId(lang, entry);
  if (!entry.ref) L.custom[cid] = { word: entry.w, tr: entry.tr, ex: entry.note || '' };
  const card = L.cards[cid];
  if (entry.learn) {
    if (!card) introduce(lang, cid, { countNew: false, hard: true });
    else { card.off = false; card.hard = true; if (card.due > TODAY + 1) card.due = TODAY + 1; }
  } else if (card) card.off = true;
  save();
}
function dictRemove(lang, entry) {
  const L = LS(lang);
  L.dict = dictList(lang).filter((e) => e !== entry);
  const cid = dictCardId(lang, entry), c = L.cards[cid];
  if (c) { if (cid.startsWith('c_')) { delete L.cards[cid]; delete L.custom[cid]; } else { c.hard = false; } }
  save();
}
/** Форма добавления/правки слова. */
function dictForm(lang, entry = null, prefill = '') {
  const e = entry || { w: prefill, tr: '', note: '', learn: true };
  if (!entry && prefill) { const b = baseLookup(lang, prefill); if (b) { e.tr = b.tr; if (b.lemma) e.note = `словарная форма: ${b.lemma}`; } }
  const letters = LANGS[lang].letters;
  openSheet(`<h2>${entry ? '✏️ Изменить слово' : '➕ В словарь'} ${LANGS[lang].flag}</h2>
    <label class="small muted">Слово (${lang === 'pl' ? 'по-польски' : 'по-английски'})</label>
    <input class="answer-input field" id="dW" value="${esc(e.w)}" autocomplete="off" autocapitalize="off" spellcheck="false" lang="${lang}">
    ${letters.length ? `<div class="letters">${letters.map((l) => `<button data-l="${l}">${l}</button>`).join('')}</div>` : ''}
    <div id="dTr" class="tr" style="text-align:center;min-height:20px"></div>
    <label class="small muted">Перевод</label>
    <input class="answer-input field" id="dT" value="${esc(e.tr)}" autocomplete="off">
    <div id="dHint" class="small muted"></div>
    <label class="small muted">Заметка (где услышала, пример, ассоциация)</label>
    <textarea class="answer-input field" id="dN" rows="2">${esc(e.note || '')}</textarea>
    <label class="row" style="margin:12px 0"><input type="checkbox" id="dL" ${e.learn ? 'checked' : ''} style="width:24px;height:24px;accent-color:var(--primary)"> <span>Учить в карточках (появится завтра)</span></label>
    <div class="stack"><button class="btn" id="dSave">Сохранить</button>
    ${entry ? '<button class="btn danger" id="dDel">Удалить из словаря</button>' : ''}<button class="btn ghost" data-close>Отмена</button></div>`, (sh) => {
    const iw = $('#dW', sh), it = $('#dT', sh), hint = $('#dHint', sh), trBox = $('#dTr', sh);
    let lastInput = iw;
    [iw, it, $('#dN', sh)].forEach((x) => x.addEventListener('focus', () => (lastInput = x)));
    $$('.letters button', sh).forEach((b) => {
      b.addEventListener('pointerdown', (ev) => ev.preventDefault());
      b.onclick = () => { const inp = lastInput === it ? iw : lastInput; const p = inp.selectionStart ?? inp.value.length; inp.value = inp.value.slice(0, p) + b.dataset.l + inp.value.slice(inp.selectionEnd ?? p); inp.setSelectionRange(p + 1, p + 1); inp.focus(); upd(); };
    });
    const upd = () => {
      const t = trText(lang, iw.value.trim());
      trBox.textContent = t && iw.value.trim() ? `[${t}]` : '';
      const b = baseLookup(lang, iw.value);
      hint.innerHTML = b && !it.value ? `Есть в базе: <a href="#" id="useB">${esc(b.tr)}</a>` : '';
      const u = $('#useB', sh); if (u) u.onclick = (ev) => { ev.preventDefault(); it.value = b.tr; hint.innerHTML = ''; };
    };
    iw.addEventListener('input', upd); it.addEventListener('input', upd); upd();
    if (!e.w) setTimeout(() => iw.focus(), 80); else if (!e.tr) setTimeout(() => it.focus(), 80);
    $('#dSave', sh).onclick = () => {
      const w = iw.value.trim(), tr = it.value.trim();
      if (!w) return iw.focus();
      if (!tr) { it.focus(); return toast('Добавь перевод'); }
      const dup = dictFind(lang, w);
      const target = entry || (dup && dup) || e;
      Object.assign(target, { w, tr, note: $('#dN', sh).value.trim(), learn: $('#dL', sh).checked });
      dictSave(lang, target);
      closeSheet();
      toast(dup && !entry ? 'Слово уже было — обновила 💗' : target.learn ? `«${w}» в словаре и появится в карточках завтра 📖` : `«${w}» в словаре 📖`);
      if (location.hash.startsWith('#/dict')) render();
    };
    const del = $('#dDel', sh);
    if (del) del.onclick = () => { dictRemove(lang, entry); closeSheet(); toast('Удалено'); render(); };
  });
}
let DICT_Q = '';
routes.dict = () => {
  const lang = S.lang, list = dictList(lang), cards = LS(lang).cards;
  const q = DICT_Q.toLowerCase();
  const shown = list.filter((e) => !q || e.w.toLowerCase().includes(q) || e.tr.toLowerCase().includes(q) || (e.note || '').toLowerCase().includes(q));
  const learnN = list.filter((e) => e.learn).length;
  app().innerHTML = `${langTabs()}
    <div class="row" style="margin-bottom:10px"><h2 style="margin:0">📖 Мой словарь</h2><span class="spacer"></span>
      <div class="seg mini" id="dictLang">${Object.entries(LANGS).map(([k, v]) => `<button data-dl="${k}" class="${k === lang ? 'on' : ''}">${v.flag}</button>`).join('')}</div></div>
    <button class="btn" id="dAdd">➕ Записать слово</button>
    <p class="muted small" style="margin:10px 4px">Сюда попадает всё, что ты добавила сама: слова с улицы, из фильмов, трудные слова из карточек и фраз. Отмеченные «учить» приходят в карточки по интервалам.</p>
    ${list.length ? `<input class="answer-input field" id="dQ" placeholder="🔍 Поиск" value="${esc(DICT_Q)}" style="font-size:17px;text-align:left">` : ''}
    ${learnN ? `<button class="btn soft small" id="dPractice" style="margin:10px 0">🔁 Повторить словарь сейчас (${learnN})</button>` : ''}
    <div class="card">${shown.length ? shown.map((e, i) => {
      const c = cards[dictCardId(lang, e)];
      const status = !e.learn ? 'не учу' : !c ? 'появится в карточках' : c.b === 0 ? (c.due <= TODAY ? 'сегодня в карточках' : 'завтра в карточках') : `уровень ${c.b} из 6`;
      return `<div class="word-row" data-de="${list.indexOf(e)}" role="button"><div class="grow"><b>${esc(e.w)}</b> <span class="muted">— ${esc(e.tr)}</span>${trLine(lang, e.w)}${e.note ? `<div class="small note">📝 ${esc(e.note)}</div>` : ''}<div class="small"><span class="pill">${e.learn ? '🔁 ' : '⏸ '}${status}</span></div></div>${ttsBtn(e.w, 'sm')}</div>`;
    }).join('') : `<p class="muted center">${list.length ? 'Ничего не найдено' : 'Пока пусто. Нажми «Записать слово» или перетащи слово на плашку «➕ В словарь» внизу экрана во время занятий 💗'}</p>`}</div>`;
  bindLangTabs(render);
  $$('#dictLang button').forEach((b) => (b.onclick = () => { S.lang = b.dataset.dl; save(); refreshVoices(); render(); }));
  $('#dAdd').onclick = () => dictForm(lang);
  const qi = $('#dQ'); if (qi) qi.oninput = () => { DICT_Q = qi.value; const pos = qi.selectionStart; render(); const n = $('#dQ'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } };
  const pr = $('#dPractice'); if (pr) pr.onclick = () => go('#/practice');
  $$('[data-de]').forEach((el) => (el.onclick = (ev) => { if (ev.target.closest('[data-say]')) return; dictForm(lang, list[Number(el.dataset.de)]); }));
};
// повтор словаря: все слова с отметкой «учить»
routes.practice = () => {
  const lang = S.lang;
  const ids = shuffle(dictList(lang).filter((e) => e.learn).map((e) => dictCardId(lang, e)).filter((id) => LS(lang).cards[id]));
  if (!ids.length) return go('#/dict');
  SES = { lang, items: ids.map((id) => ({ t: 'quiz', id })), i: 0, ok: 0, bad: 0, fresh: 0, retries: {}, practice: true, total: ids.length };
  showItem();
};
/** Кнопка 📖 на карточке: добавить слово в словарь / уже там. */
function starBtn(lang, id) {
  const w = getWord(lang, id), inDict = w && dictFind(lang, w.word);
  return `<button class="star" data-star="${id}" aria-label="В словарь">${inDict ? '📖✓' : '📖+'}</button>`;
}
function bindStar(lang) {
  $$('[data-star]').forEach((b) => (b.onclick = () => {
    const w = getWord(lang, b.dataset.star);
    const e = dictFind(lang, w.word);
    if (e) return dictForm(lang, e);
    const entry = { w: w.word, tr: w.translation.join(', '), note: '', learn: true };
    dictSave(lang, entry); dictList(lang).includes(entry) || dictList(lang).unshift(entry);
    b.textContent = '📖✓'; toast('Добавлено в словарь 📖');
  }));
}
function migrateHard() {
  for (const lang of Object.keys(LANGS)) {
    const L = LS(lang);
    if (L.dictMigrated) continue;
    for (const [id, c] of Object.entries(L.cards)) {
      if (!c.hard) continue;
      const w = getWord(lang, id);
      if (w && !dictFind(lang, w.word)) dictList(lang).push({ id: 'm' + id, w: w.word, tr: w.translation.join(', '), note: '', learn: true, created: c.first, ref: id.startsWith('c_') ? null : id });
    }
    L.dictMigrated = true;
  }
  save();
}

/* ---------- плашка «В словарь» и перетаскивание ---------- */
const DROP_ROUTES = ['learn', 'practice', 'lesson', 'pairs', 'listen', 'ff', 'dialog', 'story'];
let CURRENT_WORD = '';
function updateDropbar(name) {
  const bar = $('#dropbar');
  if (!bar) return;
  bar.hidden = !DROP_ROUTES.includes(name);
  document.body.classList.toggle('has-dropbar', !bar.hidden);
}
let drag = null, lastDragEnd = 0;
function dragText(el) { return (el.dataset.drag || el.childNodes[0]?.textContent || el.textContent || '').trim(); }
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('[data-drag]');
  if (!el || e.target.closest('[data-q],[data-say],[data-star]')) return;
  drag = { el, x: e.clientX, y: e.clientY, on: false, ghost: null };
});
document.addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (!drag.on) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 14) return;
    drag.on = true;
    const g = document.createElement('div'); g.className = 'drag-ghost'; g.textContent = dragText(drag.el);
    document.body.appendChild(g); drag.ghost = g;
    $('#dropbar') && $('#dropbar').classList.add('ready');
  }
  e.preventDefault();
  drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
  const bar = $('#dropbar'), r = bar && !bar.hidden ? bar.getBoundingClientRect() : null;
  const over = r && e.clientY >= r.top - 20 && e.clientX >= r.left - 10 && e.clientX <= r.right + 10;
  bar && bar.classList.toggle('over', !!over); drag.over = over;
}, { passive: false });
function endDrag() {
  if (!drag) return;
  if (drag.on) {
    lastDragEnd = Date.now();
    drag.ghost.remove();
    const bar = $('#dropbar'); bar && bar.classList.remove('ready', 'over');
    if (drag.over) dictForm(S.lang, null, dragText(drag.el));
  }
  drag = null;
}
document.addEventListener('pointerup', endDrag);
document.addEventListener('pointercancel', endDrag);
document.addEventListener('click', (e) => { if (Date.now() - lastDragEnd < 350) { e.stopPropagation(); e.preventDefault(); } }, true);

/* ================= Игры: уровни ================= */
function levelSeg(cur, id = 'lvl') {
  return `<div class="seg" id="${id}">${[1, 2, 3].map((l) => `<button data-lv="${l}" class="${l === cur ? 'on' : ''}">${LEVEL_NAMES[l]}</button>`).join('')}</div>`;
}
function gameLevel(key) { return (S.gameLevel && S.gameLevel[key]) || 1; }
function setGameLevel(key, l) { S.gameLevel = S.gameLevel || {}; S.gameLevel[key] = l; save(); }
function doneSet(lang, key) { const L = LS(lang); L[key] = L[key] || []; return L[key]; }

/* ---------- Ложные друзья ---------- */
let FF = null;
routes.ff = () => {
  const lang = S.lang, lvl = gameLevel('ff'), all = DATA[lang].ff.filter((x) => x.level === lvl);
  const seen = doneSet(lang, 'ffDone');
  const rounds = shuffle(all).sort((a, b) => seen.includes(a.w) - seen.includes(b.w)).slice(0, 10);
  FF = { lang, lvl, rounds, i: 0, ok: 0, pool: DATA[lang].ff };
  app().innerHTML = `<div class="session-top"><button class="close-x" id="quit">✕</button><b class="spacer">⚠️ Ложные друзья</b></div>
    ${levelSeg(lvl)}
    <div class="card milk small">Эти слова похожи на русские, но значат совсем другое. На них ошибаются почти все русскоязычные! В уровне: ${all.length} слов, ты уже видела ${all.filter((x) => seen.includes(x.w)).length}.</div>
    <button class="btn" id="ffGo">▶ Играть (10 слов)</button>
    <div class="card" style="margin-top:14px">${all.map((x) => `<div class="word-row"><div class="grow"><b>${esc(x.w)}</b> ${seen.includes(x.w) ? '✅' : ''}<div class="small muted">похоже на «${esc(x.looks)}», а значит: <b>${esc(x.real)}</b></div></div></div>`).join('')}</div>`;
  $('#quit').onclick = () => go('#/games');
  $$('#lvl button').forEach((b) => (b.onclick = () => { setGameLevel('ff', Number(b.dataset.lv)); render(); }));
  $('#ffGo').onclick = ffRound;
};
function ffRound() {
  if (!FF || !location.hash.startsWith('#/ff')) return;
  const { lang } = FF;
  if (FF.i >= FF.rounds.length) {
    app().innerHTML = `<div class="card center"><div style="font-size:56px">⚠️</div><h2>${FF.ok} из ${FF.rounds.length}</h2><p class="muted">${FF.ok >= 8 ? 'Тебя не обманешь! 😎' : 'Коварные слова — повтори ещё раз 🌸'}</p></div>
      <div class="stack"><button class="btn" id="again">Ещё раз</button><a class="btn ghost" href="#/games">К играм</a></div>`;
    $('#again').onclick = () => render();
    return;
  }
  const x = FF.rounds[FF.i];
  const others = shuffle(FF.pool.filter((y) => y.w !== x.w && y.real !== x.real)).slice(0, 2).map((y) => y.real);
  const trap = x.looks && x.looks !== '—' && !/ругательство|неприличн/.test(x.looks) ? x.looks.replace(/\s*\(.*\)$/, '') : null;
  const opts = shuffle([{ t: x.real, ok: true }, ...(trap ? [{ t: trap, trap: true }] : []), ...others.map((t) => ({ t }))]).slice(0, 4);
  CURRENT_WORD = x.w;
  app().innerHTML = `<div class="session-top"><button class="close-x" id="quit">✕</button><div class="progress"><i style="width:${(FF.i / FF.rounds.length) * 100}%"></i></div><span class="muted small">${FF.i + 1}/${FF.rounds.length}</span></div>
    <div class="card qcard"><div class="qlabel">Что это значит на самом деле?</div>
      <div class="qword" data-drag="${esc(x.w)}">${esc(x.w)} ${ttsBtn(x.w)}</div>${trLine(lang, x.w)}
      <div class="qmeta">${x.looks && x.looks !== '—' ? `выглядит как «${esc(x.looks)}» 🤔` : ''}</div>
      <div class="options">${opts.map((o, k) => `<button class="opt" data-k="${k}">${esc(o.t)}</button>`).join('')}</div><div id="fb"></div></div>
    <div id="after"></div>`;
  $('#quit').onclick = () => go('#/ff');
  setTimeout(() => speak(x.w, lang), 200);
  $$('.opt').forEach((b) => (b.onclick = () => {
    const o = opts[Number(b.dataset.k)], ok = !!o.ok;
    $$('.opt').forEach((y) => { y.disabled = true; if (opts[Number(y.dataset.k)].ok) y.classList.add('right'); });
    if (!ok) b.classList.add('wrong'); else FF.ok++;
    const seen = doneSet(lang, 'ffDone'); if (!seen.includes(x.w)) { seen.push(x.w); save(); }
    $('#fb').innerHTML = `<div class="feedback ${ok ? 'ok' : 'bad'}">${ok ? 'Верно! Не попалась 😎' : o.trap ? `Попалась! 😅 «${esc(x.w)}» только похоже на «${esc(x.looks)}».` : 'Неверно.'}<div style="font-weight:600;margin-top:4px">${esc(x.w)} = ${esc(x.real)}</div></div>
      <div class="example"><div class="row"><div class="spacer"><div class="ex">${esc(x.ex)}</div>${trLine(lang, x.ex)}<div class="exru">${esc(x.ex_ru)}</div></div>${ttsBtn(x.ex, 'sm')}</div></div>`;
    autoNext(ok, () => { FF.i++; ffRound(); });
  }));
}

/* ---------- Автопереход (карточки и игры): верно — 2 с, ошибка — 5 с ---------- */
let AUTO = null;
function autoNext(ok, fn) {
  clearTimeout(AUTO);
  const ms = ok === true ? 2000 : 5000;
  const after = $('#after');
  after.innerHTML = `<button class="btn" id="next">Дальше →</button><div class="autobar"><i style="animation-duration:${ms}ms"></i></div>`;
  const go2 = () => { clearTimeout(AUTO); AUTO = null; fn(); };
  $('#next').onclick = go2;
  const where = location.hash;
  AUTO = setTimeout(() => { if (location.hash === where && !$('#sheet').innerHTML) go2(); else if (location.hash === where) { const wait = setInterval(() => { if (location.hash !== where) return clearInterval(wait); if (!$('#sheet').innerHTML) { clearInterval(wait); go2(); } }, 400); } }, ms);
}
window.addEventListener('hashchange', () => { clearTimeout(AUTO); AUTO = null; });

/* ---------- Диалоги ---------- */
routes.dialogs = () => {
  const lang = S.lang, lvl = gameLevel('dlg'), list = DATA[lang].dialogs.filter((d) => d.level === lvl), done = doneSet(lang, 'dlgDone');
  app().innerHTML = `${langTabs()}
    <h2>☕ Ситуации и диалоги</h2>
    ${levelSeg(lvl)}
    <div class="card milk small">Выбирай, что ответить. Важно не только что сказать, но и кому: продавцу — вежливо (🎩), подруге — по-дружески (🤙).</div>
    ${list.map((d) => `<div class="card lesson-item" role="button" data-dlg="${d.id}"><div class="lesson-num">${d.emoji}</div><div class="grow"><b>${esc(d.title)}</b><div class="small muted">${REG[d.reg] || ''} ${done.includes(d.id) ? ' · ✅ пройден' : ''}</div></div></div>`).join('')}`;
  bindLangTabs(render);
  $$('#lvl button').forEach((b) => (b.onclick = () => { setGameLevel('dlg', Number(b.dataset.lv)); render(); }));
  $$('[data-dlg]').forEach((el) => (el.onclick = () => go('#/dialog/' + el.dataset.dlg)));
};
routes.dialog = (id) => {
  const lang = S.lang, d = DATA[lang].dialogs.find((x) => x.id === id);
  if (!d) return go('#/dialogs');
  let step = 0, mistakes = 0;
  const showRu = () => S.dlgRu !== false;
  app().innerHTML = `<div class="session-top"><button class="close-x" id="quit">✕</button><b class="spacer">${d.emoji} ${esc(d.title)}</b><button class="icon-btn" id="ruT" aria-label="Перевод">🇷🇺</button></div>
    <div class="card milk small">${esc(d.intro)}</div>
    <div class="chat" id="chat"></div>
    <div id="choices" class="options"></div>
    <div id="after"></div>`;
  $('#quit').onclick = () => go('#/dialogs');
  $('#ruT').onclick = () => { S.dlgRu = !showRu(); save(); document.body.classList.toggle('hide-ru', !showRu()); };
  document.body.classList.toggle('hide-ru', !showRu());
  const bubble = (who, t, ru) => {
    const el = document.createElement('div');
    el.className = 'bubble ' + who;
    el.innerHTML = `<div class="row"><div class="spacer"><div class="bt" data-drag="${esc(t)}">${esc(t)}</div>${trLine(lang, t)}<div class="bru">${esc(ru)}</div></div>${ttsBtn(t, 'sm')}</div>`;
    $('#chat').appendChild(el); el.scrollIntoView({ behavior: 'smooth', block: 'end' });
  };
  const next = () => {
    if (step >= d.steps.length) {
      const done = doneSet(lang, 'dlgDone'); if (!done.includes(d.id)) { done.push(d.id); save(); }
      $('#choices').innerHTML = '';
      $('#after').innerHTML = `<div class="feedback ok">Диалог пройден! ${mistakes ? `Ошибок: ${mistakes}` : 'Без единой ошибки 🏆'}</div><div class="stack" style="margin-top:12px"><button class="btn" id="again">Пройти ещё раз</button><a class="btn ghost" href="#/dialogs">К диалогам</a></div>`;
      $('#again').onclick = () => render();
      if (!mistakes) celebrate();
      return;
    }
    const st = d.steps[step];
    if (st.who === 'them') { bubble('them', st.t, st.ru); speak(st.t, lang); step++; setTimeout(next, 700); return; }
    const opts = shuffle(st.choices);
    $('#choices').innerHTML = `<div class="qlabel">Твой ответ:</div>` + opts.map((c, k) => `<button class="opt" data-k="${k}"><div>${esc(c.t)}</div><div class="bru small muted">${esc(c.ru)}</div></button>`).join('');
    $$('#choices .opt').forEach((b) => (b.onclick = () => {
      const c = opts[Number(b.dataset.k)];
      if (c.ok) {
        $('#choices').innerHTML = ''; $('#after').innerHTML = '';
        bubble('me', c.t, c.ru); speak(c.t, lang); step++; setTimeout(next, 900);
      } else {
        mistakes++; b.classList.add('wrong'); b.disabled = true;
        $('#after').innerHTML = `<div class="feedback bad">🙈 ${esc(c.why || 'Не подходит')}</div>`;
      }
    }));
  };
  next();
};

/* ---------- Мини-истории ---------- */
routes.stories = () => {
  const lang = S.lang, lvl = gameLevel('st'), list = DATA[lang].stories.filter((s) => s.level === lvl), done = doneSet(lang, 'stDone');
  app().innerHTML = `${langTabs()}
    <h2>📖 Мини-истории</h2>
    ${levelSeg(lvl)}
    <div class="card milk small">Короткие истории из жизни. Нажимай на предложение — увидишь перевод. В конце 2 вопроса на понимание.</div>
    ${list.map((s) => `<div class="card lesson-item" role="button" data-st="${s.id}"><div class="lesson-num">${s.emoji}</div><div class="grow"><b>${esc(s.title)}</b><div class="small muted">${s.s.length} предложений${done.includes(s.id) ? ' · ✅ прочитана' : ''}</div></div></div>`).join('')}`;
  bindLangTabs(render);
  $$('#lvl button').forEach((b) => (b.onclick = () => { setGameLevel('st', Number(b.dataset.lv)); render(); }));
  $$('[data-st]').forEach((el) => (el.onclick = () => go('#/story/' + el.dataset.st)));
};
routes.story = (id) => {
  const lang = S.lang, st = DATA[lang].stories.find((x) => x.id === id);
  if (!st) return go('#/stories');
  const full = st.s.map((x) => x[0]).join(' ');
  app().innerHTML = `<div class="session-top"><button class="close-x" id="quit">✕</button><b class="spacer">${st.emoji} ${esc(st.title)}</b>${ttsBtn(full, 'sm')}</div>
    <div class="card story">${st.s.map((x, k) => `<div class="sline" data-sl="${k}"><div class="row"><div class="spacer"><span class="st-t" data-drag="${esc(x[0])}">${esc(x[0])}</span>${trLine(lang, x[0], 'st-tr')}<div class="st-ru">${esc(x[1])}</div></div>${ttsBtn(x[0], 'sm')}</div></div>`).join('')}</div>
    <div class="row" style="gap:8px;margin-bottom:14px"><button class="btn ghost small" id="allRu">🇷🇺 Показать весь перевод</button></div>
    <div id="qs"></div>`;
  $('#quit').onclick = () => go('#/stories');
  $$('.sline').forEach((el) => (el.onclick = (e) => { if (e.target.closest('[data-say]')) return; el.classList.toggle('open'); }));
  $('#allRu').onclick = () => $$('.sline').forEach((el) => el.classList.add('open'));
  let qi = 0, ok = 0;
  const ask = () => {
    if (qi >= st.q.length) {
      const done = doneSet(lang, 'stDone'); if (!done.includes(st.id)) { done.push(st.id); save(); }
      $('#qs').innerHTML = `<div class="feedback ok">Ответов верно: ${ok} из ${st.q.length} ${ok === st.q.length ? '🏆' : '🌸'}</div><div class="stack" style="margin-top:12px"><a class="btn" href="#/stories">К историям</a></div>`;
      if (ok === st.q.length) celebrate();
      return;
    }
    const q = st.q[qi];
    $('#qs').innerHTML = `<div class="card"><div class="qlabel">Вопрос ${qi + 1} из ${st.q.length}</div><h3>${esc(q.q)}</h3><div class="options">${q.o.map((o, k) => `<button class="opt" data-k="${k}">${esc(o)}</button>`).join('')}</div><div id="fb"></div></div>`;
    $$('#qs .opt').forEach((b) => (b.onclick = () => {
      const k = Number(b.dataset.k), right = k === q.a;
      $$('#qs .opt').forEach((y) => { y.disabled = true; if (Number(y.dataset.k) === q.a) y.classList.add('right'); });
      if (!right) b.classList.add('wrong'); else ok++;
      setTimeout(() => { qi++; ask(); }, right ? 1200 : 2500);
    }));
  };
  ask();
};

/* ---------- Игры: общий список ---------- */
routes.games = () => {
  const lang = S.lang, L = LS(lang);
  app().innerHTML = `${langTabs()}
    <div class="tiles-grid">
      <a class="tile-link" href="#/ff"><span class="emoji">⚠️</span><b>Ложные друзья</b><span class="muted">Похоже, но не то</span></a>
      <a class="tile-link" href="#/dialogs"><span class="emoji">☕</span><b>Диалоги</b><span class="muted">${doneSet(lang, 'dlgDone').length}/${DATA[lang].dialogs.length} пройдено</span></a>
      <a class="tile-link" href="#/stories"><span class="emoji">📖</span><b>Мини-истории</b><span class="muted">${doneSet(lang, 'stDone').length}/${DATA[lang].stories.length} прочитано</span></a>
      <a class="tile-link" href="#/registers"><span class="emoji">🎩</span><b>Вежливо или по-дружески</b><span class="muted">Кому как сказать</span></a>
      <a class="tile-link" href="#/listen"><span class="emoji">🎧</span><b>Аудирование</b><span class="muted">Лучший счёт: ${L.listenBest || 0}/10</span></a>
      <a class="tile-link" href="#/pairs"><span class="emoji">🃏</span><b>Пары</b><span class="muted">Рекорд: ${L.pairsBest ? fmtTime(L.pairsBest) : '—'}</span></a>
      <a class="tile-link" href="#/dict"><span class="emoji">📒</span><b>Мой словарь</b><span class="muted">${dictList(lang).length} слов</span></a>
      <a class="tile-link" href="#/learn"><span class="emoji">📚</span><b>Карточки</b><span class="muted">Новые + повтор</span></a>
    </div>`;
  bindLangTabs(render);
};

/* ---------- Звук вкл/выкл ---------- */
function applyMute() {
  const b = $('#muteBtn');
  if (b) b.textContent = S.muted ? '🔇' : '🔊';
  refreshVoices();
}

routes.hard = () => go('#/dict');

function featuresInit() {
  migrateHard();
  applyMute();
  const mb = $('#muteBtn');
  if (mb) mb.onclick = () => { S.muted = !S.muted; save(); applyMute(); toast(S.muted ? 'Звук выключен 🔇' : 'Звук включён 🔊'); if (S.muted) stopSpeech(); };
  const bar = $('#dropbar');
  if (bar) bar.onclick = () => dictForm(S.lang, null, CURRENT_WORD && location.hash.match(/learn|practice/) ? CURRENT_WORD : '');
}
