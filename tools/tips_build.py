# -*- coding: utf-8 -*-
"""技巧卡 data/tips.js（tools/merge_data.py 合併完題庫後呼叫；課程頁讀 window.TIP_CARDS）。
來源 data/raw/tip_cards.json：{"v": 1, "cards": [...]}，每張卡 id、part、title、body、example、source，四個程度共用。
之後加的卡放 data/tips_extra.json（同一個格式），接在原來源的卡後面；原來源的卡與順序不變。兩份的 id 不能重複。
輸出只放這些欄位，照來源的順序；整份用 Object.freeze 凍結。
產生時的檢查（不合格算硬錯誤，merge_data.py 不輸出任何檔）：
  id 照 tip-P<1–7>-<小寫英文與底線> 的格式、part 跟 id 的 Part 一致、id 不重複；
  title ≤20 字、body ≤240 字（不含示例）；example.en 不能空、example.zh 可省略（照片卡要寫照片情境）且 ≤130 字、
  example.kind 是 sentence、script（聽到的句子）或 photo，而且跟 Part 對得上（P1 photo、P2–P4 script、P5–P7 sentence）；
  source 是 original；不能有多的欄位；示例英文照下面的排法；body 與 example.zh 照下面中文的排法。
  字數用字元算，英文字母、換行與排法的記號也一個字元算一個。
中文的排法（body、example.zh；課程頁照這個分段）：
  一個空行分段；段裡一行一句，句尾不放句號；「- 」開頭的行是列點，連續幾行排成一份清單；**字** 是粗體（成對、中間要有字、不跨行）。
  空行只能放在兩段中間、一次一行，每一行的頭尾不留空白。照片卡的 example.zh 第一行是照片情境。沒分行的舊卡照舊顯示成一段。
示例英文的排法與顯示規則（課程頁照這個標出哪些是聽到的、哪些是題本印的）：
  photo（P1）：en 每一行是一句聽到的描述，(A)、(B) 開頭；zh 第一句寫照片情境（「照片」開頭），後面是說明。
  script（P2）：en 第一行是聽到的問句，下面每一行是聽到的回答，(A)、(B) 開頭；全部都是聽到的句子。
  script（P3、P4）：en 先寫聽到的對話或獨白，再一行「Question: 題目」，下面每一行是 (A)、(B) 開頭的選項；
    從 Question: 那一行起顯示成題本印的題目與選項（題目也會唸出來，選項只印不唸），前面的才標成聽到的句子。
    圖表題在 Question: 那一行的正上方加連續幾行「Graphic: 格 | 格」，課程頁排成題本區的一張小表。
  sentence（P5–P7）：全部是題本印的文字。
單獨檢查：python tools/tips_build.py [來源檔]（預設 data/raw/tip_cards.json），加 --out 資料夾 會寫出 tips.js；有錯 exit 1。
  --extra 檔 換掉接在後面的來源（預設 data/tips_extra.json，檔案不存在就只用原來源）。
"""
import argparse
import json
import os
import re
import sys

FIELDS = ('id', 'part', 'title', 'body', 'example', 'source')
EXAMPLE_FIELDS = ('en', 'zh', 'kind')
KINDS = ('sentence', 'script', 'photo')
KIND_OF_PART = {'P1': 'photo', 'P2': 'script', 'P3': 'script', 'P4': 'script', 'P5': 'sentence', 'P6': 'sentence', 'P7': 'sentence'}
ID_RE = re.compile(r'tip-P([1-7])-[a-z]+(?:_[a-z]+)*')
OPTION_RE = re.compile(r'\([A-D]\) \S')
QUESTION = 'Question: '
GRAPHIC = 'Graphic: '
TITLE_MAX, BODY_MAX, ZH_MAX = 20, 240, 130
EXTRA_NAME = 'tips_extra.json'
HEAD = ('/* 技巧卡：由 tools/merge_data.py 從 data/raw/tip_cards.json（再接 data/tips_extra.json）產生，不要手改。'
        '欄位、示例的排法與顯示規則見 tools/tips_build.py。 */\n'
        'window.TIP_CARDS = (function freeze(x) {\n'
        '  Object.keys(x).forEach(function (k) { if (x[k] && typeof x[k] === \'object\') freeze(x[k]); });\n'
        '  return Object.freeze(x);\n'
        '})({"v": 1, "cards": [\n')
