#!/usr/bin/env python3
"""archive-bm-tools 원격 MCP 서버의 데이터셋(mcp/data/)을 저장소의 실제 자산에서 만든다.

입력(모두 저장소에 커밋된 실제 파일 — 새로 지어내는 값 없음)
  plugins/records-skills/skills/retention-review/assets/law/statutory_catalog.csv   법정 보존기간 전수 목록
  plugins/records-skills/skills/retention-review/assets/law/statutory_items.csv     위임 추적(항·호별 기간)
  plugins/records-skills/skills/retention-review/assets/law/statutory_history.csv   법정 기간 연혁(판본별)
  plugins/records-skills/skills/retention-review/assets/law/statutory_minimum.csv   51종 법정 최소 기준(기준표 대조용)
  plugins/records-skills/skills/records-qa-gate/references/*.md                     해외표준·KS·NAK·표준 메뉴 대응표
  plugins/records-skills/skills/*/SKILL.md                                          44종 스킬 안내
  docs/skills.md                                                                    스킬별 사용법
  examples/시나리오/*                                                               시나리오 8종

출력
  mcp/data/retention.json.gz   법정 보존기간·위임 추적·연혁·51종 기준(압축)
  mcp/data/guide.json          표준 대응표·스킬 44종·시나리오 8종

같은 저장소 상태면 같은 바이트가 나온다(정렬 고정 · 시각 값 없음 · gzip mtime 0).
  python3 mcp/scripts/build_dataset.py [--repo <저장소 루트>]
"""
import argparse
import csv
import gzip
import hashlib
import json
import os
import re

ASSET = 'plugins/records-skills/skills/retention-review/assets/law'
SKILLS = 'plugins/records-skills/skills'
REFS = 'plugins/records-skills/skills/records-qa-gate/references'
EXAMPLES = 'examples/시나리오'
REPO_URL = 'https://github.com/changgi/archive-bm-tools'


def read_csv(path):
    with open(path, encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))


DEF_BLANK = ('', None)


def s(v):
    return (v or '').strip()


def catalog(repo):
    rows = read_csv(os.path.join(repo, ASSET, 'statutory_catalog.csv'))
    out = []
    for n, r in enumerate(rows, 1):
        out.append({
            'i': n,
            'src': s(r.get('출처')),
            'law': s(r.get('법령')),
            'kind': s(r.get('종류')),
            'eff': s(r.get('시행')),
            'org': s(r.get('기관')),
            'art': s(r.get('조문')),
            'who': s(r.get('의무자')),
            'what': s(r.get('기록(문구)')),
            'per': s(r.get('보존기간')),
            'nat': s(r.get('성격')),
            'bas': s(r.get('기산(문구)')),
            'txt': s(r.get('문장')),
            'url': s(r.get('원문')),
            'vd': s(r.get('판정')),
        })
    return out


def items(repo):
    rows = read_csv(os.path.join(repo, ASSET, 'statutory_items.csv'))
    out = []
    for n, r in enumerate(rows, 1):
        out.append({
            'i': n,
            'src': s(r.get('출처')),
            'org': s(r.get('기관')),
            'law': s(r.get('법령')),
            'art': s(r.get('조문')),
            'hang': s(r.get('항')),
            'ho': s(r.get('호')),
            'what': s(r.get('기록(항목)')),
            'ref': s(r.get('참조 조문')),
            'per': s(r.get('보존기간')),
            'who': s(r.get('의무자')),
            'cond': s(r.get('조건')),
            'path': s(r.get('근거 경로')),
            'deleg': s(r.get('위임')),
            'state': s(r.get('상태')),
            'vd': s(r.get('판정')),
            'by': s(r.get('별표')),
            'txt': s(r.get('문장')),
        })
    return out


