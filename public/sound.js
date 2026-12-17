/* A little nighttime instrument. Local synthesis only, no samples, microphone
   or network. The horizontal position of a star determines its note. */
window.NightSound=class NightSound {
  constructor(){
    this.ctx=null;this.muted=false;this.lastNotes=new Map();this.intervals=[]
  }
  start(offline){
    if(this.ctx){this.ctx.resume().catch(()=>{});return}
    const Context=window.AudioContext||window.webkitAudioContext
    if(!Context)return
    const c=this.ctx=offline||new Context()
    this.master=c.createGain()
    this.master.gain.value=0; this.master.gain.linearRampToValueAtTime(.48,c.currentTime+1.6)
    const compressor=c.createDynamicsCompressor()
    compressor.threshold.value=-17;compressor.ratio.value=4;compressor.attack.value=.008
    compressor.release.value=.32;this.master.connect(compressor).connect(c.destination)
    this.wet=c.createConvolver()
    const ir=c.createBuffer(2,Math.round(c.sampleRate*3.3),c.sampleRate)
    let rn=Night.random(8600)
    for(let n=0;n<2;n++){
      const a=ir.getChannelData(n)
      for(let i=0;i<a.length;i++) {
        const s=i/c.sampleRate
        a[i]=(rn()*2-1)*Math.pow(1-i/a.length,3.8)*Math.min(1,s*34)
      }
    }
    this.wet.buffer=ir
    const tail=c.createGain();tail.gain.value=.62
    this.wet.connect(tail).connect(this.master)
    this.noise=c.createBuffer(2,c.sampleRate*7,c.sampleRate)
    for(let j=0;j<2;j++){
      const a=this.noise.getChannelData(j)
      for(let i=0;i<a.length;i++)a[i]=rn()*2-1
    }
    for(const [cutoff,level,rate] of [[380,.068,.078],[1250,.013,.116],[5100,.003,.064]]){
      const source=c.createBufferSource();source.buffer=this.noise;source.loop=true
      const filter=c.createBiquadFilter();filter.type='bandpass'
      filter.frequency.value=cutoff;filter.Q.value=.77
      const gain=c.createGain();gain.gain.value=level
      const lfo=c.createOscillator();lfo.frequency.value=rate
      const depth=c.createGain();depth.gain.value=level*.43
      lfo.connect(depth).connect(gain.gain)
      source.connect(filter).connect(gain).connect(this.master)
      lfo.start();source.start(0,rn()*4)
    }
    const crickets=()=>{
      if (document.hidden||this.muted||rn()<.17)return
      const n=2+Math.floor(rn()*5),f=3190+600*rn(),pan=rn()*1.7-.85
      for(let j=0;j<n;j++){
        const a=j*.109+rn()*.013
        this.tone(f,.0018,a,.005,.041,pan,.25)
        this.tone(f*1.012,.0017,a+.027,.005,.028,pan,.3)
      }
    }
    if(offline)return
    this.intervals.push(setInterval(crickets,2830))
    this.note(62,.12,0,.17,3.9,-.38)
    this.note(69,.094,.32,.18,3.7,.21)
    this.note(76,.08,.88,.035,4.3,.37)
    c.resume().catch(()=>{})
  }
  mute(value) {
    this.muted=value
    if(!this.ctx) return
    const g=this.master.gain,t=this.ctx.currentTime
    g.cancelScheduledValues(t);g.setTargetAtTime(value?0:.48,t,.045)
  }
  tone(f,amp,delay,attack,life,pan=0,wet=.53,bend=1) {
    const c=this.ctx
    if(!c||this.muted||c.state==='closed')return
    const osc=c.createOscillator(),env=c.createGain()
    const t=c.currentTime+delay
    osc.frequency.setValueAtTime(f,t)
    if(bend!==1) osc.frequency.exponentialRampToValueAtTime(f*bend,t+life)
    env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(amp,t+attack)
    env.gain.exponentialRampToValueAtTime(.000005,t+attack+life)
    const stereo=c.createStereoPanner()
    stereo.pan.value=Math.max(-1,Math.min(1,pan))
    osc.connect(env).connect(stereo).connect(this.master)
    if(wet){
      const send=c.createGain();send.gain.value=wet;stereo.connect(send).connect(this.wet)
    }
    osc.start(t);osc.stop(t+life+attack+.02)
  }
  note(midi,gain,delay=0,attack=.009,length=3,pan=0){
    const f=440*2**((midi-69)/12)
    for (const [ratio,amount,time] of [[1,1,1],[1.002,.28,.84],[2.005,.24,.54],[3.01,.056,.32],[4.041,.031,.2]]){
      this.tone(f*ratio,gain*amount,delay,attack,length*time,pan,1.01)
    }
  }
  chord(notes,volume=.078,delay=0,duration=5.9){
    notes.forEach((v,i)=>this.note(v,volume/(1+i*.11),delay+.054*i,.49,duration,i/notes.length-.5))
  }
  shimmer(delay) {
    const c=this.ctx;if(!c||this.muted)return
    const start=c.currentTime+delay
    const src=c.createBufferSource();src.buffer=this.noise
    const f=c.createBiquadFilter(),env=c.createGain()
    f.type='bandpass';f.Q.value=1.48
    f.frequency.setValueAtTime(4860,start);f.frequency.exponentialRampToValueAtTime(400,start+2.43)
    env.gain.setValueAtTime(0,start);env.gain.linearRampToValueAtTime(.09,start+.5)
    env.gain.exponentialRampToValueAtTime(.0005,start+2.75)
    const pan=c.createStereoPanner()
    pan.pan.setValueAtTime(-.67,start);pan.pan.linearRampToValueAtTime(.75,start+1.9)
    src.connect(f).connect(env).connect(pan).connect(this.master)
    pan.connect(this.wet);src.start(start);src.stop(start+3)
  }
  on(e){
    if(!this.ctx||this.muted)return
    if(e.t==='join'||(e.t==='hello'&&e.people.length>1)){
      this.chord([50,57,64,66],.071,.16,7)
      this.note(81,.069,.24,.014,3.8,.4);this.note(78,.093,.66,.03,4.1,.16)
      this.note(76,.052,1.4,.02,3.7,-.23)
    }
    if(e.t==='wave'||e.t==='say'){
      this.note(e.id%2?78:74,.042,0,.008,1.42,e.id%2?.36:-.36)
    }
    if(e.t==='down'||(e.t==='move'&&e.append)){
      const t=this.ctx.currentTime
      const scale=[62,64,66,69,71,74,76,78,81,83,86,88]
      const pitch=scale[Math.max(0,Math.min(scale.length-1,Math.round(e.x*7+(1-e.y)*4)))]
      const last=this.lastNotes.get(e.id)
      if(e.t==='move'&&last&&(t-last.t<.128||(last.pitch===pitch&&t-last.t<.41)))return
      this.note(pitch,e.t==='down'?.096:.043,0,.009,2.9,e.x*1.44-.72)
      this.lastNotes.set(e.id,{t,pitch})
    }
    if(e.t==='pair'){
      this.note(57,.082,0,.44,3.1);this.note(69,.07,.12,.56,2.1)
    }
    if(e.t==='shower'){
      this.shimmer(.02);this.shimmer(2.68);this.shimmer(4.72)
      this.chord([38,45,50,54,61,64,69],.102,.08,9.8)
      this.chord([35,42,50,54,62,66],.097,3.19,9.6)
      this.chord([43,50,54,59,62,69],.085,5.5,8.7)
      this.chord([38,45,52,57,64,66],.067,8.1,8.7)
      ;[74,76,81,86,90,88,81,78,76,74,69,74,71,69,66].forEach((note,i)=>{
        this.note(note,.059,i*.39+.14,.039,3.6,Math.sin(i*.86)*.76)
      })
    }
  }
}