TAIL = '\n]});\n'


def text_errors(value, field, limit, required=True):
    """一個文字欄位的錯誤（沒有錯回空字串）。"""
    if value is None and not required:
        return ''
    if not isinstance(value, str) or not value.strip():
        return f'{field} 要是不空的文字'
    if len(value) > limit:
        return f'{field} {len(value)} 字，上限 {limit} 字'
    return ''


def line_error(line, gap):
    """中文一行的排法錯在哪（沒有錯回空字串）。gap：這一行是段與段之間的那一個空行。"""
    if gap:
        return ''
    if not line.strip():
        return '是多的空行'
    if line != line.strip():
        return '的頭尾有空白'
    if line == '-' or line.startswith('- ') and not line[2:].strip():
        return '的列點沒有字'
    if line.count('**') % 2:
        return '的 ** 不成對'
    if '****' in line:
        return '的 ** 中間沒有字'
    return ''


def prose_errors(value, field, limit, required=True):
    """body、example.zh：先查是不是文字與字數，再查分行、列點、粗體的排法；只回第一個錯。"""
    msg = text_errors(value, field, limit, required)
    if msg or value is None:
        return msg
    lines = [''] + value.split('\n') + ['']   # 頭尾各墊一行，第一行與最後一行的空行就不算段與段之間
    inner = range(1, len(lines) - 1)
    bad = [(i, line_error(lines[i], lines[i] == '' and bool(lines[i - 1].strip()) and bool(lines[i + 1].strip()))) for i in inner]
    return next((f'{field} 第 {i} 行{e}' for i, e in bad if e), '')


def example_errors(ex):
    """example 欄位的錯誤清單。"""
    if not isinstance(ex, dict):
        return ['example 要是 { en, zh, kind }']
    out = [f'example 多了欄位 {k}' for k in ex if k not in EXAMPLE_FIELDS]
    if not isinstance(ex.get('en'), str) or not ex['en'].strip():
        out.append('example.en 不能空')
    if ex.get('kind') not in KINDS:
        out.append(f'example.kind 要是 {"、".join(KINDS)} 其中一個，實際 {ex.get("kind")!r}')
    zh_required = ex.get('kind') == 'photo'
    msg = prose_errors(ex.get('zh'), 'example.zh' + ('（照片卡要寫照片情境）' if zh_required else ''), ZH_MAX, zh_required)
    return out + ([msg] if msg else [])


def photo_errors(lines, zh):
    """P1：每一行是 (A) 開頭的描述；zh 第一句寫照片情境（「照片」開頭）。"""
    out = [] if all(OPTION_RE.match(s) for s in lines) else ['example.en 照片卡每一行要是 (A)、(B) 開頭的描述']
    if isinstance(zh, str) and zh.strip() and not zh.startswith('照片'):
        out.append('example.zh 第一句要寫照片情境（「照片」開頭）')
    return out


