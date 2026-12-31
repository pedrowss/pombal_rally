#!/usr/bin/env python3
"""Converte dados do OpenStreetMap + paradas de uma rota num arquivo de fase (src/js/21_geo_<id>.js).

Uso:  python3 -I tools/osm2fase.py [id ...]     (sem ids, gera todas)
Tudo sai em metros, x para leste e y para norte, com origem na primeira parada.
Fonte dos dados: © colaboradores do OpenStreetMap (licença ODbL).
"""
import json, math, heapq, collections, os, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)

LARGURA = {"primary": 12, "primary_link": 7, "secondary": 11, "secondary_link": 7, "tertiary": 9, "tertiary_link": 7,
           "residential": 7.5, "living_street": 6, "service": 5, "pedestrian": 8}
NOMES = {"Avenida Ministro Ari Franco": "Av. Min. Ary Franco", "Avenida Doutora Maria Estreta": "Av. Dra. Maria Estrela",
         "Avenida Doutora Maria Estrela": "Av. Dra. Maria Estrela", "Estrada da Água Branca": "Estr. da Água Branca"}
FASES = [{
    "id": "br1",
    "osm": "mapas/osm-shopping/bangu.json",
    "saida": "src/js/21_geo_br1.js",
    "mao_unica": False,      # a rota foi desenhada à mão no Google, sem seguir as mãos das ruas
    # paradas da rota do Google Maps (latitude, longitude), na ordem
    "paradas": [(-22.8643963, -43.4666738), (-22.8627185, -43.4659276), (-22.8614686, -43.4678689),
                (-22.8618499, -43.4684131), (-22.8611922, -43.4692551), (-22.8617905, -43.4706204),
                (-22.8633991, -43.4690678), (-22.8628018, -43.468434), (-22.8635768, -43.4671122)],
    "bairro": True,          # lugares com nome perto da rota (ver lugares_do_bairro)
    "margem": 150,           # até que distância da rota (m) entram ruas, áreas e prédios
}, {
    "id": "br2",
    "osm": "mapas/osm-shopping/bangu.json",
    "saida": "src/js/21_geo_br2.js",
    "mao_unica": True,       # rota de carro do Google: respeita a mão das ruas
    # as 6 paradas do Google, mais quatro desvios por ruas paralelas para quebrar as retas longas.
    # Os desvios foram achados por busca no mapa (a rota não pode passar perto de si mesma).
    "paradas": [(-22.8624105, -43.4693094),
                (-22.8617693, -43.4674369), (-22.862261, -43.4666845),       # desvio na Ary Franco
                (-22.864289, -43.4667539),
                (-22.8670306, -43.4650154), (-22.8681154, -43.4649899),      # desvio na Maria Estrela / R. Ceres
                (-22.8701716, -43.4667627), (-22.8702852, -43.4695296),
                (-22.8710901, -43.4675654), (-22.8721352, -43.4677376),      # desvio na Estr. do Engenho
                (-22.8772618, -43.4730881),
                (-22.8769959, -43.4709833), (-22.8769754, -43.4700732),      # desvio na R. da Fábrica
                (-22.8767428, -43.4664901)],
    "bairro": True,
    "margem": 150,
}, {
    "id": "br3",
    "osm": "mapas/osm-shopping/bangu.json",
    "saida": "src/js/21_geo_br3.js",
    "mao_unica": False,
    "bairro": True,
    "tudo": True,            # mapa aberto: entra o recorte inteiro, sem margem em volta da rota
    # A largada fica na Av. Dra. Maria Estrela, 60 m antes da esquina com a Estr. da Água Branca,
    # para o carro sair com rua pela frente. Os objetivos são cumpridos em ordem.
    "largada": (-22.863911, -43.466430),
    "objetivos": [("Hospital da Mulher", -22.8764821, -43.472536),
                  ("Bangu Shopping", -22.8767428, -43.4664901),
                  ("Caixa Econômica", -22.8715363, -43.4652857)],
    # o posto da Federal: na Av. de Santa Cruz, num trecho de 110 m sem esquina, no caminho do
    # hospital para o shopping. É passagem obrigatória antes do objetivo de índice "posto_antes".
    "posto": (-22.875617, -43.467950), "posto_antes": 1,
}, {
    "id": "br5",
    "osm": "mapas/osm-shopping/bangu.json",
    "saida": "src/js/21_geo_br5.js",
    "mao_unica": False,      # corrida: a rota foi escolhida pela paisagem, sem seguir as mãos das ruas
    "norte": True,           # o norte do mapa fica para cima: as duas retas longas correm na vertical, boa no celular em pé
    "calcadao": True,        # a chegada é dentro do calçadão, no fim da Ministro
    "lugares": "mapas/overture-bangu/lugares.json",   # comércios, igrejas e escolas reais ao longo da rota
    "paradas": [(-22.877780, -43.467652),                                    # largada: R. da Fábrica, ao lado do Bangu Shopping
                (-22.877367, -43.469894), (-22.876990, -43.470772), (-22.877412, -43.471659),   # volta pela R. Tietê
                (-22.877820, -43.473209), (-22.873909, -43.468627),          # viaduto, por cima da linha do trem
                (-22.868339, -43.470041), (-22.863758, -43.472624),          # Estr. do Engenho inteira
                (-22.861692, -43.471649), (-22.861647, -43.470869),          # R. Imeneari e Estr. da Água Branca
                (-22.861700, -43.470200), (-22.861960, -43.469600),          # R. Nice e R. Bilbao
                (-22.861960, -43.468630), (-22.862190, -43.466870),          # R. Cannes e Av. Min. Ary Franco
                (-22.867800, -43.465000), (-22.873998, -43.464900)],         # a Ministro inteira, até o calçadão
    "margem": 150,
}]
for _F in FASES:  # a rota de referência do mapa aberto: largada, objetivos em ordem, com o posto no meio
    if _F.get("tudo"):
        _o = [(la, lo) for _n, la, lo in _F["objetivos"]]
        _F["paradas"] = [_F["largada"]] + _o[:_F["posto_antes"]] + [_F["posto"]] + _o[_F["posto_antes"]:]


