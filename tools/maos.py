#!/usr/bin/env python3
"""Mão das ruas e semáforos do mapa aberto, para o trânsito e o GPS da Cidade aberta.

Uso:  python3 -I tools/maos.py      gera src/js/21_geo_maos.js. Rode de novo se as ruas da br3 mudarem.
Lê o oneway do OpenStreetMap (mapas/osm-shopping) e, no lado leste, o do Overture (leste-maos.json).
A saída tem uma letra por rua de GEO.br3.ruas, na ordem: > anda no sentido dos pontos, < no contrário, - nos dois.
"""
import json, math, os, collections
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
le = lambda p: open(os.path.join(RAIZ, p), encoding="utf-8").read()
def bloco(arq, marca):
    s = le(arq); return json.JSONDecoder().raw_decode(s[s.index("{", s.index(marca)):])[0]
br3 = bloco("src/js/21_geo_br3.js", "GEO.br3 =")
ruas = br3["ruas"] + bloco("src/js/21_geo_br3_leste.js", "geoAmplia(")["ruas"]
LA, LO = br3["origem"]; KY = 111320.0; KX = KY * math.cos(math.radians(LA))
m = lambda lo, la: ((lo - LO) * KX, (la - LA) * KY)

osm = json.loads(le("mapas/osm-shopping/bangu.json"))["elements"]
nos = {e["id"]: m(e["lon"], e["lat"]) for e in osm if e["type"] == "node"}
linhas = []     # (pontos, 1 se mão única)
for w in osm:
    t = w.get("tags", {})
    if w["type"] != "way" or "highway" not in t: continue
    p = [nos[n] for n in w["nodes"] if n in nos]; ow = t.get("oneway", "yes" if t.get("junction") == "roundabout" else "no")
    linhas.append((p[::-1] if ow == "-1" else p, ow in ("yes", "true", "1", "-1")))
for p in json.loads(le("mapas/overture-bangu/leste-maos.json"))["ruas"]: linhas.append(([m(*q) for q in p], True))
cel = collections.defaultdict(list)
for p, u in linhas:
    for a, b in zip(p, p[1:]):
        L = math.dist(a, b)
        if not L: continue
        for c in {(int((a[0] + (b[0] - a[0]) * k / 50) // 50), int((a[1] + (b[1] - a[1]) * k / 50) // 50)) for k in range(51)}: cel[c].append((a, b, L, u))
def mao(a, b):      # 1, -1 ou 0 para um trecho
    x, y, L = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, math.dist(a, b); melhor = None
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            for p, q, l, u in cel[(int(x // 50) + i, int(y // 50) + j)]:
                dx, dy = q[0] - p[0], q[1] - p[1]; t = max(0, min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / l / l))
                d = math.hypot(x - p[0] - dx * t, y - p[1] - dy * t); c = ((b[0] - a[0]) * dx + (b[1] - a[1]) * dy) / L / l
                if d < 3 and abs(c) > 0.9 and (melhor is None or (round(d), -u) < melhor[0]): melhor = ((round(d), -u), (1 if c > 0 else -1) if u else 0)
    return melhor[1] if melhor else 0
out = ""
for r in ruas:
    s = t = 0
    for a, b in zip(r["pts"], r["pts"][1:]):
        L = math.dist(a, b)
        if L: s += L * mao(a, b); t += L
    out += ">" if s > t * 0.5 else "<" if s < -t * 0.5 else "-"
sinais = [[round(c, 1) for c in m(*p)] for p in json.loads(le("mapas/overture-bangu/sinais.json"))["sinais"]]
open(os.path.join(RAIZ, "src/js/21_geo_maos.js"), "w", encoding="utf-8").write(
    "// ==== 21_geo_maos.js ====\n// gerado por tools/maos.py: a mão de cada rua de GEO.br3.ruas (> no sentido dos pontos, < no contrário, - nos dois).\n"
    "// © colaboradores do OpenStreetMap (ODbL), em parte via Overture Maps Foundation.\nconst GEO_MAOS = '%s';\n// os semáforos de verdade do bairro (sinais.json), em metros na origem da br3\nconst GEO_SINAIS = %s;\n" % (out, json.dumps(sinais, separators=(",", ":"))))
print(len(out), "ruas:", collections.Counter(out))
for n in ("Av. Brasil", "Av. de Santa Cruz", "Av. Min. Ary Franco"): print(n, collections.Counter(o for o, r in zip(out, ruas) if r["nome"] == n))
