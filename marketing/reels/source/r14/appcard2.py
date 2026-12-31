import sys,json
def inject(src,out,st,label,title,sub,top=520,hdr='Freecrew · La gang',kicker='MOMENT TROUVÉ'):
    h=open(src).read()
    css=open('appcard.py').read().split('css="""')[1].split('"""')[0]
    body='<div id="dim" style="position:absolute;inset:0;background:rgba(10,18,40,.72);z-index:39;opacity:0"></div>'+f'<div id="ac" style="top:{top}px"><div class="alab">{label}</div><div class="n"><div class="hd"><div class="ic">F</div>{hdr}</div>'+(f'<div class="k">{kicker}</div>' if kicker else '')+f'<div class="t">{title}</div><div class="s">{sub}</div></div></div>'
    js="<script>(function(){const r=window.render;window.render=function(t){r(t);const e=document.getElementById('ac');const k=Math.min(1,Math.max(0,(t-%s)/.3));e.style.opacity=Math.min(1,k*3);document.getElementById('dim').style.opacity=Math.min(1,k*2);const te=document.getElementById('tease');if(te&&t>=%s)te.style.opacity=0;e.style.transform=`translateY(${(1-k)*120}px) scale(${.9+.1*k})`}})();</script>"%(st,st)
    if '<div class="flash"' in h: h=h.replace('<div class="flash"',body+'<div class="flash"',1)
    else: h=h.replace('</div><script>',body+'</div><script>',1)
    h=h.replace('</head>',css+'</head>').replace('</body>',js+'</body>')
    open(out,'w').write(h)
