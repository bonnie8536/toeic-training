/* 「我的」頁「方案與付款」展開後的內容(js/paywall.js 的 fillBilling 呼叫;只在 PAID_UI 為 true 時才會展開)。
   - 資料:CLOUD.myPaidPeriods()(每一筆付款與它開通的那一期);失敗時退回 CLOUD.myBilling() 照舊畫(paywall 的 billingLines)。
   - 使用期間那一段與付款紀錄都用條文的日期寫法(「…起至…24時止」);屆滿不是臺北 0 時的(升級時被切短的原方案)寫到幾時幾分,
     顯示實際之使用期間(服務條款第十三條第四項)。屆滿的寫法一律用 LEGAL.startText(0 時寫前一日 24 時)。
   - 自動續訂的付款寫「本期金額」,解除及退款之說明之後加「自動續訂之各期，分別適用前三段。」
   - 每一筆學生、老師方案的付款一塊:方案、金額、使用期間、訂單編號、本期解除期限與屆滿、使用狀態(時間與項目)、退款狀態、
     下載本次同意之條款(只對已有固定網址頁的版本)、沒用過的期有「申請全額退款」。
   - 解除及退款之說明、開始使用之說明、聯絡信箱放在整個區塊最後一次,不每筆重複。字都從 js/legal-text.js 拿。
   - 申請全額退款:兩段確認(跟刪除帳號同一個做法);送出後本期立即停止使用,不能撤回。
   - 伺服器回來的字一律用文字節點,不用 innerHTML 放。
   - 自動續訂區(放在最上面):只有 PAID_AUTO_UI 打開,或使用權 my_access.auto 不是 null 時才讀 CLOUD.mySubscriptions();
     兩個都不成立就不多送任何請求。自動續訂中的每一張:方案、次期扣款資訊(LEGAL.autoNext)、終止自動續訂之效果、
     「終止自動續訂」(描邊)→ 確認(LEGAL.cancel.confirm,「確認終止」「取消」)→ 換成終止完成文字並重新讀。
     次期扣款日 9 日前 0 時起至扣款日 24 時止,最上面放扣款前通知(LEGAL.preNotice 四款與解除及退款、開始使用之說明)。
     使用者自己終止、當期還沒屆滿的:只寫終止完成的文字;其他事由結束的不放(事由與屆滿以電子郵件通知)。 */
