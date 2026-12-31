import sys,os,shutil,subprocess,json
html,key,day,n,ch,seed,sfx,out=sys.argv[1:9]
os.chdir('/tmp/r14')
fd=f'f{key}';od=f'o{key}'
for d in (fd,od): shutil.rmtree(d,ignore_errors=True); os.makedirs(d)
env=dict(os.environ,NF='360')
subprocess.run(['node','render.js','all',fd,'/tmp/r14/'+html],check=True,env=env)
s=open('outroW.py').read(); s=s[:s.index("build('out")]+f"build('out{key}','{day}',{n},12)\n"
open(f'outro_{key}.py','w').write(s); subprocess.run(['python3',f'outro_{key}.py'],check=True)
subprocess.run(['node','render.js',','.join(str(round(i/30,4)) for i in range(360,450)),od,f'/tmp/r14/out{key}.html'],check=True)
fs=sorted(os.listdir(od),key=lambda f:float(f[1:-4]))
for k,f in enumerate(fs): shutil.copy(f'{od}/{f}',f'{fd}/f{360+k:04d}.jpg')
subprocess.run(['python3','music14.py',ch,seed,'15',sfx,f'm{key}.wav'],check=True)
subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','30','-i',f'{fd}/f%04d.jpg','-i',f'm{key}.wav','-c:v','libx264','-pix_fmt','yuv420p','-crf','20','-c:a','aac','-b:a','160k','-t','15','-movflags','+faststart',out],check=True)
print('done',out)