def script_errors(part, lines):
    """P2：問句一行加回答；P3、P4：聽到的內容、一行 Question:、選項。選項至少兩個。"""
    is_opt = [bool(OPTION_RE.match(s)) for s in lines]
    if part == 'P2':
        ok = len(lines) >= 3 and not is_opt[0] and all(is_opt[1:])
        return [] if ok else ['example.en 第一行是問句，下面每一行是 (A)、(B) 開頭的回答，至少兩個']
    g = [i for i, s in enumerate(lines) if s.startswith(GRAPHIC)]
    if g:   # 題本印的圖表：連續幾行，緊貼在 Question: 上面，每一行至少兩格
        cells = [[c.strip() for c in lines[i][len(GRAPHIC):].split(' | ')] for i in g]
        below = g[-1] + 1
        ok = (g == list(range(g[0], below)) and below < len(lines) and lines[below].startswith(QUESTION)
              and all(len(row) >= 2 and all(row) for row in cells))
        if not ok:
            return ['example.en 的 Graphic: 要連續幾行放在 Question: 那一行的正上方，每一行用「 | 」分成至少兩格']
        lines = [s for i, s in enumerate(lines) if i not in g]
        is_opt = [bool(OPTION_RE.match(s)) for s in lines]
    q = [i for i, s in enumerate(lines) if s.startswith(QUESTION)]
    ok = (len(q) == 1 and q[0] >= 1 and not any(is_opt[:q[0]])
          and len(lines) - q[0] >= 3 and all(is_opt[q[0] + 1:]))
    return [] if ok else ['example.en 要先寫聽到的內容，再一行 Question: 題目，下面每一行是 (A)、(B) 開頭的選項，至少兩個']


def layout_errors(part, ex):
    """示例的種類要跟 Part 對得上、英文照檔頭的排法；種類不認得或英文是空的，前面已經列錯，這裡不再查。"""
    if not isinstance(ex, dict) or ex.get('kind') not in KINDS or not isinstance(ex.get('en'), str) or not ex['en'].strip():
        return []
    want = KIND_OF_PART[part]
    if ex['kind'] != want:
        return [f'example.kind 在 {part} 要是 {want}，實際 {ex["kind"]!r}']
    lines = ex['en'].split('\n')
    if want == 'photo':
        return photo_errors(lines, ex.get('zh'))
    return script_errors(part, lines) if want == 'script' else []


def card_errors(card, seen):
    """一張卡的錯誤清單；seen 是前面出現過的 id。"""
    if not isinstance(card, dict):
        return ['要是 { id, part, title, body, example, source }']
    out = [f'多了欄位 {k}' for k in card if k not in FIELDS]
    out += [f'少了欄位 {k}' for k in FIELDS if k not in card]
    cid = card.get('id')
    m = ID_RE.fullmatch(cid) if isinstance(cid, str) else None
    if not m:
        out.append(f'id {cid!r} 要照 tip-P<1–7>-<小寫英文與底線> 的格式')
    elif cid in seen:
        out.append(f'id {cid} 重複')
    if m and card.get('part') != 'P' + m.group(1):
        out.append(f'part 要是 P{m.group(1)}（跟 id 一致），實際 {card.get("part")!r}')
    for field, limit, errors_of in (('title', TITLE_MAX, text_errors), ('body', BODY_MAX, prose_errors)):
        msg = errors_of(card.get(field), field, limit) if field in card else ''
        out += [msg] if msg else []
    if 'example' in card:
        out += example_errors(card['example'])
        out += layout_errors('P' + m.group(1), card['example']) if m else []
    if 'source' in card and card['source'] != 'original':
        out.append(f'source 要是 original（示例一律原創），實際 {card["source"]!r}')
    return out


def check(doc, name='tip_cards.json'):
    """整份來源的錯誤清單，每筆寫出哪一張、哪一欄。"""
    # type 要剛好是 int：True、1.0 跟 1 相等，但不是版本號
    if not isinstance(doc, dict) or type(doc.get('v')) is not int or doc['v'] != 1 \
            or not isinstance(doc.get('cards'), list) or not doc['cards']:
        return [f'{name}：格式要是 {{"v": 1, "cards": [至少一張卡]}}']
    errors = [f'{name}：多了欄位 {k}' for k in doc if k not in ('v', 'cards')]
    seen = set()
    for i, card in enumerate(doc['cards']):
        cid = card.get('id') if isinstance(card, dict) else None
        errors += [f'{name} 第 {i + 1} 張 {cid if isinstance(cid, str) else "?"}：{e}' for e in card_errors(card, seen)]
        if isinstance(cid, str):
            seen.add(cid)
    return errors


