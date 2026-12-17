import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { WebSocketServer, WebSocket } from 'ws'
import { Clearing, ROOM_ID } from './room.mjs'

const types = {css:'text/css',js:'text/javascript',html:'text/html',png:'image/png',jpg:'image/jpeg',
  webp:'image/webp',svg:'image/svg+xml',ttf:'font/ttf',woff2:'font/woff2',ogg:'audio/ogg',mp3:'audio/mpeg'}
export function createNight() {
  const rooms = new Map()
  const server = createServer(async (req,res)=>{
    const path = req.url.split('?')[0]
    const file = path==='/' ? '/index.html' : path
    const type=types[file.split('.').at(-1)]
    if (!['GET','HEAD'].includes(req.method) || !/^\/(?:art\/)?[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(file) || !type) {
      res.writeHead(404).end(); return
    }
    try {
      let data=await readFile(new URL('./public'+file, import.meta.url))
      if(file==='/index.html'&&/^[a-z0-9.:\[\]-]+$/i.test(req.headers.host||'')){
        const protocol=req.headers['x-forwarded-proto']==='https'?'https':'http'
        const image=protocol+'://'+req.headers.host+'/art/share.jpg'
        data=Buffer.from(data.toString().replaceAll('content="/art/share.jpg"','content="'+image+'"'))
      }
      res.writeHead(200,{'Content-Type':type,'Content-Length':data.length,
        'Referrer-Policy':'no-referrer','Cache-Control':file.startsWith('/art/')?'public, max-age=3600':'no-cache'})
      res.end(data)
    } catch { res.writeHead(404).end() }
  })
  const sockets=new WebSocketServer({noServer:true,maxPayload:2048})
  server.on('upgrade',(req,socket,head)=>{
    const key=req.url.slice(5)
    if (!req.url.startsWith('/sky/') || !ROOM_ID.test(key)) return socket.destroy()
    if (req.headers.origin && !['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin)) return socket.destroy()
    sockets.handleUpgrade(req,socket,head,ws=>{
      if (!rooms.has(key)) rooms.set(key,new Clearing())
      const room=rooms.get(key)
      const id=room.attach(data=>{
        if (ws.readyState===WebSocket.OPEN) ws.send(JSON.stringify(data))
      })
      if (id===null) { ws.close(4006,'Six friends are here'); return }
      ws.alive=true
      ws.on('pong',()=>{ ws.alive=true })
      let last=Date.now(),budget=100
      ws.on('message',(data,binary)=>{
        if (binary) return
        const now=Date.now()
        budget=Math.min(100,budget+(now-last)*.070)
        last=now
        if (budget<1) return
        budget--
        let event
        try { event=JSON.parse(data.toString()) } catch { return }
        if (event?.t==='clock') ws.send(JSON.stringify({t:'clock',at:now}))
        else room.receive(id,event,now)
      })
      ws.on('error',()=>ws.terminate())
      ws.on('close',()=>{
        room.leave(id)
        if (!room.size) rooms.delete(key)
      })
    })
  })
  const animate=setInterval(()=>{for(const room of rooms.values()) if(room.pair) room.tick()},32)
  const heartbeat=setInterval(()=>{
    for(const ws of sockets.clients) {
      if (!ws.alive) { ws.terminate(); continue }
      ws.alive=false; ws.ping()
    }
    for(const room of rooms.values()) room.prune(Date.now())
  },15000)
  server.on('close',()=>{ clearInterval(animate); clearInterval(heartbeat); sockets.close() })
  return {server,rooms}
}
if(process.argv[1]===fileURLToPath(import.meta.url)) {
  const host=process.env.HOST || '127.0.0.1', port=Number(process.env.PORT || 3338)
  createNight().server.listen(port,host,()=>console.log('The Last Panel is listening at http://'+host+':'+port))
}
