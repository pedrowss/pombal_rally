#!/usr/bin/env python3
"""Junta src/ de volta num único index.html (o formato que o artifact usa).

Gera também dist/admin.html: o catálogo de componentes, com os mesmos módulos do jogo.
"""
import os, shutil
here=os.path.dirname(os.path.abspath(__file__))
s=lambda p: open(os.path.join(here,'src',p),encoding='utf-8').read()
order=[l.strip() for l in s('js/ORDER.txt').splitlines() if l.strip()]
html=s('head.html')+''.join(s('js/'+f) for f in order)+s('tail.html')
os.makedirs(os.path.join(here,'dist'),exist_ok=True)
open(os.path.join(here,'dist','index.html'),'w',encoding='utf-8').write(html)
print('dist/index.html', len(html.encode()), 'bytes')
# ícones e imagem de prévia: precisam ser arquivos, porque os aplicativos de mensagem não leem imagem embutida
for f in sorted(os.listdir(os.path.join(here,'site'))): shutil.copyfile(os.path.join(here,'site',f),os.path.join(here,'dist',f))

# ---- admin.html ----
# Módulos do jogo que o admin não carrega: os dois blobs em base64 e o que liga o jogo
# (menus, laço principal, galeria). O resto entra como está, na ordem do ORDER.txt,
# então modelos, carros e países novos aparecem no catálogo sem mexer aqui.
ADMIN_FORA={'61_voice.js','95_cover.js','70_ui.js','90_main.js','99_gallery.js'}
adm=os.path.join(here,'src','admin')
if os.path.isfile(os.path.join(adm,'admin.html')):
    # um <script> por módulo: se um deles estiver quebrado, os outros ainda carregam
    mods=''.join('<script data-modulo="%s">\n%s\n</script>\n'%(f,s('js/'+f)) for f in order if f not in ADMIN_FORA)
    js=''.join('<script data-admin="%s">\n%s\n</script>\n'%(f,s('admin/'+f)) for f in sorted(os.listdir(adm)) if f.endswith('.js'))
    css=''.join(s('admin/'+f) for f in sorted(os.listdir(adm)) if f.endswith('.css'))
    out=s('admin/admin.html').replace('/*__CSS__*/',css).replace('<!--__MODULOS__-->',mods).replace('<!--__ADMIN_JS__-->',js)
    open(os.path.join(here,'dist','admin.html'),'w',encoding='utf-8').write(out)
    print('dist/admin.html', len(out.encode()), 'bytes')
