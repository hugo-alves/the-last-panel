// An optional transport for the same six-seat room as the local edition.
// Only a seat number survives hibernation. No application data goes to disk.
import { DurableObject } from 'cloudflare:workers'
import { Clearing, ROOM_ID, HOLD, SKY_TTL } from '../room.mjs'

export default {
  async fetch(request, env, ctx) {
    const url=new URL(request.url)
    if(url.pathname==='/'){
      const page=await env.ASSETS.fetch(request)
      if(!page.ok||request.method!=='GET')return page
      return new HTMLRewriter().on('meta[content="/art/share.jpg"]',{
        element(el){el.setAttribute('content',url.origin+'/art/share.jpg')}
      }).transform(page)
    }
    if(!url.pathname.startsWith('/sky/'))return new Response('Not found',{status:404})
    const key=url.pathname.slice(5)
    if(!ROOM_ID.test(key))return new Response('Not found',{status:404})
    if(request.method!=='GET'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')
      return new Response('WebSocket required',{status:426})
    if(request.headers.get('Origin')!==url.origin)return new Response('Wrong origin',{status:403})
    return ctx.exports.SkyRoom.getByName(key).fetch(request)
  }
}

export class SkyRoom extends DurableObject {
  constructor(ctx,env){
    super(ctx,env)
    this.room=new Clearing()
    this.sessions=new Map()
    for(const socket of ctx.getWebSockets()){
      const id=socket.deserializeAttachment()?.id
      if(!Number.isInteger(id))continue
      this.room.restore(id,this.sender(socket))
      this.remember(socket,id)
    }
  }
  sender(socket){
    return data=>{
      if(socket.readyState===1)socket.send(JSON.stringify(data))
    }
  }
  remember(socket,id) {
    this.sessions.set(socket,{id,budget:100,last:Date.now()})
  }
  fetch(){
    const [client,socket]=Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(socket)
    const id=this.room.attach(this.sender(socket))
    if(id===null)socket.close(4006,'Six friends are here')
    else {
      socket.serializeAttachment({id})
      this.remember(socket,id)
    }
    return new Response(null,{status:101,webSocket:client})
  }
  webSocketMessage(socket,raw) {
    const session=this.sessions.get(socket)
    if(!session||typeof raw!=='string'||raw.length>2048)return
    const now=Date.now()
    session.budget=Math.min(100,session.budget+(now-session.last)*.07)
    session.last=now
    if(session.budget<1)return
    session.budget--
    let message
    try {message=JSON.parse(raw)} catch {return}
    if(message?.t==='clock'){socket.send(JSON.stringify({t:'clock',at:now}));return}
    this.room.receive(session.id,message,now)
    this.scheduleHold()
    if(message?.t==='down'){
      // Keep fresh drawings available to a late arrival. Then permit the
      // room to hibernate even if someone leaves the tab open all night.
      clearTimeout(this.fade)
      this.fade=setTimeout(()=>this.room.prune(Date.now()),SKY_TTL+30)
    }
  }
  scheduleHold(){
    const pair=this.room.pair
    if(pair===this.waiting)return
    clearTimeout(this.timer)
    this.waiting=pair
    if(!pair)return
    this.timer=setTimeout(()=>{
      this.room.tick()
      this.waiting=null
      this.scheduleHold()
    },Math.max(12,pair.at+HOLD-Date.now()+5))
  }
  disconnect(socket){
    const session=this.sessions.get(socket)
    if(!session)return
    this.sessions.delete(socket)
    this.room.leave(session.id)
    this.scheduleHold()
    if(!this.room.size){
      clearTimeout(this.fade)
      this.room=new Clearing()
    }
  }
  webSocketClose(socket){this.disconnect(socket)}
  webSocketError(socket){this.disconnect(socket)}
}
