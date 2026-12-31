HEAD=open('head.css').read().split('/* ---------- scène 1')[0]
BASE=r"""
#stage{background:#111}
.mega{position:absolute;left:40px;right:40px;text-align:center;color:#fff;font:800 120px/1.0 Brico,'Noto Color Emoji';letter-spacing:-2px;-webkit-text-stroke:6px var(--ink);paint-order:stroke fill;text-shadow:0 10px 0 var(--ink)}
.mid{position:absolute;left:50px;right:50px;text-align:center;color:#fff;font:800 74px/1.08 Brico,'Noto Color Emoji';-webkit-text-stroke:4px var(--ink);paint-order:stroke fill;text-shadow:0 7px 0 var(--ink)}
.hand{position:absolute;font:700 80px Hand,'Noto Color Emoji';color:#fff;text-shadow:0 4px 0 var(--ink)}
.flash{position:absolute;inset:0;background:#fff;pointer-events:none;z-index:50;opacity:0}
#end{position:absolute;inset:0;background:linear-gradient(180deg,#14233F,#2C5FA9);z-index:20}
#end .mega{font-size:104px}
#e1{top:330px} #e2{top:470px;color:#FFE45C}
#ecard{position:absolute;left:110px;right:110px;top:700px;background:#fff;border-radius:40px;padding:34px 40px;display:flex;align-items:center;gap:26px;box-shadow:0 14px 0 #0A1A38;font:800 58px Brico;color:#14233F}
#ecard .ok{margin-left:auto;font:800 56px Brico;color:#1F8F5F}
#logo{left:50%;top:960px;width:680px;margin-left:-340px}
#pills{left:60px;right:60px;top:1230px;display:flex;justify-content:center;gap:18px;flex-wrap:wrap}
#pills span{border:3px solid rgba(143,180,238,.6);color:#DCE7FA;border-radius:40px;padding:14px 28px;font:600 38px Inst}
#url{left:90px;right:90px;top:1400px;background:#fff;color:#14233F;border-radius:34px;padding:32px 20px;font:800 54px Brico;text-align:center}
#bio{left:0;right:0;top:1580px;text-align:center;font:700 80px Hand;color:#FFE45C}
"""
JSBASE=r"""
const $=s=>document.querySelector(s);
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const P=(t,s,d)=>clamp((t-s)/d);
const eo=x=>1-Math.pow(1-x,3);
const back=x=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)};
function slam(el,t,s,rot=0){const k=s<=0?1:P(t,s,.22);el.style.opacity=k>0?1:0;el.style.transform=`rotate(${rot}deg) scale(${2.4-1.4*eo(k)})`}
function pop(el,t,s,d=.3,from=.5,rot=0){const k=s<=0?1:P(t,s,d);el.style.opacity=clamp(k*3);el.style.transform=`rotate(${rot}deg) scale(${from+(1-from)*back(k)})`}
function flash(t,L){let f=0;L.forEach(s=>{if(t>=s&&t<s+.18)f=Math.max(f,1-(t-s)/.18)});$('#flash').style.opacity=f*.85}
function endScene(t,E){const e=$('#end');e.style.display=t>=E?'':'none';e.style.clipPath=`circle(${eo(P(t,E,.3))*2100}px at 540px 1920px)`;
 slam($('#e1'),t,E+.1);slam($('#e2'),t,E+.45);pop($('#ecard'),t,E+.8,.3,.5);
 const l=eo(P(t,E+1.2,.4));$('#logo').style.opacity=l;$('#logo').style.transform=`translateY(${(1-l)*60}px)`;
 [...document.querySelectorAll('#pills span')].forEach((s,i)=>pop(s,t,E+1.5+i*.12,.3,.4));pop($('#url'),t,E+1.9,.3,.7);
 const b=P(t,E+2.3,.3);$('#bio').style.opacity=b;$('#bio').style.transform=`translateY(${-10*Math.abs(Math.sin(Math.max(0,t-E-2.6)*4))}px) rotate(-3deg)`}
"""
def END(l1,l2,card,ok):
    return f"""<div id="end"><div class="mega" id="e1">{l1}</div><div class="mega" id="e2">{l2}</div>
<div id="ecard">{card}<span class="ok">{ok}</span></div>
<img class="abs" id="logo" src="assets/logo-horizontal-pour-fond-fonce-1024px.png">
<div class="abs" id="pills"><span>Gratuit</span><span>Sans pub</span><span>Fait au cégep</span></div>
<div class="abs" id="url">calendrier-opal.vercel.app</div><div class="abs" id="bio">lien dans la bio ↑</div></div>"""

