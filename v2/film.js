// Camera looks down +Z. World up is Y. Transparent scenery draws back to front.
const canvas=document.querySelector('canvas')
// Retain the last complete frame for pausing, scrubbing and browser compositing.
const gl=canvas.getContext('webgl',{alpha:false,antialias:true,preserveDrawingBuffer:true})
const clamp=x=>Math.min(1,Math.max(0,x))
function ease(a,b,t){let x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
const reducedFlash=matchMedia("(prefers-reduced-motion: reduce)")
let camera,program,assets={},clock
function prepare(images){
 program=gl.createProgram()
 function shader(kind,source){
  let s=gl.createShader(kind)
  gl.shaderSource(s,source);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  gl.attachShader(program,s)
 }
 shader(gl.VERTEX_SHADER,`
 attribute vec3 xyz;
 attribute vec2 uv;
 uniform vec3 eye, lens;
 varying vec3 world;
 varying vec2 coord;
 void main(){
  vec3 p=xyz-eye;
  float c=cos(lens.x), s=sin(lens.x);
  vec3 q=vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);
  c=cos(lens.y);s=sin(lens.y);
  float z=q.z*c+q.y*s;
  gl_Position=vec4(q.x*lens.z*1.777778,(c*q.y-s*q.z)*lens.z,0.,z-.0001);
  coord=uv;
  world=xyz;
 }`)
 shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 varying vec2 coord;
 uniform sampler2D img;
 uniform vec4 tint;
 uniform float flashScale;
 uniform float forkLight;
 uniform sampler2D glazing;
 uniform float time;
 uniform int effect;
 varying vec3 world;
 uniform float warmth;
 // Smooth noise sampled in rising layers, with a separate drift for the hot core.
 float emberNoise(vec2 p){
  vec2 f=fract(p);
  return texture2D(img,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
 }
 void main(){
  vec2 uv=coord;
  vec2 pos=gl_FragCoord.xy/vec2(720.,1280.);
  if(effect==1 && uv.y>.915){
   float row=uv.y*820.;
   float depth=max(0.,uv.y-1.);
   uv.x+=(.004+.025*depth)*sin(row*2.+time*2.)*sin(row*.45-time);
   uv.y=1.-abs(mod(uv.y-.94,.12)-.06)+.002*sin(row+time*2.+uv.x*33.);
  }
  vec4 color=texture2D(img,uv)*tint;
  // Mask distant feathers with the actual mullions, before rain and reflections.
  if(effect==8){
   vec2 pane=vec2((world.x+3.375)/6.75,1.-world.y/6.5);
   float sky=texture2D(glazing,pane).b;
   color.a*=smoothstep(.17,.39,sky)*(1.-smoothstep(.148,.17,abs(pane.x-.5)));
  }
  if(effect==9){
   vec2 pane=vec2((world.z-11.5)/3.,1.-world.y/4.);
   vec2 grid=fract((pane*vec2(720.,960.)-vec2(103.,76.))/vec2(127.,118.));
   color.a*=smoothstep(.146,.154,pane.x)*(1.-smoothstep(.84,.85,pane.x))*smoothstep(.055,.08,grid.x)*smoothstep(.05,.08,grid.y);
  }
  if(effect==7)color.rgb*=1.-.77*smoothstep(.6,.99,uv.y);
  if(effect==5){
  float y=1.-uv.y;
   float tick=time+tint.r;
   vec2 p=vec2(uv.x*6.+tint.r,y*3.8-tick*4.6);
   float sway=emberNoise(p*.76)-.5;
   float x=uv.x-.5+y*(.35*sway+.13*sin(tick*4.+y*4.)-.08);
   p.x+=sway*1.4;
   float heat=.55*emberNoise(p)+.30*emberNoise(p*2.4)+.15*emberNoise(p*6.);
   float fire=heat+.245-y*.76-abs(x)*1.64+.07*sin(uv.x*37.+tick*3.);
   float opacity=smoothstep(.14,.29,fire)*smoothstep(0.,.11,y+.06*sway)*(1.-smoothstep(.79,1.,y));
   opacity*=smoothstep(0.,.1,min(uv.x,1.-uv.x));
   vec3 flame=mix(vec3(.94,.14,.012),vec3(1.,.64,.09),smoothstep(.18,.44,fire));
   flame=mix(flame,vec3(1.,.98,.73),smoothstep(.46,.82,fire));
   color=vec4(flame,opacity);
  }
  if(effect==4){
   float glass=(1.-smoothstep(.155,.183,abs(uv.x-.5)))*smoothstep(.33,.43,uv.y)*(1.-smoothstep(.78,.85,uv.y));
   glass*=smoothstep(.14,.33,color.b);
   float rain=0.;
   for(int j=0;j<2;j++){
    float k=float(j);
    float lane=(uv.x+uv.y*.155)*(164.+k*97.);
    float phase=fract(sin(floor(lane)*43.12)*793.1);
    float trail=fract(uv.y*6.-time*(3.1+phase*1.6+k)+phase*13.);
    rain+=(1.-smoothstep(.02,.22,abs(fract(lane)-.5)))*smoothstep(.83,1.,trail);
   }
   color.rgb+=glass*vec3(.66,.82,1.)*(.42*rain+flashScale*.78*exp(-abs(time-39.46)*7.));
  }
  if(time>=7.5 && effect==0 && warmth>=0.){
   // Glaze the ambient layer. Pools of practical light stay fixed in world space.
   float l=dot(color.rgb,vec3(.26,.61,.13));
   vec3 slate=vec3(.018,.042,.054)+l*vec3(.56,.76,.83);
   vec3 cool=mix(slate,color.rgb,.22);
   float d=1./gl_FragCoord.w;
   float light;
   if(time<13.5){
    vec3 lamp=vec3(0.,3.28,.6+6.*floor((world.z+2.4)/6.));
    vec3 wick=vec3(-1.73,2.2,-.12+3.*floor((world.z+1.62)/3.));
    light=.92*exp(-1.35*distance(world,lamp))+.89*exp(-1.9*distance(world,wick));
   }else{
    light=.85*exp(-2.4*distance(world,vec3(-.57,1.81,1.86)))+
          .85*exp(-2.4*distance(world,vec3(.58,1.65,2.15)));
   }
   color.rgb=mix(cool,color.rgb,clamp(warmth+light,0.,1.));
   color.rgb+=vec3(.23,.105,.03)*light;
   float fog=time<13.5?smoothstep(1.,18.,d)*.68:smoothstep(1.4,6.,d)*.34;
   color.rgb=mix(color.rgb,vec3(.116,.184,.206),fog);
  }
  // Project the hood and shoulders down the compass, softening with distance.
  if(forkLight>0. && world.y>=.95 && world.y<=1.14 && world.z>4.8){
   float depth=world.z-4.8;
   float x=abs(world.x+.12*depth);
   float penumbra=.08+.09*depth;
   float edge=.39+.05*depth-.21*smoothstep(1.44,1.73,depth);
   float shade=(1.-smoothstep(edge-penumbra,edge+penumbra,x))*(1.-smoothstep(1.95,2.45,depth));
   color.rgb*=1.-.75*shade*forkLight;
   color.rgb+=vec3(.10,.17,.24)*(1.-shade)*forkLight*exp(-.7*depth);
  }
  if(effect==3)color.rgb=mix(color.rgb,vec3(.18,.23,.24),.18);
  if(effect==1)color.rgb*=1.-.75*smoothstep(1.,1.68,coord.y);
  if(effect==2){
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy+floor(time*24.),vec2(.06711,.005837))));
   color.a*=.65*smoothstep(.17,.81,length((pos-.5)*vec2(1.12,1.)))+.055*grain;
  }
  gl_FragColor=color;
 }`)
 gl.linkProgram(program);gl.useProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 for(let [name,n,offset] of [['xyz',3,0],['uv',2,12]]){
  let i=gl.getAttribLocation(program,name)
  gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,20,offset)
 }
 gl.enable(gl.BLEND)
 for(let [key,image] of Object.entries(textures(...images))){
  const id=assets[key]=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,id)
  for(let k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,key==='noise'?gl.REPEAT:gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
 }
}
const uniforms={}
const loc=k=>uniforms[k]||(uniforms[k]=gl.getUniformLocation(program,k))
const pigment={turned:.69,chair:.95,garland:.92,round:.72,hearth:.47,earl:.7,duchess:.7,heir:.7,desk:.24,rug:.95,velvet:.91,flowers:.7,arch:.23,drape:.75,door:.31,letter:.93,cards:.91,candle:.73,flame:1,chandelier:.94,urn:.4,window:.43}
function look(x,y,z,yaw=0,pitch=0,f=1.45){
 camera={x,y,z,f}
 gl.uniform3f(loc('eye'),x,y,z);gl.uniform3f(loc('lens'),yaw,pitch,f)
}
function draw(name,data,color=[1,1,1,1],add=false,fx=0){
 gl.uniform1f(loc('warmth'),add||name==='glow'||name==='shade'?-1:
  (clock>=35 ? (chamberPigment[name] ?? pigment[name] ?? 0) : (pigment[name]||0)))
 gl.blendFunc(gl.SRC_ALPHA,add?gl.ONE:gl.ONE_MINUS_SRC_ALPHA)
 gl.bindTexture(gl.TEXTURE_2D,assets[name])
 gl.uniform4fv(loc('tint'),color);gl.uniform1i(loc('effect'),fx)
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STREAM_DRAW)
 gl.drawArrays(gl.TRIANGLE_STRIP,0,data.length/5)
}
function face(name,x,y,z,w,h,...opts){
 let l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2
 draw(name,[l,t,z,0,0,r,t,z,1,0,l,b,z,0,1,r,b,z,1,1],...opts)
}
function flat(name,x,y,z,w,d,...opts){
 let l=x-w/2,r=x+w/2,b=z-d/2,t=z+d/2
 draw(name,[l,y,t,0,0,r,y,t,1,0,l,y,b,0,1,r,y,b,1,1],...opts)
}
function side(name,x,y,z,w,h,...opts){
 let l=z-w/2,r=z+w/2,b=y-h/2,t=y+h/2
 draw(name,[x,t,l,0,0,x,t,r,1,0,x,b,l,0,1,x,b,r,1,1],...opts)
}
function amber(x,y,z,size,power){
 face('glow',x,y,z,size,size,[1,.49,.14,power],true)
}
function flicker(t){return .94+.036*sin(17*t)+.045*sin(11*t)+.02*sin(29*t)}
// Invitation only. Negative seconds converge onto the original loch camera at zero.
function owl(t,pass=null,flight=null){
 const launch=t<0&&!flight&&pass===null
 const reach=launch?ease(-1.39,-.95,t):1
 const drift=launch?ease(-1.26,0,t):1
 const returning=pass!==null,q=Math.max(0,pass)
 // Continuous feather mesh with delayed wrist flex, recovery stroke and bank.
 const x=returning?Math.min(0,pass)*340+34*sin(q*1.45)-13*q:-89+49*t+60*sin(t*1.34)-112*ease(3,5,t)+510*ease(4.8,6.35,t)
 const y=returning?6*sin(q*5)+q*(28+20*q):-408+46*t+28*sin(2*t)+415*ease(3.8,6.1,t)
 const z=returning?13+q*(115+49*q):365+151*t
 const bank=returning?.28*cos(3*q)-.23*sin(q*1.6):.11*sin(t*2.4)-.48*ease(3.1,4.9,t)
 const beat=(s)=>launch?sin((s+1.35)*10.8)*ease(0,-.44,s):flight?flight.active(s):(returning?.79*sin(8*s):sin(10*s)*(.95*ease(.45,.86,s)*ease(2.14,1.66,s)+.82*ease(2.96,3.43,s)*ease(4.65,4.1,s)))
 function point(u,v){
  let dx=(890*u-437)*.31,dy=(200-380*v)*.31
  let a=Math.abs(dx),sign=Math.sign(dx)
  let shoulder=.14+.54*beat(t)+.08*sin(t*3)
  let wrist=shoulder+.53*(beat(t-.123)-beat(t))-.1
  let arm=Math.min(66,Math.max(0,a-15)),tip=Math.max(0,a-81)
  const tail=ease(.64,.93,v)*ease(52,23,a)
  dx+=tail*(10*sin(2*t)-19*bank)
  dy+=arm*sin(shoulder)+tip*sin(wrist)+tail*6*sin(t*4)
  dx+=sign*(arm*(cos(shoulder)-1)+tip*(cos(wrist)-1))
  if(launch){
   const perch=window.invitation.perch
   const startX=camera.x+(perch.x-.5)*365*1.125/1.51
   const startY=camera.y+(.5-perch.y)*365*2/1.51
   const wing=reach+(1-reach)*.12
   const lift=48*sin(pi*drift)
   const cx=startX*(1-drift)+(-89+56*t*ease(-.38,0,t))*drift
   const cy=startY*(1-drift)+(-408+102*t*ease(-.45,0,t))*drift+lift
   return [cx+dx*wing,cy+dy-6*beat(t-.08),365+.34*dy-a*.07,u,v]
  }
  if(flight){
   const {x,y,z,scale,bank,side}=flight
   const span=(dx*cos(bank)-dy*sin(bank)+ (side?arm*.23*sin(14*t-.6):0))*scale
   const h=(dy*cos(bank)+dx*sin(bank)-6*beat(t-.08))*scale
   return [x+(side?0:span),y+h,z+(side?span:0),u,v]
  }
  const settle=returning?ease(79.57,81.74,clock):0
  if(settle){
   const fold=ease(81.67,82.24,clock),flare=ease(80.8,81.64,clock)*(1-fold)
   const arm=clamp((a-15)/119),bend=fold*arm
   const lift=.057*flare*Math.pow(arm,.78)
   const dip=.007*Math.exp(-((clock-81.9)**2)/.013)
   const breath=.0016*sin(5*clock)*fold
   const cx=x/z*(1-settle)-.027*settle
   const cy=y/z*(1-settle)+settle*(.397+.014*flare-dip+breath-.036*(1-fold))
   // Raise primaries to brake, then rotate the tips down along the tail.
   const openX=(dx*cos(bank*(1-settle))-dy*sin(bank*(1-settle)))/z
   const openY=(dy*cos(bank*(1-settle))+dx*sin(bank*(1-settle)))/z
   const foldedX=.022*Math.tanh((890*u-437+102*ease(.62,1,v))/59)*(1-.49*arm-.42*ease(.72,1,v))
   const foldedY=(.452-v)*.126-.049*bend
   return [cx+openX*(1-fold)+foldedX*fold,cy+openY*(1-fold)+foldedY*fold+lift,1,u,v]
  }
  return [x+dx*cos(bank)-dy*sin(bank),y+dy*cos(bank)+dx*sin(bank)-6*beat(t-.08),z+(returning?.09:.34)*dy-a*.07,u,v]
 }
 for(let [v,w] of [[0,.62],[.62,.83],[.83,1]]){
  let mesh=[]
  for(let i=0;i<=64;i++)mesh.push(...point(i/64,v),...point(i/64,w))
  if(flight)draw('bird',mesh,[.11,.16,.2,flight.opacity],false,flight.side?9:8)
  else draw('bird',mesh,[.91,.96,1,launch?ease(-1.38,-1.13,t):1],false,returning?6:0)
 }
}
function windowOwl(time,side){
 const u=side?time-4.03:time-3.62
 if(Math.abs(u)>.72)return
 const active=s=>side?.99*sin(14*s+.72)*ease(.34,.06,s):.65*sin(s*11.4)*ease(.72,.16,Math.abs(s))
 if(!side){
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D,assets.chamber)
  gl.activeTexture(gl.TEXTURE0)
  gl.uniform1i(loc('glazing'),1)
 }
 owl(u,null,{active,side,x:side?2:-2.52*u,y:(side?2.55-.094*cos(14*u+.1)+.16*u:2.87)+.18*u+.041*cos(7*u),
  z:side?13-2.62*u:10.79,scale:side?.0048:.0035,bank:side?-.13+.33*sin(4*u):-.16+.15*u,opacity:side?.72:.92})
}
function loch(t){
 const approach=t<0?ease(-1.65,0,t):1
 let rise=ease(.6,7.9,t)
 look(-55+120*rise+19*sin(t*.9)*approach,-390+352*rise,77*t*approach,0,0,1.51)
 // Leave headroom above the trees and reflect only the water strip below the owl matte.
 draw('sky',[-471,615,1220,0,-.224,471,615,1220,1,-.224,-471,-1275,1220,0,2,471,-1275,1220,1,2],[.86,.96,1,1],false,1)
 amber(279,290,1210,350,.14)
 for(let [x,y] of [[144,-33],[-22,-76],[-118,-148],[201,-45]]){
  amber(x,y,1218,113,.13*flicker(t+x))
  amber(x,y,1218,40,.24*flicker(t+y))
 }
 for(let i=0;i<7;i++)face('mist',-460+i*149+29*t,-285+52*sin(i*4+t*.3),1100,600,139,[.62,.78,.82,.29])
 for(let i=0;i<4;i++)face('mist',-230+170*i-36*t,-85+i*76,1050,1030,300,[.58,.72,.81,.53*ease(5,2,t)])
 if(t<6.5&&t>-1.38)owl(t)
 face('pine',-235,-187,917,334,927,[.61,.79,.83,1])
 face('pine',312,-292,876,-319,905,[.51,.69,.73,1])
 for(let i=0;i<7;i++){
  let z=795-i*91
  if(z-camera.z<6)continue
  let sign=i%2?1:-1
  face('pine',sign*(203+33*sin(i))+13,-353+116*cos(i),z,sign*(275+i*20),840+i*58,[.61,.82,.85,1])
  face('mist',sign*(212-39*t),-450+i*11,z-4,968,301,[.47,.66,.72,.21])
 }
}
function hall(t){
 let z=t*1.95
 const x=.08+.17*sin(t*.83-.84)
 look(x,1.53+.014*sin(t*2.3),z,-x*.115,.012*sin(t*.9),1.24)
 flat('wood',0,0,10,5,24,[.48,.54,.58,1])
 flat('wood',0,4,10,5,24,[.63,.53,.42,1])
 for(let i=0;i<5;i++)flat('parquet',0,.006,2+i*4,4,4)
 for(let i=0;i<10;i++)flat('rug',0,.012,1.2+i*2.4,1.6,2.4,[1,.96,.89,1])
 face('gallery',0,2,20,5,4,[.66,.59,.5,1])
 face('landscape',0,2.36,19.98,1.664,2.06)
 for(let i=6;i>=0;i--){
  let p=i*3-.5
  if(p+3<z)continue
  flat('coffer',0,3.98,p+1.5,4,3,[.7,.66,.59,1])
  side('door',-2,2,p+1.5,3,4)
  side('window',2,2,p+1.5,3,4,[.72,.87,1,1])
  if(i===4)windowOwl(t,true)
  for(let s of [-1,1]){
   if(s>0){
    side('wood',s*1.91,.91,p+1.5,3,.09)
    flat('wood',s*1.955,.955,p+1.5,.09,3)
   }
   side('wood',s*1.88,3.86,p+1.5,3,.21)
  }
  face('shaft',0,2,p+1.3,4,4,[.69,.87,1,.16*ease(13,3,p-z)],true)
  face('glow',0,1.9,p+1.25,6,5,[.43,.65,.76,.055],true)
  flat('shade',0,.019,p+1.5,4,3,[.07,.032,.022,.46])
  flat('glow',.92,.025,p+1.4,3.8,2.8,[.68,.85,1,.26],true)
  for(let j=0;j<4;j++)flat('white',.38,.03,p+.64+j*.48,3.22,.39,[1,.79,.58,.048],true)
  flat('glow',0,3.99,p+1,4,3,[1,.58,.26,.17],true)
  if(i%2===0){
   face('white',0,3.94,p+1.1,.042,.23,[.23,.16,.08,1])
   face('chandelier',0,3.47,p+1.1,1.32,1.08)
   amber(0,3.28,p+1,2.4,.21*flicker(clock))
   amber(0,3.24,p+1,1.25,.21*flicker(clock))
  }
  if(i%2===0){
   flat('glow',1.31,.04,p+.74,1.83,1.45,[0,0,0,.95])
   side('wall',1.295,.42,p+.8,.52,.84,[.38,.31,.24,1])
    face('plinth',1.54,.42,p+.54,.49,.84)
    face('flowers',1.54,1.37,p+.52,.74,1.18)
  }
  face('glow',1.98,2,p+.5,3.3,4,[.63,.83,1,.16],true)
  if(i%2 || i===0){
   face('wood',0,3.9,p,4,.23)
   for(let s of [-1,1]){
    flat('glow',1.59*s,.04,p,2.32,1.5,[0,0,0,.97])
    side('drape',s*1.78,2,p+.18,.48,4,[.36,.33,.3,1])
      face('velvet',1.38*s+.012*sin(1.6*t+i),2,p,1.37*s,4)
    amber(1.13*s,2.48,p-.02,1.8,.09)
   }
  }
  face('arch',0,2,p-.04,4,4,[.86,.78,.67,1])
  face('candle',-1.84,1.86,p-.09,.161,.58)
  face('flame',-1.84,2.2,p-.1,.044,.15*flicker(t+i))
  amber(-1.84,2.2,p-.11,1.65,.43*flicker(t+i))
 }
 dust(t,1)
}
function dust(t,scale){
 for(let i=0;i<70;i++){
  let x=sin(i*318)*1.9+.12*sin(t+i),y=1.8+sin(i*71+t*.17)*1.7
  let z=(i*7.715%(scale===1?19:8))*scale
  if(z>camera.z+.22)face('glow',x,y,z,.013,.013,[1,.84,.55,.38],true)
 }
}
function room(t){
 let move=ease(-1,5.35,t)
 let x=-1.18+1.42*move,z=-1.31+1.65*move
 let pitch=-.14-.51*move
 look(x,1.42+.12*move,z,Math.atan2(-x+.058*ease(3,5.7,t),1.36-z),pitch-.021*move,1.61-.53*move)
 face('wood',0,2,5,16,8,[.48,.35,.27,1])
 face('portraits',.4,2.21,4.95,5,2.52,[.78,.74,.69,1])
 face('wood',0,.45,4.91,12,1.08)
 face('white',0,.985,4.9,12,.028,[.67,.4,.19,1])
 face('window',-3.5,2,4.9,2.8,4,[.48,.56,.62,1])
 for(let s of [-1,1])face('drape',-3.5+s*1.08,2,4.7,-s,4)
 amber(1,.58,4.4,4,.12*flicker(t))
 flat('desk',0,.79,1.5,4,2.8)
 flat('blotter',0,.796,1.32,1.19,1.31)
 face('coffer',0,.36,.1,4,.86,[.53,.43,.35,1])
 face('books',.22,1.19,2.76,1.41,.78,[.79,.74,.74,1])
 face('books',.51,1.05,2.38,1.04,.51)
 flat('glow',-.48,.8,1.7,1.67,1.47,[1,.51,.18,.32*flicker(t)],true)
 flat('glow',.09,.81,1.48,1.45,1.3,[0,0,0,.95])
 flat('glow',.03,.811,1.37,1.55,1.18,[0,0,0,.93])
 flat('register',0,.83,1.4,.89,.686,[1,.94,.83,1],false,6)
 const feather=[]
 for(const v of [0,1])for(const u of [0,1]){
  const x=.355+(u-.5)*.19+.096*(1-v),z=1.116+.53*(1-v)
  feather.push(x,.84+.12*(1-v),z,u,v)
 }
 draw('quill',feather,[1,.91,.75,1],false,6)
 flat('glow',-.31,.832,1.45,1.3,1.6,[1,.59,.22,.15*flicker(t)],true)
 // Solid reeded coin rims and separate faces keep the piles grounded.
 for(const [i,x,z,n,d] of [[1,-.25,1.91,4,1],[6,.21,1.89,6,1],[8,.55,1.46,5,1],[4,-.54,1.22,3,-1],[11,.08,.906,12,1]]){
  const px=x+d*.166
  flat('glow',x,.804,z,.38,.19,[0,0,0,.97])
  flat('glow',px,.805,z,.25,.18,[0,0,0,.97])
  const angle=x*.52-.11
  const dx=.093*cos(angle),dz=.093*sin(angle)
  draw('mini'+i,[x-dx,1.04,z-dz+.032,0,0,x+dx,1.04,z+dz+.032,1,0,x-dx,.791,z-dz,0,1,x+dx,.791,z+dz,1,1],[1.32,1.17,.93,1],false,6)
  for(let k=0;k<n;k++){
   const cx=px+.002*sin(4*k+i),h=.798+k*.014,r=.057
   const rim=[]
   for(let j=0;j<=20;j++){
    const a=pi*j/20,u=cx-r*cos(a),v=z-r*sin(a)
    rim.push(u,h+.014,v,j/20,0,u,h,v,j/20,1)
   }
   draw('coinEdge',rim,[1,.93,.86,1],false,6)
   if(k===n-1)flat('token',cx,h+.014,z,2*r,2*r,[1.38,1.15,.89,1],false,6)
  }
 }
 for(let [cx,cz,h] of [[.58,2.15,.83],[-.57,1.86,.98],[-.61,.42,.85]]){
  let w=h*.277,y=.8+h*.96
  flat('glow',cx,.835,cz,w*2,w*2,[0,0,0,1])
  flat('glow',cx,.84,cz,w*1.7,w,[.04,.02,.01,.94])
  face('candle',cx,.8+h*.48,cz,w,h*1.04)
  let f=flicker(t+cz)*(1-.39*Math.exp(-11*Math.abs(t-4.13)))
  face('flame',cx+.005*sin(12*t),y+.105*h,cz-.01,.073*h,.238*h*f)
  amber(cx,y+.09*h,cz-.02,1.26*h,.36*f)
  amber(cx,y+.09*h,cz-.02,.43*h,.66*f)
 }
 dust(t,.55)
}
function taper(x,z,base,h){
 const f=flicker(clock+z)
 face('candle',x,base+h*.48,z,.277*h,h*1.04)
 face('flame',x+.004*sin(clock*13),base+h*1.065,z-.01,.072*h,.23*h*f)
 amber(x,base+h*1.06,z-.02,h*1.2,.33*f)
 amber(x,base+h*1.06,z-.025,h*.42,.58*f)
}
// The wall itself is the playing plane. Local height points towards -Z.
function portraitDice(s){
 const dice=[]
 for(let k of [-1,1]){
  const a=s-4.17-.16*k
  if(a<0)continue
  const u=1-(1-clamp(a/1.82))**2
  const r=.107,x=k*(.172+.31*(1-u)),y=2.81+1.65*(1-u)+.115*k
  const b=(1-u)*10*k,c=k*(.28+4*(1-u)),d=(1-u)*5
  function turn(X,Y,Z){
   const m=Y*cos(b)-Z*sin(b),n=Y*sin(b)+Z*cos(b)
   const p=X*cos(d)+n*sin(d)
   return [p*cos(c)-m*sin(c),p*sin(c)+m*cos(c),n*cos(d)-X*sin(d)]
  }
  const axes=[turn(1,0,0),turn(0,1,0),turn(0,0,1)]
  const hop=a<.58?.95*(1-(a/.58)**2):a<1.06?.19*(1-((a-.82)/.24)**2):a<1.38?.055*(1-((a-1.22)/.16)**2):0
  const z=9.834-hop-r*axes.reduce((sum,v)=>sum+Math.abs(v[2]),0)
  face('glow',x+.05,y+.025,9.832,.67+hop,.69+hop,[0,0,0,.98/(1+6*hop)])
  face('contact',x,y,9.831,.39,.39,[1,1,1,.87*ease(.2,0,hop)])
  dice.push({axes,x,y,z,k,r})
 }
 for(const {axes,x,y,z,k,r} of dice)for(let i=0;i<3;i++)for(let sign of [-1,1]){
  const n=axes[i].map(v=>v*sign)
  if(n[0]*(camera.x-x)+n[1]*(camera.y-y)+n[2]*(camera.z-z)<r)continue
  const verts=[]
  for(let v of [0,1])for(let u of [0,1]){
   for(let j=0;j<3;j++)verts.push([x,y,z][j]+r*(n[j]+(2*u-1)*axes[(i+1)%3][j]+(2*v-1)*axes[(i+2)%3][j]))
   verts.push(u,v)
  }
  const light=.72-.22*n[0]-.14*n[1]-.36*n[2]
  const number=(k<0?[1,3,5]:[4,1,2])[i]
  draw('die'+(sign>0?number:7-number),verts,[light,light,light,1],false,6)
 }
}
// Reverse from the mantel. Separate geometry for the long run, curved return and centre table.
// Reverse angle on the same fireplace. A loose fixing gives way at 32.72.
function lostPortrait(s){
 const a=s-5.22,fall=clamp(a/.66),hit=a-.66
 const down=ease(-.15,.82,a),push=ease(-.54,1.48,a)
 const roll=.12*ease(-.58,-.14,a)+.17*fall
 const tilt=ease(-.04,.72,a)*pi/2
 const z=9.84-1.02*fall-.12*ease(0,.5,hit)
 const y=.034+1.866*(1-fall*fall)+.235*sin(tilt)*cos(tilt)+.045*Math.abs(sin(21*hit))*Math.exp(-8*Math.max(0,hit))*(hit>0)
 const eyeY=2.03-1.15*down,eyeZ=7.93+.62*push
 const pitch=Math.atan2(y-eyeY,z-eyeZ)+.11*(1-down)
 look(-.429,eyeY,eyeZ,.15*ease(4.96,4.25,s),pitch,1.65)
 diningRoom(5,true)
 flat('glow',-.429,.028,z,.75,.86,[0,0,0,.92*down])
 const mesh=[]
 for(let v of [0,1])for(let u of [0,1]){
  const x=(u-.5)*.366,h=(.5-v)*.458
  const l=h*cos(roll)-x*sin(roll)
  mesh.push(-.429+x*cos(roll)+h*sin(roll),y+l*cos(tilt),z+l*sin(tilt),u,v)
 }
 draw('cameo1',mesh,[1.51,1.26,1,1],false,6)
 if(hit>=0){
  draw('fracture',mesh,[1,1,1,1],false,6)
  amber(-.43,.052,z,.6,.34*Math.exp(-14*hit))
 }
}
// Rotate each painted still-life around its foot, facing the lens horizontally.
function vessel(name,x,y,z,w,h,tint,fx=0){
 const theta=Math.atan2(x-camera.x,z-camera.z)
 const dx=w*.5*cos(theta),dz=w*.5*sin(theta)
 draw(name,[x-dx,y+h,z+dz,0,0,x+dx,y+h,z-dz,1,0,x-dx,y,z+dz,0,1,x+dx,y,z-dz,1,1],tint,false,fx)
}
function breakfast(s){
 if(s>=4.70)return lostPortrait(s-.45*ease(5.20,4.70,s))
 const u=ease(-1.25,8.6,s)
 const pull=ease(.1,5.45,s)
 look(-1.49+1.55*pull,1.82+.87*pull,7.15+2.29*pull,pi+.89-.65*pull-.23*ease(4.06,4.82,s),-.329+.091*pull,1.49-.44*pull)
 const vacant=stationsIndex=>stationsIndex===13
 flat('wood',0,0,5,18,18)
 for(let j=-1;j<4;j++)for(let i=-3;i<=3;i++)flat('rug',i*2,.01,1+j*2.5,2,2.5)
 flat('coffer',0,5,5,16,16)
 for(let j=-2;j<=2;j++)face('wall',j*3.3,2.5,-2,-3.31,5)
 for(let j=0;j<3;j++){
  face('dawn',.85+j*1.24,2.6,-1.91,-1.26,3.94,[1.25,1.4,1.5,1])
  face('wood',.23+j*1.24,2.6,-1.86,.075,4)
 }
 for(let k of [-1,1])face('velvet',2.1+k*1.87,2.4,-1.8,k*1.12,4.8)
 face('door',-2.69,2,-1.89,2.34,4)
 face('arch',-2.69,2,-1.78,2.57,4)
 face('plinth',-.74,.56,-1.43,.7,1.12)
 face('flowers',-.74,1.76,-1.32,.87,1.35)
 for(let j=0;j<4;j++){
  side('wall',-4.64,2.5,j*3.02-.49,3.03,5)
  side(j%2?'gallery':'lady',-4.61,2.55,j*3.02-.49,2.14,2.75)
  taper(-4.36,j*3.02+.85,2,.64)
 }
 face('shaft',1,2.44,-.64,-7,5,[.72,.86,1,.42],true)
 face('glow',1.72,2.49,-.76,6,5,[.55,.82,1,.22],true)
 face('chandelier',.46,4.16,3.32,1.96,1.62)
 amber(.46,3.94,3.32,3,.31*flicker(s))
 const radius=2.36,run=5.52,bend=radius*pi/2,length=run+bend+4.48
 function point(p,d=0){
  const a=clamp((p-run)/bend)*pi/2
  return [-.35-(radius+d)*cos(a)+Math.max(0,p-run-bend),2.95+Math.max(0,run-p)-(radius+d)*sin(a)]
 }
 const stations=Array.from({length:17},(_,i)=>(i+.5)*length/17).reverse()
 function upright(name,p,d,y,w,h,tint){
  const [x,z]=point(p-w/2,d),[l,r]=point(p+w/2,d)
  draw(name,[x,y+h/2,z,0,0,l,y+h/2,r,1,0,x,y-h/2,z,0,1,l,y-h/2,r,1,1],tint)
 }
 for(let [index,p] of stations.entries()){

  const [x,z]=point(p,.7)
  flat('glow',x,.025,z,2.6,2.4,[0,0,0,.62])
  const light=.84+.13*sin(index*7.71)
  upright('chair',p+.032*sin(index*4),.85+.067*sin(p*6),.76,.73,1.52,[light,light*.97,1.02,1])
 }
 for(let i=0;i<11;i++){
  const [x,z]=point(.15+i*(length-.3)/10,-.49)
  face('turned',x,.46,z,.185,.91)
 }
 function band(d1,y1,d2,y2,tint){
  let mesh=[]
  for(let i=0;i<=120;i++){
   const p=i*length/120,[x,z]=point(p,d1),[a,b]=point(p,d2)
   mesh.push(x,y1,z,i/120,0,a,y2,b,i/120,1)
  }
  draw('wood',mesh,tint,false,3)
 }
 band(-.71,.92,-.71,.785,[1.7,1.34,1.1,1])
 band(.71,.93,-.71,.93,[1.88,1.91,1.97,1])
 band(-.71,.935,-.71,.909,[3.4,2.6,1.7,1])
 for(let [i,p] of stations.entries()){
  const [x,z]=point(p,.36),[cx,cz]=point(p+.27+.035*sin(i*8),.26+.049*cos(i*5))
  flat('plate',x,.945,z,.455,.455)
  if(vacant(i)){
   flat('plate',x,.954,z,.58,.58,[1.23,1.42,1.61,1])
   vessel('cup',cx,.944,cz,.226,.361,[.99,1.54,1.98,1])
   for(let j=0;j<9;j++){
    const a=(s*.48+j/9)%1
    face('mist',cx+.093*sin(6*a+s)*a,1.305+.54*a,cz+.025,.075+.19*a,.19+.12*a,[.76,.9,1,.145*sin(pi*a)],true)
   }
   continue
  }
  vessel('cup',cx,.946,cz,.155,.249)
  const [gx,gz]=point(p,-.015)
  if(i%3===1)taper(gx,gz,.94,.45)
  upright('garland',p,-.09,1.026,1.13,.22)
  // The pale plate picks up the die as we leave the gallery.
  if(i===12)continue
  const [fx,fz]=point(p+.111*sin(i)+(i===14?.18:0),-.32+.055*cos(i*7))
  const type=i===14?1:[0,2,3,1,2,0,3,2,1][i%9],h=[.45,.36,.42,.47][type]
  flat('glow',fx,.951,fz,.61,.49,[0,0,0,.89])
  vessel('food'+type,fx,.942-[.09,.12,.18,.08][type]*h,fz,h*.76,h,[.78,.82,.91,1],6)
 }
 const tx=.53,tz=3.43
 flat('glow',tx,.03,tz,3.4,3,[0,0,0,.96])
 for(let k of [-1,1])for(let d of [-1,1])face('turned',tx+.49*k,.34,tz+.43*d,.16,.68)
 for(let y of [.62,.65,.69])flat('round',tx,y,tz,2.12,2.12,y<.69?[.5,.4,.3,1]:[1.6,1.45,1.25,1])
 for(let j=0;j<3;j++)face('garland',tx,.77+.11*j,tz+.12,.99-.16*j,.31)
 for(let k of [-1,1])taper(tx+k*.69,tz,.69,.39)
 dust(s,1)
}
// The end of the long table runs to camera left when facing the mantel.
function diningRoom(time,returning=false){
 const approach=ease(-.4,3.46,time),wide=1-approach
 const s=Math.max(0,time-1.5)
 const tilt=ease(1.67,4.95,s),drift=ease(0,7.8,s)
 if(!returning)look(-.28+.316*drift-2.19*wide,2.56-1.12*tilt-.73*wide,7.18+1.98*tilt-3.44*wide,.1-.17*drift+.134*wide,.083+1.145*tilt-.117*wide,1.49+.15*tilt-.24*wide)
 flat('wood',0,0,5,18,18)
 for(let j=-1;j<4;j++)for(let i=-3;i<=3;i++)flat('rug',i*2,.01,1+j*2.5,2,2.5)
 flat('coffer',0,5,5,16,16)
 for(let i=-2;i<=2;i++)face('wall',i*3.3,2.5,10,3.31,5)
 face('plinth',0,2.25,9.95,2.44,4.5,[.77,.75,.71,1])
 face('hearth',0,.78,9.79,2.22,1.56)
 for(let j=0;j<13;j++){
  let h=.12+.31*(.5+.5*sin(j*4.6+s*(5+j*.2)))
  face('noise',.049*(j-6),.21+h/2,9.73,.19,h,[j,1,1,1],false,5)
 }
 amber(0,.46,9.69,2.6,.56*flicker(s))
 let n=0
 for(let r=0;r<5;r++){
  let count=r===4?2:5
  for(let i=0;i<count;i++){
   const cx=(i-(count-1)/2)*.429,cy=1.9+.539*r
   const key='cameo'+(n++%19)
   face('glow',cx,cy-.03,9.91,.68,.78,[0,0,0,.87])
   if(returning&&n===2)continue
   const cue=[6,13,11,7,12].indexOf(n-1)
   const phase=time-3.56-cue*.36
   const lit=returning||cue<0?0:ease(0,.27,phase)*ease(1.57,.79,phase)
   face(key,cx,cy,9.84,.366,.458,[1.18+.89*lit,1.1+.56*lit,1.04+.15*lit,1],false,6)
   if(lit)amber(cx,cy+.07,9.82,.81,.54*lit)
  }
 }
 for(let k of [-1,1]){
  face('door',k*3.07,2,9.88,2.52,4)
  face('arch',k*3.07,1.9,9.76,2.5,3.8)
  taper(k*1.48,9.67,2.27,.65)
  amber(k*1.48,2.88,9.58,2.7,.28)
  face('plinth',k*1.52,.47,9.49,.6,.94)
  face('flowers',k*1.52,1.37,9.42,.6,.92)
 }
 face('dawn',5.59,2.49,9.8,3.61,4.14,[1.23,1.46,1.52,1])
 for(let k of [-1,1])face('velvet',5.59+k*1.63,2.38,9.62,1.25*k,4.7)
 face('shaft',3.5,2.54,9.28,6,5,[.72,.86,1,.52],true)
 face('glow',5.19,2.4,9.21,6,5,[.61,.82,1,.27],true)
 if(time<4.8){
  for(let i=0;i<6;i++){
   const z=8.35-i*.82
   face('chair',-3.48,.84,z,.79,1.68)
   if(!i)face('chair',-2.66,.84,z+.39,.83,1.68)
  }
  flat('wood',-2.69,1,5.89,1.56,5.46,[1.95,1.45,1.18,1])
  side('wood',-1.91,.92,5.89,5.46,.16)
  for(let i=0;i<6;i++){
   const z=8.11-i*.82
   flat('plate',-3.1,1.01,z,.42,.42)
   face('garland',-2.83,1.13,z,.66,.26)
   const h=[.43,.34,.39,.48][i%4]
   const x=[-2.46,-2.19,-2.45,-2.21,-2.69,-2.42][i]
   flat('plate',-2.82,1.014,z-.29,.37,.32)
   face('garland',-2.69,1.09,z-.34,.56,.21)
   if(i===1||i===4)taper(-2.75,z+.23,1,.68)
   flat('glow',x,1.02,z,.61,.53,[0,0,0,.93])
   face('food'+i%4,x,1+.414*h,z,h*.91,h,[1,1,1,1],false,6)
  }
 }
 portraitDice(s)
}
const chamberPigment={ledger:.85,balance:.81,pan:.9,arm:.9,token:1,quill:.64,compass:.85,chamber:.62,splat:.93,oak:.82,portal:.77,wood:.63,coffer:.46,door:.75,cup:.7}
// A second, more distant fork throws the shadow towards the table.
function stormLight(s){
 return reducedFlash.matches?0:ease(6.04,6.21,s)*ease(7.22,6.26,s)
}
function roundTable(s){
 const reverse=s>=4.5, drift=ease(-1,5,s*4/4.5),rise=ease(4.1,9.2,s)
 const x=reverse?-.55+1.36*rise:-.12+.21*drift
 const z=reverse?11.2-.91*rise:-1.8+5.25*drift
 const y=reverse?2.85+.54*rise:1.54+.51*drift
 look(x,y,z,reverse?pi-Math.atan2(-x,z-7):0,reverse?-.29-.22*rise:-.065+.067*drift,reverse?.96-.08*rise:1.12+.14*drift)
 flat('wood',0,0,5,16,20)
 flat('coffer',0,7.98,7,14,14,[.48,.44,.4,1])
 flat('mark',0,.01,7,6.88,6.88,[1,.72,.46,.42],true)
 // Curved panelling, with the moonlit painted recess at the head of the room.
 for(let i=0;i<20;i++){
  const a=i*pi/10,b=a+pi/10
  const l=5.1*sin(a),r=5.1*sin(b),u=7+5.1*cos(a),v=7+5.1*cos(b)
  if(Math.min(u,v)<2.4)continue
  draw('oak',[l,4.6,u,0,0,r,4.6,v,1,0,l,0,u,0,1,r,0,v,1,1],[1.5,1.25,1,1])
  draw('coffer',[l*.51,7.97,7+(u-7)*.51,0,0,r*.51,7.97,7+(v-7)*.51,1,0,l,4.6,u,0,1,r,4.6,v,1,1])
 }
 if(!reverse){
 face('chamber',0,3.25,10.8,6.75,6.5,[1.27,1.32,1.36,1],false,4)
 windowOwl(s,false)
 face('glow',0,3.45,10.7,6,6,[.46,.72,1,reducedFlash.matches?0:.56*Math.exp(-7*Math.abs(s-4.46))],true)
 face('glow',0,3.54,10.66,4.4,5,[.58,.84,1,.22],true)
 amber(0,5.1,10.64,3,.24*flicker(s))
 for(let k of [-1,1]){
  face('velvet',k*3,3.1,10.54,k*1.72,6.2)
  taper(k*2.61,10.21,1.44,.85)
 }
 }
 // Keep the floor clear between the pointed arch and the standing circle.
 function passage(){
  const light=stormLight(s)
  if(reverse)face('door',0,2.35,-3.5,5,4.7,[.23+2*light,.29+2.7*light,.38+3.3*light,1])
  flat('wood',0,.024,.12,3.4,7.4,[1.55,1.25,1,1])
  flat('mark',0,.03,3.06,1.53,1.53,[1,.79,.56,.94],true)
  flat('white',0,.034,4.11,.035,.69,[1,.75,.42,.92],true)
  for(let k of [-1,1]){
   side('oak',k*1.68,2.35,.06,6.4,4.7)
   for(let p of [-1.8,-.35,1.12,2.48]){
    face('glow',k*1.49,.55,p,.79,2.37,[1,.39,.09,.57],true)
    amber(k*1.5,.13,p,.54,.64)
   }
   if(reverse)face('oak',k*2.64,2.38,2.42,1.95,4.76)
  }
  // Solid silhouette inside the arch. Only reflected light changes.
  if(reverse){
   flat('contact',0,.043,1.38,1.12,.45,[0,0,0,.96])
   draw('stranger',[-.44,.044,1.38,0,1,.44,.044,1.38,1,1,-1.38,.044,5.6,0,0,.04,.044,5.6,1,0],[0,0,0,.92*light],false,6)
   face('stranger',.025,1.04,1.36,1.12,2.04,[1.75,2.34,3,.96*light],false,6)
   face('stranger',0,1.025,1.38,1.1,2.02,[.17+.4*light,.21+.52*light,.26+.61*light,1],false,6)
  }
  face('portal',0,2.38,2.55,3.6,4.76,[1.65,1.33,1.1,1])
  if(reverse){
   face('coffer',0,5.72,2.5,7.35,1.95)
   for(let k of [-1,1]){
    amber(k*2.23,.51,2.57,2.45,.42*flicker(s))
    taper(k*2.12,2.71,2.18,.68)
    amber(k*3.45,1.12,3.69,2.65,.29)
   }
  }
 }
 if(reverse)passage()
 flat('glow',0,.025,7,7.6,7.6,[0,0,0,1])
 const seats=Array.from({length:16},(_,i)=>(i+.5)*pi/8)
 function chair(a){
  const l=2.5*sin(a-.144),r=2.5*sin(a+.144),u=7+2.5*cos(a-.144),v=7+2.5*cos(a+.144)
  flat('glow',(l+r)/2,.04,(u+v)/2,1.39,1.37,[0,0,0,.78])
  draw('splat',[l,1.39,u,0,0,r,1.39,v,1,0,l,0,u,0,1,r,0,v,1,1],[1.18,1.06,.93,1])
 }
 for(let a of seats){
  const cushion=[]
  for(let radius of [2.5,1.96])for(let angle of [a-.14,a+.14])
   cushion.push(radius*sin(angle),.57,7+radius*cos(angle),angle<a?0:1,radius>2?.08:.44)
  draw('chair',cushion,[.86,.78,.71,1])
  if((cos(a)>0)!==reverse)chair(a)
 }
 for(let a of seats)face('turned',1.74*sin(a),.44,7+1.74*cos(a),.22,.88)
 const rim=[]
 for(let i=0;i<=64;i++){
  const a=i*pi/64,x=2.19*cos(a),z=7+(reverse?1:-1)*2.19*sin(a)
  rim.push(x,.95,z,i/64,0,x,.74,z,i/64,1)
 }
 draw('wood',rim,[1.8,1.5,1.22,1])
 flat('compass',0,.96,7,4.42,4.42,[1.18,1.14,1.1,1])
 flat('glow',0,.965,7.92,3.8,2.9,[1,.64,.25,.17*flicker(s)],true)
 for(let h of [1,1.045,1.09,1.135])flat('round',0,h,7,1.03,1.03,h<1.13?[.5,.4,.3,1]:[1.75,1.5,1.25,1])
 for(let a of seats){
  face('cup',1.93*sin(a),1.085,7+1.93*cos(a),.14,.25,[1.49,1.43,1.3,1])
  if((cos(a)<0)!==reverse)chair(a)
 }
 if(!reverse)passage()
 dust(s,1)
}
function study(s){
 const v=ease(-.5,7.3,s),close=ease(2.25,-.3,s),follow=ease(1.3,2.5,s)-ease(3.2,4.9,s)
 look(-.52+.69*v,1.72+.08*v,-.65+.21*v+.86*close,.202-.284*v+.095*close-.074*follow,.024+.23*close,1.54+.18*close)
 face('coffer',0,2,5,10,6,[.56,.44,.32,1])
 face('dawn',-.87,2.27,4.88,2.54,3.12,[.85,1.12,1.35,1])
 for(let k of [-1,1])face('velvet',-.87+k*1.17,2.32,4.8,k,3.7)
 face('portraits',1.8,2.33,4.69,2.81,1.54)
 face('shaft',-.73,2.18,3.65,4.8,4.3,[.65,.84,1,.35],true)
 flat('desk',0,.78,1.63,4.3,3.05)
 face('wood',0,.42,.105,4.3,.72)
 flat('blotter',0,.79,1.56,2.2,1.79)
 face('books',.7,1.09,2.61,1.22,.63)
 taper(-.84,2.48,.8,1.04)
 taper(.88,2.33,.8,.78)
 flat('glow',-.44,.8,1.67,2.3,2.18,[1,.54,.18,.33*flicker(s)],true)
 {
  const z=1.89,pivot=2.07
  flat('glow',0,.815,z,1.18,.59,[0,0,0,.92])
  face('balance',0,1.55,z,.61,1.57,[1.19,1.09,.98,1])
  amber(-.035,pivot,z-.01,.71,.18*flicker(s)+.42*close)
  const impact=t=>t<0?0:1-Math.exp(-2.3*t)*cos(6*t)
  const angle=.012*cos(2*s)-.14*impact(s-2.00)+.14*impact(s-4.55)+.29*impact(s-4.86)
  const dx=.558*cos(angle),dy=.558*sin(angle)
  draw('arm',[-dx,pivot+dy+.065,z-.02,0,0,dx,pivot-dy+.065,z-.02,1,0,-dx,pivot+dy-.065,z-.02,0,1,dx,pivot-dy-.065,z-.02,1,1])
  face('token',0,pivot,z-.03,.15,.15)
  for(let k of [-1,1]){
   const landing=k<0?2.00:4.55
   const x=k*dx,y=pivot-k*dy
   const swing=t=>t<0?0:.049*sin(10*t)*Math.exp(-2.1*t)
   const sway=k*(swing(s-landing)+(k>0?swing(s-4.86):0))
   draw('pan',[x-.23,y,z-.04,0,0,x+.23,y,z-.04,1,0,x-.23+sway,y-.65,z-.04,0,1,x+.23+sway,y-.65,z-.04,1,1])
   amber(x+sway,y-.558,z-.055,.51,.18*flicker(s+k))
   if(k>0&&s>4.28){
    const f=clamp((s-4.28)/.58)
    face('token',x+.065+sway,y-.449+1.56*(1-f*f),z-.07,.23,.078+.137*(1-f)*Math.abs(cos(8*f)))
    amber(x,y-.45,z-.08,.76,.62*Math.exp(-4*Math.abs(s-4.86)))
   }
   if(s>landing-.58){
    const fall=clamp((s-landing+.58)/.58)
    face('token',x+sway,y-.498+1.56*(1-fall*fall),z-.06,.19,.053+.137*(1-fall)*Math.abs(cos(8*fall)))
    amber(x,y-.49,z-.08,.64,.36*Math.exp(-4*Math.abs(s-landing)))
   }
  }

  taper(.96,.82,.8,.91)
 }
 dust(s,.58)
 look(0,0,0,0,0,1)
 face('white',0,0,1,2,2,[.008,.012,.02,.21],false,6)
}
// One half-turn. Hide the reverse angle inside a short fade.
function armoury(s){
 const turn=ease(3.95,5.05,s),walk=ease(-.45,3.91,s)
 const blade=turn<.5
 const yaw=.74*((blade?0:1)-turn)
 if(blade){
  look(-.086+.086*walk,.18+1.27*walk,1.12+4.36*walk,yaw,0,1.56)
  face('library',0,0,8,6,10.66,[1,1,1,1],false,6)
  for(let k of [-1,1])for(let j=0;j<5;j++)amber(k*1.66,3.36-j*1.04,7.98,1,.17*flicker(s+j))
  // Mount the blade on velvet in the recessed shelf.
  for(const x of [-.404,.278])face('hook',x,1.428,7.92,.092,.184,[.73,.67,.56,1],false,6)
  for(const shadow of [-1,0,1,null]){
   const mesh=[]
   for(let v of [0,1])for(let u of [0,1]){
    let dx=(u-.5)*.86,dy=(.5-v)*1.15
    mesh.push(dx*.553-dy*.833,1.48+dy*.553+dx*.833-(shadow===null?0:.027+shadow*.009),shadow!==null?7.96:7.87,u,v)
   }
   draw('dagger',mesh,shadow!==null?[0,0,0,.19]:[1.36,1.24,1.11,1])
  }
  for(const x of [-.404,.278]){
   face('hook',x,1.445,7.849,.042,.055,[1,1,1,1],false,6)
  }
 }else{
  // Track across the rail towards the end of the counter.
  const u=ease(4.52,8.12,s),reveal=ease(7.91,9.77,s)
  const eye=1.18-.58*u-1.44*reveal
  look(eye,.51-.31*u-.13*reveal,1.75+3.89*u+.43*reveal,yaw-.12*(1-u)-.085*u*(1-reveal),-.056-.08*reveal,1.56)
  face('bar',0,0,8,6,10.66,[.91,.96,1,1],false,6)
  for(let k of [-1,1])amber(k*2.61,1.58,7.94,1.9,.22*flicker(s+k))
  // Poisoned Chalice on the bar, then the Betrayal portrait pair farther down the rail.
  face('contact',.57,-.198,7.26,.46,.052,[0,0,0,.85])
  face('cup',.57,.116,7.24,.378,.635,[1.45,1.2,1,1],false,6)
  amber(.54,.34,7.21,.49,.18*flicker(s))
  for(let k of [-1,1]){
   const px=-.84+k*.211
   face('contact',px,-.19,7.28,.43,.062,[0,0,0,.91])
   face(k<0?'cameo6':'cameo1',px,.01,7.27,.324,.394,[1.12,1.06,1,1],false,6)
  }
  const transfer=ease(9.67,10.68,s),coin=-.629-.422*transfer
  face('contact',coin,-.224,7.2,.21,.035,[0,0,0,.9])
  face('token',coin,-.184,7.19,.148,.092,[1.78,1.45,.91,1],false,6)
  amber(coin,-.18,7.18,.26,.31*reveal)

 }
}
// A single track from the clues to the trophy.
function trials(s){
 const u=ease(-.45,6.02,s)
 look(-.21+.21*u,1.59-.27*u+.19*u,.78-.98*u,.024*(1-u),-1.15+1.14*u-.1*u*(1-u),1.68+.1*u)
 face('chamber',0,2.51,5,6.2,5.05,[1.13,1.19,1.24,1])
 face('shaft',-.7,2,3.34,4,4,[.73,.87,1,.29],true)
 flat('desk',0,.78,1.7,4,3.32)
 flat('blotter',0,.79,1.65,1.85,2.11)
 taper(-.66,2.4,.8,.98)
 taper(.67,2.27,.8,.72)
 flat('glow',-.34,.801,1.91,2,2,[1,.61,.23,.31*flicker(s)],true)
 flat('typeE',-.2,.823,1.79,.19,.21)
 flat('typeS',-.43,.823,1.68,.18,.21)
 for(const [key,x,z] of [['W',-.258,1.47],['R',-.05,1.41],['N',-.329,1.04],['C',-.015,1.16]]){
  flat('type'+key,x,.828,z,.154,.18,key==='R'?[.92,.26,.23,1]:[1,1,1,1])
 }
 flat('token',-.31,.83,1.265,.142,.142)
 // Right-side Castle Trials props: larger Armoury chest + Shield, and wax-sealed clue closer bottom-right.
 if(assets.trialsClue){
  flat('contact',.23,.805,1.03,.38,.25,[0,0,0,.72])
  flat('trialsClue',.23,.826,1.03,.34,.22,[1,1,1,1],false,6)
 }
 if(assets.trialsChest){
  flat('contact',.35,.806,1.62,.58,.36,[0,0,0,.84])
  face('trialsChest',.35,.93,1.62,.56,.48,[1.12,1.05,.98,1],false,6)
 }
 flat('glow',0,.82,2.14,1.59,.77,[0,0,0,.94])
 flat('contact',0,.803,2.14,.97,.38,[0,0,0,.92])
 face('prize',0,1.251,2.14,.755,.944,[1.14,1.07,.96,1],false,6)
 amber(-.18+.22*u,1.55,2.1,.38,.14*u*flicker(s))
 dust(s,.5)
}

function courtyard(s){
 const u=ease(-.65,6.61,s),arc=ease(4.5,6.9,s)
 look(-.11+.19*u+.35*arc,-1.85+1.88*u,2.26-2.03*u,.038-.053*u-.055*arc,0,1.52)
 face('wager',0,0,8,6,10.66,[.93,1,1,1],false,6)
 for(let k of [-1,1])for(let [x,y] of [[.97,-1.52],[1.53,-.5],[.42,.32]]){
  amber(x*k,y,7.99,1.2,.2*flicker(s+x+k))
  face('flame',x*k,y+.053,7.98,.042,.128*flicker(2*s+k),[1,.82,.56,.84],true)
 }
 face('mist',-1+s*.42,-1.96,7.4,7.2,1.36,[.52,.73,.81,.19])
 const z=7.31,y=-2.35,wind=flicker(s),ground=y-.527
 flat('glow',0,ground,z,4.8,4.7,[1,.42,.1,.49*wind],true)
 flat('glow',0,ground+.002,z,2.85,1.65,[0,0,0,.87])
 flat('contact',0,ground+.004,z,1.01,.83,[0,0,0,.98])
 face('brazier',0,y,z,2.16,1.08,[1.07,1.05,1.05,1],false,7)
 for(let j of [1,-2,2,-1,0]){
  const h=1.09-.22*Math.abs(j)+.12*sin(4*s+j)
  face('noise',j*.184,y+.21+h*.47,z-.03,.69,h,[3.11*j,1,1,1],false,5)
 }
 amber(0,y+.3,z-.04,2.4,.39*wind)
 for(let i=0;i<46;i++){
  const f=(i*.391+s*(.4+.16*sin(i)))%1
  amber(.3*sin(i*38+f*3)+f*f*.46,y+.22+f*(1.31+sin(i)*.7),z-.12,.027+.014*cos(i),1-f)
 }
 for(let i=0;i<4;i++){
  const f=(.25*i+s*.29)%1
  face('mist',.62*f*f+.15*sin(i+s),y+.56+1.6*f,z-.15,1.2+f,.71+f,[.68,.58,.49,.19*sin(pi*f)])
 }
}
function retreat(s){
 const u=ease(-.5,7.95,s),arc=ease(-.48,2.93,s)
 look(166-122*arc,9-191*u,873-759*u,-.095+.117*arc,.02-.045*u,1.51+.35*u)
 draw('sky',[-471,615,1220,0,-.224,471,615,1220,1,-.224,-471,-1275,1220,0,2,471,-1275,1220,1,2],[.86,.96,1,1],false,1)
 for(const [x,y] of [[144,-33],[-22,-76],[-118,-148],[201,-45]])amber(x,y,1218,89,.19*flicker(s+x))
 for(let i=0;i<7;i++)face('mist',-460+i*149+24*s,-264+52*sin(i*4+s*.3),1100,600,139,[.62,.78,.82,.34])
 face('pine',-235,-187,917,334,927,[.61,.79,.83,1])
 face('pine',312,-292,876,-319,905,[.51,.69,.73,1])
 for(let i=0;i<5;i++){
  const z=770-i*98,k=i%2?1:-1
  if(z>camera.z+12)face('pine',k*239,-380+70*cos(i),z,k*304,805,[.61,.82,.85,1])
 }
}

// Edit map: stable link, visible name, start time, renderer (local seconds).
const duration=84.5
const scenes=[
 ['loch','Owl and castle',0,loch],
 ['corridor','Corridor',7.5,hall],
 ['desk','Private league register',13.5,room],
 ['gallery','Portrait gallery',19,diningRoom],
 ['breakfast','Breakfast room',27.5,breakfast],
 ['round-table','Round Table',35,roundTable],
 ['scorekeeper','Scorekeeper',43.5,s=>study(s*7/6)],
 ['armoury','Library and bar',49.5,armoury],
 ['trials','Castle Trials',61.5,s=>trials(s*6/5)],
 ['firepit','Final wager',66.5,s=>courtyard(s*6.25/7.5)],
 ['retreat','Castle retreat',74,retreat]
]
function sceneAt(t){
 for(let i=scenes.length-1;i>=0;i--)if(t>=scenes[i][2])return scenes[i]
 return scenes[0]
}
function easeOffset(s){return clamp((s-43.5)/6)+clamp((s-61.5)/5)}
function render(seconds){
 // Keep lighting, wing beats and transitions on their original camera tracks.
 const t=seconds+easeOffset(seconds)

 clock=t
 gl.clearColor(.033,.048,.048,1);gl.clear(gl.COLOR_BUFFER_BIT)
 gl.uniform1f(loc('time'),t)
 gl.uniform1f(loc('flashScale'),reducedFlash.matches?0:1)
 gl.uniform1f(loc('forkLight'),t>40.9&&t<42.7?stormLight(t-35):0)
 const [,,begin,drawScene]=sceneAt(seconds)
 // Blend the live candlelit register into the fireplace as we clear the page.
 if(seconds>18.58&&seconds<19.42){
  room(seconds-13.5)
  const tex=assets.registerCut||(assets.registerCut=gl.createTexture())
  gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
  gl.copyTexImage2D(gl.TEXTURE_2D,0,gl.RGB,0,0,canvas.width,canvas.height,0)
  gl.clear(gl.COLOR_BUFFER_BIT)
  diningRoom(seconds-19)
  look(0,0,0,0,0,1)
  face('registerCut',0,0,1,1.125,-2,[1,1,1,ease(19.42,18.58,seconds)],false,6)
 }else drawScene(seconds-begin)

 look(0,0,0,0,0,1)
 // Cross the room through the shadow of the chair back.
 if(Math.abs(t-32.2)<.38){
  const cover=ease(.38,.025,Math.abs(t-32.2))
  face('white',0,0,1,2,2,[.038,.018,.022,.91*cover],false,6)
 }
 // Dip through the threshold, past the chair and into the storm.
 for(const cut of [7.5,35]){
  const a=Math.abs(t-cut)
  if(a<.28)face('white',0,0,1,2,2,[.008,.013,.018,.96*ease(.28,0,a)],false,6)
 }
 if(t>54.6&&t<55.4)face('white',0,0,1,2,2,[.009,.012,.013,ease(.37,.038,Math.abs(t-55.0))],false,6)
 // Let the practical lights bridge adjacent rooms.
 for(const [cut,x,y,size,power] of [[13.5,-.1,.37,1.58,.57],[19,.03,.04,1.78,.65],[43.5,0,.06,.62,.41],[50.5,0,.14,1.13,.3],[62.5,-.13,-.16,.63,.25]]){
  const d=Math.abs(t-cut)
  if(d<.38)amber(x,y,1,size,power*ease(.38,0,d))
 }
 const flash=Math.abs(t-39.49)
 if(!reducedFlash.matches&&flash<.24)face('white',0,0,1,2,2,[.61,.76,.93,.49*ease(.24,.012,flash)],false,6)
 if(t>40.85&&t<42.7){
  const bolt=stormLight(t-35)
  face('shaft',.17,.19,1,1.57,1.87,[.49,.72,1,.48*bolt],true)
  face('glow',.25,.32,1,2.75,2.4,[.47,.67,.92,.25*bolt],true)
 }
 if(t>68.1&&t<68.9)amber(0,-.19,1,1.6,.39*ease(0.4,0,Math.abs(t-68.5)))
 face('white',0,0,1,2,2,[.008,.012,.016,1],false,2)
 if(t>=81.2){
  face('white',0,0,1,2,2,[.009,.023,.027,.88*ease(81.2,84.8,t)])
  for(let i=0;i<3;i++)face('end'+i,0,.28-.27*i,1,1.01,.225,[1,1,1,ease(81.5+i*.8,81.87+i*.8,t)])
 }
 if(t>75.37){
  const feet=ease(81.83,82.08,t)
  if(feet)for(const k of [-1,1])face('hook',-.027+k*.008,.352-.014*feet,1,.007,.014*feet,[.76,.72,.68,feet],false,6)
  owl(t-75.63,t-76)
 }
}
