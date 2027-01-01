// Optional real-time review export. Composite captions from the same clock as the player.
if(location.hash==='#download')get('#download').open=true
const record=get('#record'),statusLine=get('#status')
let streamMix,recorder
record.onclick=async()=>{
 if(recorder&&recorder.state==='recording'){pause();return}
 if(!ready||!window.MediaRecorder||!canvas.captureStream||!window.AudioContext){
  statusLine.textContent='Load the film in desktop Chrome to record.';return
 }
 pause();show(0);if(muted)sound.click()
 const out=document.createElement('canvas');out.width=720;out.height=1280
 const g=out.getContext('2d'),stream=out.captureStream(30)
 const chunks=[],save=get('#savefilm')
 save.hidden=true
 try{
  ambience();pause()
  if(!streamMix){
   streamMix=context.createMediaStreamDestination()
   const music=context.createMediaElementSource(score)
   music.connect(context.destination);music.connect(streamMix);level.connect(streamMix)
   const speech=context.createMediaElementSource(voice)
   speech.connect(context.destination);speech.connect(streamMix)
  }
  stream.addTrack(streamMix.stream.getAudioTracks()[0])
  const mimeType=['video/mp4;codecs=avc1.42001f,mp4a.40.2','video/webm;codecs=vp8,opus'].find(m=>MediaRecorder.isTypeSupported(m))
  recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:5000000})
  recorder.ondataavailable=e=>chunks.push(e.data)
  recorder.onstop=()=>{
   record.textContent='Record film'
   stream.getVideoTracks()[0].stop()
   if(t<duration||!chunks.length){statusLine.textContent='Recording interrupted. Start again.';return}
   if(save.href)URL.revokeObjectURL(save.href)
   save.href=URL.createObjectURL(new Blob(chunks,{type:recorder.mimeType}))
   save.download='Trust-No-One.'+(recorder.mimeType.includes('mp4')?'mp4':'webm')
   save.hidden=false;statusLine.textContent='Recording ready'
  }
  const fade=g.createLinearGradient(0,922,0,1280)
  fade.addColorStop(0,'transparent');fade.addColorStop(1,'#020808cf')
  const original=window.render
  window.render=time=>{
   original(time)
   g.drawImage(canvas,0,0)
   g.fillStyle=fade;g.fillRect(0,922,720,358)
   const cue=cues.find(([a,b])=>a<=time&&b>=time)
   if(cue){
    const [a,b,str]=cue,lines=str.split('\n')
    g.save();g.font='33px Georgia';g.fillStyle='#fff4d9';g.textAlign='center';g.shadowBlur=7;g.shadowColor='black'
    g.globalAlpha=Math.min(ease(a,a+.11,time),ease(b,b-.11,time))
    lines.forEach((line,i)=>g.fillText(line,360,1180-42*(lines.length-i-1),660));g.restore()
   }
  }
  recorder.start();record.textContent='Cancel recording';run()
  const timer=setInterval(()=>{
   statusLine.textContent='Recording '+timeLabel(t)
   if(!running){clearInterval(timer);window.render=original;recorder.stop()}
  },100)
 }catch(e){pause();statusLine.textContent='Recording unavailable in this browser. '+e.message}
}
