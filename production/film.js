// Editorial camera, page turns, hand-lettered titles and credits.
// All the action in the clearing is a replay of production/performance.json.
window.makeFilm=async function makeFilm({events,strip,scale=1,oversample=1.1,url=''}) {
  const {PI,sin,cos,min,max,abs,pow,exp,hypot}=Math,TAU=PI*2
  const {newCanvas,fade,ease,mix,clamp,stroke,disk,glow,glint,rgba}=Night
  await Night.load()
  const page=new Image();page.src=strip;await page.decode()
  const W=1080,H=1350, ENTRY=2.70, ink='#141419',paper='#fcfbf7'
  const out=newCanvas(W*scale,H*scale),g=out.getContext('2d',{alpha:false})
  const layer=newCanvas(W*scale,H*scale)
  const scene=new Night.Scene(layer)
  scene.resize(W,H,scale*oversample)
  g.scale(scale,scale)
  g.lineJoin=g.lineCap='round'
  g.imageSmoothingQuality='high'
  // Close by stepping back out of the room, into the comic the players made.
  const printer=new Night.Scene(newCanvas(1,1))
  printer.resize(648,810)
  let print
  for(const event of events){
    printer.apply(structuredClone(event))
    if(event.t==='shower'){
      print=NightComic.render(NightComic.collect(printer,event),1.5)
      break
    }
  }
  const cubic=val=>{const t=clamp(val);return t<.5?4*t*t*t:1-(-2*t+2)**3/2}
  const cubicBetween=(a,b,t)=>cubic((t-a)/(b-a))
  const outQuint=t=>1-pow(1-clamp(t),5)
  const between=(a,b,c,d,t)=>fade(a,b,t)*(1-fade(c,d,t))
  const txt=(text,x,y,fs,col=ink,maxW=W,font='Panel, sans-serif')=>{
    g.font=fs+'px '+font
    g.textAlign='center';g.textBaseline='middle'
    g.fillStyle=col;g.fillText(text,x,y,maxW)
    return min(maxW,g.measureText(text).width)
  }
  const cursPath=new Path2D('M1 1 L4 53 L17 41 L28 64 L38 59 L27 37 L46 36 Z')
  function pointer(x,y,r=1,face='#fffdf6',dark=ink,angle=-.1){
    g.save();g.translate(x,y);g.scale(r,r);g.rotate(angle)
    g.shadowColor='rgba(0,0,0,.29)';g.shadowBlur=5;g.shadowOffsetY=4
    g.fillStyle=face;g.strokeStyle=dark;g.lineWidth=3.7
    g.fill(cursPath);g.shadowColor='transparent';g.stroke(cursPath)
    g.restore()
  }
  function doodle(x,y,r,c=ink){
    g.save();g.translate(x,y);g.scale(r,r)
    g.strokeStyle=c;g.lineWidth=.095;g.beginPath()
    g.moveTo(0,-1);g.quadraticCurveTo(-.06,0,-.88,0);g.quadraticCurveTo(0,.03,0,1)
    g.quadraticCurveTo(.03,.06,.83,.015);g.quadraticCurveTo(.02,0,0,-1);g.closePath();g.stroke()
    g.restore()
  }
  function heading(t) {
    const ht=-18*fade(2.7,3.26,t)
    g.save();g.translate(0,ht)
    txt("WHAT IF XKCD'S LAST PANEL",W/2,116,70,ink,960)
    txt("WERE MULTIPLAYER?",W/2,206,81,ink,925)
    // Ink catches on the downstroke.
    g.strokeStyle='#16171b';g.lineWidth=4.6
    g.setLineDash([566*fade(.18,.88,t),1500])
    g.beginPath();g.moveTo(361,255);g.quadraticCurveTo(602,241,883,251);g.stroke()
    g.setLineDash([])
    g.restore()
  }
  const target={x:51,y:328,w:978,h:978*503/740}
  const panel={x:target.x,y:target.y+target.w*228/740,w:target.w,h:target.w*275/740}
  function pageCamera(s) {
    const k=fade(0,1.39,s)
    const z=pow(3.78,k)
    const w=panel.w*z,h=panel.h*z
    const x=mix(panel.x+.5*panel.w,W*.5,k)-w*(.50-.044*k)
    const y=mix(panel.y+.5*panel.h,H*.5,k)-h*.5
    return {x,y,w,h,z,k}
  }
  function comic(t){
    const q=cubicBetween(.55,1.63,t)
    const glide=cubicBetween(.83,1.92,t)
    const zoom=mix(3.61-.057*fade(0,.63,t),target.w/740,q)
    const cx=mix(463.8,370,q)
    const cy=mix(288,2920-251.5,glide)
    const center=target.y+target.h*.5
    // Only expose the selected frame at the very beginning. Then the camera
    // catches up with the page and races all the way to the field.
    const boxW=mix(178.6*zoom,target.w,q),boxH=mix(188.5*3.53,target.h,q)
    g.save();g.translate(W*.5,center)
    g.beginPath();g.rect(-boxW*.5,-boxH*.5,boxW,boxH);g.clip()
    g.fillStyle='#fff';g.fillRect(-W,-H,2*W,2*H)
    g.drawImage(page,-cx*zoom,-cy*zoom,740*zoom,2920*zoom)
    g.restore()
    g.strokeStyle=ink;g.lineWidth=3.6;g.strokeRect(W*.5-boxW*.5,center-boxH*.5,boxW,boxH)
    if(glide>.9){
      g.save();g.translate(panel.x,panel.y)
      g.beginPath();g.rect(0,0,panel.w,panel.h);g.clip()
      g.globalCompositeOperation='lighter';g.globalAlpha=.42
      Night.streak(g,{w:panel.w,h:panel.h,u:1.38},{x:.057,y:.084,dx:.584,dy:.239,size:2.8,
        opacity:1,start:1.56,duration:1.32,arc:.078,phase:32,tint:'241,246,255',hero:true},t)
      g.restore()
    }
  }
  function drawPaper(t){
    g.fillStyle=paper;g.fillRect(0,0,W,H)
    g.save()
    const cam=pageCamera(t-ENTRY)
    g.translate(cam.x,cam.y);g.scale(cam.z,cam.z);g.translate(-panel.x,-panel.y)
    heading(t);comic(t)
    if(t>1.3){
      g.save()
      const k=fade(1.44,1.94,t)
      g.globalAlpha*=k
      g.translate(W*.5,1115+19*(1-k));g.rotate(-.027)
      txt('STEP INSIDE',-47,0,54)
      g.strokeStyle=ink;g.lineWidth=4.4;g.beginPath()
      g.moveTo(141,5);g.quadraticCurveTo(230,12,273,-77)
      g.moveTo(244,-66);g.lineTo(273,-79);g.lineTo(274,-49);g.stroke()
      g.restore()
    }
    txt('INTERNET FRIENDS   /   XKCD #3338',540,mix(1134,1250,fade(1.11,1.76,t)),32,'#66646a')
    g.restore()
    if(t>1.65&&t<ENTRY+.28){
      const u=fade(1.77,2.58,t), press=between(2.62,2.7,2.73,2.82,t)
      const x=mix(1089,panel.x+panel.w*.552,u),y=mix(1167,panel.y+panel.h*.245,u)-93*sin(u*PI)
      g.save();g.globalAlpha=1-fade(2.71,2.91,t)
      pointer(x,y,1.22-.25*press)
      g.restore()
    }
  }
  function flash(x,y,t,duration=.46){
    if(t<0||t>duration)return
    const k=clamp(t/duration)
    g.save();g.globalCompositeOperation='lighter';g.globalAlpha=1-k
    glow(g,x,y,110,'255,237,191',1-k)
    g.beginPath();g.arc(x,y,4+94*(1-(1-k)**2),0,TAU)
    g.lineWidth=3;g.strokeStyle='#fff4d9';g.stroke();g.restore()
  }
  function travel(t) {
    if(t<1.83||t>4.8)return
    // One of the little dotted travellers from the opening of the comic.
    const z=clamp((t-1.83)/2.15)
    function path(v) {
      const x=855-144*Math.sin(v*4.87)+.5*v*87
      const y=117+v*400-18*sin(v*TAU)+67*v*v
      return [x+153*sin(v*8.32)-252*sin(v*3.5),y-65*sin(v*9.6)]
    }
    g.save()
    g.globalAlpha=between(0,.08,.92,1,z)
    g.lineCap='round'
    for(let i=1;i<=34;i++){
      const u=z-i*.009
      if(u<0)break
      if(i%3===0)continue
      stroke(g,...path(u),...path(u-.0075),rgba('255,252,238',.82*(1-i/37)),2.45)
    }
    const [x,y]=path(z)
    g.translate(x,y);g.rotate(Math.sin(z*9)*.69-.64)
    g.beginPath();g.ellipse(0,0,33,30,0,0,TAU)
    g.fillStyle='#fdfcfa';g.fill();g.lineWidth=2.5;g.strokeStyle=ink;g.stroke()
    g.beginPath();g.ellipse(1,-10.6,7.35,7.5,0,0,TAU);g.stroke()
    g.beginPath();g.moveTo(0,-3);g.lineTo(-1,7);g.lineTo(-9,17);g.moveTo(-1,7)
    g.lineTo(6,21);g.moveTo(-11,-7);g.lineTo(0,-1);g.lineTo(12,2);g.stroke()
    g.restore()
  }
  function invite(s){
    if(s<.87||s>4.5)return
    const f=between(.93,1.29,1.88,2.24,s)
    if(f>0){
      g.save();g.globalAlpha=f
      g.translate(825,110+16*(1-f));g.shadowColor='#010413';g.shadowBlur=9
      g.strokeStyle=g.fillStyle='#fffcf5';g.lineWidth=3.2
      g.beginPath();g.ellipse(-182,-14,9.8,10.7,0,0,TAU);g.stroke()
      g.beginPath();g.moveTo(-182,-3);g.lineTo(-183,10);g.lineTo(-190,26)
      g.moveTo(-183,10);g.lineTo(-175,26)
      g.moveTo(-194,9);g.lineTo(-182,-2);g.lineTo(-171,8)
      g.moveTo(-155,-9);g.lineTo(-155,10);g.moveTo(-165,0);g.lineTo(-145,0);g.stroke()
      const w=txt('INVITE A FRIEND',31,0,39,'#fffdf8',300)
      stroke(g,29-w/2,25,31+w/2,24,'#fffcf3',2.2)
      g.restore()
      const u=fade(.92,1.73,s)
      const x=mix(477,864,u),y=mix(587,119,u)-55*sin(PI*u)
      g.save();g.globalAlpha=f
      pointer(x,y,1.02-.21*between(1.73,1.79,1.87,1.96,s))
      g.restore()
    }
    flash(864,119,s-1.8);travel(s)
  }
  const fit=url?.788:.826
  const final={x:(W-1008*fit)*.5,y:(url?122:135)+468*fit,w:1008*fit,h:723*fit}
  const pullback=s=>cubicBetween(27.72,29.32,s)
  function drawScene(t) {
    const s=t-ENTRY
    if(s<0)return
    const cam=pageCamera(s)
    const k=cam.k,cross=fade(.38,1.23,s)
    const late=pullback(s)
    const crop=s<1.4 ? cam : {x:final.x*late,y:final.y*late,
      w:W-late*(W-final.w),h:H-late*(H-final.h)}
    if(late>0) {
      g.fillStyle=paper;g.fillRect(0,0,W,H)
      const sc=crop.w/1008
      // The two desks are from the very same strip saved by the camera.
      const first=crop.y-468*sc
      g.drawImage(print,33*1.5,33*1.5,1014*1.5,458*1.5,crop.x-3*sc,first-3*sc,1014*sc,458*sc)
      if(first>0){
        g.save();g.globalAlpha=late
        const titleWidth=txt('THE LAST PANEL',540,first-64,72,ink)
        for(const sign of [-1,1]){
          const x=540+sign*(titleWidth*.5+49)
          doodle(x,first-74,22);doodle(x+sign*28,first-52,10)
        }
        g.restore()
      }
    }
    g.save()
    g.beginPath();g.rect(crop.x,crop.y,crop.w,crop.h);g.clip()
    const close=between(3.93,7.45,9.79,11.55,s)
    const nose=between(15.42,19.23,19.23,20.62,s)
    const finalPush=fade(22.22,27.3,s)
    const zoom=mix(1+.087*(1-k)+.253*close+.071*nose+.12*finalPush,final.w/W,late)
    const focusX=W*.5,focusY=H*(.766-.24*nose-.034*finalPush)
    const vx=(1-zoom)*focusX
    const vy=mix((1-zoom)*focusY,crop.y+(crop.h-H*zoom)*.864,fade(0,.44,late))
    g.globalAlpha=cross
    g.drawImage(layer,vx,vy,W*zoom,H*zoom)
    g.globalAlpha=1
    if(late>.15) {
      g.globalAlpha=fade(.43,.935,late)
      const pw=1008*crop.h/723
      g.drawImage(print,36*1.5,504*1.5,1008*1.5,723*1.5,(W-pw)/2,crop.y,pw,crop.h)
      if(late>.99){
        g.globalCompositeOperation='lighter'
        glint(g,540,final.y+309*fit,3.7,'255,253,229',between(29.29,29.52,29.55,30.36,s),1.36)
      }
    }
    g.restore()
    if(s<.65)flash(panel.x+panel.w*.552,panel.y+panel.h*.245,s,.56)
    invite(s)
    if(late>0){
      g.save();g.globalAlpha=late
      g.strokeStyle=ink;g.lineWidth=3
      g.strokeRect(crop.x,crop.y,crop.w,crop.h)
      g.translate(0,crop.y+crop.h-final.y-final.h)
      txt('FOR THE FRIEND YOU JUST THOUGHT OF.',540,url?1116:1176,43.4,ink,974)
      if(url)txt(url,540,1174,35,ink,950,'system-ui, sans-serif')
      txt('Made by Hugo Alves with Astra',540,1244,30,'#343438',980,'system-ui, sans-serif')
      txt('After “Internet Friends” by Randall Munroe  ·  xkcd.com/3338',540,1289,28,'#424247',985,'system-ui, sans-serif')
      g.restore()
    }
  }
  const edit=events.map(e=>({...e}))
  const lettering={"It's been 23 years.":["IT'S BEEN","23 YEARS."],"Mom needed the phone.":["MOM NEEDED","THE PHONE."],
    "Same time tomorrow?":["SAME TIME","TOMORROW?"]}
  const speeches=edit.filter(e=>e.t==='say')
  ;[4520,3380,4990,4040,3500,2230,4480,3920].forEach((v,i)=>speeches[i].life=v)
  let cursor=0,prev=-1
  // Tween the light from sample to sample, preserving the vertices and timing
  // received over the socket. This also keeps a slow pointer smooth at 30 fps.
  function tween(ms){
    const restore=[]
    for(const p of scene.people.values()) {
      if(!p.cursor)continue
      const next=edit.slice(cursor).find(e=>e.id===p.id&&['move','down','up','away'].includes(e.t))
      if(!next||!['down','move'].includes(next.t))continue
      const dt=next.at-p.cursor.at
      if(dt<=0||dt>580)continue
      const k=clamp(1-(next.at-ms)/min(dt,240))
      if(k<=0)continue
      const f=p.down?k:ease(k)
      const save=p.cursor,drawn=p.trail?.drawn,target=p.lastTarget
      p.cursor={x:mix(save.x,next.x,f),y:mix(save.y,next.y,f),at:save.at}
      if(p.down&&next.append&&p.trail){
        p.trail.drawn=true
        p.trail.points.push(p.cursor)
        p.lastTarget=p.cursor
        restore.push(()=>{p.trail.points.pop();p.trail.drawn=drawn;p.lastTarget=target})
      }
      restore.push(()=>{p.cursor=save})
    }
    return ()=>restore.forEach(fn=>fn())
  }
  function render(t) {
    if(t<prev)cursor=0
    prev=t
    const ms=(t-ENTRY)*1000
    if(ms>=0){
      while(cursor<edit.length&&edit[cursor].at<=ms)scene.apply(structuredClone(edit[cursor++]))
      const clear=tween(ms)
      const k=pullback(ms/1000)
      // Keep the two figures registered as the live field becomes the print.
      const peopleScale=k===0?0:mix(1,mix(H,final.h,k)/(H*mix(1.12,final.w/W,k)),fade(0,.41,k))
      if(k>0)for(const p of scene.people.values())p.armUntil=ms-320*clamp(1-k/.52)
      scene.paint(ms,{noIdle:true,speechScale:1.23,lettering,peopleScale})
      clear()
    }
    if(t<ENTRY+1.51)drawPaper(t)
    drawScene(t)
    return out
  }
  return render
}
