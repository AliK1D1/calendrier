# injects an app card overlay into an html; usage: appcard.py in.html out.html start mode
import sys
src,out,st,mode=sys.argv[1],sys.argv[2],float(sys.argv[3]),sys.argv[4]
h=open(src).read()
css="""<style>
#ac{position:absolute;left:70px;right:70px;z-index:40;opacity:0;font-family:Inst}
#ac .n{background:#fff;border-radius:44px;padding:30px 36px;box-shadow:0 20px 50px rgba(0,0,0,.45)}
#ac .hd{display:flex;align-items:center;gap:18px;font:700 34px Inst;color:#56627A}
#ac .ic{width:64px;height:64px;border-radius:16px;background:#2C5FA9;color:#fff;font:800 40px Brico;display:flex;align-items:center;justify-content:center}
#ac .t{font:800 60px/1.15 Brico,'Noto Color Emoji';color:#14233F;margin-top:16px}
#ac .s{font:700 46px/1.25 Inst,'Noto Color Emoji';color:#1F8F5F;margin-top:10px}
#ac .k{display:inline-block;font:700 30px Inst;color:#1F8F5F;letter-spacing:2px;border:4px solid #1F8F5F;border-radius:20px;padding:4px 16px;margin-top:14px}
#ac .alab{font:700 80px Hand,'Noto Color Emoji';color:#FFE45C;text-align:center;margin-bottom:24px;text-shadow:0 4px 0 rgba(0,0,0,.5)}
</style>"""
if mode=='trajet':
    body='<div id="ac" style="top:1380px"><div class="n"><div class="hd"><div class="ic">F</div>FREECREW · 23 h 20</div><div class="t">Léo, pars maintenant 🚗</div><div class="s">25 min de trajet → t\'arrives à 23 h 45 ✅</div></div><div class="alab" style="margin-top:22px;margin-bottom:0">(Léo l\'a ignorée 💀)</div></div>'
else:
    body='<div id="ac" style="top:500px"><div class="alab">Le 31 prochain 👀</div><div class="n"><div class="hd"><div class="ic">F</div>Freecrew · La gang</div><div class="k">MOMENT TROUVÉ</div><div class="t">Ven. 31 déc. · 20&nbsp;h</div><div class="s">✅ 7/7 libres</div></div></div>'
js="<script>(function(){const r=window.render;window.render=function(t){r(t);const e=document.getElementById('ac');const k=Math.min(1,Math.max(0,(t-%s)/.3));e.style.opacity=Math.min(1,k*3);e.style.transform=`translateY(${(1-k)*120}px) scale(${.9+.1*k})`}})();</script>"%st
h=h.replace('</head>',css+'</head>').replace('<div class="flash"',body+'<div class="flash"',1).replace('</body>',js+'</body>')
open(out,'w').write(h)
print('ok')
