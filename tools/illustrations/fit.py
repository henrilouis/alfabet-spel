# render each svg with a wide viewBox, measure the ink, and set a square viewBox around it
import subprocess,re,glob,json
from PIL import Image,ImageChops
js='''const {chromium}=require('playwright'),fs=require('fs');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:320,height:320}});
for(const f of fs.readdirSync('svg')){const s=fs.readFileSync('svg/'+f,'utf8').replace(/viewBox="[^"]*"/,'viewBox="-60 -60 320 320" width="320" height="320"');await p.setContent('<body style="margin:0;background:#fff">'+s);await p.screenshot({path:'/tmp/fit/'+f+'.png'})}await b.close()})()'''
subprocess.run(['mkdir','-p','/tmp/fit']);open('/tmp/fit.js','w').write(js);subprocess.run(['node','/tmp/fit.js'],check=True)
for f in glob.glob('svg/*.svg'):
    im=Image.open('/tmp/fit/'+f[4:]+'.png').convert('RGB');x0,y0,x1,y1=ImageChops.difference(im,Image.new('RGB',im.size,'#fff')).getbbox()
    assert x0>0 and y0>0 and x1<320 and y1<320,f
    m=max(x1-x0,y1-y0)+4;m=max(m,196);vx=(x0+x1)/2-60-m/2;vy=(y0+y1)/2-60-m/2
    s=open(f).read();open(f,'w').write(re.sub(r'viewBox="[^"]*"',f'viewBox="{vx:g} {vy:g} {m:g} {m:g}"',s))
