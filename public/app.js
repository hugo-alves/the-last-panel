(() => {
  'use strict'
  const $=id=>document.getElementById(id)
  const {mix,fade,clamp,ease}=Night
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
  const offline=!!window.LocalSky||location.protocol==='file:'
  const hash=location.hash.slice(1)
  const visiting=/^[a-zA-Z0-9_-]{18,40}$/.test(hash)
  const key=visiting?hash:Array.from(crypto.getRandomValues(new Uint8Array(14)),v=>v.toString(16).padStart(2,'0')).join('')
  const link=location.href.split('#')[0]+'#'+key
  const cover=$('cover'),room=$('room'),sky=$('sky'),modal=$('modal'), words=$('words')
  const sound=new NightSound(),scene=new Night.Scene(sky,{reduced:reduce})
  const paper=$('paperSky'),pg=paper.getContext('2d'), passage=$('passage')
  const offlineRoom=window.LocalSky
  let channel,clockOffset=0,alive=false,entered=false,entering=false,connected=false,pingSent
  let manualHide=false,showerUntil=0,retry,delay=900,nextRefresh=0
  let hintTimer,toastTimer,hold=null,selected=10,lastMove=0
  let keyboardOpen=false,pinTimer,pressOrigin=null
  let lastComic=null,printMode='postcard',revealTimer,shareFile
  let printMemory,encoding,movieURL,canAnimate
  const time=()=>Date.now()+clockOffset
  const ready=Night.load()
  ready.catch(()=>entryError('The drawing couldn’t load. Refresh to try again.'))
  if(visiting){
    $('step').textContent='Join the sky'
    $('portal').setAttribute('aria-label','Join the sky')
  }
  if(local||offline)$('guideInvite').textContent='Choose Invite a friend and open a second window in this browser. Press P in one window, then hold Space in the other. This edition runs on this computer.'
  function entryError(message){
    $('introError').textContent=message;$('introError').hidden=false
    $('step').textContent=visiting?'Join the sky':'Step inside'
    $('portal').disabled=false;entering=false
  }
  function introMotion(ms){
    if(entered)return
    const t=ms/1000
    pg.clearRect(0,0,paper.width,paper.height)
    const L={w:1480,h:550,u:1.23}
    for(let i=0;i<16;i++){
      const x=((i*313+67)%1420)+22,y=((i*371+67)%126)+12
      const b=Math.max(0,Math.sin(t*.8+(i*7.18)))**6
      if(b>.08)Night.glint(pg,x,y,2.18,'255,255,255',.68*b,.9)
    }
    if(!reduce) {
      const loop=(t+1.8)%6.8
      Night.streak(pg,L,{x:.07,y:.082,dx:.645,dy:.279,size:3,opacity:.8,start:.6,duration:2.1,arc:.065,phase:8,tint:'255,255,255',hero:true},loop)
      requestAnimationFrame(introMotion)
    }
  }
  requestAnimationFrame(introMotion)
  function toast(text,ttl=3000) {
    clearTimeout(toastTimer)
    const n=$('notice');n.textContent=text;n.classList.add('on')
    toastTimer=setTimeout(()=>n.classList.remove('on'),ttl)
  }
  function hint(text,ttl=4900) {
    clearTimeout(hintTimer)
    $('reveal').hidden=true
    $('hint').textContent=text;$('hint').classList.toggle('on',!!text)
    if(ttl)hintTimer=setTimeout(()=>$('hint').classList.remove('on'),ttl)
  }
  function clearHint() {
    clearTimeout(hintTimer);$('hint').classList.remove('on')
  }
  function announce(message){$('live').textContent=message}
  function show(section){
    if(hold!==null)release()
    for(const el of modal.querySelectorAll('section'))el.hidden=el.id!==section
    const title=$(section).querySelector('h2')?.textContent||'Your '+printMode
    modal.setAttribute('aria-label',title)
    if(!modal.open)modal.showModal()
    $('dismiss').focus({preventScroll:true})
  }
  $('dismiss').onclick=$('return').onclick=$('back').onclick=()=>modal.close()
  modal.addEventListener('click',e=>{
    if(e.target!==modal)return
    const box=modal.getBoundingClientRect()
    if (e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom) modal.close()
  })
  $('credits').onclick=$('fromGuide').onclick=()=>show('about')
  $('help').onclick=()=>show('guide')
  function setHUD(){
    document.body.classList.toggle('hide',manualHide||Date.now()<showerUntil)
  }
  function toggleHUD(){
    if(Date.now()<showerUntil){showerUntil=0;manualHide=false}
    else manualHide=!manualHide
    document.activeElement?.blur();setHUD()
    if(manualHide)toast('Tap the meadow to bring the controls back.',2200)
  }
  function resize(){
    const w=sky.clientWidth||innerWidth,h=sky.clientHeight||innerHeight
    const r=Math.min(2.25,window.devicePixelRatio||1,3032/Math.max(w,h))
    scene.resize(w,h,r)
  }
  function animate(frame) {
    if(!entered)return
    if(frame>=nextRefresh && !document.hidden){
      nextRefresh=frame+(reduce&&!hold&&!scene.pair?80:1000/67)
      scene.paint(time())
    }
    requestAnimationFrame(animate)
  }
  function throughThePaper(){
    const rect=paper.getBoundingClientRect()
    const scale=Math.min(2,devicePixelRatio||1)
    const w=innerWidth,h=innerHeight
    passage.width=Math.round(w*scale);passage.height=Math.round(h*scale)
    const g=passage.getContext('2d')
    g.scale(scale,scale)
    const cx=rect.x+rect.width*.5,cy=rect.y+rect.height*.5
    const start=performance.now(),duration=reduce?1:1580
    const zoom=Math.max(w/rect.width,h/rect.height)*1.04
    const origin=cover.getBoundingClientRect()
    cover.style.transformOrigin=(cx-origin.x)+'px '+(cy-origin.y)+'px'
    room.hidden=false
    document.body.classList.add('switching')
    room.style.visibility='hidden'
    scene.paint(time())
    function transit(frame) {
      const f=clamp((frame-start)/duration)
      const k=ease(f)
      const z=Math.pow(zoom,k)
      const W=rect.width*z,H=rect.height*z
      const dx=mix(cx,w*.5,k)-W*.5,dy=mix(cy,h*.5,k)-H*.5
      if(f>=1){
        room.style.visibility=''
        document.body.classList.add('night')
        document.body.classList.remove('switching')
        document.querySelector('meta[name="theme-color"]').content='#080d20'
        cover.hidden=true;passage.hidden=true
        passage.width=1;passage.height=1;entering=false
        resize()
        const text=scene.people.size>1?'Hold the same star together.':'Drag to draw in the sky.'
        hint(text,6500)
        announce(text+' Press Enter to chat. Press H to hide controls.')
        return
      }
      cover.style.transform='translate('+((w*.5-cx)*k)+'px,'+((h*.5-cy)*k)+'px) scale('+z+')'
      g.clearRect(0,0,w,h)
      g.save()
      g.beginPath();g.rect(dx,dy,W,H);g.clip()
      const reveal=fade(.21,.91,f)
      g.globalAlpha=reveal
      const size=1+.185*(1-k)
      g.drawImage(sky,.5*w*(1-size),.86*h*(1-size),w*size,h*size)
      g.restore()
      requestAnimationFrame(transit)
    }
    passage.hidden=false;requestAnimationFrame(transit)
  }
  function transmit(e) {
    if(connected && channel?.readyState===1)channel.send(JSON.stringify(e))
  }
  function onEvent(e){
    if(e.t==='clock'){
      const now=Date.now(),lag=(now-pingSent)/2
      if(lag>=0 && lag<300) clockOffset=e.at+lag-now
      return
    }
    if(e.t==='hello'){
      connected=true
      clearTimeout(retry)
      clockOffset=e.at-Date.now()
      resize()
      scene.apply(e)
      delay=900
      if(!entered){
        entered=true
        if(!visiting) {
          try { history.replaceState(null,'',link) } catch { location.hash=key }
        }
        throughThePaper()
        requestAnimationFrame(animate)
      }else{toast('Back under the same sky.')}
      pingSent=Date.now();transmit({t:'clock'})
    }else{
      scene.apply(e)
    }
    sound.on(e)
    if(e.t==='join'){
      hint('Hold the same star together.',8000)
      announce('Someone just joined the clearing. There are '+scene.people.size+' of you.')
    }
    if(e.t==='leave'){
      announce('Someone left the clearing.')
      if(scene.people.size===1)hint('You have the clearing to yourself.',3400)
    }
    if(e.t==='down'&&e.id!==scene.self&&!scene.people.get(scene.self)?.down && Date.now()>showerUntil) {
      hint('Hold their star with them.',3400)
    }
    if(e.t==='move'&&e.append)clearHint()
    if(e.t==='say'&&e.id!==scene.self)announce('Friend '+(e.id+1)+' says '+e.text)
    if(e.t==='wave'&&e.id!==scene.self)announce('A friend waved.')
    if(e.t==='pair'){clearHint();announce('Keep holding.')}
    if(e.t==='shower'){
      if(hold==='pin')release()
      clearHint()
      lastComic=NightComic.collect(scene,e)
      clearTimeout(revealTimer)
      $('reveal').hidden=false
      revealTimer=setTimeout(()=>$('reveal').hidden=true,28500)
      announce('You made a meteor shower together. Your comic is ready in the camera.')
      showerUntil=Date.now()+8550
      setHUD();setTimeout(setHUD,8660)
    }
  }
  function connect(){
    if(!alive)return
    const ws=channel=offline?new offlineRoom(key):new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/sky/'+key)
    const timeout=setTimeout(()=>{if(!connected&&ws===channel)ws.close()},9000)
    ws.onmessage=e=>{
      if(ws!==channel)return
      clearTimeout(timeout);onEvent(JSON.parse(e.data))
    }
    ws.onclose=e=>{
      clearTimeout(timeout)
      if(ws!==channel||!alive)return
      connected=false;hold=null
      if(e.code===4006){
        if(!entered) entryError('All six spots are taken. Try again when someone leaves.')
        else toast('This clearing is full. Retrying shortly.',8000)
        if(!entered)return
      }
      if(!entered){
        entryError('Couldn’t reach the clearing. Check the connection and try again.')
        return
      }
      toast('Reconnecting to the clearing…',delay+3700)
      retry=setTimeout(connect,delay)
      delay=Math.min(11000,delay*1.65)
    }
  }
  $('portal').onclick=async()=>{
    if(entering||entered)return
    entering=true
    $('portal').disabled=true;$('introError').hidden=true;$('step').textContent='Looking up...'
    try {sound.start()} catch { $('sound').hidden=true }
    try{
      await ready
      if(offline&&!offlineRoom) {
        entryError('Open the standalone edition or start the local server to meet here.')
        return
      }
      alive=true;connect()
    }catch(err){entryError('The drawing couldn’t load. Refresh to try again.')}
  }
  window.addEventListener('resize',()=>{if(entered)resize()})
  window.addEventListener('pagehide',()=>{
    alive=false;clearTimeout(retry);channel?.close()
  })
  window.addEventListener('pageshow',e=>{
    if(entered&&e.persisted){alive=true;connect()}
  })
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){if(hold!=='pin'){release();transmit({t:'away'})}}
    else if(entered) {
      if(connected){pingSent=Date.now();transmit({t:'clock'})}
      else if(!channel||channel.readyState>1){clearTimeout(retry); connect()}
      setHUD()
    }
  })
  window.addEventListener('blur',()=>{if(hold!=='pin'){release();transmit({t:'away'})}})
  $('sound').onclick=()=>{
    sound.mute(!sound.muted)
    const text=sound.muted?'Unmute the night':'Mute the night'
    $('sound').setAttribute('aria-label',text);$('sound').title=text
    $('sound').querySelector('use').setAttribute('href',sound.muted?'#sound-off':'#sound-on')
    if(!sound.muted){sound.start();sound.note(78,.068)}
  }
  $('invite').onclick=()=>{
    $('link').value=link;$('copy').textContent='Copy link'
    if(local||offline){
      $('inviteText').textContent=offline?'This copy works offline. Open a second window in this browser to share the sky.':'This room is running on this computer. Open a second window to try it together.'
      $('openOther').hidden=false
      $('linkRow').hidden=offline
      $('shareInfo').textContent='To try it yourself, step inside both windows. Press P in one to hold a star for 15 seconds. Hold Space in the other.'
    }
    $('share').hidden=local||offline||!navigator.share
    show('invitePanel')
  }
  $('link').onclick=()=>$('link').select()
  $('copy').onclick=async()=>{
    let copied=false
    try {await navigator.clipboard.writeText(link);copied=true}
    catch {
      $('link').select()
      try {copied=document.execCommand('copy')} catch {}
    }
    $('copy').textContent=copied?'Copied!':'Select link'
    if(copied){
      $('shareInfo').textContent=local?'Copied. Open it in another browser on this computer.':'Copied. Send it to someone you miss.'
    }
  }
  $('openOther').onclick=()=>{
    if(offline){
      const child=window.open(link,'_blank','width=652,height=814')
      if(!child){$('shareInfo').textContent='Allow pop-ups for this file to open a second window.';return}
      channel.invite(child)
    }else window.open(link,'_blank','noopener,width=652,height=814')
    modal.close()
    sky.focus({preventScroll:true})
  }
  $('share').onclick=async()=>{
    try{await navigator.share({title:'The Last Panel',text:'Meet me in the last panel of xkcd.',url:link});modal.close()}
    catch(e){if(e.name!=='AbortError')$('shareInfo').textContent='Copy the link above to send it to a friend.'}
  }
  function wave(){transmit({t:'wave'});clearHint()}
  $('waveBtn').onclick=wave
  words.addEventListener('input',()=>{$('sendBtn').disabled=!words.value.trim()})
  words.addEventListener('focus',()=>{clearHint();keyboardOpen=true})
  words.addEventListener('blur',()=>{keyboardOpen=false;$('bottom').style.transform='' })
  if(window.visualViewport){
    const lift=()=>{
      if(!keyboardOpen)return
      const v=visualViewport,raise=Math.max(0,innerHeight-v.height-v.offsetTop)
      $('bottom').style.transform='translate(-50%,-'+raise+'px)'
    }
    visualViewport.addEventListener('resize',lift)
    visualViewport.addEventListener('scroll',lift)
  }
  let lastSay=0
  $('chat').onsubmit=e=>{
    e.preventDefault()
    if(!words.value.trim()||!connected)return
    if(Date.now()-lastSay<630){toast('One moment…',800);return}
    transmit({t:'say',text:words.value})
    words.value='';$('sendBtn').disabled=true;words.blur();lastSay=Date.now()
  }
  function move(pos) {
    if(!connected)return
    scene.apply({t:'move',id:scene.self,at:time(),...pos})
    transmit({t:'move',...pos})
  }
  function down(pos,source){
    if(!connected||hold!==null)return
    clearHint();hold=source
    transmit({t:'down',...pos})
  }
  function release(){
    if(hold===null)return
    clearTimeout(pinTimer)
    hold=null;pressOrigin=null;transmit({t:'up'})
  }
  sky.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||!connected)return
    if(hold==='pin')release()
    e.preventDefault();document.activeElement?.blur()
    const {h,w,u,floorY}=scene.L
    if(e.clientY>h*.67){
      if(manualHide||Date.now()<showerUntil){manualHide=false;showerUntil=0;setHUD();return}
      if(e.clientY>floorY-137*u && Math.abs(e.clientX-w*.5)<Math.max(w*.2,scene.people.size*52*u)){wave()}
      else hint('Drag across the sky to draw.',3300)
      return
    }
    sky.setPointerCapture(e.pointerId)
    pressOrigin={x:e.clientX,y:e.clientY,touch:e.pointerType==='touch'}
    down(scene.pick(e.clientX,e.clientY),e.pointerId)
  })
  sky.addEventListener('pointermove',e=>{
    if(!connected||!e.isPrimary||entering||Date.now()-lastMove<22)return
    if(hold!==null&&hold!==e.pointerId)return
    if(hold===null && (e.pointerType==='touch'||e.clientY>scene.L.h*.665))return
    const pos=scene.pick(e.clientX,e.clientY,hold===null)
    if(hold!==null) {
      // A finger may land near a friend's star and be pulled into place.
      // Ignore touch jitter relative to where the finger actually landed.
      if(pressOrigin&&Math.hypot(e.clientX-pressOrigin.x,e.clientY-pressOrigin.y)<(pressOrigin.touch?10:4))return
      pressOrigin=null
      const p=scene.people.get(scene.self)
      if(p?.down&&!p.trail?.drawn&&Math.hypot(pos.x-p.down.x,pos.y-p.down.y)<.036)return
    }
    lastMove=Date.now();move(pos)
  })
  for(const t of ['pointerup','pointercancel','lostpointercapture']){
    sky.addEventListener(t,e=>{if(e.pointerId===hold){release();if(e.pointerType==='touch')transmit({t:'away'})}})
  }
  sky.addEventListener('pointerleave',()=>{if(hold===null)transmit({t:'away'})})
  sky.addEventListener('contextmenu',e=>e.preventDefault())
  document.addEventListener('keydown',e=>{
    if(modal.open||!entered||entering||e.metaKey||e.ctrlKey||e.altKey)return
    if(e.target===words){
      if(e.key==='Escape'){e.preventDefault();words.blur()}
      return
    }
    if(e.target.closest('button') && ['Enter',' '].includes(e.key))return
    if(e.key==='Enter'){
      e.preventDefault();manualHide=false;showerUntil=0;setHUD();words.focus()
    }else if(e.key.toLowerCase()==='h')toggleHUD()
    else if(e.key==='?')show('guide')
    else if(e.key.startsWith('Arrow')){
      e.preventDefault()
      sky.focus({preventScroll:true})
      const dx=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0
      const dy=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0
      const a=Night.anchors[selected]
      let best=Infinity,index=selected
      Night.anchors.forEach((b,i)=>{
        const x=b.x-a.x,y=b.y-a.y,d=x*dx+y*dy
        if(d<=0.02)return
        const metric=Math.hypot(x,y)+1.13*Math.abs(x*dy-y*dx)
        if(metric<best){index=i;best=metric}
      })
      selected=index
      const {x,y}=Night.anchors[index];move({x,y})
      announce('Star '+(selected+1)+' of '+Night.anchors.length)
    }else if(e.key.toLowerCase()==='p'&&!e.repeat){
      if(hold==='pin'){release();clearHint();return}
      if(hold!==null)return
      const {x,y}=Night.anchors[selected]
      down({x,y},'pin')
      hint('Holding this star for 15 seconds.',3400)
      pinTimer=setTimeout(release,15000)
    }else if(e.code==='Space'){
      e.preventDefault()
      if(e.repeat)return
      const waiting=[...scene.people.values()].find(p=>p.id!==scene.self&&p.down&&!p.trail?.drawn)
      const {x,y}=waiting?.down||Night.anchors[selected]
      down({x,y},'space')
    }else if(e.key==='Escape'){release();manualHide=false;showerUntil=0;setHUD()}
  })
  document.addEventListener('keyup',e=>{if(e.code==='Space'&&hold==='space')release()})
  // All formats are composed entirely on this device. Omit speech and links.
  function makeCard(){
    const when=time(),{w,h}=scene.L
    const ratio=Math.min(2.9,2400/Math.max(w,h))
    const W=Math.round(w*ratio),H=Math.round(h*ratio),pad=Math.round(Math.min(W,H)*.034)
    const card=Night.newCanvas(W+2*pad,H+pad*4.7),g=card.getContext('2d')
    const snapshot=new Night.Scene(Night.newCanvas(1,1),{reduced:reduce})
    Object.assign(snapshot,{people:scene.people,self:scene.self,leavers:scene.leavers,trails:scene.trails,pair:scene.pair,
      start:scene.start,bloom:scene.bloom,shower:scene.shower})
    snapshot.resize(w,h,ratio);snapshot.paint(when,{hideSpeech:true,hidePointers:true})
    g.fillStyle='#fcfbf7';g.fillRect(0,0,card.width,card.height)
    g.drawImage(snapshot.canvas,pad,pad)
    g.strokeStyle='#191b21';g.lineWidth=2;g.strokeRect(pad,pad,W,H)
    g.fillStyle='#17171a'
    g.font=(pad*1.12)+'px Panel';g.textBaseline='middle'
    g.fillText('THE LAST PANEL',pad,H+pad*2.74)
    const date=new Date(when).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})
    g.textAlign='right';g.font=(pad*.66)+'px Panel'
    g.fillText(date.toUpperCase(),W+pad,H+pad*2.35)
    g.font=(pad*.41)+'px sans-serif'
    g.fillText('After xkcd.com/3338 by Randall Munroe',W+pad,H+pad*3.1)
    return card
  }
  function clearMovie(){
    encoding?.abort();encoding=null
    const v=$('print').querySelector('video')
    if(v){v.pause();v.removeAttribute('src');v.load()}
    if(movieURL){URL.revokeObjectURL(movieURL);movieURL=null}
    $('animatePrint').hidden=true;$('animatePrint').disabled=false
    $('movieLabel').textContent='Make it move'
    $('movieError').hidden=true
  }
  function offerShare(file,label){
    shareFile=null
    const action=$('sharePrint')
    action.hidden=true;action.title=label;action.setAttribute('aria-label',label)
    try{
      if(navigator.share&&navigator.canShare?.({files:[file]})){
        shareFile=file
        action.hidden=false
      }
    }catch{}
  }
  function print(mode,memory=lastComic){
    clearMovie()
    printMode=mode
    printMemory=memory
    const card=mode==='comic'?NightComic.render(memory):makeCard()
    $('print').replaceChildren(card)
    shareFile=null;$('sharePrint').hidden=true;$('shareError').hidden=true
    if(navigator.share&&navigator.canShare){
      // Prepare before the click so opening a share sheet keeps user activation.
      card.toBlob(blob=>{
        if(!blob||card!==$('print').firstChild||!modal.open)return
        const file=new File([blob],printName(),{type:'image/png'})
        offerShare(file,'Share image')
      },'image/png')
    }
    $('save').textContent='Save '+mode
    $('switchPrint').hidden=!lastComic
    $('switchPrint').textContent=mode==='comic'?'Postcard':'See your comic'
    $('reveal').hidden=true
    show('postcard')
    if(mode==='comic'&&window.NightMP4&&window.NightMovie){
      canAnimate??=NightMP4.supported()
      canAnimate.then(ok=>{
        if(ok&&card===$('print').firstChild&&modal.open)$('animatePrint').hidden=false
      })
    }
  }
  $('photo').onclick=()=>print('postcard')
  $('reveal').onclick=()=>print('comic')
  $('switchPrint').onclick=()=>print(printMode==='comic'?'postcard':'comic',printMode==='movie'?printMemory:lastComic)
  function printName(){
    const date=new Date(printMode==='postcard'?time():printMemory.at).toISOString().slice(0,10)
    return 'The Last Panel – '+printMode+' – '+date+(printMode==='movie'?'.mp4':'.png')
  }
  $('animatePrint').onclick=async()=>{
    if(printMode!=='comic'||encoding)return
    const job=encoding=new AbortController()
    $('animatePrint').disabled=true
    $('movieLabel').textContent='Scoring your stars…'
    $('shareError').hidden=true
    try{
      const movie=await NightMovie.make(printMemory,(frame,count)=>{
        if(!job.signal.aborted)$('movieLabel').textContent='Drawing '+Math.round(100*frame/count)+'%'
      },job.signal)
      if(job.signal.aborted||!modal.open)return
      printMode='movie'
      const file=new File([movie],printName(),{type:'video/mp4'})
      movieURL=URL.createObjectURL(file)
      const video=document.createElement('video')
      video.controls=true;video.loop=true;video.playsInline=true
      video.width=1080;video.height=1350
      video.setAttribute('aria-label','Your moving comic with music played by the stars you drew')
      video.src=movieURL;video.muted=true
      $('print').replaceChildren(video)
      $('save').textContent='Save movie'
      $('switchPrint').textContent='Still image'
      $('animatePrint').hidden=true
      offerShare(file,'Share movie')
      announce('Your eight-second movie is ready. Unmute it to hear your stars.')
      if(!reduce)video.play().catch(()=>{})
    }catch{
      if(job.signal.aborted)return
      $('animatePrint').hidden=true;$('movieError').hidden=false
    }finally{if(encoding===job)encoding=null}
  }
  $('sharePrint').onclick=async()=>{
    if(!shareFile)return
    try{await navigator.share({files:[shareFile]})}
    catch(e){if(e.name!=='AbortError')$('shareError').hidden=false}
  }
  $('save').onclick=()=>{
    const a=document.createElement('a')
    a.href=movieURL||$('print').firstChild.toDataURL('image/png')
    a.download=printName()
    a.click()
  }
  modal.addEventListener('close',()=>{
    clearMovie()
    shareFile=null;printMemory=null
    $('print').replaceChildren()
  })
})()
