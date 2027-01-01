HEAD=open('head.css').read().split('/* ---------- scène 1')[0]
CSS=r"""
#stage{background:radial-gradient(circle at 50% 0%,#1E3A78 0%,#0B1530 70%)}
.cf{position:absolute;width:16px;height:30px;border-radius:4px;opacity:.5}
#ttl{position:absolute;left:40px;right:40px;top:110px;text-align:center;color:#fff;font:800 92px/1.02 Brico,'Noto Color Emoji';letter-spacing:-2px}
#ttl em{font-style:normal;color:#F5C84C}
.hd{position:absolute;top:340px;width:470px;text-align:center;font:800 54px Brico,'Noto Color Emoji';color:#F5C84C}
.row{position:absolute;left:40px;right:40px;height:270px}
.l,.r{position:absolute;top:0;bottom:0;width:480px;border-radius:40px;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px 30px;box-sizing:border-box}
.l{left:0;background:#fff;color:#0B1530;font:700 60px/1.12 Inst,'Noto Color Emoji'}
.r{right:0;background:#F5C84C;color:#0B1530;font:800 62px/1.08 Brico,'Noto Color Emoji';box-shadow:0 10px 0 #8A6A12}
.ar{position:absolute;left:470px;width:60px;top:100px;text-align:center;font:800 60px Brico;color:#F5C84C}
#hand{position:absolute;left:0;right:0;top:1720px;text-align:center;font:700 86px Hand,'Noto Color Emoji';color:#fff}
.flash{position:absolute;inset:0;background:#fff;opacity:0;z-index:50}
"""
JS=r"""
const $=s=>document.querySelector(s);const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));const P=(t,s,d)=>clamp((t-s)/d);
const eo=x=>1-Math.pow(1-x,3);const back=x=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)};
const L=[0.15,2.9,5.5,8.0],R=[1.3,4.1,6.7,9.2],H=10.4;
const cf=[...document.querySelectorAll('.cf')];
window.render=function(t){
 cf.forEach((c,i)=>{const y=((t*(60+i*7)+i*137)%1750)+300;c.style.transform=`translate(0,${y}px) rotate(${t*(90+i*13)}deg)`});
 $('#ttl').style.transform=`scale(${1+.02*Math.sin(t*3)})`;
 [...document.querySelectorAll('.l')].forEach((e,i)=>{const k=P(t,L[i],.3);e.style.display=t>=L[i]?'':'none';e.style.opacity=clamp(k*3);e.style.transform=`translateX(${(1-eo(k))*-600}px)`});
 [...document.querySelectorAll('.r')].forEach((e,i)=>{const k=P(t,R[i],.28);e.style.display=t>=R[i]?'':'none';e.style.opacity=clamp(k*3);e.style.transform=`scale(${1.8-.8*back(k)}) rotate(${(1-k)*8+ (i%2?2:-2)}deg)`});
 [...document.querySelectorAll('.ar')].forEach((e,i)=>{e.style.display=t>=R[i]-.4?'':'none'});
 let f=0;R.forEach(s=>{if(t>=s&&t<s+.15)f=1-(t-s)/.15});$('.flash').style.opacity=f*.5;
 const sh=R.some(s=>t>s&&t<s+.3);$('#stage').style.transform=sh?`translate(${Math.sin(t*95)*10}px,0)`:'';
 const h=P(t,H,.3);$('#hand').style.opacity=clamp(h*3);$('#hand').style.transform=`rotate(-3deg) scale(${.6+.4*back(h)})`;
};
"""
rows=[("« On se voit toutes les semaines! »","Groupe chat : silence 🦗"),
      ("« On fait un souper le 5 »","Le 5 : personne s'en souvient 💀"),
      ("« J'te texte demain, promis »","Vu à 14 h 32 👀"),
      ("« Ok, on le met dans Freecrew »","Avec Freecrew :<br>sam. 9 janv.<br>4/4 libres ✅")]
cols=['#F5C84C','#5EE0C4','#E0407A','#fff','#9B7BFF']
cf=''.join(f'<div class="cf" style="left:{(i*97)%1060}px;top:0;background:{cols[i%5]}"></div>' for i in range(18))
body=''.join(f'<div class="row" style="top:{440+i*315}px"><div class="l">{a.replace('« ','«&nbsp;').replace(' »','&nbsp;»')}</div><div class="ar">→</div><div class="r" style="{"background:#1F8F5F;color:#fff;box-shadow:0 10px 0 #0B4A2E;font-size:52px;line-height:1.15" if i==3 else ""}">{b.replace("« ","«&nbsp;").replace(" »","&nbsp;»")}</div></div>' for i,(a,b) in enumerate(rows))
html=HEAD+CSS+f"""</style></head><body><div id="stage">{cf}
<div id="ttl">Les promesses du 31<br>vs le <em>2 janvier</em> 🥂</div>
<div class="hd" style="left:45px">Le 31 à minuit</div><div class="hd" style="right:45px">Le 2 janvier</div>
{body}<div id="hand">La seule qui a tenu 👀</div>
<div class="flash"></div></div><script>{JS}window.render(0);</script></body></html>"""
open('reso42.html','w').write(html)
print('ok')
