import json,sys
HEAD=open('head.css').read().split('<style>')[0]+'<style>'+open('head.css').read().split('<style>')[1].split('/* ---------- scène 1')[0]
CSS=r"""
#stage{background:#fff}#band{position:absolute;left:0;right:0;top:280px;height:320px;background:#fff;z-index:7;border-bottom:2px solid #F0F0F3}
#sb{position:absolute;left:0;right:0;top:0;height:90px;display:flex;justify-content:space-between;align-items:center;padding:0 60px;font:600 38px Inst;color:#111;z-index:6;background:#F7F7F9}
#hd{position:absolute;left:0;right:0;top:90px;height:190px;background:#F7F7F9;border-bottom:2px solid #E3E3E8;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px}
#hd .back{position:absolute;left:40px;top:60px;font:400 64px Inst;color:#2C7BF6}
.avs{display:flex}
.av{width:78px;height:78px;border-radius:50%;border:4px solid #F7F7F9;display:flex;align-items:center;justify-content:center;color:#fff;font:700 34px Brico;margin-left:-20px}
.avs .av:first-child{margin-left:0}
#hd b{font:600 34px Inst;color:#111}
#msgs{position:absolute;left:0;right:0;top:600px;bottom:150px;overflow:hidden}#inner{padding:0 34px 24px}
.m{display:flex;flex-direction:column;align-items:flex-start;padding-top:14px;transform-origin:left bottom}
.m.me{align-items:flex-end;transform-origin:right bottom}
.m .who{font:500 34px Inst;color:#8A8A92;margin:6px 0 4px 26px}
.m .b{max-width:800px;background:#E9E9EB;color:#111;border-radius:44px;padding:22px 34px;font:400 58px/1.22 Inst,'Noto Color Emoji'}
.m.me .b{background:#2C7BF6;color:#fff}
.m .rx{font:400 44px 'Noto Color Emoji';margin:-18px 10px 0 0;background:#fff;border-radius:30px;padding:0 8px;box-shadow:0 2px 6px rgba(0,0,0,.15);z-index:2}
.sep{text-align:center;font:600 34px Inst;color:#8A8A92;padding:26px 0 6px}
.seen{text-align:right;font:500 32px Inst;color:#8A8A92;padding:6px 14px 0}
.typing .b{display:flex;gap:12px;padding:30px 36px}
.typing i{width:18px;height:18px;border-radius:50%;background:#9A9AA2;display:block}
#bar{position:absolute;left:0;right:0;bottom:0;height:150px;background:#F7F7F9;border-top:2px solid #E3E3E8;display:flex;align-items:center;padding:0 34px;gap:22px;z-index:5}
#bar .plus{width:70px;height:70px;border-radius:50%;background:#E3E3E8;color:#8A8A92;font:400 56px/70px Inst;text-align:center}
#bar .in{flex:1;height:80px;border:2px solid #D0D0D6;border-radius:40px;font:400 38px/76px Inst;color:#A0A0A8;padding:0 30px}
#pov{position:absolute;left:30px;right:30px;top:310px;z-index:8;text-align:center;white-space:nowrap}
#pov span{display:inline;background:#fff;color:#000;font:800 68px/1.34 Brico,'Noto Color Emoji';padding:8px 22px;border-radius:18px;-webkit-box-decoration-break:clone;box-decoration-break:clone;box-shadow:0 8px 24px rgba(0,0,0,.25)}
#tease{position:absolute;right:60px;z-index:8;font:700 76px Hand,'Noto Color Emoji';color:#E0245E;transform:rotate(-6deg);text-shadow:0 3px 0 #fff,0 -3px 0 #fff,3px 0 0 #fff,-3px 0 0 #fff}
#big{position:absolute;left:0;right:0;top:760px;text-align:center;font:400 300px 'Noto Color Emoji';z-index:9;opacity:0}
"""
JS=r"""
const $=s=>document.querySelector(s);
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const P=(t,s,d)=>clamp((t-s)/d);
const back=x=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)};
const ms=[...document.querySelectorAll('[data-t]')];
window.render=function(t){
  ms.forEach(m=>{const s=+m.dataset.t,e=m.dataset.e?+m.dataset.e:1e9;const on=t>=s&&t<e;m.style.display=on?'':'none';
    if(on){const k=s<=0?1:P(t,s,.22);m.style.transform=`scale(${.6+.4*back(k)})`;m.style.opacity=clamp(k*3)}});
  const box=$('#msgs'),inn=$('#inner'); const off=Math.min(0,box.clientHeight-inn.scrollHeight); const prev=window._off??off; const o=prev+(off-prev)*1; inn.style.transform=`translateY(${o}px)`;
  const te=$('#tease'); const k=P(t,TE,.3); te.style.opacity=clamp(k*3); te.style.transform=`rotate(-6deg) scale(${.6+.4*back(k)})`;
  const g=$('#big'); const kb=P(t,BIG,.25); g.style.opacity=clamp(kb*3); g.style.transform=`scale(${.4+.6*back(kb)}) rotate(${-8+4*Math.sin(t*6)}deg)`;
};
"""
def build(c):
    F=0.81
    c['items']=[tuple(round(v*F,2) if isinstance(v,float) or (isinstance(v,int) and not isinstance(v,bool) and i>1) else v for i,v in enumerate(it)) for it in c['items']]
    items=''
    for it in c['items']:
        typ=it[0]
        if typ=='sep': items+=f'<div class="sep" data-t="{it[2]}">{it[1]}</div>'
        elif typ=='seen': items+=f'<div class="seen" data-t="{it[2]}">{it[1]}</div>'
        elif typ=='typing':
            _,who,s,e=it; items+=f'<div class="m typing{" me" if who=="me" else ""}" data-t="{s}" data-e="{e}"><div class="b"><i></i><i></i><i></i></div></div>'
        else:
            who,txt,s=it[0],it[1],it[2]; rx=it[3] if len(it)>3 else ''
            if who=='me': items+=f'<div class="m me" data-t="{s}"><div class="b">{txt}</div>{f"<div class=rx>{rx}</div>" if rx else ""}</div>'
            else:
                col=c['cols'][who]; items+=f'<div class="m" data-t="{s}"><div class="who">{who}</div><div class="b">{txt}</div>{f"<div class=rx>{rx}</div>" if rx else ""}</div>'
    avs=''.join(f'<div class="av" style="background:{v}">{k[0]}</div>' for k,v in list(c['cols'].items())[:c.get('nav',3)])
    html=HEAD+CSS+f"""</style></head><body><div id="stage">
<div id="sb"><span>{c['clock']}</span><span>▂▄▆ ▮</span></div>
<div id="hd"><div class="back">‹</div><div class="avs">{avs}</div><b>{c['group']} ›</b></div>
<div id="band"></div><div id="msgs"><div id="inner">{items}</div></div>
<div id="bar"><div class="plus">+</div><div class="in">Message</div></div>
<div id="pov"><span>{c['pov']}</span></div>
<div id="tease" style="top:{c.get('teasetop',505)}px">{c['tease']}</div>
<div id="big">{c['big']}</div>
</div><script>const TE={c['te']},BIG={c['bigt']};{JS}window.render(0);</script></body></html>"""
    open(c['name']+'.html','w').write(html)
