/* The Last Panel · deterministic canvas scenery and animation.
   The same renderer is used for the live room, the still and the film. */
window.Night = (() => {
  'use strict'
  const {PI,abs,sin,cos,pow,sqrt,min,max,floor,ceil,round,hypot,exp}=Math
  const TAU=PI*2
  const clamp=(x,a=0,b=1)=>max(a,min(b,x))
  const mix=(a,b,t)=>a+(b-a)*t
  const ease=t=>{t=clamp(t);return t*t*(3-2*t)}
  const fade=(a,b,t)=>ease((t-a)/(b-a))
  const bump=(t,a,b,c,d)=>fade(a,b,t)*(1-fade(c,d,t))
  const rgba=(c,a=1)=>'rgba('+c+','+clamp(a)+')'
  const WHITE='255,255,252', COOL='188,222,255', GOLD='255,212,137'
  const COLORS=[GOLD,'129,229,255','255,166,179','179,255,199','211,181,255','255,181,121']
  const color=id=>COLORS[id%COLORS.length]
  function random(seed){
    return ()=>{ seed=(Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296 }
  }
  function newCanvas(w,h){
    const c=document.createElement('canvas');c.width=round(w);c.height=round(h);return c
  }
  function disk(g,x,y,r,c,ry=r){
    if (r<=0) return
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,r,ry,0,0,TAU);g.fill()
  }
  function stroke(g,x,y,X,Y,c,w){
    g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()
  }
  function curve(g,x,y,a,b,X,Y,c,w){
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(a,b,X,Y);g.strokeStyle=c;g.lineWidth=w;g.stroke()
  }
  const sprites=new Map()
  function sprite(c,soft=false){
    const key=c+(soft?'s':'')
    if(sprites.has(key))return sprites.get(key)
    const tex=newCanvas(128,128),g=tex.getContext('2d')
    const f=g.createRadialGradient(64,64,0,64,64,64)
    for(const [t,a] of soft?[[0,1],[.24,.73],[.58,.27],[.85,.04],[1,0]]:[[0,1],[.042,.91],[.105,.56],[.225,.23],[.47,.069],[.74,.017],[1,0]])f.addColorStop(t,rgba(c,a))
    g.fillStyle=f;g.fillRect(0,0,128,128);sprites.set(key,tex);return tex
  }
  function glow(g,x,y,r,c,a,h=r,soft=false) {
    if(a<=0||r<=0)return
    const alpha=g.globalAlpha
    g.globalAlpha=alpha*clamp(a);g.drawImage(sprite(c,soft),x-r,y-h,r*2,h*2)
    g.globalAlpha=alpha
  }
  function glint(g,x,y,r,c,a=1,k=1) {
    if(a<=0||r<=0)return
    g.save();g.translate(x,y);g.globalAlpha*=clamp(a)
    glow(g,0,0,12*r,c,.77*k)
    glow(g,0,0,4.4*r,c,.88)
    if(k>.69){
      g.rotate(-.13)
      const len=r*(2.1+3.8*k), opacity=clamp((k-.69)*1.74)
      const line=g.createLinearGradient(-len,0,len,0)
      line.addColorStop(0,rgba(c,0));line.addColorStop(.5,rgba(WHITE,opacity))
      line.addColorStop(1,rgba(c,0))
      stroke(g,-len,0,len,0,line,.54*r)
      g.rotate(PI/2);stroke(g,-len,0,len,0,line,.47*r)
    }
    disk(g,0,0,.93*r,'#fffefa')
    g.restore()
  }
  const assets={}
  let ready
  function load(){
    if(!ready) ready=Promise.all(['3338','sky','west','east','field','grass'].map(key=>new Promise((resolve,reject)=>{
      const img=new Image()
      img.onload=()=>{assets[key]=img;resolve(img)}
      img.onerror=()=>reject(Error('Could not draw '+key))
      img.src=window.PANEL_ART?.[key]||'art/'+key+(key==='3338'?'.png':'.webp')
    })).concat([document.fonts.load('24px Panel')]))
    return ready
  }
  const stars=[],flies=[],lights=[]
  const rnd=random(330816)
  for(let i=0;i<884;i++){
    stars.push({x:rnd(),y:rnd()*.662,r:.26+pow(rnd(),3)*1.24,
      phase:rnd()*TAU,rate:.57+rnd()*2, tint:rnd()<.83?COOL:GOLD})
  }
  const anchors=[
    [.085,.262],[.121,.565],[.208,.175],[.24,.46],[.277,.331],[.321,.554],[.358,.238],
    [.425,.422],[.486,.177],[.50,.623],[.575,.422],[.681,.162],[.712,.518],[.823,.336],
    [.896,.574],[.91,.185],[.797,.688],[.371,.753],[.599,.771],[.67,.908],[.204,.783],
    [.116,.898],[.511,.863],[.929,.81],[.30,.934],[.768,.237],[.624,.277],[.48,.524]
  ].map(([x,y],i)=>({x,y,r:i===10?2.76:1.16+rnd()*1.37,phase:rnd()*TAU,rate:.8+rnd()*.87,tint:i%4?COOL:GOLD}))
  for(let i=0;i<96;i++){
    const y=.62+rnd()*.39,x=rnd()
    flies.push({x,y,h:rnd(),r:.52+rnd()*1.32,p:rnd()*TAU,v:.32+rnd()*.84})
  }
  for(let i=0;i<50;i++){
    const side=rnd()<.5
    lights.push({x:side?rnd()*.24:1-rnd()*.23,y:.697+rnd()*.137,r:.56+rnd(),p:rnd()*TAU})
  }
  // The shared drawing has a single coordinate system. A tall phone shows
  // more of its height and a wide laptop more of its width. When a friend
  // reaches beyond a screen edge, fit the whole constellation as one piece.
  const SKY_RATIO=1.28
  function fitSky(L,trails=[],targets=[]) {
    let width=1,height=1
    const include=p=>{
      width=max(width,2*abs(p.x-.5))
      height=max(height,2*abs(p.y-.5))
    }
    for(const t of trails)for(const p of t.points)include(p)
    for(const p of targets)if(p)include(p)
    const unit=min(L.w/(SKY_RATIO*width),L.skyH/height)
    L.sx=unit*SKY_RATIO/L.w;L.syScale=unit/L.skyH
    return L
  }
  function project(point,L) {
    return {x:.5+(point.x-.5)*L.sx,y:.5+(point.y-.5)*L.syScale,at:point.at}
  }
  function unproject(point,L) {
    const extend=n=>clamp(round(n*10000)/10000,-4.5,5.5)
    return {x:extend(.5+(point.x-.5)/L.sx),y:extend(.5+(point.y-.5)/L.syScale)}
  }
  function locate(w,h) {
    const u=min(h,w*1.48)/1000
    const phone=w/h<.75
    const floorY=h*(phone?.855:.864)
    const gap=min(89*u,w*.136)
    const sy=h*.018,skyH=h*.625
    return fitSky({w,h,u,floorY,gap,sy,skyH,phone})
  }
  function makeBackground(canvas,layout) {
    const g=canvas.getContext('2d',{alpha:false}),{w,h}=layout
    const W=canvas.width,H=canvas.height
    g.imageSmoothingQuality='high'
    const sh=H*.736, sw=max(W,sh*1.43)
    g.drawImage(assets.sky,(W-sw)*.5,0,sw,sh)
    const fw=max(W,H*1.23)
    g.drawImage(assets.field,(W-fw)*.5,H*.50,fw,H*.50+1)
    // Shaded corners leave the horizon bright.
    const v=g.createRadialGradient(W*.5,H*.44,min(W,H)*.24,W*.5,H*.43,hypot(W,H)*.61)
    v.addColorStop(0,'#05071800');v.addColorStop(1,'#02041680')
    g.fillStyle=v;g.fillRect(0,0,W,H)
    return canvas
  }
  function makeEdges(canvas,{w,h}) {
    const g=canvas.getContext('2d')
    const W=canvas.width,H=canvas.height
    g.imageSmoothingQuality='high'
    const tw=min(W*.515,H*.47), th=min(H*.475,tw*1.19)
    const entry=min(W*.351,tw*.84)
    const x=entry-tw*.968,y=H*.75-th*.523
    glow(g,entry*.25,H*.827,entry*.96,'2,5,13',.54,H*.056,true)
    glow(g,W-entry*.25,H*.813,entry*.96,'3,6,16',.47,H*.057,true)
    g.drawImage(assets.west,x,y,tw,th*.9244)
    g.save();g.translate(W,H*.029);g.scale(-1,1)
    g.drawImage(assets.east,x+tw*.075,y+th*.005,tw*.88,th*.783)
    g.restore()
    g.drawImage(assets.grass,0,H*.803,W,H*.199)
    return canvas
  }
  function greyOf(canvas) {
    const grey=newCanvas(canvas.width,canvas.height),g=grey.getContext('2d')
    g.filter='grayscale(1) brightness(1.06)'
    g.drawImage(canvas,0,0);g.filter='none'
    // Safari versions without CanvasFilter still get the ink-to-color reveal.
    if(!('filter' in CanvasRenderingContext2D.prototype)){
      const im=g.getImageData(0,0,grey.width,grey.height),d=im.data
      for(let i=0;i<d.length;i+=4) d[i]=d[i+1]=d[i+2]=.215*d[i]+.75*d[i+1]+.095*d[i+2]
      g.putImageData(im,0,0)
    }
    return grey
  }
  function drawPlate(g,bw,ink,{w,h},colorAmount) {
    if (colorAmount>=.999) {g.drawImage(ink,0,0,w,h);return}
    g.drawImage(bw,0,0,w,h)
    if(colorAmount>.001){
      g.globalAlpha=colorAmount;g.drawImage(ink,0,0,w,h);g.globalAlpha=1
    }
  }
  function starlight(g,layout,s,amount,reduced) {
    const {w,h,u,skyH,sy}=layout
    for(const a of stars){
      const x=a.x*w,y=a.y*h
      const pulse=reduced?.5:.5+.47*sin(a.rate*s+a.phase)*sin(a.phase*.23+s*.42)
      const p=.21+.71*pulse
      const r=a.r*u
      if(r>.84*u) glow(g,x,y,r*7,a.tint,p*.49)
      disk(g,x,y,max(r,.39),rgba(a.tint,p*(1-fade(.55,.68,a.y))))
    }
    g.globalCompositeOperation='lighter'
    for(const a of anchors){
      const pos=project(a,layout),x=pos.x*w,y=sy+skyH*pos.y
      const pulse=(reduced?.57:.56+.22*sin(a.rate*s+a.phase)+.16*sin(a.phase*1.26+s*.49))
      glint(g,x,y,a.r*u,amount>.2?a.tint:WHITE,pulse+.24,.22*a.r+.52*pulse)
    }
    g.globalCompositeOperation='source-over'
  }
  function fireflies(g,L,s,amount,reduced) {
    const {w,h,u}=L
    g.save();g.globalCompositeOperation='lighter'
    for(const {x,y,p,r} of lights){
      const a=.7+.27*sin(s*.96+p)
      const col=amount>.3?GOLD:WHITE
      glow(g,x*w,y*h,u*r*12,col,.37*a)
      disk(g,x*w,y*h,r*u,rgba(col,.72*a))
    }
    for(const a of flies){
      const p=a.p+s*a.v,hgt=fade(.63,.98,a.y)
      const flicker=pow(.5+.5*sin(p+sin(s*.5+a.p)*.57),3)
      const o=flicker*(.4+hgt*.6+sin(p*3.8)*.18)
      if(o<.035) continue
      const x=a.x*w+u*(sin(p*.63)*19+sin(.74*p+a.p)*7)
      const y=a.y*h+u*(cos(p*.61)*11+sin(p*1.18)*4)
      const c=amount>.4?(a.h>.14?GOLD:COOL):WHITE
      const r=a.r*(hgt*.7+.78)*u
      glow(g,x,y,r*10,c,.9*o)
      disk(g,x,y,r,rgba(c,o))
    }
    g.restore()
  }
  function meteorPack(seed) {
    const rng=random(seed)
    const main=[
      [.24,1.72,-.09,.041,.79,.37,2.1,.071],
      [1.26,2.16,.28,-.015,.65,.49,3.0,.06],
      [2.46,2.29,-.15,.143,1.09,.367,5.8,.089],
      [2.89,1.69,.635,.038,.36,.343,2.8,.041],
      [3.51,1.87,.34,-.13,.53,.508,2.7,.032],
      [4.44,1.9,-.18,.086,.73,.229,2.53,.046],
      [5.37,1.72,.33,.03,.53,.318,2.17,.04],
      [6.59,2.11,.07,.13,.81,.401,3.75,.061]
    ].map(([start,duration,x,y,dx,dy,size,arc],i)=>
      ({start,duration,x,y,dx,dy,size,arc,opacity:1,phase:rng()*TAU,tint:i%3===0?GOLD:COOL,hero:true}))
    for(let i=0;i<108;i++){
      const scale=pow(rng(),2.1), x=rng()*1.27-.28
      const y=rng()*.55-.089
      const start=.12+1.53*(rng()+rng()+rng()+rng()+rng())-.75
      const dx=(.085+rng()*.195+.19*scale)*(.97-.29*x)
      const dy=dx*(.19+rng()*.36+.33*x+.44*y)
      main.push({start:max(.16,start),duration:.51+.46*rng()+.63*scale,x,y,dx,dy,
        size:.48+scale*1.23,arc:dx*.085,opacity:.28+.54*rng(),phase:rng()*TAU,tint:i%4===0?GOLD:COOL,hero:false})
    }
    return main
  }
  function streak(g,L,m,t,power=1) {
    const {w,h,u}=L
    const a=(t-m.start)/m.duration
    if(a<0 || a>1.35)return
    const head=min(1,a*(1.12-.12*a)),tail=max(0,a-.68)
    const opacity=bump(a,0,.19,.75,1.19)*power*m.opacity
    const headLight=bump(a,0,.23,.76,1)
    if(opacity<.003)return
    const X=f=>w*(m.x+m.dx*f),Y=f=>h*(m.y+f*m.dy-f*(1-f)*m.arc*1.92)
    const x=X(head),y=Y(head),tx=X(tail),ty=Y(tail)
    const midx=X((head+tail)*.5),midy=2*Y((head+tail)*.5)-.5*(y+ty)
    const size=m.size*u*(.72+.28*sin(PI*head))
    const grad=g.createLinearGradient(tx,ty,x,y)
    grad.addColorStop(0,rgba(m.tint,0));grad.addColorStop(.25,rgba(m.tint,.09))
    grad.addColorStop(.66,rgba(m.tint,.46));grad.addColorStop(.91,rgba(WHITE,.91))
    grad.addColorStop(1,rgba(WHITE,.98))
    g.save(); g.globalAlpha=opacity
    if(m.hero){
      // Several tapered wakes, with the very thin central line lasting longest.
      for(const [k,o] of [[11,.014],[8,.022],[6,.036],[4,.047],[3,.066],[2,.12]]){
        g.globalAlpha=o*opacity
        curve(g,tx,ty,midx,midy,x,y,grad,k*size)
      }
      g.globalAlpha=opacity*.85
      g.beginPath();g.moveTo(tx,ty);g.quadraticCurveTo(midx,midy-size*.36,x,y-size)
      g.lineTo(x,y+size);g.quadraticCurveTo(midx,midy+size*.32,tx,ty);g.fillStyle=grad;g.fill()
      for(let i=0;i<33;i++){
        const k=(i*.6180339+.019*t)%1
        const f=mix(head,tail,k*k),r=(.55+.4*cos(i*17+m.phase))*size*.47
        const y1=Y(f)+sin(15.7*i+m.phase)*size*k*4
        disk(g,X(f),y1,r,rgba(m.tint,(1-k)*(.62+.32*sin(t*7+i))))
      }
    }
    g.globalAlpha=opacity
    curve(g,tx,ty,midx,midy,x,y,grad,max(.54,size*.73))
    if(headLight>0){
      glow(g,x,y,size*(m.hero?17:9),m.tint,headLight*.83)
      glow(g,x,y,size*4,WHITE,headLight)
      g.translate(x,y)
      g.rotate(Math.atan2(h*(m.dy-m.arc*1.92*(1-2*head)),w*m.dx))
      disk(g,0,0,max(.5,size*1.85*headLight),rgba(WHITE,headLight),max(.3,size*headLight))
    }
    g.restore()
  }
  function showerLight(g,L,s,event,seconds,reduced){
    if(!event || seconds<0 || seconds>9) return
    const {w,h,u,sy,skyH}=L
    const pos=project(event,L),x=w*pos.x,y=sy+skyH*pos.y,t=seconds
    g.save();g.globalCompositeOperation='lighter'
    if(!reduced) {
      const q=clamp(t/2.6)
      if(q<1) {
        const radius=(1-pow(1-q,3.12))*hypot(w,h)*.79
        const f=g.createRadialGradient(x,y,0,x,y,max(1,radius))
        const k=bump(q,0,.125,.24,1)
        f.addColorStop(0,rgba('123,161,255',k*.087))
        f.addColorStop(.76,rgba('113,164,255',k*.022))
        f.addColorStop(.92,rgba('168,198,255',k*.13))
        f.addColorStop(.995,rgba('255,244,215',k*.2))
        f.addColorStop(1,rgba(COOL,0))
        disk(g,x,y,radius,f)
      }
      const b=exp(-2.58*t)
      glow(g,x,y,h*(.22+1.11*t),COOL,b*.84,undefined,true)
      glow(g,x,y,h*.33,WHITE,b*.62,h*(.008+t*.08),true)
      const rng=random(event.seed)
      if(t<2.4)for(let i=0;i<105;i++){
        const a=rng()*TAU, life=.52+rng()*1.81
        const r=pow(1-exp(-2.9*t),1.24)*u*(29+175*pow(rng(),1.61))
        const size=.42+rng()*1.47
        if(t>life)continue
        const px=x+cos(a)*r,py=y+sin(a)*r+20*t*t*u
        const o=1-fade(life*.18,life,t)
        glow(g,px,py,size*u*5,i%3?COOL:GOLD,o*.79)
        disk(g,px,py,u*size,rgba(WHITE,o*.76))
      }
      glint(g,x,y,u*(2+13*exp(-4*t)),WHITE,1-fade(.25,1.9,t),1.28)
    }
    const blaze=bump(t,0,3.32,4.51,8.34)
    glow(g,w*.52,h*.48,w*.71,'71,116,251',.135*blaze,h*.57,true)
    glow(g,w*.46,h*.71,w*.63,'255,149,143',.12*blaze,h*.14,true)
    for(const m of event.meteors) {
      if(!reduced) streak(g,L,m,t)
      else if (m.hero) streak(g,L,m,m.start+.65*m.duration,.75*blaze)
    }
    g.restore()
  }
  function previewMeteor(g,L,s) {
    const t=(s+16)%26
    if(t>3)return
    const {w,h}=L
    const m={x:.12,y:.09,dx:.52,dy:.214,size:1.7,opacity:.78,start:.2,duration:1.88,arc:.04,phase:0,tint:COOL,hero:true}
    g.save();g.globalCompositeOperation='lighter';streak(g,L,m,t);g.restore()
  }
  // Poses are in pen units. A character is about 99 units tall.
  // Legs solve knee placement between hip and foot, so the supporting foot
  // stays on the ground during the weight transfer.
  const coat='#0b1020', chalk='#fffefa'
  const lineColor='#fbfbff'
  const spacing=[0,0,1.08,.98,.88,.83,.76]
  function characterPosition(p,L,now){
    const {w,gap,u,floorY}=L
    const k=clamp((now-p.motion)/p.duration)
    const enter=p.enter
    const start=enter ? (p.id%2? w/2+42*u : -w/2-42*u) : p.from*gap
    const end=gap*p.to
    const amount=enter ? k*(1.14+.32*k-.46*k*k) :ease(k)
    const x=mix(start,end,amount)+w*.5
    const y=floorY+[1.5,-1,-4,2,-1.5,3][p.id]*u
    const d=(x-w/2-start)/u, speed=abs(end-start)/(u*.001*p.duration)
    const walk=clamp(speed/56)*bump(k,0,.095,.86,1)
    return {x,y,walk,phase:abs(d)/94*TAU,dir:end>start?1:-1,progress:k}
  }
  function pose(p,L,now,reduced) {
    const {x,y,walk,phase,dir,progress}=characterPosition(p,L,now)
    const {w,h,u,skyH,sy}=L
    const s=now*.001,t=p.id*7.41+s
    const gesture=clamp(1-fade(0,320,now-p.armUntil))
    const raised=p.down?fade(0,240,now-p.heldAt):gesture
    const greeting=1-fade(930,1290,now-p.wave)
    const duringWave=fade(0,175,now-p.wave)*greeting*(1-raised)
    const target=p.down?p.cursor:p.lastTarget
    const pointing=target?project(target,L):null
    const toward=pointing?Math.atan2(sy+pointing.y*skyH-y+61*u,pointing.x*w-x):-.5*PI
    const pointDir=abs(cos(toward))<.19?(p.to>0?-1:1):(cos(toward)<0?-1:1)
    const weight=reduced?0:walk
    const bounce=weight*(cos(phase*2-.8)*2.46+2.7)
    const idle=reduced?0:.68*sin(t*1.84)+.29*cos(t*.76)
    const lean=[1.7,-1.6,-2.5,1.4,.7,-.8][p.id]
    const hip=[.6*sin(t*.92)*(1-weight)+lean,-34+bounce]
    const shoulder=[hip[0]+dir*weight*4+.84*cos(t*.71)+raised*pointDir*1.93+.67*lean,hip[1]-[29,26,27,27,29.3,26.6][p.id]+idle]
    const head=[shoulder[0]+dir*weight*2.1+raised*pointDir*2.4,shoulder[1]-16.8-.5*raised]
    let arms=[],legs=[]
    for(const side of [-1,1]){
      const f=((phase+(side===-1?PI:0))/TAU)%1
      const lift=f<.5?0:sin((f-.5)*TAU)
      const stride=f<.5?.5-2*f:-.5+ease((f-.5)*2)
      const foot=[mix(side*(10.2+2.16*sin(p.id*2.41+side*5.3)),dir*stride*47,weight),-lift*14*weight-side*lean*.55]
      const dx=foot[0]-hip[0],dy=foot[1]-hip[1],l=hypot(dx,dy)
      const bend=weight*dir*sqrt(max(0,19.3*19.3-l*l*.25))
      const knee=[hip[0]+.5*dx+dy/l*bend,hip[1]+.5*dy-dx/l*bend]
      legs.push([knee,foot])
      let hand=[shoulder[0]+mix(side*(11+sin(t*1.1+side)*.96)-lean*1.63,-dir*18*cos(f*TAU)+side*6,weight),
        shoulder[1]+mix(26+sin(p.id+side*3),23-5*abs(cos(f*TAU)),weight)]
      let elbow=[mix(shoulder[0],hand[0],.49)+side*1.46-dir*weight*3.3,mix(shoulder[1],hand[1],.5)+weight*3.4]
      if(side===pointDir && raised>0){
        const across=abs(cos(toward))
        const tx=shoulder[0]+pointDir*(25+across*8.2),ty=shoulder[1]+sin(toward)*21.5
        elbow=[mix(elbow[0],mix(shoulder[0],tx,.61)+pointDir*2,raised),mix(elbow[1],mix(shoulder[1],ty,.28)+2,raised)]
        hand=[mix(hand[0],tx,raised),mix(hand[1],ty,raised)]
      }
      if(side===(p.to>0?-1:1) && duringWave>0){
        const a=reduced?0:sin((now-p.wave)*.015)
        elbow=[mix(elbow[0],shoulder[0]+side*17,duringWave),mix(elbow[1],shoulder[1]-3,duringWave)]
        hand=[mix(hand[0],shoulder[0]+side*(25+a*6.4),duringWave),mix(hand[1],shoulder[1]-20+a*2,duringWave)]
      }
      arms.push([elbow,hand])
    }
    const arm=arms[pointDir===-1?0:1][1]
    return {p,x,y,weight,hip,shoulder,head,legs,arms,pointDir,phase,raised,
      tip:{x:x+arm[0]*u,y:y+arm[1]*u},turn:dir*weight*.102+pointDir*raised*.17+idle*.031}
  }
  function drawHead(g,id,turn,phase){
    const w=2.4
    g.rotate(turn)
    g.fillStyle=coat;g.strokeStyle=lineColor;g.lineWidth=w
    g.beginPath()
    g.moveTo(1,-15.7);g.bezierCurveTo(10,-16.4,15.9,-10.7,15.35,-.45)
    g.bezierCurveTo(15.1,7.8,10.5,15.82,.45,15.6)
    g.bezierCurveTo(-8.4,15.65,-15.9,9.1,-15.2,-1.0)
    g.bezierCurveTo(-15.8,-9.8,-9,-15.5,1,-15.7)
    g.fill();g.stroke()
    if(id===0){
      // The bare outline is intentional. No faces on the people.
    }else if(id===1){
      // Ponytail
      g.beginPath();g.moveTo(-14,3)
      g.bezierCurveTo(-20,-12,-9,-19,0,-18.8)
      g.bezierCurveTo(10,-20,18,-14,17,-3)
      g.bezierCurveTo(21,-6,23,-2,22,5)
      g.bezierCurveTo(22,13,20,18,26+sin(phase)*2,23)
      g.bezierCurveTo(13,21,15,10,15,6)
      g.quadraticCurveTo(10,17,-1,15.6);g.quadraticCurveTo(-13,15,-14,3)
      g.closePath();g.fillStyle='#0d1122';g.fill();g.strokeStyle=chalk;g.lineWidth=2;g.stroke()
      curve(g,-14,-7,-2,3,17,-3,'#848da3',1.33)
      curve(g,-12,-11,-1,-3,14,-5,'#a0a7ba',1.32)
      curve(g,18,0,16,12,23,20,'#8a94b0',1.4)
      stroke(g,15,-1,21,-2,'#d9e3ff',2.3)
    }else if(id===2){
      g.beginPath();g.moveTo(-17,-2);g.quadraticCurveTo(-16,-20,-1,-21)
      g.quadraticCurveTo(17,-21,17,-5);g.lineTo(18,1);g.lineTo(-17,4);g.closePath()
      g.fillStyle='#2e354b';g.fill();g.stroke()
      for(let i=-14;i<17;i+=4) stroke(g,i-1,3-i*.1,i,-3-i*.1,chalk,1.3)
      stroke(g,-17,-1,17,-5,chalk,2)
      disk(g,1,-22,3.9,'#dce6fe')
    }else if(id===3){
      g.beginPath();g.moveTo(-15,-7);g.lineTo(-13,-20);g.lineTo(14,-19);g.lineTo(15,-4)
      g.closePath();g.fillStyle='#070914';g.fill();g.stroke()
      stroke(g,-22,-7,23,-4,chalk,2.5)
    }else if(id===4){
      g.beginPath();g.moveTo(-16.5,23);g.lineTo(-16.2,-2)
      g.quadraticCurveTo(-18,-19,0,-18);g.quadraticCurveTo(17,-19,16.6,-.5)
      g.lineTo(17.8,23);g.lineTo(8,21);g.lineTo(1,24);g.lineTo(-11,22);g.closePath()
      g.fillStyle='#101629';g.fill();g.stroke()
      curve(g,-9,-11,-12,-2,-11,16,'#a1aac1',1.2)
    }else {
      g.strokeStyle=chalk;g.lineWidth=2.2
      g.beginPath();g.moveTo(-16,6);g.quadraticCurveTo(-21,-1,-17,-8);g.lineTo(-19,-10)
      g.quadraticCurveTo(-15,-18,-9,-17);g.lineTo(-9,-20);g.lineTo(1,-19)
      g.quadraticCurveTo(13,-21,17,-12);g.quadraticCurveTo(21,-6,16,6)
      g.lineTo(11,5);g.lineTo(8,8);g.lineTo(3,6);g.lineTo(-1,8);g.lineTo(-9,5)
      g.closePath();g.fillStyle='#24283e';g.fill();g.stroke()
    }
  }
  function drawFigure(g,L,fig,s,light) {
    const {p,x,y,weight,hip,shoulder,head,legs,arms,phase,turn}=fig,{u}=L
    g.save();g.translate(x,y);g.scale(u,u);g.globalAlpha*=fig.alpha
    g.lineCap='round';g.lineJoin='round'
    glow(g,0,-32,68,'3,5,16',.47,89,true)
    glow(g,0,1,41,'2,4,11',.89,6,true)
    if(light) glow(g,0,1,63,COOL,.24*light,10,true)
    const w=2.47
    for(const [knee,foot] of legs){
      g.beginPath();g.moveTo(...hip);g.lineTo(...knee);g.lineTo(...foot)
      g.strokeStyle=coat;g.lineWidth=w+2.6;g.stroke()
      g.strokeStyle=lineColor;g.lineWidth=w;g.stroke()
    }
    stroke(g,...hip,...shoulder,lineColor,w+.2)
    for(const [elbow,hand] of arms){
      g.beginPath();g.moveTo(...shoulder);g.lineTo(...elbow);g.lineTo(...hand)
      g.strokeStyle=lineColor;g.lineWidth=w;g.stroke()
    }
    g.translate(...head)
    if(light) glow(g,0,-10,37,COOL,light*.21,32,true)
    drawHead(g,p.id,turn,phase)
    g.restore()
  }
  function wrap(g,text,width) {
    const words=text.split(' '),lines=[]
    let current=''
    for(const word of words){
      const next=current?current+' '+word:word
      if(g.measureText(next).width<=width){current=next;continue}
      if(current)lines.push(current)
      current=''
      for(const c of word) {
        if(current && g.measureText(current+c).width>width){lines.push(current);current=''}
        current+=c
      }
    }
    if (current)lines.push(current)
    if(lines.length===2&&words.length>2){
      let best=Infinity
      for(let i=1;i<words.length;i++){
        const front=words.slice(0,i).join(' '),back=words.slice(i).join(' ')
        const a=g.measureText(front).width,b=g.measureText(back).width
        if(max(a,b)<=width&&abs(a-b)<best){best=abs(a-b);lines[0]=front;lines[1]=back}
      }
    }
    return lines
  }
  function drawSpeech(g,L,poses,now,options){
    const {w,h,u}=L
    const used=[]
    const stories=poses.filter(f=>f.p.say && now-f.p.say.at<f.p.say.life)
      .sort((a,b)=>b.p.say.at-a.p.say.at)
    const count=stories.length
    for(const fig of stories){
      const {x,y,p}=fig
      const age=now-p.say.at
      const opacity=bump(age,0,146,p.say.life-540,p.say.life)
      if(opacity<.001) continue
      const left=x<=w*.5, side=left?-1:1
      const single=poses.length===1
      const fs=(options.speechScale||1)*clamp(30.8*u,15.5,55)*(count>3?.84:1)
      g.save();g.globalAlpha*=opacity
      g.font=fs+'px Panel, sans-serif';g.textAlign='center';g.textBaseline='middle'
      const width=single ? min(w*.8,599*u) : min(w*.448,472*u)
      const lines=options.lettering?.[p.say.text]||wrap(g,p.say.text.toUpperCase(),width)
      const lineH=1.14*fs
      const bw=max(...lines.map(t=>g.measureText(t).width))+fs*.54,bh=lines.length*lineH
      const endY=y-106*u
      const bx=options.lettering?w*(left?.312:.688):
        clamp(x+side*(single?43*u:max(58*u,.30*bw)),.5*bw+11,w-.5*bw-11)
      let by=endY-51*u-.5*bh
      for(let j=0;j<6;j++){
        const collide=used.find(r=>abs(r.x-bx)<(r.w+bw)*.5+8 && abs(r.y-by)<(r.h+bh)*.5+6)
        if(!collide)break
        by=collide.y-.5*(collide.h+bh)-12*u
      }
      used.push({x:bx,y:by,w:bw,h:bh})
      const tailX=bx-side*min(bw*.31,34*u)
      const tailY=by+.5*bh+6*u
      const startX=x+side*9*u
      g.lineCap='round';g.lineJoin='round'
      glow(g,bx,by,bw*.85+50*u,'1,4,16',.63,bh+53*u,true)
      curve(g,startX,endY,startX+side*5*u,mix(endY,tailY,.48),tailX,tailY,'rgba(4,6,20,.55)',max(3,u*5))
      curve(g,startX,endY,startX+side*5*u,mix(endY,tailY,.48),tailX,tailY,chalk,max(1.44,u*2.15))
      for(let j=0;j<lines.length;j++){
        const ty=by+(j-(lines.length-1)/2)*lineH
        g.shadowColor='rgba(0,1,14,.88)';g.shadowBlur=fs*.23
        g.strokeStyle='rgba(6,9,25,.46)';g.lineWidth=fs*.072
        g.strokeText(lines[j],bx,ty)
        g.fillStyle='#fffef7';g.fillText(lines[j],bx,ty)
      }
      g.restore()
    }
  }
  function drawTrail(g,L,trail,now,reduced,shower) {
    const {w,h,u,sy,skyH}=L
    const age=now-trail.at, pts=trail.points.map(p=>project(p,L))
    if(shower)shower=project(shower,L)
    const shown=pts.length
    if(!shown||age>72000||age<0)return
    const releasing=shower && trail.at<=shower.at
    const lift=releasing?(now-shower.at)/1000:-1
    const leave=fade(.07,.96,lift)
    const a=(1-fade(45000,72000,age))*(.81+.19*exp(-age/6000))
    const c=color(trail.id)
    g.save();g.globalAlpha=a
    g.lineJoin='round';g.lineCap='round'
    if(shown>1 && leave<1) {
      g.globalAlpha=a*(1-leave)
      g.beginPath();g.moveTo(pts[0].x*w,sy+pts[0].y*skyH)
      for(let i=1;i<shown;i++)g.lineTo(pts[i].x*w,sy+pts[i].y*skyH)
      for(const [lw,v] of [[11,.056],[5,.119],[1.8,.78]]){
        g.lineWidth=max(1,lw*u);g.strokeStyle=rgba(c,v);g.stroke()
      }
    }
    for(let i=0;i<shown;i++){
      const p=pts[i]
      let x=p.x*w,y=sy+p.y*skyH
      let burst=0,opacity=a
      if(lift>0){
        const d=hypot(p.x-shower.x,p.y-shower.y)
        const seed=(i*.618034+trail.at*.00133)%1
        const k=clamp((lift-.32*d-.16*seed)/(1.16+seed*.81))
        opacity=1-fade(.23,.91,k)
        if(opacity<.001)continue
        burst=Math.sin(PI*k)
        if(!reduced){
          const dx=-(.12+.32*seed)*w+(p.x-shower.x)*w*.92
          const dy=-(.37+.62*(1-seed))*h
          x+=k*k*dx;y+=k*k*dy
          const len=.045*k
          g.globalAlpha=opacity*burst*.6
          const f=g.createLinearGradient(x,y,x-len*dx,y-len*dy)
          f.addColorStop(0,rgba(c,.96));f.addColorStop(1,rgba(c,0))
          stroke(g,x,y,x-len*dx,y-len*dy,f,u*1.27)
        }
      }
      g.globalAlpha=opacity
      const elapsed=now-(p.at||trail.at)
      const r=shown===1?2.89:(i%3===0||i===shown-1?2.34:1.28)
      const pulse=reduced?0:exp(-max(0,elapsed)*.0056)*2.7+.17*cos(i+age*.002)
      glint(g,x,y,(r+pulse+1.21*burst)*u,c,1,i%3===0?.79:.26)
    }
    g.restore()
  }
  function pointers(g,L,poses,now,self,reduced) {
    const {w,u,sy,skyH}=L
    for(const {p,tip,raised,alpha} of poses) {
      if(!p.cursor)continue
      const active=!!p.down
      const age=now-p.movedAt
      if(!active&&age>2090)continue
      const pos=project(active&&!p.trail?.drawn?p.down:p.cursor,L)
      const x=pos.x*w,y=sy+pos.y*skyH
      const tint=color(p.id),pulse=.5+.5*sin((now-p.heldAt)*.004)
      g.save()
      g.globalAlpha=alpha*(active?1:(1-fade(1100,2050,age))*(p.id===self?.86:.96))
      if(active&&raised>0){
        const amt=raised
        const X=mix(tip.x,x,amt),Y=mix(tip.y,y,amt)
        const lineStyle=g.createLinearGradient(tip.x,tip.y,X,Y)
        lineStyle.addColorStop(0,rgba(tint,.93));lineStyle.addColorStop(.22,rgba(tint,.56))
        lineStyle.addColorStop(.79,rgba(tint,.68));lineStyle.addColorStop(1,rgba(tint,.91))
        const a=(tip.x+X)*.5+(p.id%2?1:-1)*27*u
        g.setLineDash([max(1,u*1.45),max(3.3,u*6.25)])
        g.lineDashOffset=reduced?0:-(now-p.heldAt)*.023*u
        g.lineCap='round'
        curve(g,tip.x,tip.y,a,(tip.y+Y)*.5+21*u,X,Y,lineStyle,max(1.03,2.12*u))
        g.setLineDash([])
        glint(g,tip.x,tip.y,2*u,tint,.92)
      }
      g.globalCompositeOperation='lighter'
      glow(g,x,y,u*(active?65:26),tint,active?.71:.47)
      glint(g,x,y,(active?4.34+pulse:2.76)*u,tint,1,active?1:.46)
      if(active&&!p.trail?.drawn) {
        for(let i=0;i<2;i++){
          const f=reduced?.5:((now-p.heldAt)/1580+.5*i)%1
          g.beginPath();g.arc(x,y,(12+32*f)*u,0,TAU)
          g.strokeStyle=rgba(tint,.85*(1-f));g.lineWidth=max(1,1.72*u);g.stroke()
        }
      } else {
        g.strokeStyle=rgba(tint,.93);g.lineWidth=max(1,1.55*u)
        g.beginPath();g.arc(x,y,u*10.45,0,TAU);g.stroke()
      }
      g.restore()
    }
  }
  function drawPair(g,L,event,now,reduced){
    const {w,h,u,sy,skyH}=L
    const pos=project(event,L),x=pos.x*w,y=sy+pos.y*skyH
    const progress=clamp((now-event.at)/1050)
    g.save();g.globalCompositeOperation='lighter'
    glow(g,x,y,180*u*progress,COOL,progress*.7)
    const radius=(35-17*progress)*u
    for(let i=0;i<2;i++) {
      const start=i*PI+progress*.79
      g.beginPath();g.arc(x,y,radius,start,start+PI*(.05+progress*.95))
      g.strokeStyle=rgba(color(i?event.a:event.b),.9);g.lineWidth=u*2.33;g.stroke()
    }
    if(!reduced)for(let i=0;i<27;i++){
      const k=(i*.61803+progress*1.42)%1,a=i*22.57+progress*1.5
      const r=u*(11+133*(1-k))
      glow(g,x+r*cos(a),y+r*sin(a),u*(3+6*k),i%2?GOLD:COOL,.86*k)
    }
    g.restore()
  }
  function makePerson(id,now,initial=false) {
    return {id,from:0,to:0,motion:now,enter:!initial,duration:1,down:null,cursor:null,lastTarget:null,
      movedAt:-1e14,armUntil:-1e14,heldAt:0,say:null,wave:-1e14,trail:null,alpha:1,leaving:null}
  }
  class Scene {
    constructor(canvas,{reduced=false}={}){
      this.canvas=canvas;this.g=canvas.getContext('2d',{alpha:false})
      this.reduced=reduced
      this.people=new Map()
      this.leavers=[]
      this.trails=[]; this.self=-1;this.start=null;this.bloom=null
      this.pair=null;this.shower=null
    }
    resize(w,h,ratio=1){
      this.L=locate(w,h)
      const W=round(w*ratio),H=round(h*ratio)
      if(this.base && W===this.canvas.width && H===this.canvas.height) return
      this.canvas.width=W;this.canvas.height=H
      this.base=makeBackground(newCanvas(W,H),this.L)
      this.edges=makeEdges(newCanvas(W,H),this.L)
      this.bw=greyOf(this.base);this.bwEdges=greyOf(this.edges)
    }
    rearrange(now,initial){
      const list=[...this.people.values()].sort((a,b)=>a.id-b.id)
      list.forEach((p,i)=>{
        const old=characterPosition(p,this.L,now)
        const target=(i-(list.length-1)*.5)*spacing[list.length]
        if(initial) {p.enter=false;p.from=target;p.to=target;p.motion=now-100;return}
        if(p.enter&&p.motion===now) {
          p.duration=this.reduced?1:clamp((this.L.w/this.L.u*.5+42-abs(target*89))/265*1000,1370,3250)
        } else {
          p.enter=false; p.from=(old.x-this.L.w/2)/this.L.gap
          p.duration=this.reduced?1:clamp(abs(p.from-target)*876,580,1800)
          p.motion=now
        }
        p.to=target
      })
    }
    apply(e) {
      const now=e.at,id=e.id
      if (e.t==='hello'){
        this.self=id;this.people.clear();this.leavers=[];this.start=now
        this.trails=e.trails || []
        this.pair=e.pair||null
        this.shower=e.shower?{...e.shower,meteors:meteorPack(e.shower.seed)}:null
        this.bloom=e.people.length>1?now-3700:null
        for(const q of e.people){
          const p=Object.assign(makePerson(q.id,now,true),q)
          if(p.down) {
            p.heldAt=now-500;p.movedAt=now;p.lastTarget=p.cursor=p.cursor||p.down
            p.trail=this.trails.findLast(t=>t.id===q.id)
          }
          this.people.set(q.id,p)
        }
        this.rearrange(now,true);return
      }
      if(e.t==='join'){
        this.people.set(id,makePerson(id,now))
        this.leavers=this.leavers.filter(p=>p.id!==id)
        this.rearrange(now,false)
        if(this.bloom===null && this.people.size>1) this.bloom=now
        return
      }
      if(e.t==='pair'){this.pair=e;return}
      if(e.t==='unpair'){this.pair=null;return}
      if(e.t==='shower'){
        this.shower={...e,meteors:meteorPack(e.seed)};this.pair=null;return
      }
      const p=this.people.get(id)
      if(!p)return
      if(e.t==='leave'){
        p.leaving=now;p.cursor=null;p.down=null;p.say=null
        this.leavers.push(p);this.people.delete(id);this.rearrange(now,false)
        return
      }
      if(e.t==='wave')p.wave=now
      if(e.t==='say')p.say={text:e.text,at:now,life:e.life||clamp(e.text.length*109+3230,4050,8600)}
      if(e.t==='down'||e.t==='move'){
        p.movedAt=now;p.cursor={x:e.x,y:e.y,at:now}
        if(e.t==='down'){
          p.down=p.cursor;p.heldAt=now
          p.trail={id,at:now,points:[p.cursor],drawn:false}
          this.trails.push(p.trail)
        }
        if(p.down)p.lastTarget=p.cursor
        if(e.append&&p.trail){
          p.trail.points.push(p.cursor)
          p.trail.drawn=true
        }
      }
      if(e.t==='up'||e.t==='away'){
        if(p.down){
          p.armUntil=now;p.movedAt=now
        }
        p.down=null;p.trail=null
        if(e.t==='away')p.cursor=null
      }
    }
    pick(px,py,magnet=true) {
      const {w,h,u,sy,skyH}=this.L
      const pos={x:clamp(px/w),y:clamp((py-sy)/skyH)}
      const d=p=>{const a=project(p,this.L);return hypot((a.x-pos.x)*w,(a.y-pos.y)*skyH)}
      if(magnet) {
        let near=null, limit=max(31,42*u)
        for(const p of this.people.values()){
          if(p.id===this.self||!p.down||p.trail?.drawn) continue
          const dist=d(p.down)
          if(dist<limit){near=p.down;limit=dist}
        }
        if(near)return {x:near.x,y:near.y}
        limit=max(12,19.3*u)
        for(const a of anchors) if(d(a)<limit){limit=d(a);near=a}
        if(near)return {x:near.x,y:near.y}
      }
      return unproject(pos,this.L)
    }
    paint(now,options={}) {
      const {L,g,reduced}=this, {w,h,u}=L
      const time=(now-(this.start??now))*.001
      const s=reduced?2:now*.001%100000
      const amount=options.color??(this.bloom===null?0:reduced?1:fade(80,3090,now-this.bloom))
      const t=(now-(this.shower?.at??-1e15))*.001
      this.trails=this.trails.filter(t=>now-t.at<72000 &&
        !(this.shower&&t.at<=this.shower.at&&now-this.shower.at>2700)).slice(-101)
      fitSky(L,this.trails,[...this.people.values()].map(p=>p.down).concat(t<2.7?[this.shower]:[]))
      g.save();g.setTransform(this.canvas.width/w,0,0,this.canvas.height/h,0,0)
      g.lineCap='round';g.lineJoin='round'
      drawPlate(g,this.bw,this.base,L,amount)
      starlight(g,L,s,amount,reduced)
      if(!reduced&&!options.noIdle&&t>10) previewMeteor(g,L,time)
      if(this.shower) showerLight(g,L,s,this.shower,t,reduced)
      drawPlate(g,this.bwEdges,this.edges,L,amount)
      fireflies(g,L,s,amount,reduced)
      const light=bump(t,0,.18,1.1,2.4)*.71+bump(t,1.9,3.4,4.3,7.4)*.52
      if(light){
        g.globalCompositeOperation='lighter'
        glow(g,w*.49,L.floorY,w*.46,COOL,.11*light,h*.125,true)
        g.globalCompositeOperation='source-over'
      }
      this.leavers=this.leavers.filter(p=>now-p.leaving<850)
      const players=[...this.people.values(),...this.leavers]
      const poses=players.map(p=>{
        const f=pose(p,L,now,reduced)
        f.alpha=p.leaving?1-fade(0,850,now-p.leaving):1
        return f
      }).sort((a,b)=>a.y-b.y)
      if(!options.cleanSky){
        g.globalCompositeOperation='lighter'
        for(const trail of this.trails) drawTrail(g,L,trail,now,reduced,this.shower)
        g.globalCompositeOperation='source-over'
        if(!options.hidePointers)pointers(g,L,poses,now,this.self,reduced)
        if(this.pair) drawPair(g,L,this.pair,now,reduced)
      }
      if(options.peopleScale){
        g.save()
        g.translate(w*.5,L.floorY)
        g.scale(options.peopleScale,options.peopleScale)
        g.translate(-w*.5,-L.floorY)
      }
      for(const f of poses) drawFigure(g,L,f,s,light)
      if(!options.hideSpeech)drawSpeech(g,L,poses,now,options)
      if(options.peopleScale)g.restore()
      g.restore()
    }
  }
  return {Scene, load, assets, anchors, color, ease, fade, mix, clamp, random, fitSky, project, unproject, SKY_RATIO,
    drawFigure, pose, locate, glint, glow, disk, stroke, streak, newCanvas, rgba, wrap}
})()