def nome_curto(n):
    n = NOMES.get(n, n)
    return n.replace("Rua ", "R. ").replace("Avenida ", "Av. ").replace("Estrada ", "Estr. ").replace("Travessa ", "Tv. ").replace("Viaduto ", "Viad. ")


def lugares_do_bairro(ruas, rota, kx, ky, lat0, lon0):
    """Os lugares com nome de br1, br2 e br3 (a br4 usa os da br3), presos à rua em que ficam.

    Junta os dois arquivos de mapas/overture-bangu. Aqui a planta não entra: nessas fases nada novo
    pode bater no carro, e quem escolhe a casa que vira loja é o jogo (28_ruas.js).
    """
    todos = [l for f in ("lugares", "bairro") for l in json.load(open(os.path.join(RAIZ, "mapas/overture-bangu/%s.json" % f), encoding="utf-8"))["lugares"]]
    perto = lambda x, y, ax, ay, bx, by: (lambda t: (ax + (bx - ax) * t, ay + (by - ay) * t))(max(0, min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (((bx - ax) ** 2 + (by - ay) ** 2) or 1))))
    out = []
    for l in todos:
        x, y = (l["lon"] - lon0) * kx, (l["lat"] - lat0) * ky
        if rota and min(math.dist((x, y), perto(x, y, *a, *b)) for a, b in zip(rota, rota[1:])) > 70: continue
        e = {"L": (1, 0), "O": (-1, 0), "N": (0, 1), "S": (0, -1)}.get(l.get("lado"))
        m = None
        for r in ruas:
            if l.get("rua") and r["nome"] != l["rua"]: continue
            for (ax, ay), (bx, by) in zip(r["pts"], r["pts"][1:]):
                L = math.dist((ax, ay), (bx, by))
                if not L: continue
                nx, ny = -(by - ay) / L, (bx - ax) / L
                if e and abs(nx * e[0] + ny * e[1]) < 0.6: continue     # rua que não tem esse lado
                px, py = perto(x, y, ax, ay, bx, by); dd = math.dist((x, y), (px, py))
                if m is None or dd < m[0]: m = (dd, px, py, nx, ny, r["larg"])
        if m is None or m[0] > 75: continue
        dd, px, py, nx, ny, larg = m
        if e and l["tipo"] not in ("predio", "praca", "estacao"):
            s = 1 if nx * e[0] + ny * e[1] > 0 else -1; k = larg / 2 + 5; x, y = px + nx * s * k, py + ny * s * k
        out.append({"nome": l["nome"], "tipo": l["tipo"], "p": [round(x, 1), round(y, 1)]})
    print("  lugares do bairro: %d" % len(out))
    return out