def history(repo):
    rows = read_csv(os.path.join(repo, ASSET, 'statutory_history.csv'))
    out = []
    for n, r in enumerate(rows, 1):
        out.append({
            'i': n,
            'what': s(r.get('기록 종류')),
            'law': s(r.get('법령')),
            'from': s(r.get('판본 시행일')),
            'to': s(r.get('다음 판본 시행일')),
            'art': s(r.get('조문')),
            'per': s(r.get('보존기간')),
            'cond': s(r.get('조건')),
            'nat': s(r.get('성격')),
            'prom': s(r.get('공포')),
            'note': s(r.get('비고')),
            'path': s(r.get('근거 경로')),
            'txt': s(r.get('문장')),
        })
    return out


def minimum(repo):
    rows = read_csv(os.path.join(repo, ASSET, 'statutory_minimum.csv'))
    out = []
    for n, r in enumerate(rows, 1):
        out.append({
            'i': n,
            'law': s(r.get('법령')),
            'art': s(r.get('조항')),
            'eff': s(r.get('시행')),
            'what': s(r.get('기록 종류')),
            'per': s(r.get('최소 보존기간')),
            'nat': s(r.get('성격')),
            'bas': s(r.get('기산')),
            'who': s(r.get('적용 대상')),
            'word': s(r.get('낱말')),
            'skip': s(r.get('제외 낱말')),
            'note': s(r.get('비고')),
        })
    return out


def md_tables(path):
    """마크다운 파일의 모든 표를 머리글·행으로 돌려준다."""
    with open(path, encoding='utf-8') as f:
        lines = f.read().splitlines()
    tables, cur = [], []
    for line in lines:
        if line.strip().startswith('|'):
            cells = [c.strip() for c in line.strip().strip('|').split('|')]
            if all(re.fullmatch(r':?-{2,}:?', c) for c in cells if c):
                continue
            if cur and len(cells) != len(cur[0]):
                tables.append(cur)
                cur = []
            cur.append(cells)
        elif cur:
            tables.append(cur)
            cur = []
    if cur:
        tables.append(cur)
    return tables


def table_to_dicts(cells_rows):
    if not cells_rows:
        return []
    head = cells_rows[0]
    return [dict(zip(head, r)) for r in cells_rows[1:]]


def guide_tables(repo):
    fpath = os.path.join(repo, REFS, 'foreign-standards-2026-11-21.md')
    foreign = []
    if os.path.exists(fpath):
        # 표가 여러 토막으로 나뉘어 있다(같은 머리글) — 모두 모은다
        body = []
        for tb in md_tables(fpath):
            if tb and tb[0][:4] == ['seq', '국가', '분야', '제목']:
                body.extend(tb)
        for r in table_to_dicts(body):
            if r.get('seq') == 'seq':
                continue  # 두 번째 토막의 머리글
            foreign.append({
                'seq': r.get('seq', ''),
                'country': r.get('국가', ''),
                'field': r.get('분야', ''),
                'title': r.get('제목', ''),
                'src': r.get('원문', ''),
                'vd': r.get('대조', ''),
                'memo': r.get('반영 위치·메모', ''),
            })
    kpath = os.path.join(repo, REFS, 'ks-standards-2026-11-21.md')
    ks = []
    if os.path.exists(kpath):
        for tb in md_tables(kpath):
            if tb and tb[0] and tb[0][0].startswith('KS'):
                for r in table_to_dicts(tb):
                    ks.append({'ks': r.get('KS', ''), 'iso': r.get('대응 ISO(현재 판)', ''),
                               'scope': r.get('공개 자료로 확인한 범위·구성', ''), 'use': r.get('이 킷에서 쓰는 곳', ''),
                               'caution': r.get('주의', '')})
                break
    npath = os.path.join(repo, REFS, 'nak-standards-2026-11-20.md')
    nak = []
    if os.path.exists(npath):
        for tb in md_tables(npath):
            if tb and tb[0] and tb[0][0] == '표준':
                for r in table_to_dicts(tb):
                    nak.append({'std': r.get('표준', ''), 'pages': r.get('쪽', ''),
                                'skills': r.get('반영한 스킬', ''), 'gist': r.get('가져온 기준', '')})
                break
    mpath = os.path.join(repo, REFS, 'standards-menu-2026-11-21.md')
    menu_tabs, menu_docs = [], []
    if os.path.exists(mpath):
        for tb in md_tables(mpath):
            if not tb or tb[0][0] != '탭':
                continue
            if '건수' in tb[0]:
                for r in table_to_dicts(tb):
                    menu_tabs.append({'tab': r.get('탭', ''), 'n': r.get('건수', ''), 'note': r.get('비고', '')})
            elif '제목' in tb[0]:
                for r in table_to_dicts(tb):
                    menu_docs.append({'tab': r.get('탭', ''), 'year': r.get('현행', ''),
                                      'title': r.get('제목', ''), 'use': r.get('킷 반영', '')})
    return {'foreign': foreign, 'ks': ks, 'nak': nak, 'menu_tabs': menu_tabs, 'menu_docs': menu_docs}


