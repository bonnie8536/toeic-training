/* 購買視窗(價格頁的購買按鈕、站長的 NT$10 測試項目;js/checkout.js 的 buyDialog 呼叫 BUY_DIALOG.open)。
   兩個畫面在同一個視窗裡換內容:
   - 第一畫面:購買方式(只有 PAID_AUTO_UI 打開時)、價格卡(選擇項目)、本期使用期間(接續或升級時另寫使用期間全文;
     自動續訂只在試用中寫試用提前屆滿那句)、各項勾選(排除解除權那一項正下方是開始使用之說明)、條款連結,按「下一步」。
     勾選框一律不預先勾選;購買方式兩個都不預選;沒勾齊(或沒選購買方式)「下一步」不能按。換購買方式時勾選全部清空。
   - 第二畫面:訂購內容確認。客服資訊、方案、授權使用費、使用期間、開通方式、到期、解除及退款、設備、申訴、條款版本都不收合;
     使用期間之附註接在使用期間之後,一律不收合;付款方式、未滿18歲者之說明放在預設收合的 details,
     文字一開始就在頁面裡,列印時自動展開。按「確認並前往付款」才建單;「返回修改」回第一畫面,勾選與選項保留。
   換畫面時焦點移到標題。送出中鎖住整個視窗(Esc、點遮罩都不關),出錯在第二畫面顯示伺服器的話、按鈕恢復。
   字全部來自 js/buy-text.js 與 js/legal-text.js(條文,改字要換條款版本);這支只決定用哪一句、代入什麼值。
   起算情形以伺服器的 my_access 為準:plan_cuts(老師升級會切短付費期)、plan_starts(接在原方案或試用之後)、server_now。
   使用者看得到的字一律用文字節點放進畫面。 */