def gera(F, d):
    nos = {e["id"]: (e["lat"], e["lon"]) for e in d["elements"] if e["type"] == "node"}
    lat0, lon0 = F["paradas"][0]
    ky = 111320.0
    kx = ky * math.cos(math.radians(lat0))
    P = {n: ((lo - lon0) * kx, (la - lat0) * ky) for n, (la, lo) in nos.items()}
    todas = [w for w in d["elements"] if w["type"] == "way"]
    vias = [w for w in todas if w.get("tags", {}).get("highway") in LARGURA]
    carro = [w for w in vias if F.get("calcadao") or w["tags"]["highway"] != "pedestrian"]

    # ---- grafo das ruas (com ou sem mão única) e caminho mais curto entre as paradas
    def grafo(mao):
        G = collections.defaultdict(dict); segs = []
        for w in carro:
            t = w["tags"]; ns = [n for n in w["nodes"] if n in P]
            ow = t.get("oneway") if mao else None
            if mao and t.get("junction") == "roundabout": ow = "yes"
            for a, b in zip(ns, ns[1:]):
                L = math.dist(P[a], P[b])
                if ow != "-1": G[a][b] = (L, w["id"])
                if ow not in ("yes", "true", "1"): G[b][a] = (L, w["id"])
                segs.append((a, b, w["id"], ow))
        return G, segs
    via = {w["id"]: w for w in vias}

    def rota(mao):
        G, segs = grafo(mao)
        chaves = []
        for i, (la, lo) in enumerate(F["paradas"]):
            x, y = (lo - lon0) * kx, (la - lat0) * ky; k = "P%d" % (i + 1); m = None
            for a, b, wid, ow in segs:
                ax, ay = P[a]; bx, by = P[b]; dx, dy = bx - ax, by - ay; l2 = dx * dx + dy * dy
                t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) if l2 else 0
                px, py = ax + dx * t, ay + dy * t; dd = math.hypot(x - px, y - py)
                if m is None or dd < m[0]: m = (dd, a, b, wid, px, py, ow)
            dd, a, b, wid, px, py, ow = m
            P[k] = (px, py); chaves.append(k)
            La, Lb = math.dist(P[k], P[a]), math.dist(P[k], P[b])
            if ow != "-1": G[a][k] = (La, wid); G[k][b] = (Lb, wid)
            if ow not in ("yes", "true", "1"): G[b][k] = (Lb, wid); G[k][a] = (La, wid)
            print("  %s encaixa a %.1f m de %s" % (k, dd, via[wid]["tags"].get("name", "(sem nome)")))
        nosr = []
        for a, b in zip(chaves, chaves[1:]):
            D = {a: 0}; ant = {}; h = [(0, 0, a)]; c = 0
            while h:
                dd, _, u = heapq.heappop(h)
                if u == b: break
                if dd > D[u]: continue
                for v, (L, _w) in G[u].items():
                    nd = dd + L
                    if nd < D.get(v, 1e18): D[v] = nd; ant[v] = u; c += 1; heapq.heappush(h, (nd, c, v))
            if b not in ant: return None
            r = [b]
            while r[-1] != a: r.append(ant[r[-1]])
            r = r[::-1]; nosr += r if not nosr else r[1:]
        pts = [P[nosr[0]]]; ruas = []
        for u, v in zip(nosr, nosr[1:]):
            if math.dist(P[v], pts[-1]) < 0.3: continue
            pts.append(P[v]); ruas.append(G[u][v][1])
        return pts, ruas
    r = rota(F.get("mao_unica", False))
    if r is None:
        print("  aviso: sem caminho respeitando a mão única; ignorando as mãos"); r = rota(False)
    pts, ruas = r
    # limpa: tira vai e volta (meia-volta) e pontos de encaixe quase em cima de uma esquina
    mudou = True
    while mudou:
        mudou = False
        for i in range(1, len(pts) - 1):
            a1 = math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0])
            a2 = math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0])
            da = abs((a2 - a1 + math.pi) % (2 * math.pi) - math.pi)
            antes, depois = math.dist(pts[i], pts[i - 1]), math.dist(pts[i], pts[i + 1])
            if da > math.radians(150) or (min(antes, depois) < 6 and da > math.radians(20)) or min(antes, depois) < 2:
                rm = i if (da > math.radians(150) or antes <= depois) else i + 1
                if not 0 < rm < len(pts) - 1: rm = i
                del pts[rm]; del ruas[min(rm - 1, len(ruas) - 1)]
                mudou = True; break
    total = sum(math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1))
    if F.get("so_rota"):     # usado pela busca de desvios: só a rota, sem montar o entorno
        am = []
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            k = max(1, int(math.hypot(bx - ax, by - ay) / 12))
            for j in range(k + 1): am.append((ax + (bx - ax) * j / k, ay + (by - ay) * j / k))
        ac = [0]
        for i in range(1, len(am)): ac.append(ac[-1] + math.dist(am[i], am[i - 1]))
        return total, sum(1 for i in range(0, len(am), 2) for j in range(i + 2, len(am), 2) if ac[j] - ac[i] > 150 and math.dist(am[i], am[j]) < 25), pts
    trechos = []
    segs_c = [(P[a], P[b], w["id"]) for w in carro for a, b in zip([n for n in w["nodes"] if n in P], [n for n in w["nodes"] if n in P][1:])]
    def via_perto(x, y, ang):
        m = None
        for (ax, ay), (bx, by), wid in segs_c:
            dx, dy = bx - ax, by - ay; l2 = dx * dx + dy * dy
            if not l2: continue
            t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / l2)); dd = math.hypot(x - ax - dx * t, y - ay - dy * t)
            torto = abs(math.sin(math.atan2(dy, dx) - ang))     # prefere a rua que segue na mesma direção
            if m is None or dd + torto * 15 < m[0]: m = (dd + torto * 15, wid)
        return m[1]
    for i in range(len(pts) - 1):
        (ax, ay), (bx, by) = pts[i], pts[i + 1]
        wid = via_perto((ax + bx) / 2, (ay + by) / 2, math.atan2(by - ay, bx - ax))
        t = via[wid]["tags"]; nm = nome_curto(t.get("name", "")) or (trechos[-1]["nome"] if trechos else "")
        calcadao = F.get("calcadao") and t["highway"] == "pedestrian"
        if calcadao: nm = "Calçadão de Bangu"
        if trechos and trechos[-1]["nome"] == nm and not (F.get("calcadao") and trechos[-1]["larg"] != LARGURA[t["highway"]]): continue
        trechos.append({"i": i, "nome": nm, "larg": 10 if calcadao else LARGURA[t["highway"]], **({"piso": "cobble"} if calcadao else {})})

    # ---- recorte do entorno: só o que fica a menos de M da rota
    amostra = []
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(bx - ax, by - ay) / 12))
        for k in range(n + 1): amostra.append((ax + (bx - ax) * k / n, ay + (by - ay) * k / n))
    cel = collections.defaultdict(list)
    for x, y in amostra: cel[(int(x // 100), int(y // 100))].append((x, y))
    M = F.get("margem", 0)

    def perto(x, y, m=None):
        if F.get("tudo"): return True
        m = m or M; r = int(m // 100) + 1; cx, cy = int(x // 100), int(y // 100)
        for j in range(cy - r, cy + r + 1):
            for i in range(cx - r, cx + r + 1):
                for px, py in cel.get((i, j), ()):
                    if (px - x) ** 2 + (py - y) ** 2 <= m * m: return True
        return False

    def recorta(linha):
        out = []; cur = []
        for (ax, ay), (bx, by) in zip(linha, linha[1:]):
            n = max(1, int(math.hypot(bx - ax, by - ay) / 4))
            for k in range(n + 1):
                x = ax + (bx - ax) * k / n; y = ay + (by - ay) * k / n
                if perto(x, y):
                    if not cur or math.dist(cur[-1], (x, y)) > 0.01: cur.append((x, y))
                else:
                    if len(cur) > 1: out.append(cur)
                    cur = []
        if len(cur) > 1: out.append(cur)
        res = []
        for c in out:
            sm = [c[0]]
            for i in range(1, len(c) - 1):
                a1 = math.atan2(c[i][1] - sm[-1][1], c[i][0] - sm[-1][0]); a2 = math.atan2(c[i + 1][1] - c[i][1], c[i + 1][0] - c[i][0])
                if abs((a2 - a1 + math.pi) % (2 * math.pi) - math.pi) > math.radians(2): sm.append(c[i])
            sm.append(c[-1]); res.append(sm)
        return res
    arr = lambda c: [[round(x, 1), round(y, 1)] for x, y in c]
    linha_de = lambda w: [P[n] for n in w["nodes"] if n in P]

    ruas_out = []
    for w in vias:
        t = w["tags"]
        if t.get("tunnel") in ("yes", "building_passage"): continue
        # no mapa aberto as ruas saem com os pontos originais: é neles que as ruas se cruzam (grafo do GPS)
        for c in ([linha_de(w)] if F.get("tudo") else recorta(linha_de(w))):
            o = {"nome": nome_curto(t.get("name", "")), "larg": LARGURA[t["highway"]], "pts": arr(c)}
            if t.get("bridge"): o["ponte"] = 2 if t["bridge"] == "viaduct" or "Viaduto" in t.get("name", "") else 1
            if t["highway"] == "pedestrian": o["ped"] = 1
            ruas_out.append(o)
    agua = [{"larg": 8 if w["tags"]["waterway"] == "river" else 4, "pts": arr(c)} for w in todas if w.get("tags", {}).get("waterway") in ("river", "stream", "canal") and w["tags"].get("tunnel") != "culvert" for c in recorta(linha_de(w))]
    trilhos = [{"larg": 3.2, "pts": arr(c)} for w in todas if w.get("tags", {}).get("railway") == "rail" for c in recorta(linha_de(w))]

    # ---- áreas e prédios
    def area_de(poly):
        return abs(sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))) / 2

    def retangulo(poly):
        p = poly[:4]
        cx = sum(a for a, b in p) / 4; cy = sum(b for a, b in p) / 4
        l1 = (math.dist(p[0], p[1]) + math.dist(p[2], p[3])) / 2; l2 = (math.dist(p[1], p[2]) + math.dist(p[3], p[0])) / 2
        e = (p[1][0] - p[0][0], p[1][1] - p[0][1]) if l1 >= l2 else (p[2][0] - p[1][0], p[2][1] - p[1][1])
        return {"c": [round(cx, 1), round(cy, 1)], "m": [round(max(l1, l2) / 2, 1), round(min(l1, l2) / 2, 1)], "ang": round(math.degrees(math.atan2(e[1], e[0])), 1)}
    areas = []; predios = []; campos = []
    for w in todas:
        t = w.get("tags", {}); ns = w["nodes"]
        if len(ns) < 4 or ns[0] != ns[-1]: continue
        poly = [P[n] for n in ns[:-1] if n in P]
        if len(poly) < 3: continue
        cx = sum(a for a, b in poly) / len(poly); cy = sum(b for a, b in poly) / len(poly)
        if not perto(cx, cy) and not any(perto(x, y) for x, y in poly): continue
        if t.get("leisure") == "park": areas.append({"tipo": "praca", "pts": arr(poly), "_id": w["id"]})
        elif t.get("leisure") == "pitch" and len(poly) == 4:
            quadra = t.get("sport") in ("multi", "basketball", "futsal", "volleyball") or area_de(poly) < 1100
            campos.append(dict(tipo="quadra" if quadra else "campo", **retangulo(poly)))
        elif t.get("amenity") == "parking": areas.append({"tipo": "estac", "pts": arr(poly)})
        elif t.get("building") and t["building"] != "house" or t.get("amenity") == "hospital":
            a = area_de(poly)
            if a < 150: continue
            tipo = ("mall" if t.get("shop") == "mall" else "mercado" if t.get("shop") in ("supermarket", "doityourself") else "escola" if t.get("building") == "school" or t.get("amenity") == "school"
                    else "hospital" if t.get("amenity") == "hospital" else "telheiro" if t.get("building") == "roof" else "predio")
            o = {"tipo": tipo, "pts": arr(poly)}
            if t.get("name") and tipo in ("mall", "mercado", "hospital", "escola"): o["nome"] = t["name"]
            predios.append(o)
    # uma praça de 4 cantos sem campo marcado dentro ganha um campo de terra (é assim no bairro)
    for a in list(areas):
        if a["tipo"] != "praca" or len(a["pts"]) != 4: continue
        r = retangulo(a["pts"])
        dentro = any(abs(c["c"][0] - r["c"][0]) < r["m"][0] and abs(c["c"][1] - r["c"][1]) < r["m"][0] for c in campos)
        if not dentro and r["m"][1] > 16: campos.append(dict(tipo="campo", c=r["c"], m=[round(r["m"][0] - 7, 1), round(r["m"][1] - 7, 1)], ang=r["ang"]))
    for a in areas: a.pop("_id", None)
    areas.sort(key=lambda a: 0 if a["tipo"] == "praca" else 1)
    areas += campos

    # ---- comércios, igrejas e escolas com nome (ver mapas/overture-bangu/lugares.json)
    lugares = []
    for l in (json.load(open(os.path.join(RAIZ, F["lugares"]), encoding="utf-8"))["lugares"] if F.get("lugares") else []):
        xy = lambda la, lo: ((lo - lon0) * kx, (la - lat0) * ky)
        x, y = xy(l["lat"], l["lon"])
        m = None
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy)
            t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / L / L)); px, py = ax + dx * t, ay + dy * t
            dd = math.hypot(x - px, y - py)
            if m is None or dd < m[0]: m = (dd, px, py, -dy / L, dx / L)
        dd, px, py, nx, ny = m      # (nx, ny): normal da rua
        if l.get("lado"):           # o ponto do dado cai quase no meio da rua: o lado certo vem da numeração
            ex, ey = {"L": (1, 0), "O": (-1, 0), "N": (0, 1), "S": (0, -1)}[l["lado"]]
            s = 1 if nx * ex + ny * ey > 0 else -1; k = max(dd, 9); x, y = px + nx * s * k, py + ny * s * k
        o = {"nome": l["nome"], "tipo": l["tipo"], "p": [round(x, 1), round(y, 1)]}
        if l.get("planta"):         # planta real do prédio, afastada o bastante para não entrar na rua
            q = [xy(*c) for c in l["planta"]]; cx = sum(a for a, b in q) / len(q); cy = sum(b for a, b in q) / len(q)
            s = 1 if (cx - px) * nx + (cy - py) * ny > 0 else -1
            falta = 9.5 - min(((a - px) * nx + (b - py) * ny) * s for a, b in q)
            if falta > 0: q = [(a + nx * s * falta, b + ny * s * falta) for a, b in q]
            predios.append({"tipo": {"escola": "escola", "mercado": "mercado"}.get(l["tipo"], "predio"), "pts": arr(q)})
            o["planta"] = 1
            print("  planta de %s: afastada %.1f m" % (l["nome"], max(0, falta)))
        lugares.append(o)
    if F.get("bairro"): lugares = lugares_do_bairro(ruas_out, None if F.get("tudo") else pts, kx, ky, lat0, lon0)

    # ---- a rota passa perto de si mesma?
    acc = [0]
    for i in range(1, len(amostra)): acc.append(acc[-1] + math.dist(amostra[i], amostra[i - 1]))
    toca = sum(1 for i in range(0, len(amostra), 2) for j in range(i + 2, len(amostra), 2) if acc[j] - acc[i] > 150 and math.dist(amostra[i], amostra[j]) < 25)

    fase = {"id": F["id"], **({"norte": 1} if F.get("norte") else {}), **({"comprimento": round(total)} if F.get("tudo") else {}), "origem": [lat0, lon0], "fonte": "© colaboradores do OpenStreetMap (ODbL)", "rota": arr(pts), "trechos": trechos,
            "ruas": ruas_out, "agua": agua, "trilhos": trilhos, "areas": areas, "predios": predios, **({"lugares": lugares} if lugares else {})}
    if F.get("tudo"):
        m = lambda la, lo: [round((lo - lon0) * kx, 1), round((la - lat0) * ky, 1)]
        fase["objetivos"] = [{"nome": n, "p": m(la, lo)} for n, la, lo in F["objetivos"]]
        fase["posto"] = m(*F["posto"]); fase["postoAntes"] = F["posto_antes"]
    js = ("// ==== %s ====\n// gerado por tools/osm2fase.py. Metros; x leste, y norte; origem na largada.\n"
          "// Dados de ruas e áreas: © colaboradores do OpenStreetMap (ODbL).%s\n"
          "GEO.%s = %s;\n") % (os.path.basename(F["saida"]), " Lugares com nome: Overture Maps Foundation." if lugares else "", F["id"], json.dumps(fase, ensure_ascii=False, separators=(",", ":")))
    # o mapa aberto não tem roteiro de pista
    if not F.get("tudo"): js += "STAGE_SCRIPTS.%s = geoScript(GEO.%s);\n" % (F["id"], F["id"])
    open(os.path.join(RAIZ, F["saida"]), "w", encoding="utf-8").write(js)
    print("  rota: %.0f m, %d pontos; toca em si mesma em %d pares de pontos" % (total, len(pts), toca))
    print("  trechos: " + " > ".join("%s" % t["nome"] for t in trechos))
    cont = collections.Counter(a["tipo"] for a in areas); cp = collections.Counter(p["tipo"] for p in predios)
    print("  ruas: %d pedaços (%d de ponte), água: %d, trilhos: %d, áreas: %s, prédios: %s" % (len(ruas_out), sum(1 for r in ruas_out if r.get("ponte")), len(agua), len(trilhos), dict(cont), dict(cp)))
    print("  com nome:", [p["nome"] for p in predios if p.get("nome")])
    print("  %s %d bytes" % (F["saida"], len(js.encode())))


def main():
    cache = {}; ids = sys.argv[1:]
    for F in FASES:
        if ids and F["id"] not in ids: continue
        print(F["id"])
        if F["osm"] not in cache: cache[F["osm"]] = json.load(open(os.path.join(RAIZ, F["osm"]), encoding="utf-8"))
        gera(F, cache[F["osm"]])


if __name__ == "__main__":
    main()
