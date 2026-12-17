/* A tiny, fixed-format MP4 writer for an eight-second page of animation.
   WebCodecs makes H.264 and AAC locally. Nothing records the screen, the
   microphone or the live room. There are no upload or transcoding services. */
window.NightMP4=(()=>{
  'use strict'
  const fps=24,seconds=8,count=fps*seconds,rate=48000
  const video={codec:'avc1.4d0028',width:1080,height:1350,framerate:fps,
    bitrate:7600000,latencyMode:'realtime',avc:{format:'avc'}}
  const audio={codec:'mp4a.40.2',sampleRate:rate,numberOfChannels:2,bitrate:160000}
  async function supported(){
    try{
      return !!window.VideoFrame&&!!window.AudioData&&!!window.OfflineAudioContext&&
        (await VideoEncoder.isConfigSupported(video)).supported&&
        (await AudioEncoder.isConfigSupported(audio)).supported
    }catch{return false}
  }
  const bytes=(...a)=>new Uint8Array(a)
  const u16=n=>bytes(n>>>8,n)
  const u32=n=>bytes(n>>>24,n>>>16,n>>>8,n)
  const str=s=>new TextEncoder().encode(s)
  const zero=n=>new Uint8Array(n)
  const join=(...parts)=>{
    const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0))
    let i=0
    for(const part of parts){out.set(part,i);i+=part.length}
    return out
  }
  const box=(name,...p)=>join(u32(8+p.reduce((n,v)=>n+v.length,0)),str(name),...p)
  const full=(name,flags,...parts)=>box(name,u32(flags),...parts)
  const matrix=join(u32(65536),zero(12),u32(65536),zero(12),u32(1<<30))
  const base=join(zero(6),u16(1))
  const len=arr=>arr.reduce((s,b)=>s+b.length,0)
  function avc(config){
    return box('avc1',base,zero(16),u16(video.width),u16(video.height),
      u32(72<<16),u32(72<<16),u32(0),u16(1),zero(32),u16(24),u16(65535),box('avcC',config))
  }
  function aac(){
    const desc=(tag,...parts)=>join(bytes(tag,len(parts)),...parts)
    // AAC-LC, sampling frequency index 3 (48 kHz), stereo.
    const config=desc(4,bytes(0x40,0x15,0,8,0),u32(256000),u32(audio.bitrate),desc(5,bytes(0x11,0x90)))
    return box('mp4a',base,zero(8),u16(2),u16(16),zero(4),u32(rate*65536),
      full('esds',0,desc(3,u16(2),bytes(0),config,desc(6,bytes(2)))))
  }
  function track(samples,offset,config,sync){
    const v=!!config,scale=v?fps*1000:rate,step=v?1000:1024
    const tkhd=full('tkhd',3,zero(8),u32(v?1:2),zero(4),u32(1000*seconds),zero(12),
      u16(v?0:256),zero(2),matrix,u32(v?video.width<<16:0),u32(v?video.height<<16:0))
    const mdhd=full('mdhd',0,zero(8),u32(scale),u32(step*samples.length),u16(0x55c4),u16(0))
    const hdlr=full('hdlr',0,zero(4),str(v?'vide':'soun'),zero(12),str(v?'Picture':'Music'),bytes(0))
    const head=v?full('vmhd',1,zero(8)):full('smhd',0,zero(4))
    const dinf=box('dinf',full('dref',0,u32(1),full('url ',1)))
    const stbl=box('stbl',full('stsd',0,u32(1),v?avc(config):aac()),
      full('stts',0,u32(1),u32(samples.length),u32(step)),
      v?full('stss',0,u32(sync.length),...sync.map(u32)):zero(0),
      full('stsc',0,u32(1),u32(1),u32(samples.length),u32(1)),
      full('stsz',0,u32(0),u32(samples.length),...samples.map(p=>u32(p.length))),
      full('stco',0,u32(1),u32(offset)))
    return box('trak',tkhd,box('mdia',mdhd,hdlr,box('minf',head,dinf,stbl)))
  }
  function wrap(pictures,music,config,sync){
    const ftyp=box('ftyp',str('isom'),u32(512),str('isomiso2avc1mp41'))
    const head=full('mvhd',0,zero(8),u32(1000),u32(seconds*1000),u32(65536),u16(256),zero(10),matrix,zero(24),u32(3))
    const moov=offset=>box('moov',head,track(pictures,offset,config,sync),track(music,offset+len(pictures)))
    const header=moov(ftyp.length+moov(0).length+8)
    return new Blob([ftyp,header,u32(len(pictures)+len(music)+8),str('mdat'),...pictures,...music],{type:'video/mp4'})
  }
  function copy(chunk){
    const data=zero(chunk.byteLength)
    chunk.copyTo(data)
    return data
  }
  const pause=()=>new Promise(resolve=>setTimeout(resolve,0))
  async function encode(draw,sound,progress,signal){
    const pictures=[],music=[],sync=[]
    let config,err,previous=-1
    const error=e=>{err=e}
    const check=()=>{signal?.throwIfAborted();if(err)throw err}
    const encoder=new VideoEncoder({error,output(chunk,metadata){
      const avcc=metadata.decoderConfig?.description
      if(avcc)config=new Uint8Array(avcc)
      if(chunk.timestamp<=previous)err=Error('This encoder reorders frames.')
      previous=chunk.timestamp
      if(chunk.type==='key')sync.push(pictures.length+1)
      pictures.push(copy(chunk))
    }})
    const synth=new AudioEncoder({error,output(chunk){music.push(copy(chunk))}})
    try{
      encoder.configure(video);synth.configure(audio)
      const pcm=await sound(rate,rate*seconds)
      check()
      for(let i=0;i<pcm.length;i+=3072){
        const n=Math.min(3072,pcm.length-i),data=new Float32Array(n*2)
        for(let c=0;c<2;c++)data.set(pcm.getChannelData(c).subarray(i,i+n),n*c)
        const samples=new AudioData({format:'f32-planar',numberOfFrames:n,numberOfChannels:2,
          sampleRate:rate,data,timestamp:Math.round(1e6*i/rate)})
        try{synth.encode(samples)}finally{samples.close()}
        if(synth.encodeQueueSize>24){await pause();check()}
      }
      await synth.flush()
      check()
      for(let i=0;i<count;i++){
        const frame=new VideoFrame(draw(i/fps),{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps),alpha:'discard'})
        try{encoder.encode(frame,{keyFrame:i%(fps*2)===0})}finally{frame.close()}
        if(i%3===0){progress(i+1,count);await pause();check()}
        while(encoder.encodeQueueSize>3){await pause();check()}
      }
      await encoder.flush();check()
      const frames=seconds*rate/1024
      if(!config?.length||sync[0]!==1||pictures.length!==count||music.length<frames)
        throw Error('The browser returned an incomplete movie.')
      progress(count,count)
      return wrap(pictures,music.slice(0,frames),config,sync)
    }finally{
      if(encoder.state!=='closed')encoder.close()
      if(synth.state!=='closed')synth.close()
    }
  }
  return {supported,encode}
})()
