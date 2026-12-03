# -*- coding: utf-8 -*-
"""題目索引 data/bank-meta.js(tools/merge_data.py 合併完題庫後呼叫;js/bank.js 讀)。
選題用的公開索引:只有編號與分類欄位,不放題目、選項、詳解、翻譯。七個 Part 依序(1–7),各 Part 照原陣列順序。
欄位:id、part('1'–'7')、difficulty(P1–P5)、category(P2、P5)、type(P4 整組)、types(P6 各小題,照小題順序)、
size(P3、P4、P6、P7 的小題數)、format 與 words(P7;words 是整組文章字數)、canYou(P2 問句是不是 Can you、Could you 開頭)。
字數用空白切詞;結構化文章(blocks)把表格、kv、聊天訊息的文字攤平再算,區塊類型 t、表頭開關 header、訊息時間 time 不算。
題型欄位(課表區塊寫 tagFilter 時 js/pack-core.js 拿來篩):
  qtypes(P3、P4、P7 各小題的題型代碼,照小題順序;用題幹字面規則判,判不出是 null)、
  speakers(P3 對話的人數,數 dialogue[].s 不重複的人)、graphic(P3、P4 有沒有圖表)、ptypes(P7 各篇文章的類型,照順序)。
判題型的規則照順序比,第一條中就停(LIS_RULES、P7_RULES);detail 是其他規則都沒中、又是疑問詞開頭的剩下一類。
"""
import json
import os
import re

SKIP = ('t', 'header', 'time')
CAN_YOU = re.compile(r'^(can|could) you\b', re.I)
_F = re.I | re.A
# P3、P4:None 代表判不出(「Why does … mention …」問說話者的用意,可能是意圖或推論,不猜)
LIS_RULES = [
    ('graphic', re.compile(r'look at the graphic', _F)),
    ('intent', re.compile(r'mean when (s?he|they) says|why does the (man|woman|speaker) say,? ["“]', _F)),
    ('gist', re.compile(r'mainly (discussing|about|announcing|doing)|main purpose|purpose of the|^why is the (man|woman|speaker) calling'
                        r'|^what is being advertised|^what problem are the speakers discussing', _F)),
    ('speaker_place', re.compile(r'^where (does the conversation|do(es)? the (speakers?|man|woman) (most likely )?(work|take place))'
                                 r'|^where most likely are the listeners|^what kind of business|^who (is|are|most likely is) the (speaker|man|woman|listeners)', _F)),
    ('next', re.compile(r'\bdo next\b|most likely do\b|^what will (the )?(man|woman|speakers?|listeners?) (most likely )?do\b', _F)),
    ('request', re.compile(r'\bask(s|ed)? (the )?(man|woman|listeners?|men|women|speakers?|\w+) (to|not to)\b|\bsuggest (that )?(the )?\w+ do\b'
                           r'|^what does the \w+ suggest (the|that)|asked to\b|instructed to|recommend', _F)),
    ('inference', re.compile(r'\bimply|\binfer|suggest(ed)? about|most likely', _F)),
    ('problem', re.compile(r'^what problem|what caused the problem|what problem does', _F)),
    (None, re.compile(r'\bmention\b', _F)),
    ('detail', re.compile(r'^(what|why|when|where|who|which|how|according to)\b', _F)),
]
P7_RULES = [
    ('insertion', re.compile(r'\[1\]|best belong|following sentence', _F)),
    ('intent', re.compile(r'mean when (s?he|they) writes?', _F)),
    ('synonym', re.compile(r'closest in meaning', _F)),
    ('not', re.compile(r'\bNOT\b|NO LONGER', re.A)),
    ('gist', re.compile(r'main(ly)? (purpose|about|discussing)|purpose of the|^why (did|does|was) .* (write|written)|^why was the notice written'
                        r'|^what is being advertised|^for whom|^what kind of business', _F)),
    ('indicated', re.compile(r'\b(is|are) (indicated|stated|true)\b|^what does .* indicate\b', _F)),
    ('inference', re.compile(r'most likely|\bimpl(y|ied)\b|\binfer|\bsuggest(ed|s)?\b', _F)),
    ('detail', re.compile(r'^(what|why|when|where|who|which|how|according to|if|after|by what|in the)\b', _F)),
]


def qtype(q, rules):
    """一個題幹的題型代碼;規則都沒中回 None"""
    for code, rx in rules:
        if rx.search(q):
            return code
    return None


def qtypes(s, rules):
    return [qtype(str(q.get('q') or ''), rules) for q in s['questions']]


def flat_text(v):
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return ' '.join(flat_text(x) for x in v)
    if isinstance(v, dict):
        return ' '.join(flat_text(x) for k, x in v.items() if k not in SKIP)
    return ''


def p7_words(s):
    return sum(len((p.get('content') or flat_text(p.get('blocks') or [])).split()) for p in s['passages'])


def rows(lp1, lp2, lp3, lp4, p5, p6, p7):
    out = []
    for q in lp1:
        out.append({'id': q['id'], 'part': '1', 'difficulty': q['difficulty']})
    for q in lp2:
        out.append({'id': q['id'], 'part': '2', 'difficulty': q['difficulty'], 'category': q['category'],
                    'canYou': bool(CAN_YOU.match(q['question'].strip()))})
    for s in lp3:
        out.append({'id': s['id'], 'part': '3', 'difficulty': s['difficulty'], 'size': len(s['questions']),
                    'qtypes': qtypes(s, LIS_RULES), 'speakers': len({d.get('s') for d in s.get('dialogue') or []}),
                    'graphic': bool(s.get('graphic'))})
    for s in lp4:
        out.append({'id': s['id'], 'part': '4', 'difficulty': s['difficulty'], 'type': s['type'], 'size': len(s['questions']),
                    'qtypes': qtypes(s, LIS_RULES), 'graphic': bool(s.get('graphic'))})
    for q in p5:
        out.append({'id': q['id'], 'part': '5', 'difficulty': q['difficulty'], 'category': q['category']})
    for s in p6:
        out.append({'id': s['id'], 'part': '6', 'types': [q.get('type') for q in s['questions']], 'size': len(s['questions'])})
    for s in p7:
        out.append({'id': s['id'], 'part': '7', 'format': s['format'], 'size': len(s['questions']), 'words': p7_words(s),
                    'qtypes': qtypes(s, P7_RULES), 'ptypes': [p.get('type') for p in s['passages']]})
    return out


def write(out_dir, items, fname='bank-meta.js'):
    with open(os.path.join(out_dir, fname), 'w', encoding='utf-8', newline='\n') as f:
        f.write('window.BANK_META = {"v": 1, "items": [\n')
        f.write(',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in items))
        f.write('\n]};\n')
    print(f'  寫出 {fname}')
