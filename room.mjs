// One clearing is deliberately tiny. The only shared state is what's visible now.
// The server timestamps gestures so phones with different clock settings agree.
export const MAX_PEOPLE = 6
export const HOLD = 1050
export const SKY_TTL = 72000
export const RECHARGE = 8600
export const ROOM_ID = /^[A-Za-z0-9_-]{18,40}$/
const dist = (a,b) => Math.hypot(a.x-b.x, a.y-b.y)
const clean = text => Array.from(text.normalize('NFC')
  .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu,' ')
  .replace(/\s+/gu,' ').trim()).slice(0,60).join('')
// Wide monitors and tall phones can draw beyond the central piece of sky.
const validPoint = m => Number.isFinite(m.x) && Math.abs(m.x-.5) <= 5 &&
                         Number.isFinite(m.y) && Math.abs(m.y-.5) <= 5

export class Clearing {
  constructor() {
    this.people = new Map()
    this.trails = []
    this.shower = null
    this.pair = null
  }
  get size() { return this.people.size }
  restore(id,send) {
    this.people.set(id,{id,send,down:null,trail:null,cursor:null,lastSay:0,lastWave:0})
  }
  attach(send, now=Date.now()) {
    let id = 0
    while (this.people.has(id)) id++
    if (id >= MAX_PEOPLE) return null
    this.prune(now)
    this.restore(id,send)
    send({t:'hello', id, at:now,
      people:[...this.people.values()].map(({id,down,cursor})=>({id,down,cursor})),
      trails:this.trails, pair:this.pair, shower:this.shower})
    this.emit({t:'join', id, at:now},id)
    return id
  }
  emit(message, except) {
    for (const p of this.people.values()) if (p.id !== except) p.send(message)
  }
  leave(id, now=Date.now()) {
    if (!this.people.delete(id)) return
    this.emit({t:'leave',id,at:now})
    this.match(now)
  }
  prune(now) {
    this.trails = this.trails.filter(t=>now-t.at < SKY_TTL).slice(-100)
    if (this.shower && now-this.shower.at > RECHARGE) this.shower = null
  }
  match(now) {
    const held = [...this.people.values()].filter(p=>p.down && !p.trail?.drawn)
    let pair = null
    if (!this.shower || now-this.shower.at >= RECHARGE) {
      outer: for (let i=0; i<held.length; i++) for (let j=i+1; j<held.length; j++) {
        const a=held[i], b=held[j]
        if (dist(a.down,b.down) < .048) {
          pair = {t:'pair',a:a.id,b:b.id,x:a.down.x,y:a.down.y,at:now}
          break outer
        }
      }
    }
    if (this.pair?.a===pair?.a && this.pair?.b===pair?.b) return
    this.pair=pair
    this.emit(pair || {t:'unpair',at:now})
  }
  tick(now=Date.now()) {
    if (this.pair && now-this.pair.at >= HOLD) {
      const {a,b,x,y}=this.pair
      this.shower = {t:'shower',at:now+100,x,y,a,b,seed:Math.floor(Math.random()*0x7fffffff)}
      this.pair=null
      // The constellation leaves the canvas during the shower. A late joiner
      // only sees drawings from the current sky.
      this.trails=[]
      this.emit(this.shower)
    }
  }
  receive(id, m, now=Date.now()) {
    const p=this.people.get(id)
    if (!p || !m || typeof m.t !== 'string') return
    const at=now
    if (m.t==='say') {
      if (typeof m.text!=='string' || now-p.lastSay<600) return
      const text=clean(m.text)
      if (text) { p.lastSay=now; this.emit({t:'say',id,at,text}) }
    } else if (m.t==='wave') {
      if (now-p.lastWave<900) return
      p.lastWave=now
      this.emit({t:'wave',id,at})
    } else if (m.t==='up' || m.t==='away') {
      if (p.down) this.emit({t:'up',id,at})
      p.trail=p.down=null
      if(m.t==='away') { p.cursor=null; this.emit({t:'away',id,at},id) }
      this.match(now)
    } else if (m.t==='down' && validPoint(m) && !p.down) {
      this.prune(now)
      let pos={x:m.x,y:m.y}
      // Holding makes a light. Give a second fingertip a forgiving landing area.
      for (const other of this.people.values()) {
        if (other.down && !other.trail?.drawn && dist(other.down,pos)<.052) {
          pos={...other.down}; break
        }
      }
      p.down=pos
      p.cursor=pos
      p.trail={id,at,points:[pos],drawn:false}
      this.trails.push(p.trail)
      this.emit({t:'down',id,at,...pos})
      this.match(now)
    } else if (m.t==='move' && validPoint(m)) {
      const pos={x:m.x,y:m.y}
      p.cursor=pos
      let append=false
      if (p.trail) {
        const points=p.trail.points
        if (points.length>=180 || now-p.trail.at>30000) {
          this.receive(id,{t:'up'},now)
          return
        }
        if (dist(points.at(-1),pos) >= (p.trail.drawn?.022:.037)) {
          append=p.trail.drawn=true
          points.push(pos)
          this.match(now)
        }
      }
      this.emit({t:'move',id,at,...pos,append},append ? undefined : id)
    }
  }
}
