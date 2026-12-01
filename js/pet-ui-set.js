/* 寵物面板的設定列:每日目標、「在頁面上走動」開關、下面的小提醒。從 js/pet-ui.js 原樣搬來,畫出來的 DOM 一樣。
   - 由 js/pet-ui.js 呼叫 PET_UI_SET.make(c),c 是它的 h、GOALS、S(PET_STORE)、setGoal、saveMsg、notify、cur()(目前的 view)、say(t)(設狀態那一行字)、
     look()(這次畫的那隻)、PM(PET_MASCOT)。look、PM 是吉祥物那一步加的,舊版 pet-ui.js 沒給時不畫吉祥物那一列。
   - 吉祥物那一列(PET_PELICAN 開時,只在「我的」卡片):照每日目標那一列的元件與 aria,兩顆「鵜鶘」「小雞」,不加說明字。
     按另一顆才寫(PET_STORE.setMascot 只寫 mascot 這個鍵,同步回成敗);帳號那一邊存不進去時先開既有的「重新整理」卡(holdForAccount),這一下不生效。
   - 載入順序:放在 js/pet-ui.js 前面;沒載到時 pet-ui.js 照跑,只是這幾列不畫。 */
(function () {
  'use strict';
  function make(c) {
    const { h, GOALS, S, setGoal, saveMsg, notify } = c;
    function goalControl(v, idp) {
      const s = v.status;
      return h('div', { class: 'pet-goal' },
        h('span', { class: 'pet-goal-l', id: idp + '-goal' }, '每日目標'),
        h('div', { class: 'pet-seg', role: 'group', 'aria-labelledby': idp + '-goal' }, GOALS.map((n) =>
          h('button', { class: 'pet-seg-b', type: 'button', 'data-focus': 'goal' + n, 'aria-pressed': String(s.nextGoal === n), disabled: v.readOnly ? '' : null,
            onclick: () => { if (s.nextGoal !== n) setGoal(n); } }, n + ' 題'))),
        h('p', { class: 'pet-goal-note' }, s.nextGoal !== s.goal ? '明天起每天 ' + s.nextGoal + ' 題' : '明天起生效'));
    }
    /* 訪客的小雞不會搬到帳號裡(cloud.js 不搬訪客資料);網站沒開雲端時沒有登入,不提 */
    function notes(v, full) {
      return [full && v.status.streak > 0 && v.status.shields > 0 ? h('p', { class: 'pet-note' }, '漏掉一天會用掉 1 張保護卡') : null].filter(Boolean);
    }
    /* 「在頁面上走動」開關(ROAM2 才放;WCAG 2.2.2) */
    let roamSaving = false;
    function roamRow(v) {
      const on = v.roam !== false;
      return h('div', { class: 'pet-switch-row' }, h('span', { id: 'pet-roam-l' }, '在頁面上走動'),
        h('button', { class: 'pet-switch', type: 'button', role: 'switch', 'aria-checked': String(on), 'aria-labelledby': 'pet-roam-l', 'data-focus': 'roam',
          'aria-disabled': roamSaving || v.readOnly ? 'true' : null, onclick: (e) => setRoam(!on, e.currentTarget) }));
    }
    async function setRoam(on, b) {
      if (roamSaving || c.cur().readOnly) return;
      roamSaving = true; c.say('');
      if (b) b.setAttribute('aria-disabled', 'true');
      let r;
      try { r = await S.setRoam(on); } catch (e) { r = { ok: false }; }
      roamSaving = false; c.say(saveMsg(r, '設定')); notify();
    }
    /* 吉祥物:預設那隻(鵜鶘)在前,選中的 aria-pressed="true";按目前選中的那顆不做事 */
    function mascotRow(v, idp) {
      const M = c.PM;
      if (!M || M.on !== true || typeof S.setMascot !== 'function' || !v || !v.status) return null;
      const now = v.mascot === 'chick' ? 'chick' : 'pelican';
      return h('div', { class: 'pet-goal pet-mascot' },
        h('span', { class: 'pet-goal-l', id: idp + '-mascot' }, '吉祥物'),
        h('div', { class: 'pet-seg', role: 'group', 'aria-labelledby': idp + '-mascot' }, M.KINDS.map((k) =>
          h('button', { class: 'pet-seg-b', type: 'button', 'data-focus': 'mascot-' + k, 'aria-pressed': String(now === k),
            onclick: (e) => { if (now !== k) setMascot(k, e.currentTarget); } }, M.word(k)))));
    }
    function setMascot(k, b) {
      try { if (typeof holdForAccount === 'function' && holdForAccount(b)) return; } catch (e) { /* 照常試 */ }
      let r;
      try { r = S.setMascot(k); } catch (e) { r = { ok: false, reason: 'error' }; }
      c.say(r && r.ok === true ? '' : '沒有存到\n再試一次'); notify();
    }
    return { goalControl, roamRow, notes, mascotRow };
  }
  window.PET_UI_SET = Object.freeze({ make });
})();
