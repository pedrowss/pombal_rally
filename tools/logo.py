#!/usr/bin/env python3
"""Desenha o logo (o pombo no carro, 32 x 32 pixels) e grava os ícones em site/.

Precisa do Pillow. A imagem de prévia é feita depois, por tools/previa.js.
"""
import os
from PIL import Image, ImageDraw
SITE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'site')
CONTORNO, FUNDO = '#161422', '#ffd23f'
CINZA, CLARO, ESCURO = '#8d97aa', '#b9c1cf', '#5b6478'
VERDE, ROXO = '#2fa37c', '#8a5cc0'
LARANJA, SOMBRA, PAPEL = '#ff5a1f', '#c93c12', '#f3f0e6'


def desenho():
    im = Image.new('RGBA', (32, 32)); d = ImageDraw.Draw(im)
    R = lambda x0, y0, x1, y1, c: d.rectangle((x0, y0, x1, y1), fill=c)
    # cauda e corpo
    d.polygon([(3, 12), (4, 11), (12, 14), (12, 18), (8, 18)], fill=ESCURO)
    d.polygon([(9, 15), (13, 11), (20, 11), (21, 18), (9, 18)], fill=CINZA)
    d.polygon([(9, 15), (13, 13), (15, 15), (13, 18), (9, 18)], fill=CLARO)
    R(10, 16, 14, 16, ESCURO)
    # pescoço que brilha
    R(14, 10, 20, 11, VERDE); R(14, 12, 21, 13, ROXO); R(15, 14, 21, 14, VERDE)
    # cabeça, olho e bico
    R(15, 2, 19, 2, CINZA); R(14, 3, 20, 3, CINZA); R(13, 4, 21, 8, CINZA); R(14, 9, 20, 9, CINZA)
    R(15, 3, 18, 3, CLARO); R(14, 4, 15, 5, CLARO)
    R(17, 4, 19, 6, '#ff8a3c'); R(18, 5, 19, 6, CONTORNO)
    R(22, 6, 22, 6, PAPEL); R(22, 7, 24, 7, '#4a4552'); R(22, 8, 23, 8, '#35313f')
    # carro
    R(3, 18, 24, 18, LARANJA); R(2, 19, 28, 19, LARANJA); R(2, 20, 29, 24, LARANJA); R(2, 24, 29, 25, SOMBRA)
    R(24, 14, 24, 18, '#9fdcf0'); R(25, 16, 25, 18, '#9fdcf0')
    R(2, 21, 29, 22, PAPEL); R(28, 20, 29, 21, '#fff3b0'); R(2, 20, 2, 21, '#d9372e')
    d.ellipse((12, 18, 18, 24), fill=PAPEL)
    R(15, 19, 15, 23, CONTORNO); R(14, 20, 14, 20, CONTORNO)
    # rodas
    for x in (4, 20):
        d.ellipse((x, 22, x + 7, 29), fill=CONTORNO); R(x + 2, 24, x + 5, 27, '#cdd3da'); R(x + 3, 25, x + 4, 26, ESCURO)
    # contorno de um pixel, como nos modelos do jogo
    a = im.load(); fora = [(x, y) for y in range(32) for x in range(32) if not a[x, y][3] and any(
        0 <= x + i < 32 and 0 <= y + j < 32 and a[x + i, y + j][3] for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
    for p in fora: im.putpixel(p, (22, 20, 34, 255))
    return im


def quadro(im, lado, escala):
    """O desenho centralizado em um quadrado amarelo (o celular arredonda os cantos)."""
    q = Image.new('RGB', (lado, lado), FUNDO); g = im.resize((32 * escala,) * 2, Image.NEAREST); m = (lado - 32 * escala) // 2
    q.paste(g, (m, m), g); return q


if __name__ == '__main__':
    im = desenho(); os.makedirs(SITE, exist_ok=True); s = lambda n: os.path.join(SITE, n)
    im.resize((512, 512), Image.NEAREST).save(s('logo.png'), optimize=True)
    im.save(s('icone-32.png'), optimize=True)
    im.save(s('favicon.ico'), sizes=[(16, 16), (32, 32)])
    quadro(im, 180, 5).save(s('icone-180.png'), optimize=True)
    quadro(im, 192, 5).save(s('icone-192.png'), optimize=True)
