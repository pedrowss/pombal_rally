#!/usr/bin/env python3
"""Lado leste do Bangu livre (br3): Estádio Moça Bonita, UPA Bangu e quadra da Mocidade.

Uso:  python3 -I tools/overture2leste.py            gera src/js/21_geo_br3_leste.js
      python3 -I tools/overture2leste.py --baixa    refaz mapas/overture-bangu/leste-mapa.json (precisa de pyarrow, shapely e internet)

O mapa antigo não é tocado: as ruas novas são as do Overture que ainda não estão em 21_geo_br3.js. As duas
fontes vêm do OpenStreetMap, com os mesmos pontos, e por isso as ruas se encaixam sem emenda.
Tudo sai em metros, x leste e y norte, na origem da br3. Ruas e áreas: © colaboradores do OpenStreetMap (ODbL).
"""
import json, math, os, re, sys, collections

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "tools"))
from osm2fase import LARGURA, nome_curto
BRUTO, LUGARES, SAIDA = (os.path.join(RAIZ, p) for p in ("mapas/overture-bangu/leste-mapa.json", "mapas/overture-bangu/leste.json", "src/js/21_geo_br3_leste.js"))
VERSAO = "2026-12-16.0"
CAIXA = (-43.4645, -22.8770, -43.4440, -22.8560)
# até onde o mapa cresce, em metros na origem da br3
ZONA = [(230, -1300), (1245, -1300), (1245, -620), (1340, -300), (1340, 110), (1560, 60), (2085, 215), (2085, 560), (1380, 560), (1330, 480), (420, 640), (230, 640)]
LARG = dict(LARGURA, motorway=12)

_s = open(os.path.join(RAIZ, "src/js/21_geo_br3.js"), encoding="utf-8").read()
BR3 = json.JSONDecoder().raw_decode(_s[_s.index("{", _s.index("GEO.br3")):])[0]
LA0, LO0 = BR3["origem"]; KY = 111320.0; KX = KY * math.cos(math.radians(LA0))
m = lambda p: (round((p[0] - LO0) * KX, 1), round((p[1] - LA0) * KY, 1))


def baixa():
    import pyarrow.dataset as ds, pyarrow.fs as fs
    from shapely import wkb
    s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", proxy_options=os.environ.get("HTTPS_PROXY") or None,
                         **({"tls_ca_file_path": os.environ["SSL_CERT_FILE"]} if os.environ.get("SSL_CERT_FILE") else {}))
    x0, y0, x1, y1 = CAIXA; F = ds.field
    def le(tema, tipo):
        d = ds.dataset("overturemaps-us-west-2/release/%s/theme=%s/type=%s/" % (VERSAO, tema, tipo), filesystem=s3, format="parquet")
        for r in d.to_table(filter=(F("bbox", "xmin") < x1) & (F("bbox", "xmax") > x0) & (F("bbox", "ymin") < y1) & (F("bbox", "ymax") > y0)).to_pylist():
            g = wkb.loads(r["geometry"]); src = r["sources"][0]
            yield r, g, {"nome": (r.get("names") or {}).get("primary") or "", "tipo": r.get("class"), "fonte": src.get("record_id") if src["dataset"] == "OpenStreetMap" else src["dataset"] + ":" + r["id"]}
    pts = lambda c: [[round(x, 7), round(y, 7)] for x, y in c]
    out = {"fonte": "Overture Maps Foundation, versão %s. © colaboradores do OpenStreetMap (ODbL); planta da UPA: Google Open Buildings (CC BY 4.0)." % VERSAO, "ruas": [], "trilhos": [], "areas": [], "predios": []}
    for r, g, o in le("transportation", "segment"):
        if r["subtype"] == "rail" and r["class"] == "standard_gauge": out["trilhos"].append(dict(o, pts=pts(g.coords)))
        if r["subtype"] != "road" or r["class"] not in LARG or r["subclass"] in ("driveway", "parking_aisle", "alley"): continue
        f = r["road_flags"] or []
        if any("is_tunnel" in x["values"] for x in f): continue
        if r["subclass"] == "link": o["alca"] = 1
        p = [x["between"] or [0, 1] for x in f if "is_bridge" in x["values"]]
        if p: o["ponte"] = p
        out["ruas"].append(dict(o, pts=pts(g.coords)))
    for r, g, o in le("base", "land_use"):
        if g.geom_type == "Polygon" and (r["class"] in ("park", "pitch", "village_green") or "Mocidade" in o["nome"]): out["areas"].append(dict(o, pts=pts(g.exterior.coords)))
    for r, g, o in le("buildings", "building"):
        if g.geom_type != "Polygon": continue
        osm = r["sources"][0]["dataset"] == "OpenStreetMap" and r["class"] not in ("house", "apartments", "roof")
        upa = g.contains(wkb.loads(g.centroid.wkb)) and math.dist(m(g.centroid.coords[0]), (667, -851)) < 12
        if (osm and g.area * KX * KY > 600) or upa: out["predios"].append(dict(o, pts=pts(g.exterior.coords), **({"upa": 1} if upa else {})))
    linhas = lambda l: "[\n" + ",\n".join("  " + json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in sorted(l, key=lambda x: x["fonte"] + str(x["pts"][0]))) + "\n ]"
    open(BRUTO, "w", encoding="utf-8").write('{\n "fonte": %s,\n' % json.dumps(out["fonte"], ensure_ascii=False) + ",\n".join(' "%s": %s' % (k, linhas(out[k])) for k in ("ruas", "trilhos", "areas", "predios")) + "\n}\n")
    print({k: len(v) for k, v in out.items() if k != "fonte"})


