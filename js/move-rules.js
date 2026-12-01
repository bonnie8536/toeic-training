/* 衝衝英文搬家:哪些鍵要搬、怎麼認、收到的搬家包怎麼重新驗證。
   純計算,不讀寫任何儲存;寄出頁、收件頁、測試(tools/test_move_core.js)共用。
   - 鍵名一律用嚴格的正規式拆,不用 startsWith:tr_unsynced_<id> 也是 tr_u 開頭,不能被當成學生資料夾。
   - 模組鍵的合併規則寫在 RULES;程式裡用到的每個 store 鍵都要在這裡有規則(test_move_core.js 會掃 js/*.js,
     新增的鍵沒有規則測試就失敗,不會默默落到「留新網址的」)。
   - 登入憑證(sb- 開頭)、使用權快取、註冊意向、搬家自己的紀錄,一律不搬。 */
(function (root) {
  'use strict';

  /* 模組鍵 → 合併規則(規則的意思在 js/move-merge.js)。
     sync_del:自訂題庫的刪除標記(js/sync-merge.js,只有雲端帳號的資料夾會寫)。tombs = 兩份標記聯集(SYNC_MERGE.tombs),
     不能是 single(整份換掉):少了別台的標記,刪掉的題庫和字會回來;沒有規則時搬家包整包被 validate 拒絕。
     mock_wrong:模擬考答錯的題(js/wrongbook.js,2026-11-18),每題 { c, ok, t },跟錯題本一樣用 pool(同一題留 t 新的)。
     mock_seen:模擬考作答過的題(js/mock.js),{ 題目 key: 交卷時間(毫秒) },pool(同一題取數字大的)。
     q_reports:回報題目(js/report.js),每題 { c, n, t, f },同一題兩邊都有就留 t 新的。
     mascot:寵物的吉祥物({ k, at },js/pet-store.js setMascot),一個偏好,跟提示次數(tr_pet_hint)一樣用 fillMissing:
     新網址沒有才放進去,有就留新網址的、不問。不用 single:at 是按的時間,兩邊都選小雞字串也不同,single 會列成要選的、自動搬家也停下來。
     雲端帳號的搬家暫存區(js/cloud.js takePending)不走 fillMissing:單一值一律比時間(pickSingle),比較新的那一隻贏,沒選上的放進 tr_move_backup_
     (舊網址離線時才選的小雞比雲端那一列新,搬過來要留著)。平常的同步是一般鍵,上傳不比新舊,後傳上去的贏(js/pet-store.js setMascot 的說明)。
     onboard、self_score、levels:起始程度設定、自填成績、起始程度(js/onboard-data.js),都是整份換掉(single)。
     雲端帳號的搬家暫存區不走這裡的 single:這三個鍵在 js/cloud.js 的合併表上,takeSynced 用 SYNC_MERGE.levels、onboard、selfScore
     (留自己時間欄位較新的那份,levels.history 聯集;tools/test_move_cloud.js)。
     課程(js/pack-core.js、js/lesson-rules.js):plan(課表設定)、pts(考點狀態)、rvq(回顧佇列)、tests_v1(測驗結果)、
     les_t<期>_<堂>(一堂一鍵,由 PACK_CORE.lessonKey 產生)。搬家時整份換(single,兩邊不同時問人);
     雲端帳號的搬家暫存區不走這裡的 single:pts、rvq、tests_v1、les_t 在 js/cloud.js 的合併表上,takeSynced 用 SYNC_MERGE.pts、rvq、tests、lesson
     (作答、批次、佇列聯集;tools/test_move_cloud.js)。訪客與本機學生的搬家要不要改用合併另外決定(現在維持 single)。
     預估分數(js/estimate-store.js):fa_v1(第一次作答)、placement_v1(程度檢測紀錄)、est_v1(預估快照)。規則名就是合併函式名
     (SYNC_MERGE.firstAttempts、placementRuns、estSnap,js/sync-merge-estimate.js):fa_v1 同一題留「較早」的那次作答,
     跟 pool 的「留較新」相反,不能用 pool;est_v1 是 at 新的整份贏。訪客、本機學生與雲端帳號的暫存區都用同一組合併函式。 */
  const EXACT = Object.freeze({
    hist: 'hist', mock_history: 'mock', mock_wrong: 'pool', mock_seen: 'pool', q_reports: 'pool', pet: 'pet', daily_done: 'daily', vgame_banks: 'banks', sync_del: 'tombs',
    vgame_best: 'best', vgame_toast_best: 'best', vgame_pairs_best: 'pairsBest', vgame_clear: 'clear',
    vgame_done: 'idmap', vgame_miss: 'pool', phrase_drill: 'pool', verb_quiz: 'pool',
    grammar_done: 'idmap', phonics_done: 'idmap', dlg_heard: 'idmap',
    writing_read: 'idmap', writing_s: 'idmap', writing_b: 'texts', writing_e: 'texts', writing_y: 'texts',
    ear_s: 'idmap', ear_d: 'idmap', ear_mp: 'idmap', ear_n: 'idmap',
    diag: 'single', ph_slow: 'single', vgame_src: 'single', mascot: 'fillMissing',
    onboard: 'single', self_score: 'single', levels: 'single',
    plan: 'single', pts: 'single', rvq: 'single', tests_v1: 'single',
    fa_v1: 'firstAttempts', placement_v1: 'placementRuns', est_v1: 'estSnap',
  });
  const ID = '[A-Za-z0-9_.-]{1,80}';
  const FAMILIES = Object.freeze([
    [new RegExp('^drill_p\\d{1,2}$'), 'pool'],
    [new RegExp('^listen_p\\d{1,2}$'), 'pool'],
    [new RegExp('^read_q_' + ID + '$'), 'answers'],
    [new RegExp('^read_tq_' + ID + '$'), 'single'],
    [new RegExp('^vocab_' + ID + '$'), 'fills'],
    [/^les_t\d{1,2}_\d{2}$/, 'single'],
  ]);
  /* 不在學生資料夾底下的全站鍵 */
  const GLOBAL = Object.freeze({ tr_profiles: 'profiles', tr_current_profile: 'currentProfile', tr_pet_hint: 'fillMissing' });
  /* 不搬的 tr_ 鍵:暫時的、各網域自己的、跟登入有關的。tr_cloud_unhydrated_:js/cloud.js 的「這台帳號資料夾還沒灌過」標記;
     tr_cloud_seen_:「這台灌過這個帳號」記號(都是各網域自己的);
     tr_onboard_guest:start.html 沒登入時暫存的回答(js/onboard-data.js,7 天),只在這台、登入後搬進帳號;
     tr_sfx_off:作答音效關掉了(js/sfx.js),只是這台裝置的偏好,不是學生資料 */
  const EXCLUDE = [/^tr_access_/, /^tr_trial_note_closed$/, /^tr_signup_intent(_used)?$/, /^tr_pending_join$/, /^tr_move_/,
    /^tr_unsynced_/, /^tr_localonly_/, /^tr_cloud_hydrated_/, /^tr_cloud_unhydrated_/, /^tr_cloud_seen_/, /^tr_auth_expired$/, /^tr_pw_recovery$/, /^tr_pay_last$/,
    /^tr_onboard_guest$/, /^tr_sfx_off$/];
  const FOLDER = /^tr_u(p[0-9a-z]{4,20}|c[0-9a-f]{32})_([A-Za-z0-9_.-]{1,100})$/;
  const GUEST = /^tr_([A-Za-z0-9_.-]{1,100})$/;
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  const PID = /^p[0-9a-z]{4,20}$/;
  /* 一個鍵不另外設比整包小的上限:瀏覽器的 localStorage 整個網域大約 500 萬字,一個很大的自訂題庫也要搬得過去。
     記憶體由整包的大小擋住;鍵數、帳號數只是防呆,放寬到共用電腦(很多學生檔案、每篇文章 3 個鍵)也搬得了。
     寄出端(js/move-pack.js collect)照同一套上限先檢查,超過就列在 tooBig、不給送出,不會送到新網址才被拒。 */
  const LIMITS = Object.freeze({ key: 8 * 1024 * 1024, total: 8 * 1024 * 1024, keys: 50000, accounts: 200, perAccount: 5000 });
  const NAME_MAX = 100;
  const DEVICE = /^[0-9a-f]{16,64}$/;
  const LOCAL_ONLY = /^tr_localonly_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
  /* 「只在本機」標記(tr_localonly_)只有 pet-store 會寫,所以只有 pet。js/cloud.js 的 MERGED 表後來加了題庫、刪除標記、模擬考紀錄,
     那幾個一律經過 store.set 記帳本(帳本上的照樣搬),不會只有標記 */
  const LOCAL_ONLY_SUBS = Object.freeze(['pet']);
  const TOMBS = 'sync_del';

  function ruleOf(sub) {
    if (typeof sub !== 'string') return null;
    if (Object.prototype.hasOwnProperty.call(EXACT, sub)) return EXACT[sub];
    for (let i = 0; i < FAMILIES.length; i++) if (FAMILIES[i][0].test(sub)) return FAMILIES[i][1];
    return null;
  }

  /* 一個 localStorage 鍵是什麼。profileIds:tr_profiles 名單裡的本機學生編號(Set)。
     回 { kind, rule, pid, sub }:kind 是 guest(訪客資料)、profile(本機學生)、global(全站鍵)、cloud(雲端帳號的資料夾,預設不搬)、
     skip(不是本站的、或刻意不搬)、unknown(認不得,列在摘要上給人看) */
  function classify(key, profileIds) {
    if (typeof key !== 'string' || key.indexOf('tr_') !== 0) return { kind: 'skip' };
    if (Object.prototype.hasOwnProperty.call(GLOBAL, key)) return { kind: 'global', rule: GLOBAL[key], sub: key };
    for (let i = 0; i < EXCLUDE.length; i++) if (EXCLUDE[i].test(key)) return { kind: 'skip' };
    const f = FOLDER.exec(key);
    if (f) {
      const pid = f[1], sub = f[2], rule = ruleOf(sub);
      if (pid.charAt(0) === 'c') return rule ? { kind: 'cloud', rule, pid, sub } : { kind: 'unknown' };
      if (!rule || !profileIds || !profileIds.has(pid)) return { kind: 'unknown' };
      return { kind: 'profile', rule, pid, sub };
    }
    const g = GUEST.exec(key);
    if (g && g[1].charAt(0) !== 'u') {
      const rule = ruleOf(g[1]);
      if (rule) return { kind: 'guest', rule, sub: g[1] };
    }
    return { kind: 'unknown' };
  }

  /* tr_profiles 的原字串 → 編號的 Set(壞掉的、格式不對的一律不算) */
  function profileIdsOf(raw) {
    const out = new Set();
    let list = null;
    try { list = JSON.parse(raw); } catch (e) { list = null; }
    if (!Array.isArray(list)) return out;
    list.forEach((p) => { if (p && typeof p === 'object' && typeof p.id === 'string' && PID.test(p.id)) out.add(p.id); });
    return out;
  }

  /* 學生名單:收件端只收編號是本機學生格式、不重複的人;名字不是字串(或是空的)改成「未命名」,
     只留 id、name、created 三個欄位(js/profile.js 建的就是這三個)。回整理過的陣列,名單不是陣列回 null */
  function cleanProfiles(raw) {
    let list;
    try { list = JSON.parse(raw); } catch (e) { return null; }
    if (!Array.isArray(list)) return null;
    const seen = new Set(), out = [];
    list.forEach((p) => {
      if (!p || typeof p !== 'object' || Array.isArray(p) || typeof p.id !== 'string' || !PID.test(p.id) || seen.has(p.id)) return;
      seen.add(p.id);
      const name = typeof p.name === 'string' && p.name.trim() ? p.name.slice(0, NAME_MAX) : '未命名';
      const o = { id: p.id, name };
      if (typeof p.created === 'string' && p.created.length <= 40) o.created = p.created;
      out.push(o);
    });
    return out;
  }

  function parses(raw) {
    if (typeof raw !== 'string') return false;
    try { JSON.parse(raw); return true; } catch (e) { return false; }
  }

  /* 收件端重新驗證一包(不管從視窗、檔案還是貼上來)。任何一項不對就整包拒絕,不挑著收。
     回 { ok: true, keys: [[鍵, 原字串]], accounts: Map(帳號 id → [[鍵, 原字串, 時間]]), profileIds, device(寄出那台的裝置編號,沒有是 '') }
     或 { ok: false, why } */
  function validate(pack, now) {
    const bad = (why) => ({ ok: false, why });
    if (!pack || typeof pack !== 'object' || Array.isArray(pack)) return bad('格式不對');
    if (pack.app !== 'rushup-move' || pack.v !== 1) return bad('這不是衝衝英文的搬家資料');
    if (!Array.isArray(pack.keys)) return bad('格式不對');
    if (pack.device !== undefined && (typeof pack.device !== 'string' || !DEVICE.test(pack.device))) return bad('格式不對');
    if (pack.keys.length > LIMITS.keys) return bad('鍵太多');
    let total = 0;
    const seen = new Set();
    const prof = pack.keys.filter((e) => Array.isArray(e) && e[0] === 'tr_profiles')[0];
    let cleaned = null;
    if (prof && typeof prof[1] === 'string') {
      cleaned = cleanProfiles(prof[1]);
      if (!cleaned) return bad('學生名單格式不對');
    }
    const profileIds = new Set(cleaned ? cleaned.map((p) => p.id) : []);
    const keys = [];
    for (let i = 0; i < pack.keys.length; i++) {
      const e = pack.keys[i];
      if (!Array.isArray(e) || e.length !== 2 || typeof e[0] !== 'string' || typeof e[1] !== 'string') return bad('有一項格式不對');
      const [k, raw] = e;
      if (seen.has(k)) return bad('同一個鍵出現兩次');
      seen.add(k);
      const c = classify(k, profileIds);
      if (c.kind !== 'guest' && c.kind !== 'profile' && c.kind !== 'global') return bad('有不能搬的鍵');
      if (raw.length > LIMITS.key) return bad('有一項太大');
      if (!parses(raw)) return bad('有一項讀不懂');
      total += k.length + raw.length;
      keys.push([k, k === 'tr_profiles' ? JSON.stringify(cleaned) : raw]);
    }
    const accounts = new Map();
    const acc = pack.accounts === undefined ? {} : pack.accounts;
    if (!acc || typeof acc !== 'object' || Array.isArray(acc)) return bad('格式不對');
    const ids = Object.keys(acc);
    if (ids.length > LIMITS.accounts) return bad('帳號太多');
    for (let i = 0; i < ids.length; i++) {
      const uid = ids[i];
      if (!UUID.test(uid)) return bad('帳號編號不對');
      const list = acc[uid];
      if (!Array.isArray(list) || list.length > LIMITS.perAccount) return bad('格式不對');
      const out = [];
      const subs = new Set();
      for (let j = 0; j < list.length; j++) {
        const e = list[j];
        if (!Array.isArray(e) || e.length !== 3 || typeof e[1] !== 'string') return bad('有一項格式不對');
        const [sub, raw, t] = e;
        if (!ruleOf(sub) || subs.has(sub)) return bad('有不能搬的鍵');
        subs.add(sub);
        if (raw.length > LIMITS.key || !parses(raw)) return bad('有一項讀不懂');
        if (typeof t !== 'number' || !isFinite(t) || Math.floor(t) !== t) return bad('時間不對');
        total += sub.length + raw.length;
        out.push([sub, raw, Math.max(0, Math.min(t, now))]);
      }
      if (out.length) accounts.set(uid, out);
    }
    /* 帳號的刪除標記(js/move-pack.js 放在 del,舊收件頁不看):{ 帳號 id: [原字串, 時間] },放回那個帳號,跟 accounts 裡的一樣驗證 */
    const del = pack.del === undefined ? {} : pack.del;
    if (!del || typeof del !== 'object' || Array.isArray(del)) return bad('格式不對');
    const dids = Object.keys(del);
    if (dids.filter((uid) => ids.indexOf(uid) < 0).length + ids.length > LIMITS.accounts) return bad('帳號太多');
    for (let i = 0; i < dids.length; i++) {
      const uid = dids[i], e = del[uid];
      if (!UUID.test(uid)) return bad('帳號編號不對');
      if (!Array.isArray(e) || e.length !== 2 || typeof e[0] !== 'string') return bad('有一項格式不對');
      const [raw, t] = e;
      const out = accounts.get(uid) || [];
      if (out.some((x) => x[0] === TOMBS)) return bad('同一個鍵出現兩次');
      if (out.length + 1 > LIMITS.perAccount) return bad('格式不對');
      if (raw.length > LIMITS.key || !parses(raw)) return bad('有一項讀不懂');
      if (typeof t !== 'number' || !isFinite(t) || Math.floor(t) !== t) return bad('時間不對');
      total += TOMBS.length + raw.length;
      accounts.set(uid, out.concat([[TOMBS, raw, Math.max(0, Math.min(t, now))]]));
    }
    if (total > LIMITS.total) return bad('整包太大');
    return { ok: true, keys, accounts, profileIds, device: typeof pack.device === 'string' ? pack.device : '' };
  }

  /* 這個值算不算「有東西」:頁面自己建的空小雞、空陣列、關著的開關都不算;吉祥物是偏好,不算(新網址只有它時不問要不要切換學生檔案) */
  const isPlain = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  function meaningful(sub, v) {
    if (sub === 'mascot') return false;
    if (sub === 'pet') return isPlain(v) && ((isPlain(v.days) && Object.keys(v.days).length > 0) || !!v.name || (Array.isArray(v.met) && v.met.length > 0));
    if (Array.isArray(v)) return v.length > 0;
    if (isPlain(v)) return Object.keys(v).length > 0;
    return v !== null && v !== false && v !== '' && v !== 0;
  }
  /* 雲端帳號只在本機標記的鍵(tr_localonly_<帳號> 裡的 pet):資料夾裡有、讀得懂、有東西,才算還沒上傳的進度。
     登入失效改回訪客時(js/cloud.js leaveStaleAccount)標記與資料夾都留著、沒有帳本,也要搬。 */
  function localOnlySubs(ls, uid) {
    let marks = null;
    try { marks = JSON.parse(ls.getItem('tr_localonly_' + uid)); } catch (e) { marks = null; }
    if (!isPlain(marks)) return [];
    const pid = 'c' + uid.replace(/-/g, '');
    return LOCAL_ONLY_SUBS.filter((sub) => {
      if (typeof marks[sub] !== 'number') return false;
      try { return meaningful(sub, JSON.parse(ls.getItem('tr_u' + pid + '_' + sub))); } catch (e) { return false; }
    });
  }
  /* 這台的舊網址有沒有要搬的(訪客資料、本機學生、還沒上傳的雲端帳號項目)。只讀,給每一頁的 js/move-out.js 用 */
  function hasData(ls) {
    const ids = profileIdsOf(ls.getItem('tr_profiles'));
    if (ids.size) return true;
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (typeof k !== 'string') continue;
      if (/^tr_unsynced_/.test(k)) { try { const o = JSON.parse(ls.getItem(k)); if (isPlain(o) && Object.keys(o).length) return true; } catch (e) { /* 壞掉的帳本不算 */ } continue; }
      const lo = LOCAL_ONLY.exec(k);
      if (lo) { if (localOnlySubs(ls, lo[1]).length) return true; continue; }
      const c = classify(k, ids);
      if (c.kind !== 'guest' && c.kind !== 'profile') continue;
      try { if (meaningful(c.sub, JSON.parse(ls.getItem(k)))) return true; } catch (e) { /* 讀不懂的不算 */ }
    }
    return false;
  }

  /* 這台要搬的資料的指紋:寄出頁準備搬家時算一次存進 tr_move_done,之後舊網址每一頁再算一次,
     不一樣就是搬完之後又有新的進度(在舊網址練習、新網址連不上時、退回期間),要再搬一次,不能直接帶走。
     算進去的:訪客資料、本機學生的資料、學生名單、帳本(tr_unsynced_,還沒上傳的帳號進度)、只在本機的標記(tr_localonly_)。
     不算的:目前選哪個學生、提示次數、吉祥物(mascot,偏好:搬完在舊網址換一隻不算新的進度)、登入資料、搬家自己的紀錄、
     雲端帳號資料夾(從雲端來的,登入在新網址就回來)。
     依鍵名排好,每一項的鍵與原字串都算(FNV-1a 32 位元,加上項數與總長度),同長度的改動也看得出來。只讀。 */
  function fingerprint(ls) {
    const ids = profileIdsOf(ls.getItem('tr_profiles'));
    const keys = [];
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (typeof k !== 'string') continue;
      if (/^tr_unsynced_/.test(k) || LOCAL_ONLY.test(k) || k === 'tr_profiles') { keys.push(k); continue; }
      const c = classify(k, ids);
      if ((c.kind === 'guest' || c.kind === 'profile') && c.sub !== 'mascot') keys.push(k);
    }
    keys.sort();
    let h = 0x811c9dc5, len = 0;
    const eat = (s) => {
      for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
      len += s.length;
    };
    keys.forEach((k) => { const v = ls.getItem(k); eat(k); eat('\u0000'); eat(v === null ? '' : String(v)); eat('\u0001'); });
    return 'f1:' + keys.length + ':' + len + ':' + h.toString(16);
  }

  root.MOVE_RULES = Object.freeze({ EXACT, FAMILIES, GLOBAL, LIMITS, UUID, PID, DEVICE, LOCAL_ONLY, ruleOf, classify, profileIdsOf, cleanProfiles, validate, meaningful, localOnlySubs, hasData, fingerprint });
})(typeof globalThis !== 'undefined' ? globalThis : this);
