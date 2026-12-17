/* At the instant a pair lights a star, take a copy of just the drawing.
   Neither speech, the invitation, nor a screen capture goes on this page. */
window.NightComic=(()=>{
  const {min,max,abs,sin,cos,PI,hypot}=Math
  const {newCanvas,glint,rgba,color,pose,SKY_RATIO}=Night
  const paper='#fcfbf7', ink='#111116'
  function collect(scene,event){
    const ids=[...scene.people.keys()].sort((a,b)=>a-b)
    const trails=scene.trails.filter(trail=>event.at-trail.at<72000&&ids.includes(trail.id))
      .map(({id,points})=>({id,points:points.map(({x,y})=>({x,y}))}))
    const {x,y,at,a,b,seed}=event
    return {ids,trails,x,y,at,a,b,seed}
  }
  function fit(trails,x,y,w,h){
    let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity
    for(const trail of trails)for(const p of trail.points){
      a=min(a,p.x);b=min(b,p.y);c=max(c,p.x);d=max(d,p.y)
    }
    if(!isFinite(a))a=b=c=d=.5
    const scale=min(w/max(.12,(c-a)*SKY_RATIO),h/max(.12,d-b))
    return p=>({x:x+(p.x-(a+c)*.5)*SKY_RATIO*scale,y:y+(p.y-(b+d)*.5)*scale})
  }
  function line(g,path,width=3.25,c=ink,fill=false){
    const p=new Path2D(path)
    if(fill){g.fillStyle=fill;g.fill(p)}
    g.strokeStyle=c;g.lineWidth=width;g.stroke(p)
  }
  function penStar(g,x,y,r){
    g.save();g.translate(x,y);g.scale(r,r)
    line(g,'M0 -1 Q.04 -.09 .83 0 Q.06 .04 .025 1 Q-.06 .06 -.89 0 Q-.07 -.06 0 -1 Z',.13,ink,paper)
    g.restore()
  }
  function desk(g,mid,bottom,id,flip){
    // A page of pen drawings. The two people face each other across the gutter.
    g.save();g.translate(mid,bottom);g.scale(flip?-1:1,1)
    line(g,'M-17 -93 L144 -94 L145 -86 L-17 -85 Z M-11 -85 L-12 -4 L-6 -4 L-4 -85 M136 -85 L137 -4 L143 -4 L142 -86',3.35,ink,paper)
    if(!flip){
      line(g,'M55 -152 L106 -149 Q112 -147 113 -140 L127 -136 L127 -107 L108 -102 L55 -101 Z M106 -149 L105 -103 M52 -152 L58 -152 L58 -101 L52 -101 Z M65 -100 L66 -94 L111 -94 L110 -101',3,ink,paper)
      line(g,'M62 -146 L63 -109 Q64 -107 67 -107 L96 -108 L98 -145 Z M104 -123 L111 -124 M123 -120 L123 -132 M119 -120 L119 -131 M15 -98 L48 -98 L52 -94 L14 -94 Z',2.05)
    }else{
      line(g,'M17 -95 L15 -99 L89 -100 L100 -152 L105 -151 L93 -96 Z',3.2,ink,paper)
      line(g,'M78 -99 L82 -95 M101 -149 L91 -99',1.7)
    }
    line(g,'M-127 -54 Q-145 -55 -145 -50 Q-146 -45 -137 -44 L-75 -43 Q-61 -44 -64 -50 Q-66 -56 -76 -56 Z M-141 -48 Q-155 -53 -158 -90 M-159 -75 Q-168 -76 -165 -110 Q-164 -121 -158 -117 Q-153 -113 -155 -77 Z M-110 -43 L-110 -14 L-137 -8 M-110 -14 L-84 -9 M-109 -14 L-111 -6',3.3,ink,paper)
    for(const dx of [-138,-111,-84]){
      g.beginPath();g.ellipse(dx,-4,4,3,0,0,PI*2);g.fillStyle=ink;g.fill()
    }
    // The arm, wrist and knee all change direction at an explicit joint.
    line(g,'M-76 -105 Q-76 -89 -81 -74 L-87 -58 L-37 -57 L-29 -7 L-20 -7 M-84 -56 L-45 -51 L-40 -6 L-33 -6 M-75 -101 L-45 -85 L8 -95 M-74 -106 L-42 -97 L17 -99',4.18)
    if(id===1){g.translate(-148,0);g.scale(-1,1)}
    line(g,'M-83 -104 C-102 -108 -105 -132 -91 -144 C-77 -157 -52 -149 -49 -133 C-47 -116 -61 -102 -76 -103 Z',4,ink,paper)
    if(id===1){
      line(g,'M-99 -127 C-103 -161 -54 -164 -48 -132 Q-69 -120 -99 -127 M-54 -146 Q-46 -151 -42 -147 C-36 -135 -44 -131 -32 -108 Q-51 -109 -50 -134',3.3,ink,ink)
      line(g,'M-91 -142 Q-77 -131 -54 -134',2.1,paper)
    }else if(id===2){
      line(g,'M-102 -129 Q-104 -166 -78 -165 Q-50 -164 -47 -140 L-47 -136 Z M-101 -136 L-47 -142',3.5,ink,paper)
      g.beginPath();g.arc(-79,-169,5,0,PI*2);g.fillStyle=ink;g.fill()
    }else if(id===3){
      line(g,'M-97 -139 L-99 -164 L-54 -166 L-53 -141 Z M-109 -138 L-40 -142',3.1,ink,ink)
    }else if(id===4){
      line(g,'M-98 -97 L-98 -128 Q-97 -162 -63 -150 Q-51 -145 -49 -131 Q-73 -118 -80 -125 L-82 -95 Z',3.1,ink,ink)
    }else if(id===5){
      line(g,'M-100 -124 L-101 -140 L-93 -143 L-93 -150 L-80 -151 L-77 -156 L-64 -153 L-57 -154 L-55 -148 L-48 -145 L-47 -130 L-53 -127 Q-68 -134 -81 -124 Z',3.1,ink,ink)
    }
    g.restore()
  }
  function connect(g,points,pen,width){
    if(points.length<2)return
    g.beginPath();g.moveTo(points[0].x,points[0].y)
    for(const p of points.slice(1))g.lineTo(p.x,p.y)
    g.strokeStyle=pen;g.lineWidth=width;g.stroke()
  }
  function side(g,box,memory,id,flip,progress=1){
    const {x,y,w,h}=box
    const own=memory.trails.filter(t=>t.id===id)
    const translate=fit(own,x+w*.5,y+133,315,178)
    const pen=own.reduce((n,t)=>n+t.points.length,0)
    const longest=own.reduce((best,t)=>best?.points.length>=t.points.length?best:t,null)
    g.save()
    g.fillStyle='#fff';g.fillRect(x,y,w,h)
    g.beginPath();g.rect(x,y,w,h);g.clip()
    desk(g,x+w*.5,y+h-23,id,flip)
    g.save();g.translate(x+w*.5,y+h-23);g.scale(flip?-1:1,1)
    g.setLineDash([4,9])
    line(g,'M93 -169 C146 -168 172 -191 163 -214 C157 -230 133 -228 136 -209 C138 -194 174 -196 186 -236 Q197 -271 177 -293',2.62)
    g.restore()
    let remaining=pen*progress
    for(const trace of own){
      if(remaining<=0)break
      const pts=trace.points.slice(0,Math.ceil(remaining)).map(translate)
      const end=pts.length-1
      if(remaining<trace.points.length&&end>0){
        const a=pts[end-1],b=pts[end],f=remaining-end
        b.x=a.x+(b.x-a.x)*f;b.y=a.y+(b.y-a.y)*f
      }
      connect(g,pts,ink,pen>160?1.6:2.65)
      for(const [i,p] of pts.entries()){
        if(trace===longest&&trace.points.length>3&&i===Math.floor(trace.points.length*.35)&&pen<110)penStar(g,p.x,p.y,11)
        else {
          g.beginPath();g.arc(p.x,p.y,pen>160?2:pts.length===1?5.05:i%3===0?4.5:3.45,0,2*PI)
          g.fillStyle=ink;g.fill()
        }
      }
      remaining-=trace.points.length
      if(remaining<0&&progress<1)penStar(g,pts[end].x,pts[end].y,14)
    }
    if(pen<=1){
      g.globalAlpha=Night.fade(0,.4,progress)
      penStar(g,x+w*.5,y+133,34)
      penStar(g,x+w*.5-38,y+108,10)
      penStar(g,x+w*.5+36,y+151,13)
    }
    g.restore()
    g.strokeStyle=ink;g.lineWidth=3.8;g.strokeRect(x,y,w,h)
  }
  function night(g,box,memory,ratio){
    const {w,h,x,y}=box
    const people=memory.ids.map(id=>({id}))
    const scene=new Night.Scene(newCanvas(1,1))
    scene.resize(w,h,ratio)
    scene.apply({t:'hello',at:0,id:memory.a,people,trails:[]})
    const when=5100,covered=memory.trails.some(t=>t.points.length>1)
    const transform=fit(memory.trails,w*.5,h*.338,w*.665,h*.436)
    const focus=transform(memory)
    const {sy,skyH}=scene.L
    const point=Night.unproject({x:focus.x/w,y:(focus.y-sy)/skyH},scene.L)
    for(const id of [memory.a,memory.b])scene.apply({t:'down',id,at:when-800,...point})
    if(!covered)scene.apply({t:'shower',...point,seed:memory.seed,at:when-3430})
    scene.paint(when,{cleanSky:true,noIdle:true,hideSpeech:true})
    g.save();g.translate(x,y)
    g.beginPath();g.rect(0,0,w,h);g.clip()
    g.drawImage(scene.canvas,0,0,w,h)
    g.globalCompositeOperation='lighter'
    if(covered){
      // Two small meteors leave the middle open for the friends' drawing.
      for(const [xx,yy,dx,dy,size] of [[-.1,.004,.403,.195,3.25],[.684,.035,.289,.102,2.45],[.021,.203,.172,.088,1.69]])
        Night.streak(g,scene.L,{x:xx,y:yy,dx,dy,size,arc:.04,phase:memory.seed%13,opacity:.96,
          start:0,duration:1,tint:'198,218,255',hero:true},.64)
    }
    for(const id of [memory.a,memory.b]){
      const f=pose(scene.people.get(id),scene.L,when,false)
      const tint=color(id)
      const from=f.tip
      const grad=g.createLinearGradient(from.x,from.y,focus.x,focus.y)
      grad.addColorStop(0,rgba(tint,.91));grad.addColorStop(1,rgba(tint,.36))
      g.setLineDash([1.24,5.17]);g.beginPath();g.moveTo(from.x,from.y)
      g.quadraticCurveTo((from.x+focus.x)/2+(f.p.to<0?-28:28),(from.y+focus.y)/2,focus.x,focus.y)
      g.lineWidth=1.52;g.strokeStyle=grad;g.stroke();g.setLineDash([])
      glint(g,from.x,from.y,1.66,tint,.9)
    }
    for(const t of memory.trails){
      const pts=t.points.map(transform),tint=color(t.id)
      for(const [width,brightness] of [[11,.062],[4.5,.172],[1.66,.86]])connect(g,pts,rgba(tint,brightness),width)
      for(const [i,p] of pts.entries()){
        glint(g,p.x,p.y,t.points.length===1?3.63:i%3===0?2.94:1.75,tint,.98,i%3===0?.94:.39)
      }
    }
    glint(g,focus.x,focus.y,4.4,'255,250,234',.81,1.2)
    g.restore()
    g.strokeStyle=ink;g.lineWidth=3.8;g.strokeRect(x,y,w,h)
  }
  function render(memory,ratio=1.5){
    const out=newCanvas(1080*ratio,1350*ratio),g=out.getContext('2d',{alpha:false})
    g.scale(ratio,ratio)
    g.fillStyle=paper;g.fillRect(0,0,1080,1350)
    g.lineCap='round';g.lineJoin='round';g.imageSmoothingQuality='high'
    const [left,right]=[memory.a,memory.b].sort((a,b)=>a-b)
    side(g,{x:36,y:36,w:496,h:452},memory,left,false)
    side(g,{x:548,y:36,w:496,h:452},memory,right,true)
    night(g,{x:36,y:504,w:1008,h:723},memory,ratio)
    g.fillStyle=ink;g.font='47px Panel';g.textBaseline='middle'
    g.fillText('THE LAST PANEL',38,1287,440)
    g.textAlign='right';g.font='26px Panel'
    const date=new Date(memory.at).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
    g.fillText(date.toUpperCase(),1041,1269)
    g.font='19.7px system-ui, sans-serif';g.fillStyle='#3f3f45'
    g.fillText('Hugo Alves with Astra  ·  After xkcd.com/3338 by Randall Munroe',1041,1305,627)
    return out
  }
  return {collect,render,fit,side,desk,night}
})()