def dentro(p, pol=ZONA):
    ins = False
    for (ax, ay), (bx, by) in zip(pol, pol[1:] + pol[:1]):
        if (ay > p[1]) != (by > p[1]) and p[0] < (bx - ax) * (p[1] - ay) / (by - ay) + ax: ins = not ins
    return ins
def dist(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / ((dx * dx + dy * dy) or 1)))
    return math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t)
area = lambda q: abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1]))) / 2


def enxuga(q, tol):     # tira os pontos que quase não mudam o contorno
    q = q[:]
    while len(q) > 4:
        d, i = min((dist(q[i], q[i - 1], q[(i + 1) % len(q)]), i) for i in range(len(q)))
        if d > tol: break
        del q[i]
    return q


def retangulo(p):
    l1 = (math.dist(p[0], p[1]) + math.dist(p[2], p[3])) / 2; l2 = (math.dist(p[1], p[2]) + math.dist(p[3], p[0])) / 2
    a, b = (p[0], p[1]) if l1 >= l2 else (p[1], p[2])
    return {"c": [round(sum(q[0] for q in p) / 4, 1), round(sum(q[1] for q in p) / 4, 1)], "m": [round(max(l1, l2) / 2, 1), round(min(l1, l2) / 2, 1)], "ang": round(math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])), 1)}