(function () {
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const T = () => window.BUY_TEXT;
  const G = () => window.LEGAL;
  const autoUi = () => window.PAID_AUTO_UI === true;
  const TZ_MS = 8 * 3600e3;
  const SENDING = '正在前往付款頁…';
  const NEXT_HINT = '勾選以上全部項目後，才能按「下一步」。';
  const X_ICON = '<svg viewBox="0 0 22 22" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">'
    + '<path d="M5 5 17 17M17 5 5 17"/></svg>';

  /* ---------- 純邏輯:起算情形與要代入的值 ---------- */

  /* 開視窗這一刻的伺服器時間:my_access 的 server_now 加上拿到它之後經過的時間(價格頁讀到使用權時呼叫 seen 記下那一刻);
     開頁之後放著、過了臺北午夜才開視窗,日期也照開視窗的時刻算。沒記到的照 server_now */
  const seenAt = new WeakMap();
  function seen(a, at) { if (isObj(a) && !seenAt.has(a)) seenAt.set(a, typeof at === 'number' ? at : Date.now()); }
  function serverNow(a) {
    const t = isObj(a) ? Date.parse(a.server_now) : NaN;
    if (!isFinite(t)) return Date.now();
    const at = seenAt.get(a);
    return typeof at === 'number' ? t + Math.max(0, Date.now() - at) : t;
  }
  function keyOf(it) { return it.group === 'teacher' ? 'teacher' + it.seats : 'student'; }
  /* 舊資料庫沒有 plan_starts 時:學生接在已付或試用之後;老師同名額或較少接在現在的老師方案之後 */
  function oldStart(it, a) {
    const list = it.group === 'teacher'
      ? [a.teacher_active !== false && typeof a.seats === 'number' && it.seats <= a.seats ? a.teacher_until : null]
      : [a.paid_through, a.trial_until];
    return Math.max(...list.map(x => Date.parse(x)).filter(isFinite), -Infinity);
  }
  /* 使用期間用哪一種:now 無試用及有效方案、after 接續、upgrade 老師升級(伺服器說會切短付費期才算)、auto 自動續訂、
     trialUp 老師試用或贈送的老師方案期限內買名額較多者(伺服器說現在起算;字跟 now 相同) */
  function startCase(it, a, mode) {
    if (mode === 'auto') {
      const up = it.group === 'teacher' && isObj(a) && isObj(a.plan_cuts) && a.plan_cuts[keyOf(it)] === true;
      return { kind: 'auto', start: null, upgrade: up };
    }
    if (!isObj(a) || it.group === 'test') return { kind: 'now', start: null };
    const key = keyOf(it);
    if (it.group === 'teacher' && isObj(a.plan_cuts) && a.plan_cuts[key] === true) return { kind: 'upgrade', start: null };
    const ps = isObj(a.plan_starts) ? a.plan_starts[key] : undefined;
    const t = typeof ps === 'string' ? Date.parse(ps) : oldStart(it, a);
    if (isFinite(t) && t > serverNow(a) + 1000) return { kind: 'after', start: new Date(t).toISOString() };
    const freeEnd = typeof a.teacher_until === 'string' ? Date.parse(a.teacher_until) : NaN;
    const free = it.group === 'teacher' && (a.teacher_source === 'trial' || a.teacher_source === 'comp') && a.teacher_active === true
      && (a.teacher_until === null || (isFinite(freeEnd) && freeEnd > serverNow(a)));
    return free ? { kind: 'trialUp', start: null } : { kind: 'now', start: null };
  }
  /* 選自動續訂時,所選方案還在試用中:試用原本到什麼時候(沒有就是 NaN) */
  function trialUntil(it, a, now) {
    if (!isObj(a)) return NaN;
    const t = it.group === 'teacher' ? (a.teacher_source === 'trial' ? Date.parse(a.teacher_until) : NaN)
      : it.group === 'student' && a.source === 'trial' ? Date.parse(a.trial_until) : NaN;
    return isFinite(t) && t > now ? t : NaN;
  }
  /* 升級時另有尚未起算的付費期(my_access 的 queued_paid,依起算先後):方案名稱同名只寫一次,用「、」連起來。舊資料庫沒有這個欄位就是空字串。
     moves[key] 是 false 的期(這次升級不會改接在新方案之後,例如名額比新方案多)不寫;舊資料庫沒有 moves 就照舊全寫 */
  function queuedNames(a, key) {
    if (!isObj(a) || !Array.isArray(a.queued_paid)) return '';
    const names = a.queued_paid.filter(q => isObj(q) && (q.item === 'student' || q.item === 'teacher') && (!isObj(q.moves) || q.moves[key] === true))
      .map(q => T().planName({ item: q.item, seats: q.seats }));
    return names.filter((n, i) => names.indexOf(n) === i).join('、');
  }
  /* 這個項目在這種購買方式下,畫面要代入的值 */
  function model(it, a, mode) {
    const L = G(), now = serverNow(a), c = startCase(it, a, mode);
    const from = c.kind === 'after' ? c.start : new Date(now).toISOString();
    return {
      it, mode, kind: c.kind, name: T().planName(it), amount: it.amount, day: new Date(now + TZ_MS).getUTCDate(),
      startLabel: c.kind === 'after' ? L.startText(c.start) : c.kind === 'auto' ? '首期扣款成功時' : '本站完成開通時',
      end: L.endDate(L.periodEnd(from, 1)), use: L.startUse[it.group === 'teacher' ? 'teacher' : 'student'],
      trial: mode === 'auto' ? trialUntil(it, a, now) : NaN, now, upgrade: c.kind === 'upgrade' || c.upgrade === true,
      queued: c.kind === 'upgrade' || c.upgrade === true ? queuedNames(a, keyOf(it)) : '',
    };
  }
  function periodLine(m) {
    const P = T().info.period;
    if (m.kind === 'after') return P.after(m.startLabel, m.end);
    if (m.kind === 'upgrade') return P.upgrade(autoUi());
    if (m.kind === 'auto') return P.auto(m.end);
    return P.now();
  }
  /* 使用期間的各句:自動續訂而升級時,戊之後接丁自原方案終止起之文字;升級時另有尚未起算之期,其後再接一句 */
  function upgradeTail(m) {
    const P = T().info.period;
    return (m.kind === 'auto' && m.upgrade ? [P.upgradeRest(autoUi())] : []).concat(m.upgrade && m.queued ? [P.queued(m.queued)] : []);
  }
  function periodLines(m) {
    return [periodLine(m)].concat(upgradeTail(m));
  }
  function trialLine(m) {
    if (!isFinite(m.trial)) return null;
    const hours = Math.floor((m.trial - m.now) / 3600e3);
    return T().info.trialAuto(G().startText(new Date(m.trial).toISOString()), T().info.rest(Math.floor(hours / 24), hours % 24));
  }
  /* 解除及退款之說明(自動續訂另加一句),其下開始使用之說明 */
  function lawLines(m) {
    const L = G();
    return L.withdraw.concat(m.mode === 'auto' ? [L.withdrawAuto] : [], [m.use]);
  }
  /* 第二畫面(訂購內容確認):open 不收合的各行 { text, cls }(cls 是 buy-line 或 buy-law),more 收合區的各段 */
  function confirmLines(m) {
    const C = T().confirm, I = T().info, L = G(), auto = m.mode === 'auto', trial = auto ? trialLine(m) : null;
    const ln = text => ({ text, cls: 'buy-line' }), law = text => ({ text, cls: 'buy-law' });
    const open = [C.seller, I.plan(m.name), auto ? I.fee.auto(m.amount, m.day) : I.fee.single(m.amount)]
      .concat(periodLines(m), trial ? [trial] : [], [I.periodNote, I.activation, auto ? C.end.auto : C.end.single], auto ? [L.cancelEffect] : [])
      .map(ln)
      .concat(lawLines(m).map(law), [I.device(L.device), C.complaint, C.version(L.version)].map(ln));
    const more = [auto ? I.payment.auto : I.payment.single, auto ? T().ageNote.auto : T().ageNote.single];
    return { open, more };
  }

  /* ---------- 畫面 ---------- */

  const line = (t, cls) => h('p', { class: cls || 'buy-line' }, t);
  let seq = 0;
  /* 一項勾選:勾選框、文字、下方說明(aria-describedby 連到說明) */
  function consentBox(code, text, notes, ticked, onTick) {
    const id = 'buy-c-' + (++seq);
    const noteEls = notes.map((t, i) => h('p', { class: 'buy-def', id: id + '-d' + i }, t));
    const input = h('input', { type: 'checkbox', name: 'buy-consent', value: code, id,
      'aria-describedby': noteEls.length ? noteEls.map(n => n.getAttribute('id')).join(' ') : null });
    input.checked = ticked.has(code);
    input.addEventListener('change', () => onTick(code, input.checked));
    return h('div', { class: 'buy-check' }, h('label', { class: 'buy-consent', for: id }, input, h('span', null, text)), noteEls);
  }
  function linksLine() {
    const out = h('p', { class: 'buy-line buy-links' });
    T().info.links.forEach(([t, href], i) => {
      if (i) out.append('、');
      out.append(h('a', { href, target: '_blank', rel: 'noopener' }, t));
    });
    return out;
  }
  /* 第一畫面會跟著選項換的那一段(價格卡下方到按鈕上方):
     單次購買寫本期使用期間(接續或升級時其後寫使用期間全文),自動續訂只在試用中寫試用提前屆滿那句;再來是各項勾選與條款連結 */
  function firstBody(m, ticked, onTick) {
    const I = T().info, K = T().consent, auto = m.mode === 'auto';
    const box = (code, text, notes) => consentBox(code, text, notes, ticked, onTick);
    const els = [];
    const trial = auto ? trialLine(m) : null;
    if (!auto) {
      els.push(line(I.span(m.startLabel, m.end)));
      if (m.kind === 'after' || m.kind === 'upgrade') periodLines(m).forEach(t => els.push(line(t)));
    } else {
      if (trial) els.push(line(trial));
      upgradeTail(m).forEach(t => els.push(line(t)));
    }
    els.push(box(auto ? 'exclusion_auto' : 'exclusion_single', auto ? K.exclusion_auto : K.exclusion_single, [m.use]));
    els.push(linksLine(), box('terms', K.terms, []));
    if (auto) els.push(box('auto_renew', K.auto_renew(m.day, m.amount, m.startLabel, m.end), []));
    els.push(box(auto ? 'age_auto' : 'age_single', auto ? K.age_auto : K.age_single, []));
    return h('div', { class: 'buy-body' }, els);
  }
  function priceEl(n) { return h('span', { class: 'buy-opt-amt' }, T().yen(n)); }
  function itemPicker(items, onPick) {
    const radios = items.map((it, i) => {
      const input = h('input', { type: 'radio', name: 'buy-sku', value: it.sku });
      if (i === 0) input.checked = true;
      input.addEventListener('change', () => { if (input.checked) onPick(it); });
      return input;
    });
    if (items.length === 1) radios[0].hidden = true;
    const opts = items.map((it, i) => h('label', { class: 'buy-opt' }, radios[i], h('span', { class: 'buy-opt-name' }, it.label), priceEl(it.amount)));
    const el = items.length > 1
      ? h('fieldset', { class: 'buy-opts' }, h('legend', { class: 'buy-legend' }, '選擇項目'), h('div', { class: 'buy-opt-list' }, opts))
      : h('div', { class: 'buy-opts' }, h('div', { class: 'buy-opt-list' }, opts));
    return { el, radios };
  }
  function modePicker(onPick) {
    const radios = ['auto', 'single'].map(v => {
      const input = h('input', { type: 'radio', name: 'buy-mode', value: v });
      input.addEventListener('change', () => { if (input.checked) onPick(v); });
      return input;
    });
    /* 自動續訂不能選時,選項正下方的指示句(gate 填字;平常藏起來) */
    const why = h('p', { class: 'buy-opt-why', id: 'buy-auto-why' });
    why.hidden = true;
    const labels = radios.map(r => h('label', { class: 'buy-opt' }, r, h('span', { class: 'buy-opt-name' }, T().modes[r.getAttribute('value')])));
    const el = h('fieldset', { class: 'buy-opts buy-modes' }, h('legend', { class: 'buy-mode-h' }, T().modeLegend),
      h('div', { class: 'buy-opt-list' }, labels[0], why, labels.slice(1)));
    return { el, radios, why };
  }
  /* 理由代碼 → 條文的指示句(LEGAL.autoBlocked);「『我的』頁面」那幾個字連到 me.html */
  const WHY_KEY = { plan_active: 'plan', teacher_active: 'plan', auto_active: 'active', auto_pending: 'pending', email_long: 'email', paused: 'paused', closed: 'paused' };
  function fillWhy(p, code) {
    const AB = G() && isObj(G().autoBlocked) ? G().autoBlocked : null;
    p.replaceChildren();
    if (!code || !AB) { p.hidden = true; return; }
    const text = AB[WHY_KEY[code] || 'other'];
    const i = text.indexOf(AB.link);
    if (i < 0) p.append(text);
    else p.append(text.slice(0, i), h('a', { href: 'me.html' }, AB.link), text.slice(i + AB.link.length));
    p.hidden = false;
  }
  /* 這個項目能不能選自動續訂:伺服器 my_access.auto_allowed 的那一級是 true 才可以;是理由代碼就不行(回代碼)。
     舊資料庫沒有 auto_allowed 時不擋(伺服器建單時會再檢查) */
  function autoReason(it, a) {
    if (!isObj(a) || !isObj(a.auto_allowed) || !(keyOf(it) in a.auto_allowed)) return null;
    const v = a.auto_allowed[keyOf(it)];
    return v === true ? null : typeof v === 'string' && v ? v : 'not_allowed';
  }

  function trapTab(box, e) {
    if (e.key !== 'Tab') return;
    const f = Array.from(box.querySelectorAll('button,input,a[href],summary')).filter(x => !x.disabled && x.offsetParent !== null);
    if (!f.length) { e.preventDefault(); return; }
    const first = f[0], last = f[f.length - 1];
    const a = document.activeElement;
    const atFirst = a === first || (first.type === 'radio' && a && a.type === 'radio' && a.name === first.name);
    const atLast = a === last || (last.type === 'radio' && a && a.type === 'radio' && a.name === last.name);
    if (!box.contains(a)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    else if (e.shiftKey && atFirst) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && atLast) { e.preventDefault(); first.focus(); }
  }

  /* 視窗外框:遮罩、關閉鈕、標題(可拿焦點)、登入的 Email、放畫面的容器 */
  function frame(o) {
    const mask = h('div', { class: 'modal-mask buy-mask' });
    const box = h('div', { class: 'modal modal-auth modal-trial modal-buy', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'buy-h' });
    const closeBtn = h('button', { class: 'modal-close', type: 'button', 'aria-label': '關閉', html: X_ICON });
    const head = h('h2', { class: 'auth-h', id: 'buy-h', tabindex: '-1' }, o.title);
    const screen = h('div', { class: 'buy-screen' });
    box.append(closeBtn, head, h('p', { class: 'trial-who' }, o.email || ''), screen);
    mask.append(box);
    return { mask, box, closeBtn, head, screen };
  }

  /* 第一畫面。st:{ item, mode, ticked };回 { form, next, focusFirst } */
  function firstScreen(o, st, onNext, onCancel) {
    const next = h('button', { class: 'btn primary auth-submit buy-next', type: 'button' }, T().next);
    const cancel = h('button', { class: 'btn auth-full trial-cancel', type: 'button', onclick: onCancel }, '取消');
    const msg = h('p', { class: 'auth-msg', role: 'alert' });
    const holder = h('div', { class: 'buy-body-wrap' });
    const hint = h('p', { class: 'buy-hint', id: 'buy-next-hint' }, NEXT_HINT);
    next.setAttribute('aria-describedby', 'buy-next-hint');
    const ready = () => !!st.mode && T().items[st.mode].every(c => st.ticked.has(c));
    const sync = () => { next.disabled = !ready(); hint.hidden = ready(); };
    const onTick = (code, on) => { if (on) st.ticked.add(code); else st.ticked.delete(code); sync(); };
    let modes = null;
    /* 自動續訂不能選時:選項停用(理由代碼記在選項上),已選的取消;單次購買仍要使用者自己選 */
    const gate = () => {
      if (!modes) return;
      const why = autoReason(st.item, o.access);
      modes.radios[0].disabled = !!why;
      if (why) modes.radios[0].setAttribute('data-reason', why); else modes.radios[0].removeAttribute('data-reason');
      if (why) modes.radios[0].setAttribute('aria-describedby', 'buy-auto-why'); else modes.radios[0].removeAttribute('aria-describedby');
      fillWhy(modes.why, why);
      if (why && st.mode === 'auto') { st.mode = null; st.ticked.clear(); modes.radios[0].checked = false; }
    };
    const draw = () => {
      gate();
      const m = st.mode ? model(st.item, o.access, st.mode) : null;
      st.day = m ? m.day : null;   // 同意框寫的「每月幾日」:送出時帶這一天
      holder.replaceChildren(m ? firstBody(m, st.ticked, onTick) : h('div', { class: 'buy-body' }));
      sync();
    };
    const picker = itemPicker(o.items, it => { st.item = it; draw(); });
    modes = autoUi() ? modePicker(v => { st.mode = v; st.ticked.clear(); draw(); }) : null;
    next.addEventListener('click', () => { if (ready()) onNext(); });
    const form = h('form', { class: 'auth-form buy-form', novalidate: 'novalidate' }, modes ? modes.el : null, picker.el, holder, msg, hint, next, cancel);
    form.addEventListener('submit', e => { e.preventDefault(); if (ready()) onNext(); });
    draw();
    const focusFirst = () => ((modes && modes.radios.find(r => !r.disabled)) || picker.radios.find(r => !r.hidden) || next).focus();
    /* 伺服器說扣款日已經不是畫面上那一天(視窗開著跨日):清掉勾選、照現在的日期重畫,要使用者重看重勾 */
    const redo = () => { st.ticked.clear(); draw(); };
    return { form, next, focusFirst, redo, gate, controls: () => [next, cancel].concat(picker.radios, modes ? modes.radios : []) };
  }

  /* 第二畫面。回 { form, ok, back, msg, more }(more 是收合區的 details) */
  function confirmScreen(m, onOk, onBack) {
    const C = T().confirm;
    const ok = h('button', { class: 'btn primary auth-submit buy-submit', type: 'button', onclick: onOk }, C.ok);
    const back = h('button', { class: 'btn auth-full buy-back', type: 'button', onclick: onBack }, C.back);
    const msg = h('p', { class: 'auth-msg', role: 'alert' });
    const lines = confirmLines(m);
    const more = h('details', { class: 'buy-more' }, h('summary', { class: 'buy-more-h' }, C.more),
      h('div', { class: 'buy-body' }, lines.more.map(t => line(t))));
    const body = h('div', { class: 'buy-body' }, lines.open.map(x => line(x.text, x.cls)), more);
    const form = h('form', { class: 'auth-form buy-form', novalidate: 'novalidate' }, body, msg, ok, back, h('p', { class: 'auth-fine buy-fine' }, C.note));
    form.addEventListener('submit', e => { e.preventDefault(); onOk(); });
    return { form, ok, back, msg, more };
  }
  /* 列印時收合區展開,印完回到列印前的樣子(使用者自己展開的保持展開)。回一個移除監聽的函式 */
  function printOpen(details) {
    let was = null;
    const before = () => { was = details.open === true; if (!was) details.open = true; };
    const after = () => { if (was !== null) { details.open = was; was = null; } };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => { window.removeEventListener('beforeprint', before); window.removeEventListener('afterprint', after); };
  }

  /* o = { group, title, items, access, email, returnTo, pay(sku, agreement) } */
  function open(o) {
    if (!T() || !G() || !Array.isArray(o.items) || !o.items.length) return;
    const F = frame(o);
    const st = { item: o.items[0], mode: autoUi() ? null : 'single', ticked: new Set(), sending: false };
    let s1 = null, s2 = null;
    let unprint = null;
    const stopPrint = () => { if (unprint) unprint(); unprint = null; };
    const show = (form, title) => { F.screen.replaceChildren(form); F.head.textContent = title; F.head.focus(); };
    const toFirst = () => { stopPrint(); show(s1.form, o.title); };
    const toConfirm = () => {
      stopPrint();
      s2 = confirmScreen(model(st.item, o.access, st.mode), submit, toFirst);
      unprint = printOpen(s2.more);
      show(s2.form, T().confirm.title);
    };
    function lock(on) {
      st.sending = on;
      [s2.ok, s2.back, F.closeBtn].concat(s1.controls()).forEach(x => { x.disabled = on; });
      s2.ok.textContent = on ? SENDING : T().confirm.ok;
      if (on) F.box.setAttribute('aria-busy', 'true'); else F.box.removeAttribute('aria-busy');
      if (!on) s1.gate();
    }
    /* 送出的同意;自動續訂另帶同意框寫的扣款日(伺服器比對現在的臺北日期) */
    function agreement() {
      const ag = { mode: st.mode, consents: T().items[st.mode].slice(), version: G().version };
      if (st.mode === 'auto') ag.charge_day = st.day;
      return ag;
    }
    async function submit() {
      if (st.sending) return;
      F.head.focus();
      s2.msg.textContent = SENDING; s2.msg.className = 'auth-msg buy-sending';
      lock(true);
      try {
        const r = await o.pay(st.item.sku, agreement());
        if (r === null) { lock(false); s2.msg.textContent = ''; s2.msg.className = 'auth-msg'; s2.ok.focus(); }
      } catch (err) {
        lock(false);
        if (err && err.code === 'charge_day_changed') { s1.redo(); toFirst(); return; }
        s2.msg.textContent = (err && err.message) || '暫時無法建立付款\n請稍後再試';
        s2.msg.className = 'auth-msg bad';
        s2.ok.focus();
      }
    }
    const close = closer(F, st, o.returnTo, stopPrint);
    s1 = firstScreen(o, st, toConfirm, close);
    F.screen.append(s1.form);
    document.body.append(F.mask);
    s1.focusFirst();
  }

  /* 關閉:關閉鈕、Esc、點遮罩、從藍新按上一頁回來(頁面從快取還原)。送出中不關;Tab 只在視窗內轉 */
  function closer(F, st, returnTo, onClose) {
    function close() {
      if (st.sending) return;
      document.removeEventListener('keydown', onKey);
      onClose();
      F.mask.remove();
      try { if (returnTo && returnTo.isConnected) returnTo.focus(); } catch (e) { /* 原本的按鈕不在了:焦點留在頁面上 */ }
    }
    function onKey(e) {
      if (e.key === 'Escape') { if (!st.sending) close(); return; }
      trapTab(F.box, e);
    }
    F.closeBtn.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    F.mask.addEventListener('mousedown', e => { if (e.target === F.mask && !st.sending) close(); });
    window.addEventListener('pageshow', e => { if (e && e.persisted) { st.sending = false; close(); } });
    return close;
  }

  window.BUY_DIALOG = Object.freeze({ open, seen, startCase, model, periodLine, confirmLines, autoReason });
})();
