import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {createNight} from '../server.mjs'
const mode=process.argv[2]||'board'
const browser=await chromium.launch()
const {server}=createNight()
server.listen(0,'127.0.0.1')
await once(server,'listening')
const start=performance.now()
const board=mode==='board', frames=mode==='frames', draft=mode==='draft'
const scale=board ? .50 : draft ? .60 : 1
const fps=draft?20:30,seconds=34.4
const work='.work/film'
await mkdir(work,{recursive:true})
try{
  const pg=await browser.newPage({viewport:{width:1080,height:1350}})
  pg.on('pageerror',err=>console.error(err.message))
  await pg.goto('http://127.0.0.1:'+server.address().port+'/art/3338.png')
  await pg.addStyleTag({content:'@font-face{font-family:Panel;src:url("/art/xkcd-script.ttf")}'})
  await pg.evaluate(()=>document.querySelector('head').insertAdjacentHTML('afterbegin','<base href="../">'))
  await pg.addScriptTag({path:'public/night.js'})
  await pg.addScriptTag({path:'public/comic.js'})
  await pg.addScriptTag({path:'production/film.js'})
  const args={
    strip:'data:image/png;base64,'+(await readFile('production/strip.png')).toString('base64'),
    events:JSON.parse(await readFile('production/performance.json','utf8')),
    scale,oversample:board?1:draft?1.04:1.32,url:process.env.FILM_URL||''
  }
  await pg.evaluate(async args=>{window.film=await window.makeFilm(args)},args)
  async function frame(t,png){
    const data=await pg.evaluate(({t,png})=>{
      const canvas=window.film(t)
      return canvas.toDataURL(png?'image/png':'image/jpeg',.973).split(',')[1]
    },{t,png})
    return Buffer.from(data,'base64')
  }
  if(board||frames){
    const times=process.argv.slice(3).map(Number)
    if(!times.length)times.push(0,.73,1.06,1.6,2.24,2.67,3.20,3.57,4.12,4.55,5.4,6.45,7.29,8.16,9.16,10.9,12.76,14.9,16.1,18.44,19.94,21.55,22.45,23.1,24.32,25.58,27.35,29.34,30.91,31.58,32.71,34.35)
    for(const [i,t] of times.entries())await writeFile(work+'/'+mode+'-'+String(i).padStart(2,'0')+'.png',await frame(t,true))
    console.log(mode,times.length,'frames',((performance.now()-start)/1000).toFixed(1)+'s')
  }else{
    if(!['draft','master'].includes(mode))throw new Error('Unknown format')
    const cmd=['-y','-hide_banner','-loglevel','error','-f','image2pipe','-framerate',String(fps),
      '-vcodec',draft?'mjpeg':'png','-i','pipe:0','-vf',draft?
      'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p':
      'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-c:v','libx264','-preset',draft?'veryfast':'medium','-crf',draft?'18':'15',
      '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-threads','5','-g',String(fps*2),
      '-movflags','+faststart',work+'/'+mode+'-silent.mp4']
    const ff=spawn('ffmpeg',cmd,{stdio:['pipe','ignore','inherit']})
    const done=once(ff,'close')
    const count=Math.round(seconds*fps)
    for(let i=0;i<count;i++){
      const byte=await frame(i/fps,!draft)
      if(!ff.stdin.write(byte))await once(ff.stdin,'drain')
      if((i+1)%(fps*5)===0)console.log((i+1)+'/'+count,'frames ·',((performance.now()-start)/1000).toFixed(1)+'s')
    }
    ff.stdin.end()
    const [code]=await done
    if(code!==0)throw new Error('Encode error '+code)
    console.log('Finished',mode,((performance.now()-start)/1000).toFixed(1)+'s')
  }
} finally {
  await browser.close()
  server.close()
}
