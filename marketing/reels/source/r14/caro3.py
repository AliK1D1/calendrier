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

CSS2=r"""
.said{position:absolute;left:90px;right:90px;top:230px}
.lbl{font:800 40px Brico;letter-spacing:3px;color:#8FB4EE;margin:0 0 18px 10px}
.mean{position:absolute;left:90px;right:90px;top:760px}
.mean .box{background:var(--c);color:#14233F;border-radius:40px;padding:34px 40px;font:800 70px/1.1 Brico,'Noto Color Emoji';box-shadow:0 12px 0 #000}
.arrow{position:absolute;left:0;right:0;top:600px;text-align:center;font:800 110px Brico;color:#fff}
.xph{position:absolute;left:150px;width:780px;top:330px;height:640px;background:#F3F6FB;border:12px solid #0A1A38;border-radius:70px;overflow:hidden}
.xph .t{position:absolute;left:44px;top:60px;font:800 52px Brico;color:#14233F}
.xph .s{position:absolute;left:46px;top:126px;font:600 30px Inst;color:#56627A}
.xres{position:absolute;left:34px;right:34px;top:200px;background:#fff;border:6px solid #1F8F5F;border-radius:36px;padding:30px 34px}
.xres .k{font:700 30px Inst;color:#1F8F5F;letter-spacing:2px}.xres .d{font:800 70px Brico;color:#14233F;margin-top:4px}
.xres .n{font:700 42px Inst;color:#1F8F5F;margin-top:4px}.xres .bt{margin-top:22px;background:#2C5FA9;color:#fff;text-align:center;font:800 38px Brico;padding:20px;border-radius:24px}
.xh{position:absolute;left:60px;right:60px;top:90px;text-align:center;color:#fff;font:800 74px/1.05 Brico}.xh em{font-style:normal;color:#FFE45C}
.xs{position:absolute;left:60px;right:60px;top:1000px;text-align:center;color:#fff;font:700 44px/1.3 Inst}.xs b{color:#FFE45C;font-family:Brico}
.xf{position:absolute;left:0;right:0;top:1235px;text-align:center;font:700 64px Hand;color:#FFE45C}
"""
CSS=CSS+CSS2
S=[]
S.append('<div class="sl"><div class="pg">1/7</div><div class="big">Ce que ta gang <em>dit</em><br>vs ce que ça<br><em>veut dire</em> 🫠</div><div class="sw">glisse →</div></div>')
items=[('#FFE45C','Maya','on devrait se voir bientôt!! 🥺','On se verra pas avant mars.'),
 ('#FF9EC7','Sam','je check mon horaire pis je te reviens','Tu n\'auras jamais de réponse. 👻'),
 ('#8FE3B5','Léo','je vais essayer de passer!','Je passerai pas.'),
 ('#8FB4EE','Jade','choisissez, ça me dérange pas 😊','Je vais chialer peu importe le choix.'),
 ('#FFB86B',None,'Vu par 5','On a toute lu. Personne répond. 🦗')]
for i,(c,who,said,mean) in enumerate(items):
    bub=f'<div class="who">{who}</div><div class="b">{said}</div>' if who else f'<div class="sep">{said}</div>'
    S.append(f'<div class="sl" style="--c:{c}"><div class="pg">{i+2}/7</div><div class="said"><div class="lbl">CE QU\'ILS DISENT</div><div class="chat" style="position:static">{bub}</div></div><div class="arrow">↓</div><div class="mean"><div class="lbl">CE QUE ÇA VEUT DIRE</div><div class="box">{mean}</div></div></div>')
S.append('<div class="sl" style="background:linear-gradient(180deg,#14233F,#2C5FA9)"><div class="pg">7/7</div><div class="xh">Freecrew trouve <em>quand</em><br>toute ta gang est libre</div><div class="xph"><div class="t">Freecrew</div><div class="s">Les horaires de ta gang</div><div class="xres"><div class="k">MOMENT TROUVÉ</div><div class="d">Sam. 9 janv. · 15 h</div><div class="n">✅ 5/5 libres</div><div class="bt">Proposer à la gang</div></div></div><div class="xs">Chacun met son horaire → <b>l\'app trouve le moment</b><br>Pus besoin de décoder le chat.</div><div class="xf">C\'est gratuit ✦ essaie-la</div></div>')
html=HEAD+CSS+'</style></head><body>'+''.join(f'<div id="s{i}" style="position:absolute;left:0;top:0;display:none">{x}</div>' for i,x in enumerate(S))+'</body></html>'
open('caro3.html','w').write(html)
print('ok')
