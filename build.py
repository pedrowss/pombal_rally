#!/usr/bin/env python3
"""Junta src/ de volta num único index.html (o formato que o artifact usa)."""
import os
here=os.path.dirname(os.path.abspath(__file__))
s=lambda p: open(os.path.join(here,'src',p),encoding='utf-8').read()
order=[l.strip() for l in s('js/ORDER.txt').splitlines() if l.strip()]
html=s('head.html')+''.join(s('js/'+f) for f in order)+s('tail.html')
os.makedirs(os.path.join(here,'dist'),exist_ok=True)
open(os.path.join(here,'dist','index.html'),'w',encoding='utf-8').write(html)
print('dist/index.html', len(html.encode()), 'bytes')
