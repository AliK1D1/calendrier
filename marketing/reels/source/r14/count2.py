HEAD=open('head.css').read().split('/* ---------- scène 1')[0]
CSS=r"""
#stage{background:radial-gradient(circle at 50% 35%,#3A1C71 0%,#120A2E 75%)}
.fw{position:absolute;border-radius:50%;opacity:0}
#ttl{position:absolute;left:40px;right:40px;top:120px;text-align:center;color:#fff;font:800 84px/1.05 Brico,'Noto Color Emoji'}
#ttl em{font-style:normal;color:#FFD45C}
#num{position:absolute;left:0;right:0;top:420px;text-align:center;font:800 520px/1 Brico;color:#FFD45C;text-shadow:0 18px 0 #6A2A00}
#msg{position:absolute;left:60px;right:60px;top:1060px;display:flex;flex-direction:column;align-items:flex-start}
.who{font:600 40px Inst;color:#C9B8FF;margin:0 0 8px 24px}
.b{background:#fff;color:#120A2E;font:600 66px/1.2 Inst,'Noto Color Emoji';padding:30px 44px;border-radius:50px;max-width:900px}
#ba{position:absolute;left:0;right:0;top:430px;text-align:center;font:800 170px/1 Brico,'Noto Color Emoji';color:#fff;opacity:0}
#hand{position:absolute;left:0;right:0;top:1640px;text-align:center;font:700 80px Hand,'Noto Color Emoji';color:#FFD45C;opacity:0}
.flash{position:absolute;inset:0;background:#fff;opacity:0;z-index:50}
"""
steps=[("5","« j'arrive dans 5 min »"),("4","« je trouve pas de parking »"),("3","« c'est quel appart déjà? »"),("2","« ok je suis proche »"),("1","« attendez-moi!! »")]
JS=r"""
const $=s=>document.querySelector(s);const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));const P=(t,s,d)=>clamp((t-s)/d);
const back=x=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)};
const ST=STEPS,T0=[0,1.7,3.4,5.1,6.8],BA=8.5,PU=9.6;
const fw=[...document.querySelectorAll('.fw')];
window.render=function(t){
 let i=0;for(let k=0;k<5;k++)if(t>=T0[k])i=k;
 const pre=t<BA;
 $('#num').style.display=pre?'':'none';$('#num').textContent=ST[i][0];
 const k=P(t,T0[i],.25);$('#num').style.transform=`scale(${i==0&&t<.01?1:1.5-.5*back(k)})`;
 $('#bw').textContent=ST[i][1];$('#msg').style.display=pre?'':'none';
 const k2=P(t,T0[i]+.15,.25);$('#msg').style.opacity=i==0?1:clamp(k2*3);$('#msg').style.transform=`translateY(${(1-back(k2))*60*(i?1:0)}px)`;
 if(!pre){$('#ttl').style.opacity=0}
 const b=P(t,BA,.3);$('#ba').style.opacity=pre?0:clamp(b*3);$('#ba').style.transform=`scale(${.5+.5*back(b)})`;
 $('.flash').style.opacity=t>=BA&&t<BA+.2?(1-(t-BA)/.2)*.8:0;
 fw.forEach((f,j)=>{const s=BA+(j%6)*.35,p=P(t,s,1.2);f.style.opacity=t>=s?(1-p)*.9:0;const r=40+p*260;f.style.width=f.style.height=r*2+'px';f.style.marginLeft=f.style.marginTop=-r+'px'});
 const m=P(t,PU,.3);$('#pu').style.display=t>=PU?'':'none';$('#pu').style.opacity=clamp(m*3);$('#pu').style.transform=`translateY(${(1-back(m))*80}px)`;
 const h=P(t,10.8,.3);$('#hand').style.opacity=clamp(h*3);$('#hand').style.transform=`rotate(-3deg) scale(${.6+.4*back(h)})`;
};
"""
import json
cols=['#FFD45C','#E0407A','#5EE0C4','#9B7BFF','#FF8A1F','#fff']
pos=[(200,500),(860,420),(520,300),(150,900),(900,850),(540,700)]
fw=''.join(f'<div class="fw" style="left:{x}px;top:{y}px;border:16px dotted {cols[j%6]}"></div>' for j,(x,y) in enumerate(pos))
html=HEAD+CSS+f"""</style></head><body><div id="stage">{fw}
<div id="ttl">Le décompte du 31<br>avec <em>le retardataire</em> 🕛</div>
<div id="num">5</div>
<div id="msg"><div class="who">Léo</div><div class="b" id="bw"></div></div>
<div id="ba">BONNE<br>ANNÉE 🎆</div>
<div id="pu" style="position:absolute;left:60px;right:60px;top:1060px"><div class="who">Léo · 0 h 01</div><div class="b">« je suis en bas, quelqu'un peut m'ouvrir? »</div></div>
<div id="hand">Tag ton Léo 👇</div>
<div class="flash"></div></div><script>const STEPS={json.dumps(steps,ensure_ascii=False)};{JS}window.render(0);</script></body></html>"""
open('countC2.html','w').write(html)
print('ok')
