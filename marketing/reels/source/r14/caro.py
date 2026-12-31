HEAD=open('head.css').read().split('/* ---------- scène 1')[0].replace('height:1920px','height:1350px')
CSS=r"""
.sl{position:relative;width:1080px;height:1350px;overflow:hidden;background:#FBF6EC;background-image:linear-gradient(rgba(44,95,169,.09) 2px,transparent 2px);background-size:100% 58px}
.sl::before{content:'';position:absolute;left:120px;top:0;bottom:0;width:3px;background:rgba(224,36,94,.28)}
.num{position:absolute;left:150px;top:90px;font:800 230px/1 Brico;color:var(--c);-webkit-text-stroke:6px #14233F;paint-order:stroke fill;text-shadow:0 10px 0 #14233F}
.ti{position:absolute;left:150px;right:70px;top:360px;font:800 96px/1.04 Brico,'Noto Color Emoji';color:#14233F;letter-spacing:-1px}
.ti em{font-style:normal;background:var(--c);padding:0 14px;border-radius:14px}
.chat{position:absolute;left:150px;right:70px;top:760px;background:#fff;border-radius:40px;padding:30px 34px;box-shadow:0 12px 0 #14233F;border:5px solid #14233F}
.who{font:500 34px Inst;color:#8A8A92;margin:4px 0 4px 20px}
.b{display:inline-block;max-width:760px;background:#E9E9EB;color:#111;border-radius:40px;padding:20px 32px;font:400 54px/1.2 Inst,'Noto Color Emoji'}
.me{text-align:right}.me .b{background:#2C7BF6;color:#fff}
.rx{display:inline-block;font:400 46px 'Noto Color Emoji';background:#fff;border-radius:30px;padding:0 8px;box-shadow:0 2px 6px rgba(0,0,0,.2);margin:-14px 0 0 30px;position:relative}
.sep{text-align:center;font:600 34px Inst;color:#8A8A92;padding:8px 0 14px}
.note{position:absolute;right:70px;bottom:80px;font:700 74px Hand,'Noto Color Emoji';color:#E0245E;transform:rotate(-4deg)}
.big{position:absolute;left:150px;right:70px;top:250px;font:800 118px/1.02 Brico,'Noto Color Emoji';color:#14233F;letter-spacing:-2px}
.big em{font-style:normal;background:#FFE45C;padding:0 14px;border-radius:16px}
.sw{position:absolute;right:70px;bottom:90px;font:700 84px Hand;color:#2C5FA9;transform:rotate(-4deg)}
.pg{position:absolute;right:60px;top:50px;font:600 34px Inst;color:#8A8A92}
"""
S=[]
S.append('<div class="sl"><div class="pg">1/7</div><div class="big">Les 5 amis de <em>CHAQUE</em> groupe chat quand tu proposes une sortie 👀</div><div class="sw">glisse →</div></div>')
items=[
 ('#FFE45C','Celui qui répond<br>« <em>ça dépend</em> » 🤷','<div class="who">Sam</div><div class="b">ça dépend c\'est quand</div>','(c\'est jamais le bon moment)'),
 ('#FF9EC7','Celle qui met 👍<br>pis vient <em>jamais</em>','<div class="me"><div class="b">on se voit samedi? 🍕</div></div><div class="me"><span class="rx">👍</span></div>','(le 👍 c\'est pas un oui)'),
 ('#8FE3B5','Celui qui répond<br><em>3 jours</em> plus tard','<div class="sep">Vendredi 23:58</div><div class="who">Léo</div><div class="b">lol oui!! c\'est quand?</div>','(la sortie, c\'était mardi)'),
 ('#8FB4EE','Celle qui veut<br>un <em>sondage</em>','<div class="who">Jade</div><div class="b">faites un sondage!! 📊</div>','(vote jamais au sondage)'),
 ('#FFB86B','Toi, qui <em>organises</em><br>tout 🫡','<div class="me"><div class="b">bon. jeudi 18 h. qui est down?</div></div><div class="sep">Vu par 6</div>','(personne te remercie)'),
]
for i,(c,ti,chat,note) in enumerate(items):
    S.append(f'<div class="sl" style="--c:{c}"><div class="pg">{i+2}/7</div><div class="num">{i+1}</div><div class="ti">{ti}</div><div class="chat">{chat}</div><div class="note">{note}</div></div>')
S.append('<div class="sl"><div class="pg">7/7</div><div class="big">T\'es lequel? 👇<br><br><em>Tague</em> ta gang au complet.</div><div class="sw">(on sait que t\'es le #5)</div></div>')
html=HEAD+CSS+'</style></head><body>'+''.join(f'<div id="s{i}" style="position:absolute;left:0;top:0;display:none">{x}</div>' for i,x in enumerate(S))+'</body></html>'
open('caro.html','w').write(html)
