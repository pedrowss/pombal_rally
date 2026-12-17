#!/usr/bin/env python3
"""Converte dados do OpenStreetMap + paradas de uma rota num arquivo de fase (src/js/21_geo_<id>.js).

Uso:  python3 -I tools/osm2fase.py
Tudo sai em metros, x para leste e y para norte, com origem na primeira parada.
Fonte dos dados: © colaboradores do OpenStreetMap (licença ODbL).
"""
import json, math, heapq, collections, os

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)

FASE = {
    "id": "br1",
    "osm": "mapas/osm-bangu/bangu.json",
    "saida": "src/js/21_geo_br1.js",
    # paradas da rota do Google Maps (latitude, longitude), na ordem
    "paradas": [(-22.8643963, -43.4666738), (-22.8627185, -43.4659276), (-22.8614686, -43.4678689),
                (-22.8618499, -43.4684131), (-22.8611922, -43.4692551), (-22.8617905, -43.4706204),
                (-22.8633991, -43.4690678), (-22.8628018, -43.468434), (-22.8635768, -43.4671122)],
    "margem": 135,           # até que distância da rota (m) entram ruas e áreas
    # largura (m) por tipo de via; o OSM não traz largura
    "largura": {"secondary": 11, "tertiary": 9, "tertiary_link": 7, "residential": 7.5, "service": 5},
    # grafia das placas, onde o OSM difere
    "nomes": {"Avenida Ministro Ari Franco": "Av. Min. Ary Franco", "Avenida Doutora Maria Estreta": "Av. Dra. Maria Estrela",
              "Avenida Doutora Maria Estrela": "Av. Dra. Maria Estrela", "Estrada da Água Branca": "Estr. da Água Branca"},
    # áreas: id do OSM -> tipo. 'campo' e 'quadra' viram retângulos orientados; 'praca' fica polígono
    "areas": {671535511: "praca", 520042674: "praca", 671535513: "quadra", 671535516: "campo"},
    # campos que o OSM não tem como área própria: um campo de terra dentro de uma praça, com folga (m)
    "campo_dentro": {520042674: 7},
}


def nome_curto(n, mapa):
    n = mapa.get(n, n)
    return n.replace("Rua ", "R. ").replace("Avenida ", "Av. ").replace("Estrada ", "Estr. ").replace("Travessa ", "Tv. ")