C={'Maya':'#B3338A','Sam':'#2C5FA9','Léo':'#1F8F5F','Jade':'#E8A127'}
R=[
dict(name='povA',clock='22:47',group='La gang 🍕',cols=C,
 pov='POV : t\'as proposé un souper<br>de gang… le 3 décembre',tease='attends la fin 💀',te=2.0,big='💀',bigt=8.3,
 items=[('sep','Jeu. 3 déc. 19:02',0),('me','souper de gang vendredi?? 🍝',0),('Maya','OUIII',0),('Sam','jsp faut je check',1.3),('Léo','moi samedi plutôt',2.6),
  ('Maya','ah samedi je peux pas 😭',3.8),('Sam','dimanche?',4.9),('Léo','dimanche j\'ai un shift',6.0),('typing','Maya',6.9,7.6),('Maya','on se redit ça!',7.6,'👍'),
  ('sep','Aujourd\'hui 22:46',8.7),('me','donc c\'est un souper de Noël maintenant',9.2)]),
dict(name='povB',nav=4,clock='21:12',group='Fin de session 🎉',cols=C,
 pov='POV : c\'est toi qui as fait<br>le sondage pour le party',tease='attends la fin 💀',te=2.0,big='🫠',bigt=8.3,
 items=[('sep','Mar. 8 déc. 20:15',0),('me','📊 SONDAGE : party de fin de session<br>🗳️ Ven. 19 h : 1 vote<br>🗳️ Sam. 20 h : 0<br>🗳️ Dim. 18 h : 0',0),('seen','Vu par 7',0),
  ('sep','Mercredi',1.4),('me','votez svp 🙏',1.8),('seen','Vu par 7',2.4),
  ('sep','Jeudi',3.6),('me','allo??? 😭',4.0),('typing','Sam',5.0,6.0),('Sam','c\'est quand déjà?',6.0),
  ('Jade','moi chu down n\'importe quand',7.2),('Léo','ça marche pas pour moi ven',8.3),('me','IL Y A UN SONDAGE',9.3)]),
]
for c in R: build(c)
print('ok')
