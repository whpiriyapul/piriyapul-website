from pathlib import Path
import openpyxl,json,datetime
root=Path(__file__).resolve().parents[1]
a=openpyxl.load_workbook(next(root.parent.glob('Copy*.xlsx')),data_only=True)['Sheet2']
b=openpyxl.load_workbook(next(root.parent.glob('*09-12*.xlsx')),data_only=True)['Sheet1']
photos={i.anchor._from.row+1:i for i in b._images}
names='Magical Glow|Green Freesia|Bluebell|Cozy Winter|Poppy Summer|Sparkling Grape|Sparkling Seasalt|Sparkling Peach|Sparkling Osmanthus|Grape Twin|Seasalt Twin|Peach Twin|Osmanthus Twin|Acne|Sensitive|Luminous Glow|Smooth Glow|Youthful Glow|Smooth Glow Twin'.split('|')
items=[]
def dates(s):
 return [] if s=='Not found' else [datetime.datetime.strptime(x.strip(),'%d/%m/%Y').date().isoformat() for x in s.splitlines()]
for i,n in enumerate(names):
 code,desc,pack,m,e,count=list(a.values)[i+1]
 row=list(b.values)[i+2]
 assert int(str(count).strip().replace(',',''))==row[5] and int(row[4])==(int(pack)*2 if 9<=i<=12 and int(pack)==6 else int(pack)) and n.split()[0].upper() in row[3].upper() and n.split()[0].upper() in desc.upper()
 assert len(dates(m))==len(dates(e))
 (root/f'public/img/{code}.png').write_bytes(photos[i+3]._data())
 size=desc.strip().split()[-1].replace('X',' × ').replace('ML',' ml').replace('G',' g')
 items.append(dict(id=str(code),name=('LUX ' if i<13 else 'Vaseline ')+n,pack=size,stock=row[5],price=row[12],lots=sorted(zip(dates(m),dates(e)),key=lambda x:x[1])))
assert sum(x['stock'] for x in items)==40820
(root/'setup/catalog.json').write_text(json.dumps(items,ensure_ascii=False),encoding='utf8')

