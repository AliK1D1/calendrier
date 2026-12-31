HEAD=open('head.css').read().split('/* ---------- scène 1')[0].replace('height:1920px','height:1350px')
CSS=r"""
.sl{position:relative;width:1080px;height:1350px;overflow:hidden;background:#14233F;background-image:radial-gradient(rgba(255,255,255,.08) 3px,transparent 3px);background-size:48px 48px}

.num{position:absolute;left:150px;top:90px;font:800 230px/1 Brico;color:var(--c);-webkit-text-stroke:6px #14233F;paint-order:stroke fill;text-shadow:0 10px 0 #14233F}
.ti{position:absolute;left:150px;right:70px;top:360px;font:800 96px/1.04 Brico,'Noto Color Emoji';color:#fff;letter-spacing:-1px}
.ti em{font-style:normal;color:#14233F;background:var(--c);padding:0 14px;border-radius:14px}
.chat{position:absolute;left:150px;right:70px;top:760px;background:#fff;border-radius:40px;padding:30px 34px;box-shadow:0 12px 0 #000;border:5px solid #FFE45C}
.who{font:500 34px Inst;color:#8A8A92;margin:4px 0 4px 20px}
.b{display:inline-block;max-width:760px;background:#E9E9EB;color:#111;border-radius:40px;padding:20px 32px;font:400 54px/1.2 Inst,'Noto Color Emoji'}
.me{text-align:right}.me .b{background:#2C7BF6;color:#fff}
.rx{display:inline-block;font:400 46px 'Noto Color Emoji';background:#fff;border-radius:30px;padding:0 8px;box-shadow:0 2px 6px rgba(0,0,0,.2);margin:-14px 0 0 30px;position:relative}
.sep{text-align:center;font:600 50px Inst;color:#8A8A92;padding:8px 0 14px}
.note{position:absolute;right:70px;bottom:80px;font:700 74px Hand,'Noto Color Emoji';color:#FF9EC7;transform:rotate(-4deg)}
.big{position:absolute;left:150px;right:70px;top:250px;font:800 118px/1.02 Brico,'Noto Color Emoji';color:#fff;letter-spacing:-2px}
.big em{font-style:normal;color:#14233F;background:#FFE45C;padding:0 14px;border-radius:16px}
.sw{position:absolute;right:70px;bottom:90px;font:700 84px Hand;color:#8FB4EE;transform:rotate(-4deg)}
.pg{position:absolute;right:60px;top:50px;font:600 34px Inst;color:#8FB4EE}
"""
S=[]
S.append('<div class="sl"><div class="pg">1/7</div><div class="big">Les 5 étapes pour planifier une sortie de <em>gang</em> 🫠</div><div class="sw">glisse →</div></div>')
items=[
 ('#FFE45C','Quelqu\'un écrit<br>« on devrait <em>se voir</em>! »','<div class="who">Maya</div><div class="b">on devrait se voir bientôt!! 🥺</div>','(le début de la fin)'),
 ('#FF9EC7','Tout le monde<br>dit <em>OUI</em> 😍','<div class="who">Sam</div><div class="b">OUI</div><div class="who">Léo</div><div class="b">tellement 😍</div>','(personne propose de date)'),
 ('#8FE3B5','Quelqu\'un propose<br><em>un jour</em>','<div class="me"><div class="b">samedi?</div></div><div class="who">Jade</div><div class="b">ah moi je travaille</div>','(3 personnes peuvent pas)'),
 ('#8FB4EE','Le chat devient<br><em>silencieux</em> 🦗','<div class="sep">Vu par 5</div><div class="sep">· · ·</div>','(pendant 2 semaines)'),
 ('#FFB86B','« On se <em>redit</em> ça »','<div class="who">Maya</div><div class="b">on se redit ça!! 🥰</div>','(on se l\'est jamais redit)'),
]
for i,(c,ti,chat,note) in enumerate(items):
    S.append(f'<div class="sl" style="--c:{c}"><div class="pg">{i+2}/7</div><div class="num">{i+1}</div><div class="ti">{ti}</div><div class="chat">{chat}</div><div class="note">{note}</div></div>')
S.append('<div class="sl"><div class="pg">7/7</div><div class="big">Pis ça recommence en <em>janvier</em> 🔁<br><br>Ta gang est rendue à quelle étape?</div><div class="sw">(sois honnête)</div></div>')
html=HEAD+CSS+'</style></head><body>'+''.join(f'<div id="s{i}" style="position:absolute;left:0;top:0;display:none">{x}</div>' for i,x in enumerate(S))+'</body></html>'
open('caro2.html','w').write(html)
