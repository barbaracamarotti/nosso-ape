# Gera a planilha de apartamentos com resumos por estação e por bairro.
# Uso: node scripts/db.mjs listar > tmp/agora.json && python3 scripts/planilha.py tmp/agora.json planilhas/nosso-ape-AAAA-MM-DD.xlsx DD/MM/AAAA
# As fórmulas são calculadas quando a planilha é aberta (Excel, Numbers ou Google Planilhas).
import json, sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.table import Table, TableStyleInfo
from openpyxl.chart import BarChart, Reference
from openpyxl.comments import Comment

src, out, hoje = sys.argv[1], sys.argv[2], sys.argv[3]
d = json.load(open(src))
LN = {"2":["Tamanduateí","Vila Prudente"],
 "15":["Vila Prudente","Oratório","São Lucas","Camilo Haddad","Vila Tolstói","Vila União","Jardim Planalto","Sapopemba","Fazenda da Juta","São Mateus","Jardim Colonial"],
 "3":["Bresser-Mooca","Belém","Tatuapé","Carrão","Penha","Vila Matilde","Guilhermina-Esperança","Patriarca","Artur Alvim","Corinthians-Itaquera"]}
NOME = {"2":"2-Verde","15":"15-Prata","3":"3-Vermelha"}
BAI={"vila prudente":"Vila Prudente","parque da vila prudente":"Vila Prudente","vila zelina":"Vila Prudente","vila ema":"Oratório","parque são lucas":"São Lucas","são lucas":"São Lucas","vila tolstói":"Vila Tolstói","sapopemba":"Sapopemba","são mateus":"São Mateus","tamanduateí":"Tamanduateí","penha":"Penha","vila matilde":"Vila Matilde","tatuapé":"Tatuapé","carrão":"Carrão","vila carrão":"Carrão","belém":"Belém","brás":"Bresser-Mooca","mooca":"Bresser-Mooca","patriarca":"Patriarca","artur alvim":"Artur Alvim","itaquera":"Corinthians-Itaquera"}
FONTE={"anuncio":"informada no anúncio","estimada":"estimada","manual":"conferida por vocês"}
linhas = lambda e: " / ".join(NOME[k] for k in LN if e in LN[k])
ST={"novo":"Novo","gostei":"Gostei","visitar":"Visitar","visitado":"Visitado","proposta":"Proposta feita","descartado":"Descartado","indisponivel":"Indisponível"}

rows=[]
for i in d["imoveis"]:
    if i.get("removido"): continue
    est=i.get("estacao") or BAI.get((i.get("bairro") or "").lower().strip(),"")
    origem_est = "do anúncio ou estimada" if i.get("estacao") else ("provável pelo bairro" if est else "a confirmar")
    ativo = not i.get("fora_do_ar") and i.get("status") not in ("indisponivel","descartado") and not i.get("reportado")
    sit = "Ativo" if ativo else ("Parece fora do ar" if i.get("fora_do_ar") else "Reportado" if i.get("reportado") else ST.get(i.get("status"),""))
    rows.append([est or "(a confirmar)", linhas(est), i.get("bairro") or "", i.get("endereco") or "", i.get("preco"), i.get("m2"), None,
        i.get("quartos"), i.get("vagas"), i.get("cond"), i.get("iptu"), i.get("distancia_m"),
        FONTE.get(i.get("dist_fonte") or "", ""), origem_est, sit, ST.get(i.get("status") or "novo","Novo"),
        ", ".join(i.get("favoritos") or []), i.get("conferido") or "", i.get("fonte") or "", i.get("link") or ""])
ordem = {e:n for n,e in enumerate([e for k in ("2","15","3") for e in LN[k]])}
rows.sort(key=lambda r:(ordem.get(r[0],99), r[4] or 9e9))

F="Arial"; H=Font(name=F,bold=True,color="FFFFFF"); HF=PatternFill("solid",fgColor="1F2937"); N=Font(name=F); B=Font(name=F,bold=True)
BRL='"R$" #,##0;-"R$" #,##0;"-"'; INT='#,##0;-#,##0;"-"'
wb=Workbook()