def skills(repo):
    doc = os.path.join(repo, 'docs', 'skills.md')
    titles = {}
    if os.path.exists(doc):
        with open(doc, encoding='utf-8') as f:
            for line in f:
                m = re.match(r'^## (\d+)\. ([a-z0-9-]+) — (.+)$', line.strip())
                if m:
                    titles[m.group(2)] = {'n': int(m.group(1)), 'title': m.group(3).strip()}
    out = []
    base = os.path.join(repo, SKILLS)
    for name in sorted(os.listdir(base)):
        p = os.path.join(base, name, 'SKILL.md')
        if not os.path.isdir(os.path.join(base, name)) or not os.path.exists(p):
            continue
        with open(p, encoding='utf-8') as f:
            head = f.read(6000)
        desc = ''
        m = re.search(r'^description:\s*(.+?)(?:\n[a-z-]+:|\n---)', head, re.S | re.M)
        if m:
            desc = ' '.join(m.group(1).split())
        sc = os.path.join(base, name, 'scripts')
        scripts = sorted(x for x in os.listdir(sc) if x.endswith('.py')) if os.path.isdir(sc) else []
        t = titles.get(name, {})
        out.append({
            'n': t.get('n') or 0,
            'name': name,
            'title': t.get('title') or '',
            'desc': desc,
            'scripts': scripts,
            'doc': f'{REPO_URL}/blob/main/plugins/records-skills/skills/{name}/SKILL.md',
        })
    out.sort(key=lambda x: (x['n'] or 99, x['name']))
    return out


def scenarios(repo):
    base = os.path.join(repo, EXAMPLES)
    out = []
    if not os.path.isdir(base):
        return out
    # 시나리오/README.md 의 표(상황·쓰는 스킬·근거·Claude에게 이렇게)를 먼저 읽는다
    meta = {}
    readme = os.path.join(base, 'README.md')
    if os.path.exists(readme):
        for tb in md_tables(readme):
            if not tb or tb[0][:2] != ['#', '상황']:
                continue
            for r in table_to_dicts(tb):
                m = re.match(r'\[(.+?)\]\((.+?)\)', r.get('상황', ''))
                if m:
                    meta[m.group(2)] = {'title': m.group(1), 'skill': r.get('쓰는 스킬·스크립트', ''),
                                        'basis': r.get('근거', ''), 'ask': r.get('Claude에게 이렇게', '').strip('`')}
            break
    for name in sorted(os.listdir(base)):
        d = os.path.join(base, name)
        if not os.path.isdir(d):
            continue
        mt = meta.get(name, {})
        title = mt.get('title') or name
        ins, outs = [], []
        for sub, bucket in (('입력', ins), ('결과', outs)):
            sd = os.path.join(d, sub)
            if not os.path.isdir(sd):
                continue
            for root, _dirs, files in os.walk(sd):
                for fn in sorted(files):
                    rel = os.path.relpath(os.path.join(root, fn), d)
                    if len(rel.split(os.sep)) <= 2:
                        bucket.append(rel)
        m = re.match(r'^(\d+)_(.+)$', name)
        out.append({
            'n': int(m.group(1)) if m else 0,
            'slug': name,
            'title': title,
            'skill': mt.get('skill', ''),
            'basis': mt.get('basis', ''),
            'ask': mt.get('ask', ''),
            'inputs': ins[:8],
            'outputs': outs[:8],
            'doc': f'{REPO_URL}/tree/main/examples/시나리오/{name}',
        })
    out.sort(key=lambda x: x['n'])
    return out


