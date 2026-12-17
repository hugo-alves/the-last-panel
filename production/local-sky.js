// Single-file edition. A browser window owns the same in-memory Clearing as
// the server. Child windows use a private message port, which also works
// where local tabs cannot see one another's BroadcastChannel.
window.LocalSky=class LocalSky {
  constructor(key) {
    this.key='last-panel-'+key
    this.client=crypto.randomUUID?.()||Math.random().toString(36).slice(2)
    this.readyState=0
    this.invited=new WeakSet()
    this.children=new Map()
    this.accept=e=>{
      if(!e.source||!this.invited.has(e.source)||e.data?.skyPort!=='join'||!e.ports[0])return
      const port=e.ports[0]
      port.onmessage=({data})=>{
        if(!data.from||data.from===this.client)return
        if(data.join)this.children.set(data.from,port)
        if(this.children.get(data.from)!==port)return
        this.sendUp(data)
        if(data.bye)this.children.delete(data.from)
      }
    }
    window.addEventListener('message',this.accept)
    if(window.opener&&!window.opener.closed&&location.hash.slice(1)===key){
      const pair=new MessageChannel()
      this.parent=pair.port1
      this.parent.onmessage=e=>this.incoming(e.data)
      // A file URL has an opaque origin. Only the window that opened this
      // invitation receives the port. The opener verifies the sender too.
      window.opener.postMessage({skyPort:'join'},location.protocol==='file:'?'*':location.origin,[pair.port2])
      this.knock()
      this.fallback=setTimeout(()=>{
        if(this.readyState===0){
          this.parent.close();this.parent=null
          clearInterval(this.requestTimer)
          this.discover()
        }
      },1600)
    }else this.discover()
  }
  invite(child){
    if(child)this.invited.add(child)
  }
  discover(){
    try {
      this.bus=new BroadcastChannel(this.key)
      this.bus.onmessage=({data})=>this.incoming(data)
    }catch {queueMicrotask(()=>this.own());return}
    if(navigator.locks){
      navigator.locks.request(this.key,{ifAvailable:true},lock=>{
        if(this.readyState===3)return
        if(!lock){this.knock();return}
        this.own()
        return new Promise(resolve=>this.unlock=resolve)
      }).catch(()=>this.elect())
    }else this.elect()
  }
  elect(){
    if(this.readyState!==0)return
    this.knock()
    this.election=setTimeout(()=>{if(this.readyState===0)this.own()},400)
  }
  incoming(data){
    if(data.to){
      if(data.to===this.client||this.children.has(data.to))this.sendDown(data)
    }else if(data.retire)this.close(1006)
    else if(this.hub)this.request(data)
  }
  sendDown(data){
    if(data.to===this.client){
      if(data.event)this.deliver(structuredClone(data.event))
      if(data.closed)this.close(data.closed)
    }else (this.children.get(data.to)||this.bus)?.postMessage(data)
  }
  sendUp(message){
    if(this.hub)this.request(message)
    else (this.parent||this.bus)?.postMessage(message)
  }
  knock(){
    const hi=()=>this.sendUp({from:this.client,join:true})
    hi()
    this.requestTimer=setInterval(hi,350)
  }
  own(){
    if(this.readyState===3)return
    clearInterval(this.requestTimer)
    this.hub=new Clearing()
    this.ids=new Map()
    this.ticker=setInterval(()=>this.hub.tick(),32)
    this.request({from:this.client,join:true})
  }
  request({from,join,bye,command}){
    if(join&&!this.ids.has(from)){
      const slot=this.hub.attach(event=>this.sendDown({to:from,event}))
      if(slot===null)this.sendDown({to:from,closed:4006})
      else this.ids.set(from,slot)
    }
    if(bye&&this.ids.has(from)){this.hub.leave(this.ids.get(from));this.ids.delete(from)}
    if(command&&this.ids.has(from))this.hub.receive(this.ids.get(from),command)
  }
  deliver(event){
    if(this.readyState===3)return
    if(event.t==='hello'){
      this.readyState=1
      clearInterval(this.requestTimer)
      clearTimeout(this.fallback)
    }
    queueMicrotask(()=>this.onmessage?.({data:JSON.stringify(event)}))
  }
  send(str){
    if(this.readyState!==1)return
    const command=JSON.parse(str)
    if(command.t==='clock'){this.deliver({t:'clock',at:Date.now()});return}
    this.sendUp({from:this.client,command})
  }
  close(code=1000){
    if(this.readyState===3)return
    this.readyState=3
    window.removeEventListener('message',this.accept)
    clearInterval(this.requestTimer);clearInterval(this.ticker)
    clearTimeout(this.election);clearTimeout(this.fallback)
    if(this.hub)this.bus?.postMessage({retire:true})
    else{
      for(const from of this.children.keys())this.sendUp({from,bye:true})
      this.sendUp({from:this.client,bye:true})
    }
    for(const port of new Set(this.children.values())){
      port.postMessage({retire:true});port.close()
    }
    this.children.clear();this.parent?.close();this.bus?.close()
    this.unlock?.();this.onclose?.({code})
  }
}