def gera():
    B = json.load(open(BRUTO, encoding="utf-8")); L = json.load(open(LUGARES, encoding="utf-8"))["lugares"]
    antigas = {frozenset((tuple(a), tuple(b))) for r in BR3["ruas"] for a, b in zip(r["pts"], r["pts"][1:])}
    nos0 = {tuple(p) for r in BR3["ruas"] if not r.get("ped") for p in r["pts"]}
    # ---- ruas: trecho por trecho, só o que é novo e cabe na zona
    T = []; grau = collections.Counter()
    for k, r in enumerate(B["ruas"]):
        c = [m(p) for p in r["pts"]]; tot = sum(math.dist(a, b) for a, b in zip(c, c[1:])); ac = 0
        for a, b in zip(c, c[1:]):
            q = math.dist(a, b); t = (ac + q / 2) / tot; ac += q
            if a == b: continue
            grau[a] += 1; grau[b] += 1
            if frozenset((a, b)) not in antigas and dentro(a) and dentro(b): T.append((a, b, k, any(x <= t <= y for x, y in r.get("ponte", []))))
    while True:     # poda as pontas que só existem por causa do recorte, até a última esquina
        g = collections.Counter(p for e in T for p in e[:2]); n = len(T)
        T = [e for e in T if all(g[p] > 1 or p in nos0 or grau[p] == 1 for p in e[:2])]
        if len(T) == n: break
    viz = collections.defaultdict(set)
    for a, b in [e[:2] for e in T] + [tuple(map(tuple, e)) for r in BR3["ruas"] if not r.get("ped") for e in zip(r["pts"], r["pts"][1:])]: viz[a].add(b); viz[b].add(a)
    ini = min(nos0, key=lambda p: math.hypot(*p)); vis = {ini}; fila = [ini]
    while fila:
        for v in viz[fila.pop()]:
            if v not in vis: vis.add(v); fila.append(v)
    T = [e for e in T if e[0] in vis]
    ruas = []; ult = None
    for a, b, k, p in T:
        r = B["ruas"][k]
        if ult == (k, p) and ruas[-1]["pts"][-1] == list(a): ruas[-1]["pts"].append(list(b)); continue
        o = {"nome": nome_curto(r["nome"]), "larg": 7 if r.get("alca") else LARG[r["tipo"]], "pts": [list(a), list(b)]}
        if p: o["ponte"] = 2
        if r["tipo"] == "pedestrian": o["ped"] = 1
        ruas.append(o); ult = (k, p)
    todas = [(a, b, r["larg"]) for r in ruas + BR3["ruas"] for a, b in zip(r["pts"], r["pts"][1:])]
    folga = lambda q: min(dist(p, a, b) - w * 0.56 for a2, b2 in zip(q, q[1:] + q[:1]) for i in range(5) for p in [(a2[0] + (b2[0] - a2[0]) * i / 5, a2[1] + (b2[1] - a2[1]) * i / 5)] for a, b, w in todas)
    livre = lambda p: min(dist(p, a, b) - w * 0.56 for a, b, w in todas)
    # ---- trilhos: continuam os que paravam na estação
    trilhos = []
    for t in B["trilhos"]:
        c = [m(p) for p in t["pts"]]; c = c if c[0][0] < c[-1][0] else c[::-1]; cur = []
        for a, b in zip(c, c[1:]):
            if b[0] < 353 or a[0] > 1500 or not -1400 < a[1] < -1200: continue
            cur = cur or [list(a)]; cur.append(list(b))
        if cur: trilhos.append({"larg": 3.2, "pts": cur})
    # ---- áreas e prédios
    areas = []; campos = []; predios = []
    for a in B["areas"]:
        q = [m(p) for p in a["pts"][:-1]]; c = (sum(x for x, y in q) / len(q), sum(y for x, y in q) / len(q))
        if not dentro(c) or area(q) < 300: continue
        if any(math.dist(c, x.get("c") or [sum(p[i] for p in x["pts"]) / len(x["pts"]) for i in (0, 1)]) < 15 for x in BR3["areas"]): continue     # já está no mapa antigo
        if a["tipo"] == "pitch":
            if len(q) != 4: continue
            campos.append(dict(tipo="gramado" if area(q) > 7000 and c[1] < -900 else "quadra" if area(q) < 1300 else "campo", **retangulo(q)))
        else: areas.append({"tipo": "estac" if "Mocidade" in a["nome"] else "praca", "pts": [list(p) for p in enxuga(q, 0.8)]})
    for b in B["predios"]:
        q = [m(p) for p in b["pts"][:-1]]; c = (sum(x for x, y in q) / len(q), sum(y for x, y in q) / len(q))
        if not dentro(c): continue
        tipo = "upa" if b.get("upa") else "arquibancada" if b["tipo"] == "grandstand" else "samba" if "Samba" in b["nome"] else "predio"
        q = enxuga(q, 2.2 if tipo == "arquibancada" else 1.2 if tipo == "samba" else 0.5)
        if tipo == "arquibancada":     # a rua do jogo é mais larga que a do mapa: afasta os cantos que encostam nela
            for i, p in enumerate(q):
                f = livre(p)
                if f < 2: L1 = math.dist(p, c); q[i] = tuple(round(p[k] + (c[k] - p[k]) * (2 - f) / L1, 1) for k in (0, 1))
        f = folga(q)
        print("  prédio %-13s %5.0f m², %3d cantos, folga da rua %.1f m %s" % (tipo, area(q), len(q), f, b["nome"]))
        if f < 1.5 and tipo == "predio": continue
        o = {"tipo": tipo, "pts": [list(p) for p in q]}
        if tipo in ("upa", "samba"): o["nome"] = {"upa": "UPA Bangu", "samba": "Mocidade"}[tipo]
        predios.append(o)
    fase = {"ruas": ruas, "trilhos": trilhos, "areas": areas + campos, "predios": predios, "lugares": [{"nome": l["nome"], "tipo": l["tipo"], "p": list(m((l["lon"], l["lat"])))} for l in L]}
    js = ("// ==== 21_geo_br3_leste.js ====\n// gerado por tools/overture2leste.py: o lado leste do Bangu livre, na origem da br3. Só a br3 usa.\n"
          "// Dados de ruas e áreas: © colaboradores do OpenStreetMap (ODbL), via Overture Maps Foundation. Planta da UPA: Google Open Buildings.\n"
          "geoAmplia('br3', %s);\n") % json.dumps(fase, ensure_ascii=False, separators=(",", ":"))
    open(SAIDA, "w", encoding="utf-8").write(js)
    km = sum(math.dist(a, b) for r in ruas for a, b in zip(r["pts"], r["pts"][1:])) / 1000
    print("  ruas: %d pedaços, %.1f km; trilhos: %d; áreas: %s; prédios: %d; lugares: %d; %d bytes" % (len(ruas), km, len(trilhos), dict(collections.Counter(a["tipo"] for a in fase["areas"])), len(predios), len(L), len(js.encode())))


if __name__ == "__main__":
    baixa() if "--baixa" in sys.argv else gera()