# --- Aba 1: Apartamentos
ws=wb.active; ws.title="Apartamentos"
hdr=["Estação","Linha","Bairro","Endereço","Preço (R$)","Área (m²)","R$/m²","Quartos","Vagas","Condomínio (R$)","IPTU (R$)","Distância a pé (m)","Distância: origem","Estação: origem","Situação","Status de vocês","Favorito de","Conferido no ar em","Site","Link"]
ws.append(hdr)
for n,r in enumerate(rows, start=2):
    ws.append(r)
    ws.cell(n,7).value=f'=IF(AND(ISNUMBER(E{n}),ISNUMBER(F{n}),F{n}>0),E{n}/F{n},"")'
    ws.cell(n,20).hyperlink=r[19]; ws.cell(n,20).value="Ver anúncio"; ws.cell(n,20).font=Font(name=F,color="1D4ED8",underline="single")
last=len(rows)+1
for c in ws[1]: c.font=H; c.fill=HF; c.alignment=Alignment(wrap_text=True,vertical="center")
for row in ws.iter_rows(min_row=2,max_row=last):
    for c in row:
        if c.column!=20: c.font=N
for col,fmt in ((5,BRL),(7,BRL),(10,BRL),(11,BRL),(6,INT),(12,INT)):
    for r in range(2,last+1): ws.cell(r,col).number_format=fmt
widths=[22,20,26,34,13,10,11,8,7,13,10,13,18,20,17,15,16,14,13,13]
for i,w in enumerate(widths,1): ws.column_dimensions[get_column_letter(i)].width=w
ws.freeze_panes="B2"; ws.row_dimensions[1].height=32
t=Table(displayName="Apartamentos",ref=f"A1:T{last}"); t.tableStyleInfo=TableStyleInfo(name="TableStyleLight1",showRowStripes=True); ws.add_table(t)
ws["G1"].comment=Comment("Preço dividido pela área. Calculado pela planilha.","Claude")
ws["L1"].comment=Comment("Estimada = linha reta até a estação x 1,4, arredondada para cima de 100 em 100 m. Confiram no Google Maps.","Claude")
ws["N1"].comment=Comment("'provável pelo bairro': o anúncio não dizia a estação; foi deduzida pelo bairro.","Claude")

# --- Aba 2 e 3: resumos
def resumo(nome, chave_col, chaves, extra=None):
    s=wb.create_sheet(nome)
    s["A1"]=f"{nome}: só anúncios com situação \"Ativo\"" ; s["A1"].font=Font(name=F,bold=True,size=13)
    s["A2"]="Ordenado do menor para o maior R$/m² médio no dia da planilha. A coluna Posição recalcula se os dados mudarem."; s["A2"].font=Font(name=F,italic=True,color="555555")
    h=[nome.split(" ")[-1].capitalize() if False else ("Estação" if chave_col=="A" else "Bairro"),"Linha","Anúncios","R$/m² médio","Posição (R$/m²)","Preço médio (R$)","Menor preço (R$)","Área média (m²)","Distância média (m)","Condomínio médio (R$)"]
    if chave_col!="A": h[1]="Estação mais comum"
    s.append([]); s.append(h)
    hr=4
    for c in s[hr]: c.font=H; c.fill=HF; c.alignment=Alignment(wrap_text=True,vertical="center")
    A="Apartamentos!"; rng=lambda col: f"{A}${col}$2:${col}${last}"
    K=rng(chave_col); S=rng("O")
    for n,(k,info) in enumerate(chaves, start=hr+1):
        s.cell(n,1,k); s.cell(n,2,info)
        s.cell(n,3).value=f'=COUNTIFS({K},$A{n},{S},"Ativo")'
        s.cell(n,4).value=f'=IFERROR(AVERAGEIFS({rng("G")},{K},$A{n},{S},"Ativo"),"")'
        s.cell(n,6).value=f'=IFERROR(AVERAGEIFS({rng("E")},{K},$A{n},{S},"Ativo"),"")'
        s.cell(n,7).value=f'=IF(C{n}>0,_xlfn.MINIFS({rng("E")},{K},$A{n},{S},"Ativo"),"")'
        s.cell(n,8).value=f'=IFERROR(AVERAGEIFS({rng("F")},{K},$A{n},{S},"Ativo"),"")'
        s.cell(n,9).value=f'=IFERROR(AVERAGEIFS({rng("L")},{K},$A{n},{S},"Ativo",{rng("L")},">0"),"")'
        s.cell(n,10).value=f'=IFERROR(AVERAGEIFS({rng("J")},{K},$A{n},{S},"Ativo",{rng("J")},">0"),"")'
    end=hr+len(chaves)
    for n in range(hr+1,end+1):
        s.cell(n,5).value=f'=IF(ISNUMBER(D{n}),COUNTIF($D${hr+1}:$D${end},"<"&D{n})+1,"")'
        for col,fmt in ((4,BRL),(6,BRL),(7,BRL),(10,BRL),(8,INT),(9,INT),(3,INT),(5,"0")):
            s.cell(n,col).number_format=fmt
        for c in s[n]: c.font=N
    tn=end+1
    s.cell(tn,1,"Total / média geral").font=B
    s.cell(tn,3).value=f"=SUM(C{hr+1}:C{end})"
    s.cell(tn,4).value=f'=IFERROR(AVERAGEIFS({rng("G")},{S},"Ativo"),"")'
    s.cell(tn,6).value=f'=IFERROR(AVERAGEIFS({rng("E")},{S},"Ativo"),"")'
    s.cell(tn,7).value=f'=_xlfn.MINIFS({rng("E")},{S},"Ativo")'
    s.cell(tn,8).value=f'=IFERROR(AVERAGEIFS({rng("F")},{S},"Ativo"),"")'
    for col,fmt in ((4,BRL),(6,BRL),(7,BRL),(8,INT),(3,INT)):
        s.cell(tn,col).number_format=fmt; s.cell(tn,col).font=B
    for c in s[tn]: c.border=Border(top=Side(style="thin"))
    for i,w in enumerate([26,22,11,13,11,15,15,13,15,15],1): s.column_dimensions[get_column_letter(i)].width=w
    s.freeze_panes=f"B{hr+1}"
    ch=BarChart(); ch.type="bar"; ch.style=10; ch.title="R$/m² médio (menor é melhor)"; ch.y_axis.title="R$/m²"
    ch.add_data(Reference(s,min_col=4,min_row=hr,max_row=end),titles_from_data=True)
    ch.set_categories(Reference(s,min_col=1,min_row=hr+1,max_row=end))
    ch.legend=None; ch.roundedCorners=False; ch.title.overlay=False; ch.y_axis.title.overlay=False
    ch.x_axis.delete=False; ch.y_axis.delete=False; ch.x_axis.scaling.orientation="maxMin"
    ch.y_axis.numFmt='#,##0'; ch.height=max(8,0.55*len(chaves)+3); ch.width=18
    s.add_chart(ch, f"L{hr}")
    return s

