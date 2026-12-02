/* 比對用的舊版 js/pet-roam2.js 補上 fallHome(2026-12-02:站的、要去的地方被捲出畫面時不直接換到地面,撲著翅膀落下來)。
   tools/test_pet_roam_wide.js(f94cec7 那一版)、tools/test_pet_roam_pelican.js(tools/fixtures/pet_roam2_step3.js)拿舊版逐格比對,
   用來證明「加電腦版到處走」「接鵜鶘」沒有改到原本的行為;fallHome 是兩隻、每種模式都要的新行為,所以舊版補上同一段再比,其他地方照舊要逐格相同。
   做法:從現在的原始碼抄出 fallHome 整段插在舊版的 snapGround 前面,舊版裡「捲出畫面 → snapGround()」的那幾處改叫 fallHome()。
   舊版沒有電腦版到處走(沒有 wide 這個變數)時,拿掉 fallHome 裡的 if (!wide)(那一版只有手機與 App 的規則)。 */
'use strict';
module.exports = function withFallHome(oldSrc, curSrc) {
  const cur = String(curSrc).replace(/\r\n/g, '\n');
  let old = String(oldSrc).replace(/\r\n/g, '\n');
  const m = /    \/\* 站的、要去的地方被捲出畫面[\s\S]*?\n    function fallHome\(\) \{\n[\s\S]*?\n    \}\n/.exec(cur);
  if (!m) throw new Error('現在的 js/pet-roam2.js 找不到 fallHome');
  let fn = m[0];
  if (!/\bwide = /.test(old)) {
    const stay = / if \(wide\) wz\.until = [^;]*;/;
    if (fn.indexOf('if (!wide) ') < 0 || !stay.test(fn)) throw new Error('fallHome 裡找不到 if (!wide)、if (wide) wz.until');
    fn = fn.replace('if (!wide) ', '').replace(stay, '');   // 沒有電腦版到處走:手機與 App 的規則一律套用,電腦版在地面待多久那一句拿掉
  }
  const calls = [
    ['if (feet - BOXH < topLimit() || feet > groundLine()) { snapGround(); return; }', 'if (feet - BOXH < topLimit() || feet > groundLine()) { fallHome(); return; }'],
    ['lostZone(); else snapGround(); return; }', 'lostZone(); else fallHome(); return; }'],
    ['if (lost()) { snapGround(); return; }', 'if (lost()) { fallHome(); return; }'],
    ['if (fz > groundLine()) snapGround(); else lostZone();', 'if (fz > groundLine()) fallHome(); else lostZone();'],
    ['goZone(d); } else snapGround();', 'goZone(d); } else fallHome();'],
  ];
  let n = 0;
  for (const [a, b] of calls) { const parts = old.split(a); if (parts.length > 2) throw new Error('舊版裡這一段不只一處:' + a); if (parts.length === 2) { old = parts.join(b); n++; } }
  if (n < 2) throw new Error('舊版裡找不到要換的地方(只換到 ' + n + ' 處)');
  const at = '    function snapGround() {';
  if (old.split(at).length !== 2) throw new Error('舊版裡找不到 snapGround');
  return old.replace(at, () => fn + at);
};
