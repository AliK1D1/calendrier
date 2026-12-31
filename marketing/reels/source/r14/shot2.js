const {chromium}=require('playwright');const path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350}});
await p.goto('file://'+path.resolve('caro2.html'));await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
for(let i=0;i<7;i++){await p.evaluate(i=>{document.querySelectorAll('body>div').forEach((d,j)=>d.style.display=j==i?'':'none')},i);
await p.screenshot({path:`car2/c${i+1}.jpg`,type:'jpeg',quality:93});}await b.close();})();