def load(path):
    """讀來源並檢查，回 (cards, errors)。檔案不存在回 (None, [])，由呼叫的一方決定要不要提醒。"""
    if not os.path.exists(path):
        return None, []
    name = os.path.basename(path)
    try:
        with open(path, encoding='utf-8-sig') as f:
            doc = json.load(f)
    except (OSError, ValueError) as e:
        return None, [f'{name}：讀不懂（{e}）']
    errors = check(doc, name)
    return (None if errors else doc['cards']), errors


def extra_path():
    return os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', EXTRA_NAME)


def with_extra(cards, errors, extra):
    """原來源讀得到、沒有錯時，把接在後面的來源（存在才讀）接上去；id 跟前面的重複算錯誤。回 (cards, errors)。"""
    if errors or cards is None or not extra or not os.path.exists(extra):
        return cards, errors
    more, more_errors = load(extra)
    if more_errors:
        return None, more_errors
    have = {c['id'] for c in cards}
    name = os.path.basename(extra)
    dup = [f'{name} 第 {i + 1} 張 {c["id"]}：id {c["id"]} 重複' for i, c in enumerate(more) if c['id'] in have]
    return (None, dup) if dup else (cards + more, [])


def load_for_merge(src, explicit, out_dir, extra=None):
    """merge_data.py 用，回 (cards, errors, warnings)。接在後面的來源預設是 data/tips_extra.json。
    來源不存在時：MERGE_TIPS 指定的來源（explicit）或輸出資料夾還留著舊的 tips.js 算錯誤（不然舊檔會一直被當成最新的），
    兩者都不是只提醒。"""
    cards, errors = with_extra(*load(src), extra or extra_path())
    if cards is not None or errors:
        return cards, errors, []
    if explicit:
        return None, [f'MERGE_TIPS 指定的來源不存在：{src}'], []
    if os.path.exists(os.path.join(out_dir, 'tips.js')):
        return None, ['tip_cards.json 不見了，輸出資料夾還留著舊的 tips.js：把來源放回 data/raw，或把 tips.js 一起刪掉'], []
    return None, [], ['tip_cards.json 還沒有，不輸出 tips.js']


def pick(card):
    """輸出只放規定的欄位，順序固定。"""
    ex = card['example']
    out_ex = {'en': ex['en']}
    if ex.get('zh') is not None:
        out_ex['zh'] = ex['zh']
    out_ex['kind'] = ex['kind']
    return {'id': card['id'], 'part': card['part'], 'title': card['title'], 'body': card['body'],
            'example': out_ex, 'source': card['source']}


def render(cards):
    return HEAD + ',\n'.join(json.dumps(pick(c), ensure_ascii=False, separators=(',', ':')) for c in cards) + TAIL


def write(out_dir, cards, fname='tips.js'):
    with open(os.path.join(out_dir, fname), 'w', encoding='utf-8', newline='\n') as f:
        f.write(render(cards))
    print(f'  寫出 {fname}')


def main(argv):
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ap = argparse.ArgumentParser(description='檢查技巧卡來源；加 --out 會寫出 tips.js')
    ap.add_argument('src', nargs='?', default=os.path.join(root, 'data', 'raw', 'tip_cards.json'))
    ap.add_argument('--out', help='寫出 tips.js 的資料夾')
    ap.add_argument('--extra', default=extra_path(), help='接在後面的來源（預設 data/tips_extra.json）')
    args = ap.parse_args(argv)
    if not os.path.exists(args.src):
        print(f'找不到 {args.src}')
        return 1
    cards, errors = with_extra(*load(args.src), args.extra)
    out_dir = args.out
    for e in errors:
        print('  [E]', e)
    if errors:
        print(f'技巧卡有 {len(errors)} 個錯誤，不輸出。')
        return 1
    if out_dir:
        write(out_dir, cards)
    print(f'技巧卡 {len(cards)} 張，檢查通過。')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