def main():
    F = FASE
    d = json.load(open(os.path.join(RAIZ, F["osm"]), encoding="utf-8"))
    nos = {e["id"]: (e["lat"], e["lon"]) for e in d["elements"] if e["type"] == "node"}
    lat0, lon0 = F["paradas"][0]
    ky = 111320.0
    kx = ky * math.cos(math.radians(lat0))
    P = {n: ((lo - lon0) * kx, (la - lat0) * ky) for n, (la, lo) in nos.items()}
    vias = [w for w in d["elements"] if w["type"] == "way" and w.get("tags", {}).get("highway") in F["largura"]]

    # ---- grafo das ruas e caminho mais curto entre as paradas
    G = collections.defaultdict(dict)
    segs = []
    for w in vias:
        ns = [n for n in w["nodes"] if n in P]
        for a, b in zip(ns, ns[1:]):
            L = math.dist(P[a], P[b])
            G[a][b] = (L, w["id"]); G[b][a] = (L, w["id"]); segs.append((a, b, w["id"]))
    via = {w["id"]: w for w in vias}

    def encaixa(x, y, chave):
        m = None
        for a, b, wid in segs:
            ax, ay = P[a]; bx, by = P[b]; dx, dy = bx - ax, by - ay; l2 = dx * dx + dy * dy
            t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) if l2 else 0
            px, py = ax + dx * t, ay + dy * t; dd = math.hypot(x - px, y - py)
            if m is None or dd < m[0]: m = (dd, a, b, wid, px, py)
        dd, a, b, wid, px, py = m
        P[chave] = (px, py)
        for o in (a, b):
            L = math.dist(P[chave], P[o]); G[chave][o] = (L, wid); G[o][chave] = (L, wid)
        return dd

    def caminho(a, b):
        D = {a: 0}; ant = {}; h = [(0, 0, a)]; c = 0
        while h:
            dd, _, u = heapq.heappop(h)
            if u == b: break
            if dd > D[u]: continue
            for v, (L, _w) in G[u].items():
                nd = dd + L
                if nd < D.get(v, 1e18): D[v] = nd; ant[v] = u; c += 1; heapq.heappush(h, (nd, c, v))
        r = [b]
        while r[-1] != a: r.append(ant[r[-1]])
        return r[::-1]

    chaves = []
    for i, (la, lo) in enumerate(F["paradas"]):
        k = "P%d" % (i + 1); chaves.append(k)
        dd = encaixa((lo - lon0) * kx, (la - lat0) * ky, k)
        print("%s encaixa a %.1f m de uma rua" % (k, dd))
    nosr = []
    for a, b in zip(chaves, chaves[1:]):
        r = caminho(a, b); nosr += r if not nosr else r[1:]
    # pontos da rota com a rua de cada trecho
    pts = [P[nosr[0]]]; ruas = []
    for u, v in zip(nosr, nosr[1:]):
        if math.dist(P[v], pts[-1]) < 0.3: continue
        pts.append(P[v]); ruas.append(G[u][v][1])
    # limpa: tira vai e volta (meia-volta) e pontos quase colineares muito próximos
    mudou = True
    while mudou:
        mudou = False
        for i in range(1, len(pts) - 1):
            a1 = math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0])
            a2 = math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0])
            da = abs((a2 - a1 + math.pi) % (2 * math.pi) - math.pi)
            curto = min(math.dist(pts[i], pts[i - 1]), math.dist(pts[i], pts[i + 1]))
            if da > math.radians(150) or (curto < 6 and da > math.radians(20)) or (curto < 2):
                # o trecho curto é um defeito do encaixe: some com o ponto do lado mais curto
                j = i if math.dist(pts[i], pts[i - 1]) <= math.dist(pts[i], pts[i + 1]) else i + 1
                if da > math.radians(150): j = i
                rm = j if 0 < j < len(pts) - 1 else i
                del pts[rm]; del ruas[rm - 1 if rm - 1 < len(ruas) else -1]
                mudou = True; break
    total = sum(math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1))
    trechos = []
    for i, wid in enumerate(ruas):
        t = via[wid]["tags"]; nm = nome_curto(t.get("name", ""), F["nomes"]); lg = F["largura"][t["highway"]]
        if trechos and trechos[-1]["nome"] == nm: continue
        trechos.append({"i": i, "nome": nm, "larg": lg})

    # ---- distância de um ponto à rota, para recortar o entorno
    def d_rota(x, y):
        m = 1e18
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            dx, dy = bx - ax, by - ay; l2 = dx * dx + dy * dy
            t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) if l2 else 0
            m = min(m, math.hypot(x - ax - dx * t, y - ay - dy * t))
        return m
    M = F["margem"]

    def recorta(linha):
        """pedaços da linha que ficam a menos de M da rota (amostrando a cada 4 m)"""
        out = []; cur = []
        for (ax, ay), (bx, by) in zip(linha, linha[1:]):
            L = math.hypot(bx - ax, by - ay); n = max(1, int(L / 4))
            for k in range(n + 1):
                x = ax + (bx - ax) * k / n; y = ay + (by - ay) * k / n
                if d_rota(x, y) <= M:
                    if not cur or math.dist(cur[-1], (x, y)) > 0.01: cur.append((x, y))
                else:
                    if len(cur) > 1: out.append(cur)
                    cur = []
        if len(cur) > 1: out.append(cur)
        # simplifica pontos colineares
        res = []
        for c in out:
            s = [c[0]]
            for i in range(1, len(c) - 1):
                a1 = math.atan2(c[i][1] - s[-1][1], c[i][0] - s[-1][0]); a2 = math.atan2(c[i + 1][1] - c[i][1], c[i + 1][0] - c[i][0])
                if abs((a2 - a1 + math.pi) % (2 * math.pi) - math.pi) > math.radians(2): s.append(c[i])
            s.append(c[-1]); res.append(s)
        return res

    ruas_out = []
    for w in vias:
        t = w["tags"]; linha = [P[n] for n in w["nodes"] if n in P]
        for c in recorta(linha):
            ruas_out.append({"nome": nome_curto(t.get("name", ""), F["nomes"]), "larg": F["largura"][t["highway"]],
                             "pts": [[round(x, 1), round(y, 1)] for x, y in c]})
    agua = []
    for w in d["elements"]:
        if w["type"] == "way" and w.get("tags", {}).get("waterway"):
            linha = [P[n] for n in w["nodes"] if n in P]
            for c in recorta(linha):
                agua.append({"nome": w["tags"].get("name", ""), "larg": 7, "pts": [[round(x, 1), round(y, 1)] for x, y in c]})

    # ---- áreas
    def retangulo(poly):
        """retângulo orientado de um polígono de 4 cantos: centro, meias medidas, ângulo do lado maior"""
        p = poly[:4]
        cx = sum(a for a, b in p) / 4; cy = sum(b for a, b in p) / 4
        l1 = (math.dist(p[0], p[1]) + math.dist(p[2], p[3])) / 2; l2 = (math.dist(p[1], p[2]) + math.dist(p[3], p[0])) / 2
        e = (p[1][0] - p[0][0], p[1][1] - p[0][1]) if l1 >= l2 else (p[2][0] - p[1][0], p[2][1] - p[1][1])
        return {"c": [round(cx, 1), round(cy, 1)], "m": [round(max(l1, l2) / 2, 1), round(min(l1, l2) / 2, 1)], "ang": round(math.degrees(math.atan2(e[1], e[0])), 1)}
    areas = []
    for w in d["elements"]:
        if w["type"] != "way" or w["id"] not in F["areas"]: continue
        tipo = F["areas"][w["id"]]; poly = [P[n] for n in w["nodes"] if n in P]
        if poly[0] == poly[-1]: poly = poly[:-1]
        if tipo == "praca":
            areas.append({"tipo": "praca", "osm": w["id"], "pts": [[round(x, 1), round(y, 1)] for x, y in poly]})
            if w["id"] in F["campo_dentro"] and len(poly) == 4:
                r = retangulo(poly); f = F["campo_dentro"][w["id"]]
                r["m"] = [round(r["m"][0] - f, 1), round(r["m"][1] - f, 1)]
                areas.append(dict(tipo="campo", osm=w["id"], **r))
        else:
            if len(poly) != 4: print("aviso: área %d não tem 4 cantos (%d)" % (w["id"], len(poly)))
            areas.append(dict(tipo=tipo, osm=w["id"], **retangulo(poly)))
    areas.sort(key=lambda a: 0 if a["tipo"] == "praca" else 1)

    fase = {"id": F["id"], "origem": [lat0, lon0], "fonte": "© colaboradores do OpenStreetMap (ODbL)",
            "rota": [[round(x, 1), round(y, 1)] for x, y in pts], "trechos": trechos,
            "ruas": ruas_out, "agua": agua, "areas": areas}
    js = ("// ==== %s ====\n// gerado por tools/osm2fase.py. Metros; x leste, y norte; origem na largada.\n"
          "// Dados de ruas e áreas: © colaboradores do OpenStreetMap (ODbL).\n"
          "GEO.%s = %s;\nSTAGE_SCRIPTS.%s = geoScript(GEO.%s);\n") % (os.path.basename(F["saida"]), F["id"], json.dumps(fase, ensure_ascii=False, separators=(",", ":")), F["id"], F["id"])
    open(os.path.join(RAIZ, F["saida"]), "w", encoding="utf-8").write(js)
    print("rota: %.0f m, %d pontos, %d trechos" % (total, len(pts), len(trechos)))
    for t in trechos: print("  a partir do ponto %2d: %-26s %.1f m de largura" % (t["i"], t["nome"], t["larg"]))
    print("ruas no entorno: %d pedaços, %.0f m; água: %d pedaços" % (len(ruas_out), sum(sum(math.dist(r["pts"][i], r["pts"][i + 1]) for i in range(len(r["pts"]) - 1)) for r in ruas_out), len(agua)))
    for a in areas: print("  área", {k: v for k, v in a.items() if k != "pts"}, ("%d cantos" % len(a["pts"])) if "pts" in a else "")
    print(F["saida"], len(js.encode()), "bytes")


if __name__ == "__main__":
    main()
