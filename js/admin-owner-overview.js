/* 站長後台「收費管理」的總覽:呼叫 owner_overview(14),一段一段列出
   老師(名額、到期、寬限)、14 天內結束的使用權、試用快結束的帳號、既有帳號統計、最近 50 筆付款。
   只讀不寫;每個 Email 都可以點進查帳號(記收款、贈送、退款都在那裡做)。
   寬限的天數規則只在資料庫,這裡只寫「寬限中」,不自己算寬限到哪一天。
   做法參考 Stripe 首頁與 Gumroad 的銷售總覽:幾段清單,每一筆點進去是那個客戶。
   自動續訂(只有 PAID_AUTO_UI 打開,或 owner_overview 的 auto 欄有任何一個數字大於 0 時才讀,關著時請求跟原本一樣):
   最上面「待停扣」(owner_stop_queue,次期扣款日早的在前,剩 3 天以內標紅,「已在藍新終止」兩段確認、備註必填)、
   「自動續訂」清單(owner_subscriptions;代為終止要填收信時間、停止提供可勾主管機關要求,都兩段確認、備註必填)、
   「通知信」(owner_mail_list 的寄送失敗與暫停寄送,可以重寄)、暫停新訂閱的開關。 */
(function () {
  const O = window.ADMIN_OWNER;
  if (!O) return;
  const { text, arr, str, isObj } = O;
  const DAYS = 14;
  const NOW_SOURCE = { paid: '已付費', class: '由班級提供', comp: '贈送', legacy: '既有帳號' };
  const AUTO_STATUS = { pending: '等待成立', active: '自動續訂中', cancelled: '使用者終止', ended: '已結束', void: '不生效力', failed: '未成立', expired: '逾時' };
  const END_REASON = { charge_failed: '扣款未成功', card_expired: '卡片到期', account_deleted: '刪除帳號', contract_ended: '方案契約終止',
    upgrade: '升級名額', role_changed: '改為非老師', price_not_agreed: '未同意調價', stopped_by_site: '本站停止提供' };
  const MAIL_KIND = { auto_created: '成立', auto_charged: '扣款成功', pre_charge: '扣款前通知', cancel_done: '終止確認', auto_ended: '終止通知',
    last_period: '最後一期', site_stop: '停止提供', after_cancel: '終止後扣款', owner_stop: '待停扣提醒', owner_digest: '每日待辦' };
  const NOTICE = { queued: '待寄', sent: '已寄', missed: '未準時', cancelled: '已取消' };
  const autoCount = a => isObj(a) && ['subscriptions', 'stop_needed', 'mail_failed', 'mail_held'].some(k => Number(a[k]) > 0);
  const plan = s => (s.kind === 'teacher' ? '老師方案 ' + (Number(s.seats) || 0) + ' 人' : '學生方案');
  const need = v => (str(v).trim() ? '' : '請寫備註。');

  /* 老師那一行(_teacher_status 的欄位) */
  function teacherLine(t, nowIso) {
    const s = isObj(t.status) ? t.status : {};
    const used = Number(t.seats_used) || 0;
    if (!s.plan_source) return { text: '還沒有方案', off: true, over: 0 };
    const label = s.plan_source === 'trial' ? '試用' : '方案';
    const seats = typeof s.plan_seats === 'number' && s.plan_seats > 0 ? label + ' ' + s.plan_seats + ' 人' : label + '名額不限';
    const over = typeof s.plan_seats === 'number' && s.plan_seats > 0 && used > s.plan_seats ? used - s.plan_seats : 0;
    if (s.active === true) return { text: seats + '，已用 ' + used + ' 人' + (s.plan_until ? '，到 ' + O.endDay(s.plan_until) : ''), off: false, over };
    if (s.in_grace === true) return { text: seats + '，已用 ' + used + ' 人，' + (s.plan_until ? O.endText(s.plan_until, nowIso) + '到期，' : '') + '寬限中', off: true, over };
    return { text: '方案已過期' + (s.plan_until ? '（到 ' + O.endDay(s.plan_until) + '）' : ''), off: true, over: 0 };
  }

  function overview(opts) {
    opts = opts || {};
    let loaded = false, stale = false, seq = 0;
    const msg = h('p', { class: 'ow-msg', role: 'status' });
    const say = (t, kind) => { msg.textContent = t || ''; msg.className = 'ow-msg' + (kind ? ' ' + kind : ''); };
    const again = h('button', { class: 'btn ow-ov-refresh', type: 'button' }, '重新整理');
    again.addEventListener('click', () => { load(); });
    const body = h('div', { class: 'ow-ov-body' });
    const el = h('div', { class: 'ow-overview' }, h('div', { class: 'ow-ov-top' }, again), msg, body);

    async function load() {
      const s = ++seq;
      loaded = true; stale = false;
      say('讀取中');
      body.setAttribute('aria-busy', 'true');
      const [r, q] = await Promise.all([O.billing.api.overview(), O.api.refundQueue()]);
      if (s !== seq) return;
      body.removeAttribute('aria-busy');
      if (!r.ok) { body.innerHTML = ''; say(r.message, 'bad'); return; }
      say('');
      draw(r.data);
      const sec = refundSection(q);
      if (sec) body.prepend(sec);
      if (window.PAID_AUTO_UI === true || autoCount(r.data.auto)) {
        const [sq, subs, mails] = await Promise.all([O.rpc('owner_stop_queue', {}), O.rpc('owner_subscriptions', { p_status: null }), O.rpc('owner_mail_list', {})]);
        if (s !== seq) return;
        autoSections(sq, subs, mails, r.data.auto).reverse().forEach(x => body.prepend(x));
      }
    }

    /* ---------- 自動續訂 ---------- */
    const act = async (fn, args) => { const x = await O.rpc(fn, args); if (x.ok) load(); return x; };
    function autoSections(sq, subs, mails, auto) {
      const out = [];
      const rows = arr(sq.ok && isObj(sq.data) ? sq.data.rows : null);
      const stop = sq.ok ? items(rows, x => {
        const left = Number(x.days_left);
        const li = h('li', { class: 'ow-item ow-stop' + (x.flags && arr(x.flags).includes('anchor_mismatch') ? ' is-warn' : '') },
          h('div', { class: 'ow-item-top' }, mail(x.email), text('span', 'ow-item-text', plan(x)), text('span', 'ow-code', str(x.period_no)),
            text('span', 'ow-state', END_REASON[x.end_reason] || AUTO_STATUS[x.status] || str(x.status)),
            text('span', 'ow-when' + (left <= 3 ? ' is-warn' : ''), x.next_charge_on ? '次期扣款日 ' + str(x.next_charge_on) + '，剩 ' + left + ' 天' : '沒有次期')));
        const b = h('button', { class: 'btn ow-auto-stopped', type: 'button' }, '已在藍新終止');
        b.addEventListener('click', () => { O.dialog({ title: '已在藍新終止', who: str(x.email), from: b,
          lines: ['請先在藍新後台終止委託 ' + str(x.period_no) + '，再按記下。'],
          fields: [{ name: 'note', label: '備註', type: 'text', maxlength: 200, check: need }], ok: '記下已終止',
          confirmTwice: () => '確定記下', submit: v => act('owner_mark_gateway_stopped', { p_sub: x.id, p_note: str(v.note).trim() }) }); });
        li.append(h('div', { class: 'ow-item-act' }, b));
        return li;
      }) : text('p', 'ow-msg bad', sq.message);
      if (stop) out.push(h('section', { class: 'ow-sec ow-stops' }, text('h3', 'ow-sec-h', '待停扣'),
        text('p', 'ow-ov-sub', '請在次期扣款日前一天以前到藍新後台終止委託，再按「已在藍新終止」。'), stop));
      out.push(subsSection(subs, auto));
      const ms = arr(mails.ok && isObj(mails.data) ? mails.data.rows : null);
      if (!mails.ok || ms.length) {
        out.push(h('section', { class: 'ow-sec ow-mails' }, text('h3', 'ow-sec-h', '通知信'), mails.ok ? items(ms, m => {
          const b = h('button', { class: 'btn ow-mail-retry', type: 'button' }, '重寄');
          b.addEventListener('click', async () => { b.disabled = true; const x = await act('owner_mail_retry', { p_id: m.id }); if (!x.ok) { b.disabled = false; say(x.message, 'bad'); } });
          return h('li', { class: 'ow-item' }, h('div', { class: 'ow-item-top' }, text('span', 'ow-item-text', MAIL_KIND[m.kind] || str(m.kind)),
            text('span', 'ow-state', m.status === 'held' ? '暫停寄送' : '寄送失敗'), text('span', 'ow-when', O.shortTime(m.created_at)),
            text('span', 'ow-method', str(m.last_error))), h('div', { class: 'ow-item-act' }, b));
        }) : text('p', 'ow-msg bad', mails.message)));
      }
      return out;
    }
    function subsSection(subs, auto) {
      const a = isObj(auto) ? auto : {};
      const paused = a.new_paused === true;
      const tog = h('button', { class: 'btn ow-auto-pause', type: 'button' }, paused ? '恢復受理新訂閱' : '暫停新訂閱');
      tog.addEventListener('click', () => { O.dialog({ title: paused ? '恢復受理新訂閱' : '暫停新訂閱', from: tog,
        lines: [paused ? '恢復後，可以再建立新的自動續訂。' : '暫停後，不受理新的自動續訂；已成立的照常扣款與入帳。'],
        ok: paused ? '恢復' : '暫停', confirmTwice: () => '確定', submit: () => act('owner_set_auto_new_paused', { p_paused: !paused }) }); });
      const head = h('div', { class: 'ow-ov-top ow-auto-top' }, text('span', 'ow-auto-open', '自動續訂開放：' + (a.renew_open === true ? '是' : '否')), tog);
      const list = subs.ok ? items(arr(isObj(subs.data) ? subs.data.rows : null), x => {
        const li = h('li', { class: 'ow-item' + (x.status === 'active' ? '' : ' is-off') },
          h('div', { class: 'ow-item-top' }, mail(x.email), text('span', 'ow-item-text', plan(x)), text('span', 'ow-amount', '新臺幣' + str(x.amount) + '元'),
            text('span', 'ow-state', (AUTO_STATUS[x.status] || str(x.status)) + (x.end_reason ? '：' + (END_REASON[x.end_reason] || str(x.end_reason)) : '')),
            text('span', 'ow-when', x.next_charge_on ? '次期扣款日 ' + str(x.next_charge_on) : '')),
          text('p', 'ow-ov-line', '錨點 ' + (x.anchor_at ? O.shortTime(x.anchor_at) : '無') + '　已扣 ' + (Number(x.charged) || 0) + '／' + (x.auth_times == null ? '無' : x.auth_times)
            + ' 期　卡末四碼 ' + (str(x.card4) || '無') + '　扣款前通知 ' + (NOTICE[x.last_notice] || '無')));
        if (x.status === 'active') {
          const c = h('button', { class: 'btn ow-auto-cancel', type: 'button' }, '代為終止');
          c.addEventListener('click', () => { O.dialog({ title: '代為終止（使用者寄信）', who: str(x.email), from: c,
            lines: ['收信時間是信件到達客服信箱的時間；收信時間之後扣到的期全額返還。'],
            fields: [{ name: 'at', label: '收信時間（例：2026-12-05 10:03）', type: 'text', maxlength: 16,
              check: v => (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(str(v).trim()) ? '' : '請照例子寫收信時間。') },
            { name: 'note', label: '備註', type: 'text', maxlength: 200, check: need }],
            ok: '代為終止', danger: true, confirmTwice: () => '確定終止',
            submit: v => act('owner_cancel_subscription', { p_sub: x.id, p_received_at: str(v.at).trim().replace(' ', 'T') + ':00+08:00', p_note: str(v.note).trim() }) }); });
          const st = h('button', { class: 'btn ow-auto-siteStop', type: 'button' }, '停止提供');
          st.addEventListener('click', () => { O.dialog({ title: '停止提供自動續訂', who: str(x.email), from: st,
            lines: ['一般情形：次期扣款日 7 日前通知，扣款日起不再扣款。主管機關要求：立即終止。'],
            fields: [{ name: 'auth', label: '主管機關要求', type: 'checkbox' }, { name: 'note', label: '備註', type: 'text', maxlength: 200, check: need }],
            ok: '停止提供', danger: true, confirmTwice: () => '確定停止',
            submit: v => act('owner_stop_subscription', { p_sub: x.id, p_authority: v.auth === true, p_note: str(v.note).trim() }) }); });
          li.append(h('div', { class: 'ow-item-act' }, c, st));
        }
        return li;
      }) : text('p', 'ow-msg bad', subs.message);
      return h('section', { class: 'ow-sec ow-autos' }, text('h3', 'ow-sec-h', '自動續訂'), head, list || text('p', 'ow-empty-line', '還沒有自動續訂'));
    }

    /* 待退款(owner_refund_queue,期限早的在前)。沒有申請時這段不出現;讀不到就寫原因 */
    function refundSection(q) {
      if (!q.ok) return section('待退款', text('p', 'ow-msg bad', q.message));
      const rows = arr(isObj(q.data) ? q.data.rows : null);
      if (!rows.length) return null;
      const now = q.data.server_now || null;
      const ul = items(rows, r => {
        const due = O.dueText(r.due_at, now);
        const top = h('div', { class: 'ow-item-top' }, mail(r.email), text('span', 'ow-item-text', str(r.merchant_trade_no)),
          text('span', 'ow-amount', '新臺幣' + O.money(r.amount).replace(/ 元$/, '元')), text('span', 'ow-state', O.REFUND_REASON[r.reason] || str(r.reason)),
          text('span', 'ow-when' + (due.left !== null && due.left <= 3 ? ' is-warn' : ''), due.text));
        if (r.account_deleted === true) top.append(text('span', 'ow-off', '帳號已刪除'));
        return h('li', { class: 'ow-item ow-refund' }, top);
      });
      return h('section', { class: 'ow-sec ow-refunds' }, text('h3', 'ow-sec-h', '待退款'),
        text('p', 'ow-ov-sub', '請在期限前到藍新後台退款，再到查帳號頁按「記下已退款」。'), ul);
    }

    function mail(email) {
      const b = h('button', { class: 'ow-name ow-ov-mail', type: 'button', 'aria-label': '查帳號 ' + str(email) });
      b.textContent = str(email);
      b.addEventListener('click', () => { if (opts.onLookup) opts.onLookup(str(email)); });
      return b;
    }
    function section(title, list, emptyText) {
      return h('section', { class: 'ow-sec' }, text('h3', 'ow-sec-h', title), list || text('p', 'ow-empty-line', emptyText));
    }
    const items = (rows, fn) => {
      if (!rows.length) return null;
      const ul = h('ul', { class: 'ow-items' });
      rows.forEach(r => ul.append(fn(r)));
      return ul;
    };

    function draw(d) {
      body.innerHTML = '';
      const now = d.server_now || null;

      body.append(section('老師', items(arr(d.teachers), t => {
        const x = teacherLine(t, now);
        const li = h('li', { class: 'ow-item' + (x.off ? ' is-off' : '') }, h('div', { class: 'ow-item-top' }, mail(t.email)));
        const line = h('p', { class: 'ow-ov-line' }, text('span', 'ow-teacher' + (x.off ? ' is-off' : ''), x.text));
        if (x.over) line.append(text('span', 'ow-off', '超過名額 ' + x.over + ' 人'));
        li.append(line);
        const cls = arr(t.classes);
        if (cls.length) {
          const ul = h('ul', { class: 'ow-own', 'aria-label': '開的班' });
          cls.forEach(c => {
            const k = h('li', null, text('span', 'ow-c-name', str(c.name) || '（沒有班名）'), text('span', 'ow-code', str(c.code)));
            if (c.active === false) k.append(text('span', 'ow-off', '已停用'));
            ul.append(k);
          });
          li.append(ul);
        }
        return li;
      }), '還沒有其他老師'));

      /* 資料庫的 expiring(2026-10-12 起):後面已經接上同一種、名額不比這段少的那一段(預付續約)就不列,前端不另外篩。
         列出來的這一段真的會結束,但人不一定會沒有使用權:老師續約名額變少照樣列(超過新名額的學生會失去班級使用權),
         學生的這一段結束後也可能還有班級提供或試用。所以標題寫「結束的使用權」,不寫「快到期」。 */
      body.append(section(DAYS + ' 天內結束的使用權', items(arr(d.expiring), g => h('li', { class: 'ow-item' },
        h('div', { class: 'ow-item-top' }, mail(g.email), text('span', 'ow-item-text', O.grantLabel(g)), text('span', 'ow-when', '到 ' + O.endDay(g.ends_at))))),
      DAYS + ' 天內沒有要結束的使用權'));

      body.append(section('試用快結束', items(arr(d.trials_ending), t => {
        const top = h('div', { class: 'ow-item-top' }, mail(t.email), text('span', 'ow-when', '試用到 ' + O.endText(t.trial_until, now)));
        if (NOW_SOURCE[t.access]) top.append(text('span', 'ow-state', NOW_SOURCE[t.access]));
        return h('li', { class: 'ow-item' }, top);
      }), DAYS + ' 天內沒有試用要結束的帳號'));

      const lg = isObj(d.legacy) ? d.legacy : {};
      const n = k => Number(lg[k]) || 0;
      /* 資料庫數的是 legacy 使用權的段數(含撤銷的):收費上線前的每個帳號(含站長、含老師)一段學生的,當時是老師的再一段老師的 */
      body.append(section('既有帳號', h('div', { class: 'ow-ov-legacy' },
        text('p', null, '收費上線前的帳號 ' + n('student') + ' 個，其中當時是老師的 ' + n('teacher') + ' 位'),
        text('p', 'ow-ov-sub', '設了到期日 ' + n('with_end_date') + ' 段，撤銷 ' + n('revoked') + ' 段'))));

      body.append(section('最近的付款', items(arr(d.payments_recent), p => {
        const x = O.paymentText(p);
        const li = h('li', { class: 'ow-item ow-pay' + (p.status === 'refunded' ? ' is-off' : '') },
          h('div', { class: 'ow-item-top' }, text('span', 'ow-when', x.when), mail(p.email), text('span', 'ow-item-text', x.item),
            text('span', 'ow-amount', x.amount), text('span', 'ow-method', x.method), text('span', 'ow-state', x.state)));
        if (x.note) li.append(text('p', 'ow-item-note', O.noteText(x.note)));
        return li;
      }), '還沒有付款紀錄'));
    }

    return {
      el,
      show: () => { if (!loaded || stale) load(); },
      stale: () => { stale = true; },
    };
  }

  O.overview = overview;
})();
