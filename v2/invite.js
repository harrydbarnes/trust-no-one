const mode=value=>document.body.dataset.mode=value
const {league,host}=window.invitation
for(const id of ['#league','#ink','#destination','#handoff h1'])get(id).textContent=league
get('#from').textContent='From '+host
function fitInk(){
 const el=get('#ink')
 el.style.transform='scale('+Math.min(1,el.clientWidth/el.scrollWidth)+')'
}
fitInk();window.addEventListener('resize',fitInk)
const openSeal=get('#open')
const seenKey='castle-film-v2:'+ (hostBridge?'league:'+hostBridge.leagueId:'preview:'+JSON.stringify([league,host]))
let seen=false
try{seen=localStorage.getItem(seenKey)==='watched'}catch{}
if(seen){
 get('#continue').hidden=false
 get('#soundHint').hidden=true
 get('#continue').onclick=join
}
let pending=false
let assetsReady=false
Promise.all(['#ledge','#sentinel'].map(id=>{
 const el=get(id)
 return el.decode?el.decode().catch(()=>{}):el.complete?Promise.resolve():new Promise(resolve=>{el.onload=el.onerror=resolve})
})).then(()=>assetsReady=true)
function monitor(){
 if(ready&&assetsReady&&!pending&&openSeal.disabled){document.body.classList.remove("loading");fitInk();start.hidden=true;render(-1.7);openSeal.disabled=false;openSeal.textContent=seen?'Watch again':'Break the seal'}
 if(!ready&&get("details").open){document.body.classList.remove("loading");openSeal.textContent='Continue';openSeal.disabled=false}
 if(document.body.dataset.mode==='playing'&&t>=duration){
  try{localStorage.setItem(seenKey,'watched')}catch{}
  mode('finished');get('#skip').hidden=true;get('#finish').hidden=false
 }
 requestAnimationFrame(monitor)
}
function join(){
 pause();if(hostBridge){hostBridge.complete();return}
 mode('joined');get('#skip').hidden=true;get('#handoff').hidden=false;get('#back').focus()
}
function approachFrame(s){
 const bird=get('#sentinel'),card=get('#card'),entry=get('#entry')
 const split=ease(.065,.43,s),lift=ease(.22,.87,s)
 card.classList.toggle("opening",s>.065)
 get("#flap").style.transform="perspective(900px) rotateX("+lift*163+"deg)"
 get("#ink").style.opacity=1-lift
 for(const k of [-1,1]){const half=get(k<0?".wax.left":".wax.right");half.style.transformOrigin="50% 43%";half.style.transform="translate("+k*split*5+"%,"+split*split*9+"%) rotate("+k*split*32+"deg)";half.style.opacity=1-ease(.31,.5,s)}
 const move=ease(.66,1.77,s),fade=ease(.98,1.8,s)
 const alpha=1-ease(.01,.34,s)
 get('header').style.opacity=get('footer').style.opacity=alpha
 entry.style.opacity=1-fade
 card.style.transform='translateY('+move*102+'%) scale('+(1+.96*move)+')'
 bird.style.opacity=1-ease(.46,.7,s)
 bird.style.left=(74.4-6*ease(.42,.74,s))+'%'
 bird.style.bottom=(86.5+14*ease(.4,.8,s)-1.3*ease(.12,.37,s))+'%'
 render(s-1.8)
}
function begin(){
 if(!ready)return join()
 hostBridge?.playing?.()
 pending=true;openSeal.disabled=true;get("#skip").hidden=true
 const entry=get('#entry'),bird=get('#sentinel').getBoundingClientRect(),box=entry.getBoundingClientRect()
 window.invitation.perch={x:(bird.left+bird.width/2-box.left)/box.width,y:(bird.top+bird.height*.44-box.top)/box.height}
 // Prime audio in the gesture, but keep both score and narration silent until the camera joins.
 const quietScore=score.muted,quietVoice=voice.muted
 score.muted=true;voice.muted=true;show(0);run();pause();score.muted=quietScore;voice.muted=quietVoice
 if(context&&!muted&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const rate=context.sampleRate,buffer=context.createBuffer(1,Math.ceil(rate*1.8),rate)
  const data=buffer.getChannelData(0)
  let low=0
  for(let i=0;i<data.length;i++){
   const s=i/rate,n=Math.random()*2-1
   low+=.055*(n-low)
   const snap=Math.exp(-Math.abs(s-.08)*210)+.52*Math.exp(-Math.abs(s-.117)*260)
   const wings=Math.exp(-(((s-.78)/.13)**2))+.64*Math.exp(-(((s-1.32)/.14)**2))
   data[i]=.051*n*snap+low*(.18*wings+.032*sin(pi*s/1.8))
  }
  const fx=context.createBufferSource();fx.buffer=buffer;fx.connect(level);fx.start()
 }
 const startTime=performance.now(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 function advance(now){
  if(document.body.dataset.mode!=='sealed')return
  const s=(now-startTime)/1000
  if(s<1.8&&!reduced){approachFrame(s);requestAnimationFrame(advance);return}
  entry.hidden=true;get('#skip').hidden=false;mode('playing');run()
 }
 advance(startTime)
}
openSeal.onclick=begin
document.addEventListener('keydown',e=>{if(e.code==='Space'&&document.body.dataset.mode!=='playing'&&e.target===document.body)e.stopImmediatePropagation()},true)
get('#card').onclick=()=>openSeal.click()
get('#enter').onclick=join
const question=get('#confirm')
let resume=false
get('#skip').onclick=()=>{
 resume=running
 pause()
 if(!question.showModal){
  if(window.confirm(question.querySelector('h2').textContent))join()
  else if(resume)run()
  return
 }
 get('#stay').textContent=resume?'Keep watching':'Go back'
 question.showModal()
}
get('#stay').onclick=()=>question.close()
get('#leave').onclick=()=>{resume=false;question.close();join()}
question.onclose=()=>{if(resume)run()}

get('#again').onclick=()=>{get('#finish').hidden=true;get('#skip').hidden=false;mode('playing');show(0);run()}
get('#back').onclick=()=>location.reload()
monitor()