# ---------- Attente vs réalité ----------
AV_CSS=r"""
#top{position:absolute;left:0;right:0;top:0;height:960px;background:linear-gradient(160deg,#FFC46B,#FF7A9A);--ink:#7A1F3D;overflow:hidden}
#bot{position:absolute;left:0;right:0;top:960px;height:960px;background:linear-gradient(180deg,#3B404C,#1E2128);--ink:#000;overflow:hidden}
#top::before{content:'';position:absolute;inset:-100px;background-image:radial-gradient(rgba(255,255,255,.45) 6px,transparent 7px);background-size:110px 130px;opacity:.6}
#bot::before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(255,255,255,.03) 0 4px,transparent 4px 8px)}
.lab{position:absolute;left:50%;transform:translateX(-50%);font:800 64px Brico;letter-spacing:4px;padding:14px 44px;border-radius:60px;z-index:3}
#top .lab{top:120px;background:#fff;color:#C2185B;box-shadow:0 8px 0 #7A1F3D}
#bot .lab{top:90px;background:#E0245E;color:#fff;box-shadow:0 8px 0 #000}
.txt{position:absolute;left:60px;right:60px;text-align:center;color:#fff;font:800 92px/1.08 Brico,'Noto Color Emoji';-webkit-text-stroke:5px var(--ink);paint-order:stroke fill;text-shadow:0 9px 0 var(--ink)}
#top .txt{top:330px} #bot .txt{top:300px}
#cnt{position:absolute;right:40px;top:40px;font:800 48px Brico;color:#fff;-webkit-text-stroke:3px #7A1F3D;paint-order:stroke fill;z-index:4}
#tease{left:0;right:0;top:820px;text-align:center;z-index:6;color:#FFE45C;font-size:72px;text-shadow:0 4px 0 #000,0 0 18px rgba(0,0,0,.6)}
#divider{position:absolute;left:0;right:0;top:950px;height:20px;background:#fff;z-index:5;box-shadow:0 0 30px rgba(0,0,0,.4)}
"""
AV_JS=r"""
const R=[0,3.3,6.6],E=9.9;
const as=[...document.querySelectorAll('.a')],rs=[...document.querySelectorAll('.r')];
window.render=function(t){
  flash(t,[1.0,3.3,4.3,6.6,7.6,E]);
  R.forEach((s,i)=>{const nx=i<2?R[i+1]:E;const on=t>=s&&t<nx;as[i].style.display=on?'':'none';rs[i].style.display=on?'':'none';
    if(on){pop(as[i],t,s,.28,.6);slam(rs[i],t,s+1.0,-2);$('#cnt').textContent=(i+1)+'/3';}});
  const q=$('#qm');q.style.display=R.some(s=>t>=s&&t<s+1.0)&&t<E?'':'none';q.style.opacity=.5+.5*Math.abs(Math.sin(t*5));
  const sh=(a,b)=>t>a&&t<b?Math.sin(t*95)*12:0;
  $('#bot').style.transform=`translate(${sh(1.05,1.4)+sh(4.35,4.7)+sh(7.65,8.0)}px,0)`;
  pop($('#tease'),t,2.0,.3,.6,-3); $('#tease').style.display=t<3.3?'':'none';
  endScene(t,E);
};
"""
def build_av(c):
    a=''.join(f'<div class="txt a">{x}</div>' for x,_ in c['rounds'])
    r=''.join(f'<div class="txt r">{y}</div>' for _,y in c['rounds'])
    html=HEAD+BASE+AV_CSS+f"""</style></head><body><div id="stage">
<div id="top"><div class="lab">ATTENTE</div><div id="cnt">1/3</div>{a}</div>
<div id="divider"></div>
<div id="bot"><div class="lab">RÉALITÉ</div><div class="txt" id="qm" style="font-size:200px;top:330px">…</div>{r}</div>
<div class="hand" id="tease">{c['tease']}</div>
{END(*c['end'])}
<div class="flash" id="flash"></div></div><script>{JSBASE}{AV_JS}window.render(0);</script></body></html>"""
    open(c['name']+'.html','w').write(html)