def media_m2(key_idx, k):
    v=[r[4]/r[5] for r in rows if r[key_idx]==k and r[14]=="Ativo" and r[4] and r[5]]
    return sum(v)/len(v) if v else 9e9
ests=sorted({r[0] for r in rows}, key=lambda e: media_m2(0,e))
resumo("Por estação","A",[(e,linhas(e)) for e in ests])
bais=sorted({r[2] for r in rows if r[2]}, key=lambda b: media_m2(2,b))
from collections import Counter
resumo("Por bairro","C",[(b,Counter(r[0] for r in rows if r[2]==b).most_common(1)[0][0]) for b in bais])

# --- Aba Sobre
s=wb.create_sheet("Sobre")
info=[("Nosso apê: base de apartamentos",None),
 ("Gerada em",hoje),("Fonte","Banco do Supabase do projeto (mesmos dados da página), anúncios que não foram removidos."),
 ("Anúncios na planilha",len(rows)),
 ("Situação \"Ativo\"","Não está fora do ar, não foi reportado e não está como Indisponível ou Descartado. Os resumos usam só os ativos."),
 ("Distância estimada","Linha reta até a estação mais próxima x 1,4, arredondada para cima de 100 em 100 m (coordenadas das estações: Wikipédia). Confiram no Google Maps."),
 ("Estação provável pelo bairro","Anúncios da primeira busca que não diziam a estação: a estação foi deduzida pelo bairro e pode não ser a mais próxima."),
 ("Médias","Médias simples. Com poucos anúncios numa região (1 ou 2), a média muda muito com um só apartamento: olhem a coluna Anúncios."),
 ("Anúncios não conferidos","Os 22 anúncios de spimovel, VivaReal, ZAP e Imovelweb não puderam ser conferidos pela nuvem (os sites bloqueiam). Podem já ter saído do ar.")]
for n,(a,b) in enumerate(info,1):
    s.cell(n,1,a).font=Font(name=F,bold=True,size=14 if n==1 else 11)
    if b is not None: s.cell(n,2,b).font=N; s.cell(n,2).alignment=Alignment(wrap_text=True,vertical="top")
    s.cell(n,1).alignment=Alignment(vertical="top")
s.column_dimensions["A"].width=30; s.column_dimensions["B"].width=90
wb.move_sheet("Sobre", offset=-3)
wb.save(out); print("ok", len(rows), len(ests), len(bais))