def sha(b):
    return hashlib.sha256(b).hexdigest()


def counts_of(ret, guide):
    def c(rows, key):
        d = {}
        for r in rows:
            d[r[key]] = d.get(r[key], 0) + 1
        return dict(sorted(d.items(), key=lambda kv: (-kv[1], kv[0])))
    return {
        'catalog': len(ret['catalog']),
        'catalog_laws': len({r['law'] for r in ret['catalog']}),
        'catalog_sources': c(ret['catalog'], 'src'),
        'catalog_natures': c(ret['catalog'], 'nat'),
        'catalog_verdicts': c(ret['catalog'], 'vd'),
        'catalog_periods': c(ret['catalog'], 'per'),
        'items': len(ret['items']),
        'items_laws': len({r['law'] for r in ret['items']}),
        'items_states': c(ret['items'], 'state'),
        'history': len(ret['history']),
        'history_laws': len({r['law'] for r in ret['history']}),
        'history_kinds': len({r['what'] for r in ret['history']}),
        'minimum': len(ret['minimum']),
        'minimum_laws': len({r['law'] for r in ret['minimum']}),
        'skills': len(guide['skills']),
        'scenarios': len(guide['scenarios']),
        'foreign': len(guide['standards']['foreign']),
        'ks': len(guide['standards']['ks']),
        'nak': len(guide['standards']['nak']),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', default=os.getcwd())
    a = ap.parse_args()
    repo = a.repo
    out_dir = os.path.join(repo, 'mcp', 'data')
    os.makedirs(out_dir, exist_ok=True)

    ret = {'catalog': catalog(repo), 'items': items(repo), 'history': history(repo), 'minimum': minimum(repo)}
    guide = {'skills': skills(repo), 'scenarios': scenarios(repo), 'standards': guide_tables(repo)}
    cnt = counts_of(ret, guide)

    ret_payload = json.dumps({'counts': cnt, 'catalog': ret['catalog'], 'items': ret['items'],
                              'history': ret['history'], 'minimum': ret['minimum']},
                             ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()
    guide['counts'] = cnt
    guide_payload = json.dumps(guide, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()

    with open(os.path.join(out_dir, 'retention.json.gz'), 'wb') as f:
        # mtime=0 으로 고정 — 같은 입력이면 같은 바이트
        with gzip.GzipFile(fileobj=f, mode='wb', mtime=0, compresslevel=9) as gz:
            gz.write(ret_payload)
    with open(os.path.join(out_dir, 'guide.json'), 'wb') as f:
        f.write(guide_payload)

    print(f"retention: 법정 목록 {cnt['catalog']}행 · 법령 {cnt['catalog_laws']} · 위임 추적 {cnt['items']}행 · "
          f"연혁 {cnt['history']}행({cnt['history_laws']}법령) · {cnt['minimum']}종 기준 {cnt['minimum']}행")
    print(f"guide: 스킬 {cnt['skills']} · 시나리오 {cnt['scenarios']} · 해외표준 {cnt['foreign']} · KS {cnt['ks']} · NAK {cnt['nak']}")
    print(f"sha256 retention {sha(ret_payload)[:16]} ({len(ret_payload)}B → gz {os.path.getsize(os.path.join(out_dir, 'retention.json.gz'))}B)")
    print(f"sha256 guide     {sha(guide_payload)[:16]} ({len(guide_payload)}B)")
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
