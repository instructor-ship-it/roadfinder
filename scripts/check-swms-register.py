#!/usr/bin/env python3
"""Check the SWMS builder's TMP risk register against the TMP PDF.

Reads Table 7 (Generic Risk Register) from the single-page TMP PDFs with pdfplumber and
compares every item (hazard, consequence, ratings, treatment) with tmp_risk_register in
public/data/swms-data.json. Run after a new TMP revision:

    python3 scripts/check-swms-register.py

Exits 1 and lists the items to update if anything differs. Rules learnt from TMP Rev 7:
- two items can share one hazard/treatment cell: the second row then has only its
  consequence and ratings (7 cells), or its own hazard but a shared treatment (8 cells);
- a treatment can run onto the next page (a row with one long cell);
- the PDF table has a few rows whose item number lands in another cell (special cases
  below), and Rev 7 has numbering slips (RENUMBER). Check FIRST/LAST and the special cases
  against the page images when the revision changes.
"""
import pdfplumber,re,json,sys
import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P=os.path.join(ROOT,'public/library/mrwa/tmp/pages/page-%03d.pdf')
FIRST,LAST=19,45  # Table 7 pages in TMP Rev 7 (Table 8, risk considerations, follows on p. 46)
clean=lambda c: re.sub(r'\s+',' ',(c or '')).strip()
RAT=re.compile(r'^(V|VH|H|M|L) ?\d+$')
# TMP numbering slips: printed id -> (unique id, note)
RENUMBER={(36,'3.2.24.3'):('3.2.14.11','printed as 3.2.24.3'),(39,'3.2.17.7'):('3.2.16.7','printed as 3.2.17.7')}
items=[]; cat=None; log=[]
SECOND_TREATMENT="The requirement for speed feedback signage to be used where traffic is moving \u2018around\u2019 the worksite will be removed in a future update to the MRWA CoP."
def ratings(c):  # 6 cells: L C RR L C RR
    rr=lambda x: x.replace('VH ','V').replace('VH','V').replace(' ','')
    return {'likelihood':c[0],'consequence':int(c[1]),'rating':rr(c[2])},{'likelihood':c[3],'consequence':int(c[4]),'rating':rr(c[5])}
def add(id_,page,cells):
    # cells: hazard, consequence, L,C,RR, treatment, L,C,RR  (9)  or  consequence,L,C,RR,L,C,RR (7)
    key=(page,id_)
    note=None
    if key in RENUMBER: id_,note=RENUMBER[key]
    if len(cells)==9:
        hz,cq=cells[0],cells[1]; pre,res=ratings(cells[2:5]+cells[6:9]); ctl=cells[5]; shared=False
    elif len(cells)==8:  # own hazard, treatment shared with the item above (3.2.4.2)
        prev=items[-1]; hz,cq=cells[0],cells[1]; pre,res=ratings(cells[2:8]); ctl=prev['controls']; shared=True
    elif len(cells)==7:
        prev=items[-1]; hz,ctl=prev['hazard'],prev['controls']; cq=cells[0]; pre,res=ratings(cells[1:7]); shared=True
    else:
        log.append(('BAD',page,id_,cells)); return
    items.append({'id':id_,'category':cat[1],'section':cat[0],'hazard':hz,'consequence':cq,'preTreatmentRisk':pre,'treat':None,'controls':ctl,'residualRisk':res,'page':page,'note':note,'shared':shared})
for n in range(FIRST,LAST+1):
    with pdfplumber.open(P%n) as pdf:
        for t in pdf.pages[0].extract_tables():
            for row in t:
                ne=[c for c in (clean(x) for x in row) if c]
                if not ne or ne[0].startswith('Item (Generic') or ne[0] in ('Risk','L','Specific)','OFFICIAL','VH','16'): continue
                if len(ne)==3 and re.fullmatch(r'3\.2\.?',ne[0]) and ne[1].isdigit():
                    cat=(ne[1],ne[2]); continue
                m=re.fullmatch(r'3\.2\.? ?(\d+)',ne[0]); m2=re.fullmatch(r'(\d+) ?G',ne[1]) if len(ne)>1 else None
                if m and m2: add(f'3.2.{m.group(1)}.{m2.group(1)}',n,ne[2:]); continue
                # special cases seen in the page images
                if n==36 and ne[:4]==['3.2.','15','1','G']: add('3.2.15.1',n,ne[4:]); continue
                if n==43 and ne[0]=='3.2. 21 3.2. 21' and ne[1]=='1 G': add('3.2.21.1',n,ne[2:]); continue
                if n==43 and ne[0]=='2 G': add('3.2.21.2',n,ne[1:]); continue
                if n==27 and ne[0].startswith('Traffic Management Personnel or workers injured during installation'): add('3.2.9.1',n,ne); continue
                if n==23 and ne[0].startswith('Property damage to Traffic Management de') and items[-1]['id']=='3.2.2.14':
                    it=items[-1]; it['consequence']=it['consequence'].rstrip('.')+'. '+ne[0]
                    log.append(('MERGED 2nd row into',it['id'])); continue
                # second consequence row of one item (3.2.2.14): consequence, L,C,RR, treatment, L,C,RR
                if len(ne)==8 and RAT.match(ne[3]):
                    it=items[-1]; it['consequence']+=' '+ne[0]; it['controls']+=' '+ne[4]; log.append(('MERGED 2nd row into',it['id'])); continue
                # treatment text continued from the previous page
                if len(ne)==1 and len(ne[0])>80:
                    items[-1]['controls']+=' '+ne[0]; log.append(('CONTINUED',items[-1]['id'],n)); continue
                log.append(('UNPLACED',n,[x[:40] for x in ne]))
ids=[i['id'] for i in items]
dups={x for x in ids if ids.count(x)>1}
def fix(t):
    t=re.sub(r'(\w)- (\w)',r'\1-\2',t)
    return t.replace('un-authorised','unauthorised').replace('retro-reflective','retroreflective')
print(f'{len(items)} items read from TMP pages {FIRST}-{LAST}; duplicate ids: {sorted(dups) or "none"}')
for l in log: print('  note:',l)
data=json.load(open(os.path.join(ROOT,'public/data/swms-data.json')))
have={r['id']:r for r in data['tmp_risk_register']}
norm=lambda t: re.sub(r'\s+',' ',t).replace('\u2019',"'").replace('\u2018',"'").strip().rstrip('.')
changed=0
for it in items:
    r=have.get(it['id'])
    if not r: print('NEW in TMP, not in swms-data:',it['id'],it['hazard'][:80]); changed+=1; continue
    for f in ('hazard','consequence'):
        if norm(fix(it[f]))!=norm(r[f]): print(f'CHANGED {it["id"]} {f}'); changed+=1
    if not norm(r['controls']).startswith(norm(fix(it['controls']))[:200]): print(f'CHANGED {it["id"]} controls'); changed+=1
    if it['preTreatmentRisk']!=r['preTreatmentRisk'] or it['residualRisk']!=r['residualRisk']: print(f'CHANGED {it["id"]} ratings'); changed+=1
for k in have:
    if k not in ids: print('IN swms-data but not found in TMP:',k); changed+=1
print('differences:',changed)
sys.exit(1 if changed else 0)