(function () {
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const VERSION_RE = /^terms-\d{4}-\d{2}-\d{2}$/;
  const SP = '　';   // 全形空白:「已開始使用　2026/12/03 20:15」
  const L = () => window.LEGAL || null;

  function money(n) { return '新臺幣' + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '元'; }
  function planName(p) {
    if (p.item === 'teacher') return '老師方案（學生名額' + (Number(p.seats) || 0) + '位）';
    return '學生方案';
  }
  const SOURCE = { legacy: '既有帳號', paid: '付費', comp: '贈送', trial: '試用' };
  /* 使用期間那一段的一行:「學生方案（付費）：2026年11月26日15時23分起至2026年12月26日24時止」(跟付款紀錄同一種寫法) */
  function grantLine(g) {
    const G = L();
    const seats = typeof g.seats === 'number' && g.seats > 0 ? g.seats + '位以內' : '';
    const label = g.kind === 'teacher' ? (g.source === 'trial' ? '老師試用' : '老師方案') : '學生方案';
    const tags = [g.kind === 'teacher' && g.source === 'trial' ? '' : SOURCE[g.source] || '', seats].filter(Boolean).join('，');
    const from = G.startText(g.starts_at);
    const span = g.ends_at ? from + '起至' + G.startText(g.ends_at) + '止' : from + '起，無期限';
    return label + (tags ? '（' + tags + '）' : '') + '：' + span + (g.revoked_at ? '（已停用）' : '');
  }
  /* 接在原方案或試用之後起算的期(起算比付款晚):解除期限寫「使用期間起算前，或至…」 */
  function queued(p) {
    const s = Date.parse(p.starts_at), paid = Date.parse(p.paid_at);
    return isFinite(s) && isFinite(paid) && s - paid > 60e3;
  }
  function isPlan(p) { return isObj(p) && (p.item === 'student' || p.item === 'teacher') && (p.status === 'paid' || p.status === 'refunded'); }

  /* 一筆付款的各行字(不含按鈕與連結);自動續訂的期多寫期次 */
  function payLines(p) {
    const G = L();
    const out = ['方案：' + planName(p), (p.purchase_mode === 'auto' ? '本期金額：' : '金額：') + money(p.amount)];
    if (p.purchase_mode === 'auto' && Number.isInteger(p.period_seq) && p.period_seq > 0) out.push('期次：第' + p.period_seq + '期');
    if (p.starts_at && p.ends_at) {
      const span = G.startText(p.starts_at) + '起至' + G.startText(p.ends_at) + '止';
      out.push('使用期間：' + span);
      if (p.merchant_trade_no) out.push('訂單編號：' + p.merchant_trade_no);
      if (p.withdraw_until) {
        out.push(queued(p)
          ? '本期解除期限：使用期間起算前，或至' + G.endDate(p.withdraw_until) + '24時；本期使用期間：' + span + '。'
          : '本期解除期限：' + G.endDate(p.withdraw_until) + '24時；本期使用期間屆滿：' + G.startText(p.ends_at) + '。');
      }
    } else if (p.merchant_trade_no) out.push('訂單編號：' + p.merchant_trade_no);
    return out;
  }
  /* 「使用狀態：已開始使用　2026年12月3日20時15分　閱讀訓練（班級學生開啟）」;項目不認得就只寫時間 */
  function useLine(p) {
    if (!p.first_used_at) return '使用狀態：尚未開始使用';
    const page = typeof p.first_used_what === 'string' ? L().pageName(p.first_used_what) : '';
    const who = page && p.first_used_via === 'class_student' ? '（班級學生開啟）' : '';
    return '使用狀態：已開始使用' + SP + L().startText(p.first_used_at) + (page ? SP + page + who : '');
  }
  function refundLine(p) {
    const r = isObj(p.refund_request) ? p.refund_request : null;
    if (r && r.status === 'open') return '退款處理中：' + money(r.amount) + '，本站於' + L().endDate(r.due_at) + '24時前辦理退款至原信用卡。';
    if (p.status === 'refunded') return '已退款：' + money(p.refund_amount == null ? p.amount : p.refund_amount);
    return '';
  }
  function consentLink(p) {
    const v = p.consent_version;
    const snaps = L() && Array.isArray(L().snapshots) ? L().snapshots : [];
    if (typeof v !== 'string' || !VERSION_RE.test(v) || snaps.indexOf(v) < 0) return null;
    return h('a', { class: 'me-pay-terms', href: v + '.html', target: '_blank', rel: 'noopener' }, '下載本次同意之服務條款及退款政策');
  }

  /* 一筆付款那一塊 */
  function payBlock(p, C) {
    const li = h('li', { class: 'me-pay' });
    payLines(p).forEach(t => li.append(h('p', { class: 'me-pay-line' }, t)));
    li.append(h('p', { class: 'me-pay-use' }, useLine(p)));
    const rl = refundLine(p);
    const state = h('p', { class: 'me-pay-state', tabindex: '-1' }, rl);
    if (!rl) state.hidden = true;
    li.append(state);
    const link = consentLink(p);
    if (link) li.append(h('p', { class: 'me-pay-more' }, link));
    if (p.refundable_unused === true) li.append(refundButton(p, C, li, state));
    return li;
  }

  /* 全額退款實際退的金額:伺服器算的(升級名額時原方案的返還已經退了,會扣掉);舊資料庫沒有就是付款金額 */
  function refundAmount(p) { return Number.isInteger(p.refund_full_amount) && p.refund_full_amount >= 0 ? p.refund_full_amount : p.amount; }
  /* 兩段確認的字 */
  function steps(p) {
    return [
      { title: '申請全額退款？', body: '本期授權使用費' + money(refundAmount(p)) + '將全額退回原信用卡。送出後本期立即停止使用。', ok: '下一步', cancel: '取消' },
      { title: '確定申請退款？', body: twoLines('訂單編號：' + (p.merchant_trade_no || ''), '送出後無法撤回；要繼續使用請重新購買。'),
        ok: '申請退款', cancel: '取消', danger: true },
    ];
  }
  function twoLines(a, b) { return h('span', { class: 'me-pay-confirm' }, h('span', null, a), h('br'), h('span', null, b)); }
  function ask(o) {
    if (window.UI && typeof window.UI.confirm === 'function') return window.UI.confirm(o);
    return Promise.resolve(false);
  }

  function refundButton(p, C, li, state) {
    const btn = h('button', { class: 'btn me-pay-refund', type: 'button' }, '申請全額退款');
    const msg = h('p', { class: 'me-bill-msg bad', role: 'alert' });
    msg.hidden = true;
    btn.addEventListener('click', () => { refundFlow(p, C, { li, state, btn, msg }); });
    return h('div', { class: 'me-pay-act' }, btn, msg);
  }
  async function refundFlow(p, C, ui) {
    const [a, b] = steps(p);
    if (!(await ask(a)) || !(await ask(b))) return;
    ui.btn.disabled = true; ui.btn.textContent = '送出中';
    ui.msg.hidden = true; ui.msg.textContent = '';
    try {
      const r = await C.requestRefundUnused(p.payment_id);
      const req = isObj(r) ? { status: 'open', amount: r.amount, due_at: r.due_at } : null;
      ui.state.textContent = refundLine(Object.assign({}, p, { refund_request: req }));
      ui.state.hidden = false;
      ui.btn.parentNode.remove();
      if (typeof C.refreshAccess === 'function') Promise.resolve(C.refreshAccess()).catch(e => console.warn('使用權沒有更新：', e));
      ui.state.focus();
    } catch (e) {
      ui.btn.disabled = false; ui.btn.textContent = '申請全額退款';
      ui.msg.textContent = (e && e.message) || '發生錯誤\n請稍後再試';
      ui.msg.hidden = false;
    }
  }

  /* 區塊最後一次:解除及退款之說明、開始使用之說明(只放這個帳號買過的那一種)、聯絡信箱 */
  function legalBlock(plans) {
    const G = L();
    const sec = h('div', { class: 'me-bill-sec me-pay-legal' }, h('p', { class: 'me-bill-h' }, '解除及退款'));
    G.withdraw.forEach(t => sec.append(h('p', { class: 'me-pay-law' }, t)));
    if (plans.some(p => p.purchase_mode === 'auto')) sec.append(h('p', { class: 'me-pay-law' }, G.withdrawAuto));
    ['student', 'teacher'].filter(k => plans.some(p => p.item === k)).forEach(k => sec.append(h('p', { class: 'me-pay-law' }, G.startUse[k])));
    sec.append(h('p', { class: 'me-pay-law' }, G.contact));
    return sec;
  }

  /* 付款紀錄:新的在上面;方案一筆一塊,其他(寫作批改、還沒付成的單)照舊一行 */
  function payList(periods, C, lines, now) {
    const ul = h('ul', { class: 'me-bill-list me-pays' });
    periods.slice().reverse().forEach(p => {
      if (isPlan(p) && L()) ul.append(payBlock(p, C));
      else {
        const one = lines({ payments: [p] }, now).payments[0];
        if (one) ul.append(h('li', null, one.text));
      }
    });
    return ul;
  }

  function draw(panel, d, C, lines) {
    panel.innerHTML = '';
    const sn = Date.parse(d.server_now);
    const now = isFinite(sn) ? Math.max(sn, Date.now()) : Date.now();
    const block = (title, node) => h('div', { class: 'me-bill-sec' }, h('p', { class: 'me-bill-h' }, title), node);
    const grants = (Array.isArray(d.grants) ? d.grants : []).filter(g => isObj(g) && g.starts_at);
    if (grants.length) panel.append(block('使用期間', h('ul', { class: 'me-bill-list' }, grants.map(g => h('li', g.revoked_at ? { class: 'is-revoked' } : null, grantLine(g))))));
    const periods = (Array.isArray(d.periods) ? d.periods : []).filter(isObj).filter(p => !(p.method === 'newebpay' && p.status === 'failed'));
    if (periods.length) panel.append(block('付款紀錄', payList(periods, C, lines, now)));
    else panel.append(h('p', { class: 'me-bill-msg' }, '還沒有付款紀錄'));
    const plans = periods.filter(isPlan);
    if (plans.length && L()) panel.append(legalBlock(plans));
    panel.append(h('p', { class: 'me-bill-more' }, h('a', { href: 'pricing.html' }, '查看方案')));
  }

  /* 舊的畫法(my_paid_periods 讀不到時):使用期間與付款紀錄各一行 */
  function drawOld(panel, b, lines) {
    panel.innerHTML = '';
    const r = lines(b, Date.now());
    const block = (title, rows) => h('div', { class: 'me-bill-sec' }, h('p', { class: 'me-bill-h' }, title),
      h('ul', { class: 'me-bill-list' }, rows.map(x => h('li', x.revoked ? { class: 'is-revoked' } : null, x.text))));
    if (r.grants.length) panel.append(block('使用期間', r.grants));
    if (r.payments.length) panel.append(block('付款紀錄', r.payments));
    else panel.append(h('p', { class: 'me-bill-msg' }, '還沒有付款紀錄'));
    panel.append(h('p', { class: 'me-bill-more' }, h('a', { href: 'pricing.html' }, '查看方案')));
  }

  /* ---------- 自動續訂區 ---------- */
  /* 要不要讀自己的委託:PAID_AUTO_UI 打開,或使用權說目前有自動續訂 */
  function wantAuto(C) {
    return window.PAID_AUTO_UI === true || (isObj(C && C.access) && C.access.auto !== null && C.access.auto !== undefined);
  }
  /* '2027-01-31' → 「2027年1月31日」 */
  function ymdText(v) {
    const m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) : null;
    return m ? Number(m[1]) + '年' + Number(m[2]) + '月' + Number(m[3]) + '日' : '';
  }
  /* 使用者自己終止的那一張:終止日期時間與當期(已付各期最後一期)屆滿日。
     其他事由(扣款失敗、升級、停止提供等)的終止,事由與屆滿以電子郵件通知,這裡不借用終止完成的字(回空字串) */
  function doneText(s) {
    const G = L(), at = G.startText(s.cancelled_at || ''), end = G.endDate(s.current_end || '');
    if (s.status !== 'cancelled' || !at || !end) return '';
    return G.cancel.done(at, end);
  }
  /* 扣款前通知:次期扣款日 9 日前 0 時(臺北)起至扣款日 24 時止顯示(服務條款第十三條之二第一項四款) */
  const PRE_FROM_MS = 9 * 864e5;
  function preNotice(s, now) {
    const G = L(), P = G && G.preNotice;
    const m = typeof s.next_charge_on === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.next_charge_on) : null;
    if (!P || !m) return null;
    const mid = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - 8 * 3600e3;
    if (!(now >= mid - PRE_FROM_MS && now < mid + 864e5)) return null;
    const start = G.startText(s.next_starts_at || ''), end = G.endDate(s.next_ends_at || '');
    if (!start || !end) return null;
    const used = s.current_first_use_at ? G.startText(s.current_first_use_at) : '';
    const sec = h('div', { class: 'me-auto-pre' }, h('p', { class: 'me-bill-h' }, P.title));
    [P.charge(ymdText(s.next_charge_on), s.amount), P.span(start, end), P.how, used ? P.used(used) : P.unused]
      .forEach(t => sec.append(h('p', { class: 'me-pay-line' }, t)));
    G.withdraw.concat([G.withdrawAuto, G.startUse[s.kind === 'teacher' ? 'teacher' : 'student']])
      .forEach(t => sec.append(h('p', { class: 'me-pay-line' }, t)));   // 通知的第四款:跟其他款同字級、墨色
    return sec;
  }
  function autoBlock(s, C, redraw, now) {
    const G = L();
    const box = h('div', { class: 'me-bill-sec me-auto' });
    box.append(h('p', { class: 'me-bill-h' }, '自動續訂（每月自動扣款）　' + planName({ item: s.kind, seats: s.seats })));
    if (s.status !== 'active') {
      const t = doneText(s);
      if (t) box.append(h('p', { class: 'me-pay-line' }, t));
      return box;
    }
    const pre = preNotice(s, now);
    if (pre) box.append(pre);
    const next = ymdText(s.next_charge_on);
    if (next) box.append(h('p', { class: 'me-pay-line' }, G.autoNext(next, s.amount)));
    box.append(h('p', { class: 'me-pay-law' }, G.cancelEffect));
    const btn = h('button', { class: 'btn me-auto-cancel', type: 'button' }, '終止自動續訂');
    const msg = h('p', { class: 'me-bill-msg bad', role: 'alert' });
    msg.hidden = true;
    btn.addEventListener('click', () => cancelFlow(s, C, { box, btn, msg, redraw }));
    box.append(h('div', { class: 'me-pay-act' }, btn, msg));
    return box;
  }
  async function cancelFlow(s, C, ui) {
    const G = L();
    const ok = await ask({ title: '終止自動續訂', body: G.cancel.confirm(G.endDate(s.current_end || '')), ok: G.cancel.ok, cancel: G.cancel.no });
    if (!ok) return;
    ui.btn.disabled = true;
    ui.msg.hidden = true; ui.msg.textContent = '';
    try {
      const r = await C.cancelMySubscription(s.id);
      const done = doneText(Object.assign({}, s, isObj(r) ? r : {}, { status: 'cancelled' }));
      ui.box.replaceChildren(h('p', { class: 'me-bill-h' }, '自動續訂（每月自動扣款）　' + planName({ item: s.kind, seats: s.seats })),
        h('p', { class: 'me-pay-line', tabindex: '-1' }, done));
      if (typeof ui.redraw === 'function') ui.redraw();
    } catch (e) {
      ui.btn.disabled = false;
      ui.msg.textContent = (e && e.message) || '發生錯誤\n請稍後再試';
      ui.msg.hidden = false;
    }
  }
  /* 自動續訂中的,與使用者自己終止而當期還沒屆滿的(其他事由結束的不放) */
  async function autoSection(C, redraw, now) {
    if (!wantAuto(C) || typeof C.mySubscriptions !== 'function' || !L()) return null;
    let list;
    try {
      list = await C.mySubscriptions();
    } catch (e) {
      return h('p', { class: 'me-bill-msg bad', role: 'alert' }, '讀取失敗，請重新整理。');
    }
    const subs = (Array.isArray(list) ? list : []).filter(x => isObj(x) && x.id && (x.status === 'active' || (x.status === 'cancelled' && x.current_open === true)));
    if (!subs.length) return null;
    return h('div', { class: 'me-autos' }, subs.map(s => autoBlock(s, C, redraw, now)));
  }

  /* panel:展開的那一格;C:CLOUD;lines:paywall 的 billingLines */
  async function fill(panel, C, lines) {
    panel.innerHTML = '';
    panel.append(h('p', { class: 'me-bill-msg' }, '讀取中'));
    let d = null;
    try {
      d = typeof C.myPaidPeriods === 'function' ? await C.myPaidPeriods() : null;
    } catch (e) {
      console.warn('付款紀錄改用舊的讀法：', e);
    }
    if (isObj(d)) {
      const sn = Date.parse(d.server_now);
      const auto = await autoSection(C, () => { fill(panel, C, lines); }, isFinite(sn) ? Math.max(sn, Date.now()) : Date.now());
      draw(panel, d, C, lines);
      if (auto) panel.prepend(auto);
      return;
    }
    try {
      drawOld(panel, await C.myBilling(), lines);
    } catch (e) {
      panel.innerHTML = '';
      panel.append(h('p', { class: 'me-bill-msg bad', role: 'alert' }, (e && e.message) || '讀取失敗\n請稍後再試'));
    }
  }

  window.ME_BILLING = { fill, payLines, useLine, refundLine, grantLine, money, planName, doneText, wantAuto };
})();
