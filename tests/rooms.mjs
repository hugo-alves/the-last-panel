import assert from 'node:assert/strict'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { createNight } from '../server.mjs'
const {server,rooms}=createNight()
server.listen(0,'127.0.0.1')
await once(server,'listening')
const clients=[]
const key='one-sky-for-old-friends'
const pause=ms=>new Promise(r=>setTimeout(r,ms))
async function waitFor(test) {
  for(let i=0;i<200;i++){if(test())return; await pause(15)}
  assert.fail('Event timeout')
}
async function join(k=key) {
  const ws=new WebSocket('ws://127.0.0.1:'+server.address().port+'/sky/'+k)
  const events=[]
  clients.push(ws)
  ws.on('message',buf=>events.push(JSON.parse(buf.toString())))
  ws.on('close',code=>events.push({t:'closed',code}))
  await waitFor(()=>events.length>0)
  return {events, send:m=>ws.send(JSON.stringify(m)),ws,seen:t=>events.find(m=>m.t===t)}
}
try {
  const a=await join(), b=await join(), c=await join('different-sky-for-friends')
  assert.equal(a.seen('hello').id,0)
  assert.equal(b.seen('hello').people.length,2)
  a.send({t:'down',x:.45,y:.3})
  a.send({t:'move',x:.52,y:.31})
  a.send({t:'up'})
  a.send({t:'say',text:'  still  there? '})
  await waitFor(()=>b.seen('say'))
  assert.equal(b.seen('say').text,'still there?')
  assert.equal(b.seen('move').append,true)
  assert(!c.seen('down')&&!c.seen('say'))
  const d=await join()
  assert.equal(d.seen('hello').trails[0].points.length,2)
  assert(!JSON.stringify(d.events).includes('still there'))
  const press={t:'down',x:.69,y:.21}
  a.send(press)
  b.send({...press,x:.695})
  await waitFor(()=>a.seen('pair'))
  b.send({t:'up'})
  await waitFor(()=>a.seen('unpair'))
  await pause(1200)
  assert(!a.seen('shower'))
  b.send(press)
  await waitFor(()=>a.seen('shower')&&b.seen('shower')&&d.seen('shower'))
  assert.deepEqual(a.seen('shower'),b.seen('shower'))
  assert(!c.seen('shower'))
  await join(); await join(); await join()
  const full=await join()
  assert.equal(full.seen('closed').code,4006)
  b.ws.close()
  await waitFor(()=>a.seen('leave'))
  const replacement=await join()
  assert.equal(replacement.seen('hello').id,1)
  console.log('PASS  real sockets, isolated clearings, shared drawing, live speech only, released hold, synchronized shower, six seats, rejoining')
} finally {
  clients.forEach(ws=>ws.close())
  await waitFor(()=>!rooms.size)
  server.close()
}