# ---------- Top 3 ----------
TOP_CSS=r"""
#bg{position:absolute;inset:0;background:radial-gradient(circle at 50% 35%,#1C7A52 0%,#0F5132 55%,#062A1A 100%);--ink:#04170E}
#bg::before{content:'';position:absolute;inset:0;background-image:repeating-linear-gradient(45deg,rgba(255,255,255,.035) 0 2px,transparent 2px 22px),repeating-linear-gradient(-45deg,rgba(255,255,255,.035) 0 2px,transparent 2px 22px)}
#ttl{top:130px;--ink:#04170E;font-size:100px;white-space:nowrap}
.ph{position:absolute;left:60px;right:60px;height:200px;border:6px dashed rgba(255,213,74,.55);border-radius:40px;font:800 96px/188px Brico;color:rgba(255,213,74,.55);padding-left:50px}
#ttl em{font-style:normal;color:#FFD54A}
.card{position:absolute;left:60px;right:60px;display:flex;align-items:center;gap:30px;background:#fff;border-radius:40px;padding:30px 36px;box-shadow:0 14px 0 #04170E;border:6px solid #FFD54A}
.card .rk{font:800 120px/1 Brico;color:#FFD54A;-webkit-text-stroke:5px #04170E;paint-order:stroke fill;flex:none;width:170px;text-align:center}
.card .q{font:700 64px/1.12 Inst,'Noto Color Emoji';color:#14233F}
.note{position:absolute;right:70px;font:700 74px Hand,'Noto Color Emoji';color:#FFE45C;text-shadow:0 4px 0 #04170E;transform:rotate(-4deg)}
#tease{left:0;right:0;top:365px;text-align:center;color:#fff;font-size:76px;--ink:#04170E}
"""
TOP_JS=r"""
const T=[1.0,3.6,6.3],E=9.6;
const cs=[...document.querySelectorAll('.card')],ns=[...document.querySelectorAll('.note')];
window.render=function(t){
  flash(t,[1.0,3.6,6.3,E]);
  $('#ttl').style.transform=`scale(${1+.025*Math.sin(t*3)})`;
  cs.forEach((c,i)=>{c.style.display=t>=T[i]?'':'none';slam(c,t,T[i],i==2?0:(i?2:-2))});
  [...document.querySelectorAll('.ph')].forEach((p,i)=>p.style.display=t<T[i]?'':'none');
  ns.forEach((n,i)=>{n.style.display=t>=T[i]+.9?'':'none';pop(n,t,T[i]+.9,.3,.5,-4)});
  const sh=(a,b)=>t>a&&t<b?Math.sin(t*95)*12:0; $('#bg').style.transform=`translate(${sh(6.35,6.8)}px,0)`;
  pop($('#tease'),t,2.0,.3,.6,-3); $('#tease').style.display=t<6.3?'':'none';
  endScene(t,E);
};
"""
def build_top(c):
    tops=[1450,980,510]
    cards=''.join(f'<div class="card" style="top:{tops[i]}px"><div class="rk">#{3-i}</div><div class="q">{q}</div></div>' for i,(q,_) in enumerate(c['items']))
    notes=''.join(f'<div class="note" style="top:{tops[i]+ (300 if i<2 else 330)}px">{n}</div>' for i,(_,n) in enumerate(c['items']))
    html=HEAD+BASE+TOP_CSS+f"""</style></head><body><div id="stage">
<div id="bg"><div class="mega" id="ttl">{c['t1']}</div>{''.join(f'<div class="ph" style="top:{tops[i]}px">#{3-i} ???</div>' for i in range(3))}{cards}{notes}<div class="hand" id="tease">{c['tease']}</div></div>
{END(*c['end'])}
<div class="flash" id="flash"></div></div><script>{JSBASE}{TOP_JS}window.render(0);</script></body></html>"""
    open(c['name']+'.html','w').write(html)

build_av(dict(name='reelG',tease='(la 3e est trop vraie 💀)',
 rounds=[('Fin de session =<br>on sort tous les soirs 🎉','Tout le monde dort jusqu\'à 14 h 😴'),
         ('« On se fait un chalet<br>pendant les fêtes! »','Le chat est mort<br>le 2e jour 💀'),
         ('Tout le monde est<br>en congé 2 semaines','Personne est libre<br>la même journée 🫠')],
 end=('Avec Freecrew :','le bon jour, direct.','27 déc. · 14 h','5/5 ✅')))
build_top(dict(name='reelH',t1='TOP 3 des excuses<br>pour <em>pas sortir</em> 🏆',tease='(le #1, t\'l\'as déjà dit 👀)',
 items=[('« Chu fatigué »','(a dormi jusqu\'à 15 h)'),('« On se redit ça »','(on se l\'est jamais redit)'),('« Chu down,<br>dites-moi quand »','(personne dit quand 💀)')],
 end=('Freecrew dit','QUAND.','Jeudi · 18 h','4/4 ✅')))
print('ok')
