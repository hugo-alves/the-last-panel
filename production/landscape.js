// Plates for the field. Everything from the far tree line to the notches in
// the birch bark is painted once, then composited behind the live figures.
(() => {
  const {sin,cos,abs,pow,PI,floor,sqrt,min,max}=Math, TAU=2*PI
  const mix=(a,b,x)=>a+(b-a)*x
  const sat=x=>min(1,max(0,x))
  const rgb=(a,t=1)=>'rgba('+a.map(x=>Math.round(x)).join(',')+','+t+')'
  const lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],sat(t)))
  let seed=1
  function rand(){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return seed/4294967296
  }
  const R=(a=1,b)=>b==null?rand()*a:mix(a,b,rand())
  const gaussian=()=>sqrt(-2*Math.log(rand()+1e-14))*cos(R(TAU))
  const table=Array.from({length:8192},()=>R(-1,1))
  function n(x){
    const i=floor(x),u=x-i
    return mix(table[i&8191],table[(i+1)&8191],u*u*(3-2*u))
  }
  function fbm(x,l=7,dec=.55){
    let a=.61,v=0
    for(let i=0;i<l;i++){v+=a*n(x); x=2.07*x+6.14; a*=dec}
    return v
  }
  function init(w,h){
    const el=document.createElement('canvas')
    el.width=w; el.height=h
    return el.getContext('2d',{willReadFrequently:true})
  }
  function gradient(g,y,h,stops){
    const f=g.createLinearGradient(0,y,0,h)
    for (const [n,c] of stops) f.addColorStop(n,c)
    return f
  }
  function dot(g,x,y,r,c,h=r,a=0) {
    g.fillStyle=c; g.beginPath();g.ellipse(x,y,max(.01,r),max(.01,h),a,0,TAU);g.fill()
  }
  function line(g,x,y,X,Y,c,w=1){
    g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()
  }
  function poly(g,p,c) {
    g.fillStyle=c; g.beginPath();g.moveTo(...p[0])
    for(let j=1;j<p.length;j++) g.lineTo(...p[j])
    g.closePath();g.fill()
  }
  function light(g,x,y,w,h,rgb,a) {
    g.save();g.translate(x,y);g.scale(w,h)
    const f=g.createRadialGradient(0,0,0,0,0,1)
    f.addColorStop(0,'rgba('+rgb+','+a+')')
    f.addColorStop(.32,'rgba('+rgb+','+a*.42+')')
    f.addColorStop(1,'rgba('+rgb+',0)')
    g.fillStyle=f;g.fillRect(-1,-1,2,2)
    g.restore()
  }
  function paper(g,a) {
    const w=g.canvas.width, h=g.canvas.height, px=g.getImageData(0,0,w,h)
    for(let j=0;j<px.data.length;j+=4) if(px.data[j+3]) {
      const v=(rand()+rand()+rand()-1.5)*a
      px.data[j]+=v;px.data[j+1]+=v;px.data[j+2]+=v*1.3
    }
    g.putImageData(px,0,0)
  }
  function pine(g,x,y,d,c) {
    const h=d*R(.62,1.1),w=h*R(.12,.26)
    const lean=h*R(-.09,.09)
    line(g,x,y,x+lean,y-h,c,max(1,h*.032))
    for(let s=-1;s<=1;s+=2){
      const p=[[x,y],[x+lean,y-h]]
      for(let i=0;i<12;i++){
        const z=(i+1)/12
        p.push([x+lean*(1-z)+s*w*z*R(.8,1.3), y-h*(1-z*.92)+R(-.02,.04)*h])
        p.push([x+lean*(1-z)+s*w*z*R(.24,.81), y-h*(1-z*.9)])
      }
      poly(g,p,c)
    }
  }
  function field() {
    seed=1098198
    const W=3200,H=2048, top=1024
    const g=init(W,H-top);g.translate(0,-top)
    const ridge=(x,k)=> {
      let side=abs(x/W-.48)*2
      return [1415,1443,1460,1487,1518,1542][k]
        -side*[136,114,72,42,48,35][k]
        +[65,57,41,22,17,12][k]*fbm(x/(520-k*61)+k*13.3+9.3,9,.54)
        -(k==2?49*Math.exp(-((x/W-.73)**2)*74):0)
    }
    const cols=[[126,99,141],[96,82,133],[69,64,115],[49,51,93],[37,41,72],[23,29,53]]
    for(let k=0;k<6;k++){
      const color=cols[k]
      const p=[[-4,H]]
      for(let x=-4;x<=W+4;x+=2) p.push([x,ridge(x,k)+R(-1,1)])
      p.push([W+4,H])
      const f=gradient(g,1320,1540,[[0,rgb(color)],[1,rgb(lerp(color,[218,151,163],.15))]])
      poly(g,p,f)
      if(k<3){
        for(let j=0;j<9600;j++){
          const x=R(W),y=ridge(x,k)
          const l=R(2,24)
          line(g,x,y+3,x-l*.6,y+l,rgb([119,107,164],.18),R(.33,2.4))
        }
      }
      if(k>=2){
        for(let j=0;j<2600;j++){
          const x=R(W),y=ridge(x,k)
          const ed=sat(abs(x/W-.48)*2.14)
          const h=R(5,12)*(k-1.5)*(1.0+.38*fbm(x/60,3))*(.40+ed)
          const c=rgb(lerp(color,[21,25,53],R(-.15,.3)))
          if(rand()<.65) pine(g,x,y+3,h,c)
          else dot(g,x,y-h*.23,h*.4,c,h*.54)
        }
      }
      if(k==3||k==4) {
        for(let m=0;m<11;m++) {
          const x=R(W),y=ridge(x,k)+R(7,36)
          for(let n=0;n<12;n++){
            let px=x+gaussian()*38,py=y+gaussian()*4
            light(g,px,py,7,5,'255,181,121',R(.10,.33))
            dot(g,px,py,R(.4,1.7),rgb([255,210,146],R(.22,.94)),R(.4,1.6))
          }
        }
        light(g,W*.51,1523,1340,65,'187,144,194',.22)
      }
    }
    // The clearing. A path just brighter than the grass catches the light.
    let p=[[-5,H]]
    for(let x=-5;x<=W+5;x+=3) p.push([x,1540+8*fbm(x/350,6)-abs(x/W-.53)*39])
    p.push([W+5,H])
    poly(g,p,gradient(g,1518,2048,[[0,'#242441'],[.20,'#20243f'],[.6,'#11172d'],[1,'#070b19']]))
    const path=d=>W*(.49+.051*Math.sin(d*5.4-.91)-.113*d*d)
    for(let j=0;j<280;j++){
      const t=rand(),x=R(W),y=1527+t*480
      light(g,x,y,R(120,595),R(6,55),rand()<.5?'6,8,22':'100,95,147',R(.02,.15))
    }
    for(let j=0;j<1200;j++){
      const d=rand(),y=mix(1540,2020,d)
      const x=path(d)+gaussian()*(26+132*d)
      light(g,x,y,65+d*152,R(1,10),'158,136,182',R(.012,.063))
    }
    for(let j=0;j<112000;j++){
      const d=rand(),x=R(W),y=1541+505*d
      const m=fbm(x/121+fbm(y/12)*.5+y/17,4)
      const near=abs(x-path(d))/(41+310*d)
      const onPath=sat(1-near)*.8
      const h=(1+25*d*d)*R(.32,1.54)*(1-onPath)
      const b=(.76-d*.47)*(.44+.56*rand())+.16*m+onPath*.27
      const v=lerp([3,8,19],[62,66,107],b)
      const a=R(-.51,.45)
      line(g,x,y,x+h*a,y-h,rgb(v,R(.20,.83)),R(.46,1.94))
      if (rand()>.993 && d<.76) dot(g,x,y-h,R(.4,1.65),rgb(lerp([98,114,160],[254,196,142],rand()),R(.18,.65)),R(.4,1.7))
    }
    for(let j=0;j<85;j++){
      const x=R(W),d=rand(),y=1543+240*d
      light(g,x,y,72+R(300),R(4,26),'89,102,165',R(.018,.07))
    }
    const shade=gradient(g,1764,H,[[0,'rgba(3,5,17,0)'],[1,'rgba(3,5,17,.84)']])
    g.fillStyle=shade;g.fillRect(0,1764,W,H-1764)
    paper(g,3.7)
    return g.canvas
  }
  function birches(which){
    const g=init(1190,1100)
    seed=which?120111:525164
    function birch(x,y,h,lean,ink){
      const b=lerp([17,20,44],[7,10,26],ink)
      const glint=lerp([67,73,112],[196,196,210],ink)
      const shadow=lerp([32,36,62],[62,70,101],ink)
      const bark=lerp([74,79,103],[133,141,168],ink)
      let sprays=[]
      function branch(x,y,L,a,w,d) {
        const steps=max(4,Math.round(L/10)), wiggle=R(-.17,.17)
        const path=[]
        for (let i=0;i<=steps;i++) {
          const z=i/steps
          path.push([x,y,w*mix(1,.62,z)*R(.91,1.09)])
          const angle=a+wiggle*z+R(-.11,.11)
          if(i!==steps) {x+=L/steps*sin(angle);y-=L/steps*cos(angle)}
        }
        const bounds=(left,right)=>[
          ...path.map(p=>[p[0]+p[2]*left,p[1]]),
          ...path.slice().reverse().map(p=>[p[0]+p[2]*right,p[1]])]
        poly(g,bounds(-.56,.59),rgb(b))
        poly(g,bounds(-.27,.52),rgb(bark))
        poly(g,bounds(-.41,-.04),rgb(shadow))
        poly(g,bounds(.26,.47),rgb(glint))
        if (w>3){
          for(let i=0;i<.20*L;i++){
            let t=R(steps-.001),n=floor(t),u=t-n
            const [px,py,pw]=path[n], [qx,qy]=path[n+1]
            const lx=mix(px,qx,u),ly=mix(py,qy,u)
            const off=R(-.46,.33),l=R(.04,.46)
            const c=rand()<.73?b:glint
            line(g,lx+pw*off,ly,lx+pw*min(.53,off+l),ly+R(-.9,1.2),rgb(c,R(.63,1)),R(.55,1.7+.103*pw))
          }
        }
        if (d>0){
          const j=path[floor(R(.53,.86)*steps)]
          const side=rand()>.5?1:-1
          branch(j[0],j[1],L*R(.49,.77),a+side*R(.33,.64),w*.49,d-1)
          branch(x,y,L*R(.56,.82),a-side*R(.05,.43),w*.62,d-1)
          if (d>=3) branch(x,y,L*R(.43,.70),a+side*R(.18,.79),w*.39,d-2)
        } else sprays.push([x,y,R(.06,.14)*h])
      }
      branch(x,y,h*.395,lean,h*R(.017,.027),4)
      // Each crown consists of overlapping masses of leaves, with a thin,
      // broken silver edge where the sky shines through the canopy.
      let clusters=[]
      for(const [cx,cy,r] of sprays){
        for(let j=0;j<7;j++) {
          const angle=R(TAU),rad=R(r*.6),px=cx+cos(angle)*rad,py=cy+sin(angle)*rad
          const radius=r*R(.24,.68)
          const lumin=R(.1,.8)*sat((y-py)/h-.17)
          clusters.push([px,py,radius,lumin])
        }
      }
      clusters.sort((a,b)=>a[1]-b[1])
      for (let [x0,y0,r,f] of clusters){
        const v=lerp(b,[34,42,78],f*R(.2,1.45))
        const hue=lerp([88,103,157],[186,151,166],rand())
        dot(g,x0,y0,r*.74,rgb(v,.97),r*.75)
        for (let j=0;j<26;j++){
          let a=R(TAU),l=R(.33,.93)*r
          let x=x0+sin(a)*l,y=y0+cos(a)*l
          const t=sat(.04-.095*cos(a)+.071*sin(a))*f
          let col=lerp(v,hue,t)
          dot(g,x,y,r*R(.13,.31),rgb(col,.96),r*R(.13,.31))
          for(let i=0;i<7;i++){
            const m=R(TAU),p=R(.11,.4)*r
            const xx=x+cos(m)*p,yy=y+sin(m)*p
            const tint=lerp(col,hue,sat(rand()-.72)*f*1.35)
            dot(g,xx,yy,r*R(.029,.11),rgb(tint,R(.58,1)),r*R(.034,.087),m)
          }
        }
      }
      for(let i=0;i<80;i++){
        const x0=x+h*R(-.096,.096),y0=y+h*R(-.003,.009)
        line(g,x0,y0,x0+h*R(-.015,.015),y0-h*R(.012,.052),rgb(b,R(.43,.98)),R(.7,2.4))
      }
    }
    const group=which?
      [[159,815,631,-.07,.52],[366,741,493,-.05,.24],[636,658,362,.04,.18],
      [745,678,305,.13,.22],[865,619,257,-.03,.27],[925,629,272,-.06,.26],
      [515,733,401,.11,.53],[587,759,351,-.12,.48],[300,824,566,.08,.68],
      [185,868,627,-.14,.83],[91,967,788,-.04,.96]]
      :[[880,672,308,.041,.23],[970,643,269,.09,.35],[717,684,361,-.13,.22],
      [534,763,434,.095,.46],[454,767,483,-.02,.48],[268,812,597,-.10,.53],
      [160,838,687,.11,.72],[391,834,582,.10,.8],[312,870,666,-.073,.8],
      [583,802,424,-.09,.73],[635,799,470,.04,.79],[75,964,864,.028,1],
      [209,919,752,-.11,.93]]
    group.forEach(t=>birch(...t))
    paper(g,4.8)
    return g.canvas
  }
  function grass(){
    seed=32165
    const W=3200,H=440, g=init(W,H)
    for(let pass=0;pass<4;pass++){
      for(let i=0;i<2300;i++){
        const x=R(W),z=abs(x/W-.5)*2
        const y=346+pass*34+R(62)-pow(z,2.75)*176+fbm(x/248)*27
        const h=R(18,146)*(.25+.87*pow(z,2))*(1+pass*.075)
        const le=R(-.58,.51)+.22*fbm(x/99),f=R(.45,.97)
        const col=lerp([17,21,42],[1,4,15],pass/3+.25*rand())
        const w=R(.42,2.5)
        g.strokeStyle=rgb(col,.97)
        g.lineWidth=w
        g.beginPath();g.moveTo(x,y+34)
        g.quadraticCurveTo(x+le*h*.27,y-h*.63,x+h*le,y-h)
        g.stroke()
        const X=x+h*le,Y=y-h
        if (rand()>.86){
          let tint=lerp(col,[118,116,155],R(.08,.61))
          for(let k=0;k<8;k++){
            dot(g,X-h*le*k*.02+R(-2,2),Y+h*k*.019,1.6+R(1.9),rgb(tint,.68),R(1,5),R(-1.3,1.3))
          }
        }else if (rand()>.971){
          const r=R(2.1,5.7)
          for(let k=0;k<5;k++) dot(g,X+r*.74*sin(k*1.257),Y+r*.74*cos(k*1.257),r*.46,rgb([150,167,211],R(.16,.4)),r*.62,-1.257*k)
          dot(g,X,Y,r*.38,'#776858')
        }
      }
    }
    return g.canvas
  }
  window.paint = key=>({field,west:()=>birches(false),east:()=>birches(true),grass}[key])().toDataURL('image/webp',.95)
})()
