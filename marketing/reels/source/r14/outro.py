HEAD=open('head.css').read().split('/* ---------- scène 1')[0]
CSS=r"""
#stage{background:linear-gradient(180deg,#14233F,#2C5FA9)}
#h{position:absolute;left:50px;right:50px;top:150px;text-align:center;color:#fff;font:800 92px/1.05 Brico,'Noto Color Emoji'}
#h em{font-style:normal;color:#FFE45C}
#ph{position:absolute;left:150px;width:780px;top:470px;height:800px;background:#F3F6FB;border:14px solid #0A1A38;border-radius:80px;overflow:hidden;box-shadow:0 30px 60px rgba(0,0,0,.35)}
#ph .nt{position:absolute;left:50%;top:16px;width:180px;height:40px;margin-left:-90px;background:#0A1A38;border-radius:24px}
#ph .t{position:absolute;left:46px;top:90px;font:800 54px Brico;color:#14233F}
#ph .s{position:absolute;left:48px;top:160px;font:600 32px Inst;color:#56627A}
.av{display:inline-flex;width:74px;height:74px;border-radius:50%;color:#fff;font:700 34px Brico;align-items:center;justify-content:center;border:4px solid #F3F6FB;margin-left:-16px}
#avs{position:absolute;left:62px;top:220px}
#res{position:absolute;left:36px;right:36px;top:340px;background:#fff;border:6px solid #1F8F5F;border-radius:40px;padding:34px 36px;box-shadow:0 10px 24px rgba(20,35,63,.12)}
#res .k{font:700 30px Inst;color:#1F8F5F;letter-spacing:2px}
#res .d{font:800 64px Brico;color:#14233F;margin-top:6px;white-space:nowrap}
#res .n{font:700 44px Inst;color:#1F8F5F;margin-top:6px}
#res .b{margin-top:26px;background:#2C5FA9;color:#fff;text-align:center;font:800 40px Brico;padding:22px;border-radius:26px}
#steps{position:absolute;left:60px;right:60px;top:1320px;color:#fff;font:700 52px/1.3 Inst,'Noto Color Emoji';text-align:center}
#steps b{color:#FFE45C;font-family:Brico}
#ft{position:absolute;left:0;right:0;top:1600px;text-align:center;font:700 72px Hand;color:#FFE45C}
"""
JS=r"""
const $=s=>document.querySelector(s);const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));const P=(t,s,d)=>clamp((t-s)/d);
const back=x=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)};const eo=x=>1-Math.pow(1-x,3);
function pop(el,t,s,d=.3,f=.6){const k=P(t,s,d);el.style.opacity=clamp(k*3);el.style.transform=`scale(${f+(1-f)*back(k)})`}
window.render=function(t){const T=t-OFF;
 $('#h').style.opacity=1; const p=eo(P(T,0,.35)); $('#ph').style.transform=`translateY(${(1-p)*900}px)`;
 pop($('#res'),T,.45,.3,.5); pop($('#steps'),T,.9,.3,.8); pop($('#ft'),T,1.5,.3,.7);
 $('#res').style.boxShadow=`0 0 ${30*Math.abs(Math.sin(Math.max(0,T-.8)*4))}px rgba(31,143,95,.8)`;};
"""
def build(name,day,n,off):
    avs=''.join(f'<span class="av" style="background:{c}">{l}</span>' for l,c in zip('MSLJN',['#B3338A','#2C5FA9','#1F8F5F','#E8A127','#7A4FD1'][:n]))
    html=HEAD+CSS+f"""</style></head><body><div id="stage">
<div id="h">Freecrew trouve <em>quand</em> toute ta gang est libre</div>
<div id="ph"><div class="nt"></div><div class="t">Freecrew</div><div class="s">Les horaires de ta gang</div><div id="avs">{avs}</div>
<div id="res"><div class="k">MOMENT TROUVÉ</div><div class="d">{day.replace(' h','&nbsp;h')}</div><div class="n">✅ {n}/{n} libres</div><div class="b">Proposer à la gang</div></div></div>
<div id="steps">Chacun met son horaire → <b>l'app trouve le moment</b></div>
<div id="ft">C’est gratuit ✦ essaie-la</div>
</div><script>const OFF={off};{JS}window.render({off});</script></body></html>"""
    open(name+'.html','w').write(html)
build('outC','Dim. 3 janv. · 19 h',5,12)
build('outD','Samedi · 19 h',4,12)
build('outE','Mardi · 13 h',3,12)
build('outF','Jeudi · 18 h',4,12)
print('ok')
