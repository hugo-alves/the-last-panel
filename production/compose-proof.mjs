// Fixed split-screen edit. Match the closest captured frame of each browser
// to the same instant on the clock. Never synthesize missing UI.
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {execFileSync} from 'node:child_process'
import {chromium} from 'playwright'
const makeVideo=process.argv.includes('video')
const browser=await chromium.launch()
const work='.work/motion'
await mkdir('share',{recursive:true})
const {left,right,print}=JSON.parse(await readFile(work+'/timing.json','utf8'))
const fps=30,count=609,destination=process.argv.includes('review')?work:'share'
const video=destination+'/Two Browsers.mp4'
const url=path=>readFile(path).then(buf=>buf.toString('base64'))
function frameOf(rec,ms){
  let n=rec.frames.findIndex(t=>t>=ms)
  if(n<0)return rec.frames.length-1
  if(n>0&&rec.frames[n]-ms>ms-rec.frames[n-1])return n-1
  return n
}
try {
  const pg=await browser.newPage({viewport:{width:1080,height:1350}})
  await pg.evaluate(async ({font,comic,print})=>{
    const family=new FontFace('Panel','url(data:font/ttf;base64,'+font+')');await family.load()
    document.fonts.add(family)
    const out=document.createElement('canvas')
    const w=out.width=1080,h=out.height=1350
    const g=out.getContext('2d',{alpha:false})
    const saved=new Image()
    saved.src='data:image/png;base64,'+comic
    await saved.decode()
    g.imageSmoothingQuality='high'
    const paper='#fcfbf7',ink='#141419'
    g.lineCap='round';g.lineJoin='round'
    const label=(t,x,y,sz,c=ink,f='Panel')=>{
      g.font=sz+'px '+f;g.textAlign='center';g.textBaseline='middle'
      g.fillStyle=c;g.fillText(t,x,y,997)
    }
    const pointer=new Path2D('M1 1 3 30 10 23.5 17 36 22 33.2 15.9 21.2 26 21Z')
    const arrow=(x,y,c)=>{
      g.save();g.translate(x,y);g.scale(.98,.98)
      g.fillStyle=c;g.strokeStyle=ink;g.lineWidth=2;g.fill(pointer);g.stroke(pointer);g.restore()
    }
    const img=async src=>{
      const el=new Image()
      el.src='data:image/jpeg;base64,'+src
      await el.decode()
      if(el.naturalWidth!==496||el.naturalHeight!==960)throw new Error('Unexpected browser resolution')
      return el
    }
    window.frame=async ({a,b,t,png})=>{
      const [i,j]=await Promise.all([img(a),img(b)])
      g.fillStyle=paper;g.fillRect(0,0,w,h)
      label('TWO BROWSERS, ONE SKY.',540,71,69)
      const x1=32,x2=552,y=186
      for(const x of [x1,x2]){
        g.fillStyle=ink;g.fillRect(x-3,y-3,502,966)
      }
      g.drawImage(i,x1,y);g.drawImage(j,x2,y)
      label('YOU',303,146,35);arrow(235,125,'#ffdf9f')
      label('A FRIEND',824,146,35);arrow(716,125,'#9de9ff')
      const scene=t<3.66?0:t<6.86?1:t<9.57?2:t<13.95?3:t<17.06?4:5
      const caps=['INVITE A FRIEND INTO THE LAST PANEL.','DRAW IN THE SKY TOGETHER.','HOLD THE SAME STAR.','LOOK UP.','YOU BOTH GET THE COMIC.','YOUR STARS PLAY THE MUSIC.']
      label(caps[scene],540,1226,scene===3?56:49)
      label('Hugo Alves with Astra   ·   Based on xkcd.com/3338 by Randall Munroe',540,1303,26,'#393942','system-ui, sans-serif')
      // At the end, lift the two identical PNG downloads from the previews.
      if(t>18.67){
        const tween=(a,b)=>{
          const v=Math.min(1,Math.max(0,(t-a)/(b-a)))
          return v*v*(3-2*v)
        }
        const travel=tween(18.67,19.43),grow=tween(18.99,19.78)
        g.save()
        g.globalAlpha=tween(18.67,19.22);g.fillStyle=paper;g.fillRect(0,0,w,h)
        g.globalAlpha=1
        const width=print.width*(1-grow)+w*grow
        const height=width*1.25
        for(const x of [x1,x2]){
          if(x===x2&&travel===1)break
          const cx=(x+print.x+print.width/2)*(1-travel)+w*.5*travel
          const cy=(y+print.y+print.height/2)*(1-travel)+h*.5*travel
          g.shadowBlur=19*Math.sin(travel*Math.PI)
          g.shadowColor='rgba(5,10,19,.33)'
          g.drawImage(saved,cx-width/2,cy-height/2,width,height)
        }
        g.restore()
      }
      return out.toDataURL(png?'image/png':'image/jpeg',.985).split(',')[1]
    }
  },{font:await url('public/art/xkcd-script.ttf'),comic:await url(work+'/comic.png'),print})
  const frame=async (t,png)=>{
    const [a,b]=await Promise.all([url(work+'/a/'+frameOf(left,t*1000)+'.jpg'),url(work+'/b/'+frameOf(right,t*1000)+'.jpg')])
    return Buffer.from(await pg.evaluate(v=>window.frame(v),{t,a,b,png}),'base64')
  }
  if(!makeVideo){
    for(const t of [0,1.6,3.7,5.4,6.83,8.53,9.68,13.1,14.93,16.4,17.4,17.85,18.4,18.62,19.25,19.65]){
      await writeFile(work+'/preview-'+t+'.png',await frame(t,true))
    }
  }else{
    execFileSync('ffmpeg',['-v','error','-y','-i',work+'/audio.webm','-c:a','pcm_f32le',work+'/sound.wav'])
    // Blend from the identical stills into the actual in-browser MP4. Let
    // its final page linger in color instead of looping to black and white.
    const edit=[
      '[0:v]scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setsar=1,settb=AVTB[v0]',
      '[2:v]fps=30,trim=end=7.4,tpad=stop_mode=clone:stop_duration=0.6,scale=out_range=tv:out_color_matrix=bt709,format=yuv420p,setsar=1,settb=AVTB[v1]',
      '[v0][v1]xfade=transition=fade:duration=0.5:offset=19.8[v]',
      '[1:a]aresample=48000,atrim=end=20.3,volume=12dB,afade=t=in:d=0.11,alimiter=limit=0.82:latency=1:level=0[a0]',
      '[a0][2:a]acrossfade=d=0.5[a]'
    ].join(';')
    const ff=spawn('ffmpeg',['-y','-hide_banner','-loglevel','error','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0',
      '-i',work+'/sound.wav','-i',work+'/heart.mp4','-filter_complex',edit,'-map','[v]','-map','[a]','-t','27.8','-pix_fmt','yuv420p',
      '-c:v','libx264','-crf','16','-preset','slow','-threads','5','-g','60',
      '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
      '-c:a','aac','-b:a','224k','-ar','48000','-movflags','+faststart','-metadata','title=The Last Panel · Two Browsers',
      '-metadata','artist=Hugo Alves with Astra','-metadata','comment=An unofficial noncommercial tribute to xkcd.com/3338 by Randall Munroe. CC BY-NC 2.5. Lettering by ipython/xkcd-font contributors, CC BY-NC 3.0.',video],
      {stdio:['pipe','ignore','inherit']})
    const done=once(ff,'close')
    for(let i=0;i<count;i++){
      if(!ff.stdin.write(await frame(i/fps,false)))await once(ff.stdin,'drain')
      if((i+1)%120===0)console.log(i+1,count)
    }
    ff.stdin.end()
    const [status]=await done
    if(status!==0)throw new Error('Encode failed')
    await copyFile(work+'/comic.png',destination+'/Our Comic - heart.png')
    console.log(video)
  }
}finally{await browser.close()}
