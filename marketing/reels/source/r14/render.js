const {chromium}=require('playwright');
const path=require('path');
(async()=>{
  const [,,mode,out]=process.argv;
  const b=await chromium.launch();
  const p=await b.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});
  await p.goto('file://'+path.resolve(__dirname,''+process.argv[4]+''));
  await p.evaluate(()=>document.fonts.ready);
  await p.waitForTimeout(300);
  const times = mode==='all' ? Array.from({length:+(process.env.NF||420)},(_,i)=>i/30) : mode.split(',').map(Number);
  for(let i=0;i<times.length;i++){
    await p.evaluate(t=>window.render(t),times[i]);
    const f = mode==='all' ? `${out}/f${String(i).padStart(4,'0')}.jpg` : `${out}/t${times[i]}.jpg`;
    await p.screenshot({path:f,type:'jpeg',quality:94});
  }
  await b.close();
})();
