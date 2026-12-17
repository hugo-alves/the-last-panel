// A one-page cut of the short. The bookends are drawn with the actual
// in-room comic printer. The middle is a new drawing of their little room.
import {chromium} from 'playwright'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {once} from 'node:events'
import {createNight} from '../server.mjs'
const {server}=createNight()
server.listen(0,'127.0.0.1')
await once(server,'listening')
const master=process.argv.includes('master')
const dir=master?'share':'.work'
await mkdir(dir,{recursive:true})
const b=await chromium.launch()
try{
  const p=await b.newPage()
  await p.goto('http://127.0.0.1:'+server.address().port+'/')
  const events=JSON.parse(await readFile('production/performance.json','utf8'))
  const page=await p.evaluate(async({events,ratio})=>{
    const {newCanvas,Scene}=Night
    await Night.load()
    const scene=new Scene(newCanvas(1,1))
    scene.resize(648,810)
    let drawing
    for(const event of events){
      scene.apply(event)
      if(event.t==='shower'){drawing=NightComic.collect(scene,event);break}
    }
    const canvas=newCanvas(1080*ratio,1350*ratio),g=canvas.getContext('2d',{alpha:false})
    g.scale(ratio,ratio);g.lineCap='round';g.lineJoin='round'
    const ink='#121217',white='#fff',paper='#fcfbf7'
    g.fillStyle=paper;g.fillRect(0,0,1080,1350)
    g.imageSmoothingQuality='high'
    function mark(path,width=3,c=ink,fill){
      const line=new Path2D(path)
      if(fill){g.fillStyle=fill;g.fill(line)}
      g.strokeStyle=c;g.lineWidth=width;g.stroke(line)
    }
    function text(value,x,y,size,maxWidth=420,c=ink,turn=0,side='center',face='Panel'){
      g.save();g.translate(x,y);g.rotate(turn)
      g.textAlign=side;g.textBaseline='middle';g.fillStyle=c;g.font=size+'px '+face
      g.fillText(value,0,0,maxWidth)
      g.restore()
    }
    mark('M33 32 L532 31.5 L532 355 L33 355 Z',4,ink,white)
    mark('M548 32 L1047 32 L1047 355 L548 355.5 Z',4,ink,white)
    for(const id of [0,1]){
      g.save();g.translate(id?788:292,334);g.scale(1.15,1.15)
      NightComic.desk(g,0,0,id,!!id)
      g.restore()
    }
    text('YOU STILL THERE?',274,93,52,423,ink,-.012)
    mark('M231 128 Q211 135 208 152',3.3)
    text('BACK.',809,97,54,289,ink,.008)
    mark('M847 127 Q866 136 868 146',3.3)
    mark('M33 371 L1047 371 L1047 622 L33 622 Z',4,ink,white)
    // Two dotted paths, one from each desk.
    g.save()
    g.beginPath();g.rect(35,373,1010,247);g.clip()
    g.setLineDash([6,10])
    mark('M19 539 C76 533 147 615 180 571 C209 534 109 548 151 578 C209 621 349 532 438 544',3.3)
    mark('M1049 567 C978 601 970 516 922 555 C892 580 959 609 941 559 C922 503 784 620 653 539',3.3)
    g.restore()
    mark('M427 527 C405 468 473 404 548 406 C639 405 682 472 653 538 C636 591 569 598 506 591 C464 587 443 566 427 527 Z',3.6,ink,white)
    // One waves awkwardly. The other has only just arrived.
    g.save();g.translate(494,509);g.rotate(.15)
    mark('M-1 -24 L-2 9 L-14 39 M-2 9 L12 37 M-2 -21 L-23 -8 L-31 -26 M-2 -18 L15 -3',4)
    mark('M-2 -24 C-25 -23 -25 -59 -3 -60 C22 -60 23 -26 -2 -24 Z',3.85,ink,white)
    g.restore()
    g.save();g.translate(584,511);g.rotate(-.19)
    mark('M-1 -23 L2 10 L-16 34 M2 10 L17 38 M0 -20 L-25 -13 M0 -19 L16 -4',4)
    mark('M-1 -24 C-26 -24 -24 -60 0 -60 C26 -60 23 -25 -1 -24 Z',3.7,ink,white)
    mark('M-20 -46 C-15 -73 20 -67 21 -47 Q30 -52 29 -40 Q28 -30 34 -21 Q21 -22 18 -42 Q-1 -36 -20 -46Z',3,ink,ink)
    mark('M-14 -51 Q-4 -42 16 -44',2.2,white)
    g.restore()
    text("IT'S BEEN",220,435,48,304,ink,-.013)
    text('23 YEARS.',217,489,52,311,ink,-.015)
    mark('M350 488 Q389 473 409 474',3.1)
    text('MOM NEEDED',851,434,48,323,ink,.008)
    text('THE PHONE.',850,489,49,327,ink,.007)
    mark('M719 490 Q696 469 676 465',3.1)
    NightComic.night(g,{x:33,y:638,w:1014,h:599},drawing,ratio)
    g.save()
    g.shadowBlur=10*ratio;g.shadowColor='#000415'
    text('SAME TIME',243,1029,44,323,white,-.015)
    text('TOMORROW?',241,1081,46,315,white,-.013)
    mark('M373 1082 Q435 1085 483 1102',2.65,white)
    text("I'LL BE HERE.",829,1061,46,342,white,.009)
    mark('M707 1092 Q665 1082 599 1104',2.65,white)
    g.restore()
    text('THE LAST PANEL',33,1288,43,355,ink,-.009,'left')
    text('Made by Hugo Alves with Astra',1047,1271,23,601,'#37373d',0,'right','system-ui, sans-serif')
    text('After “Internet Friends” by Randall Munroe  ·  xkcd.com/3338',1047,1306,21,653,'#37373d',0,'right','system-ui, sans-serif')
    return canvas.toDataURL('image/png').split(',')[1]
  },{events,ratio:master?1.8:1})
  const name=dir+'/The Last Panel - story.png'
  await writeFile(name,Buffer.from(page,'base64'))
  console.log(name)
}finally{await b.close();server.close()}
