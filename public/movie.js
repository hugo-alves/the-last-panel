/* Animate the two ink panels, then let their travellers meet at the exact
   star that lit the shower. The input is the same drawing as the PNG. */
window.NightMovie=(()=>{
  'use strict'
  const {glint,glow,rgba,color,newCanvas,pose,fade,clamp,mix}=Night
  const {PI,sin,max,min,ceil}=Math
  const box={x:36,y:504,w:1008,h:723},meeting=3.83
  const halves=memory=>[memory.a,memory.b].sort((a,b)=>a-b)
  const travel=(t,i)=>fade(2.36+.098*i,meeting,t)
  const ink=(t,i)=>fade(-.12+i*.115,2.58+i*.095,t)
  function messenger(g,side,t,focus,id){
    const f=travel(t,side)
    if(f<=0||t>meeting+.34)return
    const a=side?1:-1,tx=focus.x+box.x,ty=focus.y+box.y
    // Draw from the computer, looping once on paper before crossing the gutter.
    const cubic=(v,w,x,y,t)=>v*(1-t)**3+3*w*t*(1-t)**2+3*x*t*t*(1-t)+y*t**3
    const path=q=>{
      const paper=(t,xx,yy)=>({x:540+a*cubic(...xx,t),y:cubic(...yy,t)})
      if(q<.18)return paper(q/.18,[side?154:132,94,61,47],[331,316,359,338])
      if(q<.37)return paper((q-.18)/.19,[47,18,112,87],[338,286,290,363])
      if(q<.57)return paper((q-.37)/.2,[87,75,46,68],[363,397,434,512])
      const t=(q-.57)/.43
      return {x:cubic(540+a*68,540+a*101,tx+a*173,tx,t),y:cubic(512,619,ty-105,ty,t)}
    }
    const tint=color(id)
    g.save()
    g.globalAlpha=(1-fade(meeting,meeting+.34,t))*fade(0,.1,f)
    for(let j=1;j<=21;j++){
      const q=f-j*.0115
      if(q<0)break
      const p=path(q),rad=2.74*(1-j/24)
      Night.disk(g,p.x,p.y,rad,p.y>box.y?rgba(tint,.93):'#131318')
    }
    const p=path(f)
    if(p.y<box.y){
      g.beginPath();g.arc(p.x,p.y,7.4,0,2*PI)
      g.fillStyle='white';g.fill();g.strokeStyle='#17171b';g.lineWidth=3.15;g.stroke()
    }else{
      g.globalCompositeOperation='lighter'
      glint(g,p.x,p.y,5.9,tint,.98,1.2)
    }
    g.restore()
  }
  function drawStars(g,paths,t,right){
    for(const path of paths){
      const {pts,id}=path
      const tint=color(id),n=path.count*ink(t-.34,id===right?1:0)-path.start
      if(n<=0)continue
      const end=min(pts.length,ceil(n))
      const line=pts.slice(0,end)
      if(n<pts.length&&end>1){
        const a=pts[end-2],b=pts[end-1],part=n-end+1
        line[end-1]={x:mix(a.x,b.x,part),y:mix(a.y,b.y,part)}
      }
      g.beginPath()
      for(const p of line)g.lineTo(p.x,p.y)
      for(const [width,opacity] of [[10,.064],[4.5,.165],[1.83,.88]]){
        g.strokeStyle=rgba(tint,opacity);g.lineWidth=width;g.stroke()
      }
      for(let i=0;i<end;i++){
        const p=line[i],head=i===end-1&&n<pts.length
        const k=.5+.5*sin(4.43*t+i*6.47+path.start)
        glint(g,p.x,p.y,head?5.3:pts.length===1?3.7:i%3===0?2.6+k:1.53+.49*k,
          tint,.96,head?1.23:i%3===0?.82+.33*k:.4)
      }
    }
  }
  function frames(memory){
    const {x,y,w,h}=box,[left,right]=halves(memory)
    const out=NightComic.render(memory,1),g=out.getContext('2d')
    const first=newCanvas(1080,1350)
    const scene=new Night.Scene(newCanvas(1,1))
    scene.resize(w,h,1)
    const {sy,skyH}=scene.L
    const fit=NightComic.fit(memory.trails,w*.5,h*.338,w*.665,h*.436)
    const focus=fit(memory)
    const star=Night.unproject({x:focus.x/w,y:(focus.y-sy)/skyH},scene.L)
    scene.apply({t:'hello',id:left,people:memory.ids.map(id=>({id})),at:0})
    scene.apply({t:'shower',at:5000+meeting*1000,...star,seed:memory.seed})
    const seen=new Map(),paths=memory.trails.map(({id,points})=>{
      const start=seen.get(id)||0
      seen.set(id,start+points.length)
      return {id,start,pts:points.map(fit)}
    })
    for(const p of paths)p.count=seen.get(p.id)
    return t=>{
      const now=5000+1000*(t+max(0,t-meeting)*.84)
      for(const id of [left,right]){
        if(t>2.65&&!scene.people.get(id).down)scene.apply({t:'down',at:7650,id,...star})
      }
      scene.paint(now,{cleanSky:true,hideSpeech:true,noIdle:true,color:fade(.27,2.78,t)})
      g.fillStyle='#fcfbf7';g.fillRect(0,0,1080,1240)
      NightComic.side(g,{x:36,y:36,w:496,h:452},memory,left,false,ink(t,0))
      NightComic.side(g,{x:548,y:36,w:496,h:452},memory,right,true,ink(t,1))
      g.save()
      g.translate(x,y)
      g.beginPath();g.rect(0,0,w,h);g.clip()
      g.drawImage(scene.canvas,0,0,w,h)
      g.globalCompositeOperation='lighter'
      drawStars(g,paths,t,right)
      for(const id of [left,right]){
        const power=fade(2.68,3.47,t)
        if(!power)continue
        const f=pose(scene.people.get(id),scene.L,now,false)
        const from=f.tip,tint=color(id)
        g.save()
        g.globalAlpha=power
        g.beginPath();g.moveTo(from.x,from.y)
        g.quadraticCurveTo((from.x+focus.x)/2+(f.p.to<0?-28:28),(from.y+focus.y)/2,focus.x,focus.y)
        g.setLineDash([1.24,5.17]);g.lineDashOffset=-t*32
        g.lineWidth=1.75;g.strokeStyle=rgba(tint,.64);g.stroke()
        glint(g,from.x,from.y,1.86,tint,.95)
        g.restore()
      }
      const shine=fade(2.95,meeting,t)*(1-fade(meeting,4.45,t))
      glow(g,focus.x,focus.y,72+shine*127,'188,221,255',shine*.68)
      glint(g,focus.x,focus.y,4.4+4.1*shine,'255,250,234',fade(2.32,3,t),1.13)
      g.restore()
      g.strokeStyle='#111116';g.lineWidth=3.8;g.strokeRect(x,y,w,h)
      messenger(g,0,t,focus,left);messenger(g,1,t,focus,right)
      if(t===0)first.getContext('2d').drawImage(out,0,0)
      if(t>7.41){g.globalAlpha=fade(7.41,8,t);g.drawImage(first,0,0);g.globalAlpha=1}
      return out
    }
  }
  async function score(memory,rate,length){
    const c=new OfflineAudioContext(2,length,rate),s=new NightSound()
    s.start(c)
    const gain=s.master.gain
    gain.cancelScheduledValues(0)
    gain.setValueAtTime(0,0)
    gain.linearRampToValueAtTime(.65,.14)
    gain.setValueAtTime(.65,6.95)
    gain.linearRampToValueAtTime(0,7.98)
    s.chord([50,57,64,66],.113,.035,5.2)
    s.chord([43,50,59,62,69],.088,1.68,4.8)
    // Read the two pen tracks as a pentatonic duet, alternating left and right.
    const scale=[62,64,66,69,71,74,76,78,81,83,86,88]
    halves(memory).forEach((id,side)=>{
      const points=memory.trails.filter(t=>t.id===id).flatMap(t=>t.points)
      for(let j=0;j<7;j++){
        const delay=.08+side*.18+j*.386
        const p=points[Math.floor(ink(delay,side)*(points.length-1))]||memory
        const note=scale[clamp(Math.round(p.x*7+(1-p.y)*4),0,scale.length-1)]
        s.note(note,j%3===0?.108:.064,delay,.012,2.9,side?.55:-.55)
      }
    })
    s.note(57,.12,2.79,.55,3.36)
    s.note(69,.073,2.93,.44,3.2)
    s.shimmer(meeting-.38)
    s.chord([38,45,50,54,61,64,69],.163,meeting-.15,6.77)
    s.chord([43,50,57,59,62,69],.103,5.25,5.6)
    s.chord([38,45,52,57,64,66],.097,6.48,5.6)
    ;[74,81,86,90,88,81,78,76,74,69,74].forEach((note,i)=>{
      s.note(note,.085,meeting+i*.295,.016,3.42,sin(i*.92)*.69)
    })
    const pcm=await c.startRendering()
    let peak=.001
    for(let i=0;i<2;i++)for(const sample of pcm.getChannelData(i))peak=max(peak,Math.abs(sample))
    for(let i=0;i<2;i++){
      const samples=pcm.getChannelData(i)
      for(let j=0;j<samples.length;j++)samples[j]*=.756/peak
    }
    return pcm
  }
  async function make(memory,progress,signal){
    return NightMP4.encode(frames(memory),(rate,n)=>score(memory,rate,n),progress,signal)
  }
  return {make}
})()
