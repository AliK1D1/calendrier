HEAD=open('head.css').read().split('/* ---------- scène 1')[0]
CSS=r"""
#stage{background:linear-gradient(170deg,#2A0E5C 0%,#6A1B9A 45%,#E0407A 100%)}
#stage::before{content:'';position:absolute;inset:0;background:radial-gradient(circle at 80% 15%,rgba(255,228,92,.35),transparent 40%),radial-gradient(circle at 10% 85%,rgba(94,224,196,.3),transparent 45%)}
#ttl{position:absolute;left:50px;right:50px;top:120px;text-align:center;color:#fff;font:800 96px/1.02 Brico,'Noto Color Emoji';letter-spacing:-2px}
#ttl em{font-style:normal;color:#FFE45C}
.st{position:absolute;left:70px;right:70px;height:225px;background:rgba(255,255,255,.96);border-radius:44px;padding:24px 44px;box-shadow:0 14px 0 rgba(20,0,40,.55)}
.st .k{font:700 44px Inst,'Noto Color Emoji';color:#5A2B8A}
.st .v{font:800 104px/1.05 Brico,'Noto Color Emoji';color:#1B0B33;margin-top:6px;white-space:nowrap}
.st.big .v{color:#E0245E}
.st.q .v{font-size:76px;line-height:1.45}
#hand{position:absolute;left:0;right:0;top:1740px;text-align:center;font:700 88px Hand,'Noto Color Emoji';color:#FFE45C;text-shadow:0 4px 0 rgba(20,0,40,.6)}
.flash{position:absolute;inset:0;background:#fff;opacity:0;z-index:50}
"""
JS=r"""
const $=s=>document.querySelector(s);const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));const P=(t,s,d)=>clamp((t-s)/d);
const eo=x=>1-Math.pow(1-x,3);const back=x=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)};
const S=[0.15,1.1,2.3,4.6,6.8],H=9.0;
function cnt(el,t,s,n){const k=eo(P(t,s+.1,.9));el.textContent=Math.round(n*k).toLocaleString('fr-CA')}
window.render=function(t){
 $('#ttl').style.transform=`scale(${1+.02*Math.sin(t*3)})`;
 [...document.querySelectorAll('.st')].forEach((e,i)=>{const k=P(t,S[i],.3);e.style.display=t>=S[i]?'':'none';e.style.opacity=clamp(k*3);e.style.transform=`translateX(${(1-eo(k))*(i%2?-700:700)}px) rotate(${i%2?1.5:-1.5}deg) scale(${i==2?1+.04*Math.sin(Math.max(0,t-S[2])*6):1})`});
 cnt($('#n1'),t,S[0],14382);cnt($('#n2'),t,S[1],47);
 let f=0;[S[2]].forEach(s=>{if(t>=s&&t<s+.18)f=1-(t-s)/.18});$('.flash').style.opacity=f*.8;
 $('#stage').style.transform=t>S[2]&&t<S[2]+.35?`translate(${Math.sin(t*95)*12}px,0)`:'';
 const h=P(t,H,.3);$('#hand').style.opacity=clamp(h*3);$('#hand').style.transform=`rotate(-3deg) scale(${.6+.4*back(h)})`;
};
"""
html=HEAD+CSS+"""</style></head><body><div id="stage">
<div id="ttl">Le bilan <em>2026</em><br>de ta gang 📊</div>
<div class="st" style="top:370px"><div class="k">💬 Messages dans le groupe chat</div><div class="v" id="n1">0</div></div>
<div class="st" style="top:640px"><div class="k">🙋 Sorties proposées</div><div class="v" id="n2">0</div></div>
<div class="st big" style="top:910px"><div class="k">✅ Sorties faites pour vrai</div><div class="v">2 💀</div></div>
<div class="st" style="top:1180px"><div class="k">📲 « Je te reviens » jamais revenus</div><div class="v">23</div></div>
<div class="st q" style="top:1450px"><div class="k">🏆 Phrase de l'année</div><div class="v">« on se redit ça »</div></div>
<div id="hand">2027 : on change ça? 🥂</div>
<div class="flash"></div></div><script>"""+JS+"""window.render(0);</script></body></html>"""
open('wrapW.html','w').write(html)
print('ok')
