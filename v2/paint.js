// Paint once at load. All mattes are in the two original paintings' pixel coordinates.
const sin=Math.sin, cos=Math.cos, pi=Math.PI
let seed=758
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
function surface(w,h,paint){
  const a=document.createElement('canvas')
  a.width=w;a.height=h
  paint(a.getContext('2d',{willReadFrequently:true}),w,h)
  return a
}
function grad(g,x,y,u,v,...colors){
  const l=g.createLinearGradient(x,y,u,v)
  colors.forEach((c,i)=>l.addColorStop(i/(colors.length-1),c))
  return l
}
function rect(g,c,...a){g.fillStyle=c;g.fillRect(...a)}
function oval(g,c,x,y,w,h,r=0){
  g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,r,0,2*pi);g.fill()
}
function pool(g,x,y,r,color){
  const l=g.createRadialGradient(x,y,0,x,y,r)
  l.addColorStop(0,color);l.addColorStop(1,color.slice(0,7)+'00')
  rect(g,l,x-r,y-r,r*2,r*2)
}
function scumble(g,w,h,n=30000){
  for(let i=0;i<n;i++)oval(g,rand()<.5?'#fff4c30c':'#19090a12',rand()*w,rand()*h,rand()*7,rand()*2,rand()*2)
}
function matte(a,x,y,w,h,path){
  return surface(w,h,g=>{
    g.translate(-x,-y)
    if(path)g.clip(new Path2D(path))
    g.drawImage(a,0,0)
  })
}
function textures(a,b,study,...extras){
 const t={
  white:surface(2,2,g=>rect(g,'white',0,0,2,2)),
  glow:surface(256,256,g=>pool(g,128,128,128,'#ffffff')),
  sky:matte(a,0,0,941,850),
  bird:matte(a,30,846,890,380,'M34 877 L65 886 39 854 83 873 62 851 280 950 405 1020 423 1018 Q439 969 497 987 Q511 995 513 1036 L679 1000 701 994 693 999 Q865 974 905 945 L879 980 918 968 891 993 903 1004 870 1024 877 1037 836 1053 842 1059 801 1070 804 1080 771 1082 766 1092 739 1090 730 1100 707 1099 693 1112 672 1112 660 1123 641 1121 627 1131 604 1129 577 1138 567 1131 550 1138 539 1132 519 1136 511 1130 498 1132 495 1118 480 1134 493 1159 477 1173 457 1194 442 1191 427 1206 412 1208 378 1220 364 1202 346 1205 342 1190 325 1190 326 1176 307 1174 318 1157 301 1156 306 1145 389 1099 376 1093 371 1104 359 1098 350 1105 339 1093 333 1104 318 1097 303 1099 292 1089 283 1092 266 1076 247 1076 239 1062 215 1057 212 1045 193 1048 182 1030 155 1031 141 1007 108 1005 117 986 76 971 85 960 55 940 72 935 44 917 71 912 Q41 904 34 877'),
  candle:matte(b,374,1064,97,350,'M390 1185 L395 1141 391 1093 421 1080 448 1064 455 1180 470 1191 450 1209 443 1252 451 1266 438 1276 Q437 1311 470 1333 L470 1410 392 1413 374 1357 374 1333 Q412 1313 411 1276 L398 1262 406 1254 398 1210 374 1193 375 1186Z'),
  flame:matte(b,410,1001,24,82,'M421 1080 Q401 1062 424 1003 Q442 1064 421 1080'),
  letter:matte(b,132,1350,303,165,'M133 1381 L363 1350 434 1475 178 1513Z'),
  cards:matte(b,503,1416,294,109,'M504 1466 L568 1445 569 1431 644 1416 650 1421 720 1420 724 1438 736 1430 795 1446 760 1518 692 1501 690 1492 667 1495 613 1519 590 1524Z'),
  portraits:matte(b,500,836,427,213),
  portrait:matte(b,624,837,161,206),
  chandelier:matte(b,143,0,203,166,'M237 0 L246 0 252 40 311 62 315 93 334 91 345 128 306 154 241 165 162 146 143 107 162 71 205 66Z'),
  chain:matte(b,230,0,23,50),
  wood:surface(1024,768,(g,w,h)=>{
   rect(g,grad(g,0,0,0,h,'#1b100d','#673821','#331912','#190c08'),0,0,w,h)
   for(let i=0;i<9000;i++)rect(g,rand()<.5?'#fab0590d':'#12090420',rand()*w,rand()*h,rand()*160,rand()*2)
   scumble(g,w,h)
  }),
  mist:surface(768,256,g=>{
   for(let i=0;i<600;i++){
    let x=rand(),y=rand()
    pool(g,90+588*x,90+76*y,15+rand()*70,'#deefef'+(16+Math.floor(25*sin(pi*x)**2)).toString(16))
   }
  }),
  pine:surface(600,1300,g=>{
   function twig(x,y,r,angle,k){
    let u=x+r*cos(angle),v=y+r*sin(angle)
    g.lineWidth=k*r*.007+1;g.strokeStyle=k?'#0b1312':rand()<.15?'#26332c':'#0a1413'
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
    if(k)for(let i=0;i<12;i++){
     let f=rand()
     twig(x+(u-x)*f,y+(v-y)*f,r*(.13+.33*rand()),angle+(i%2?1:-1)*(.3+rand()),k-1)
    }
   }
   rect(g,'#100f0c',291,65,18,1240)
   for(let i=0;i<100;i++)twig(300,50+i*12,20+(70+i*1.55)*(.45+rand()*.55),i%2?.2+rand()*.55:pi-.25-rand()*.6,3)
  })
 }
 t.shade=surface(512,384,(g,w,h)=>{
  rect(g,grad(g,0,0,0,h,'#000000e5','#0000000a','#0000002b','#000000cc'),0,0,w,h)
  rect(g,grad(g,0,0,w,0,'#000000ff','#00000000','#00000000','#00000093'),0,0,w,h)
 })
 t.books=matte(b,788,1316,153,131,'M788 1405 L802 1377 817 1375 822 1324 940 1316 940 1447 796 1423Z')
 t.desk=surface(1024,768,(g,w,h)=>{
  g.drawImage(t.wood,0,0)
  g.globalAlpha=.48
  for(let y=0;y<h;y+=96)g.drawImage(b,542,1531,236,29,0,y,w,96)
  g.globalAlpha=.75
  g.drawImage(b,480,562,198,263,0,0,364,h)
  g.drawImage(b,480,562,198,263,760,0,264,h)
  g.globalAlpha=1
  rect(g,grad(g,0,0,0,h,'#140805cd','#391f1222','#160e0d9a'),0,0,w,h)
 })
 t.wall=surface(720,960,(g,w,h)=>{
  rect(g,grad(g,0,0,0,h,'#32251f','#c8ae85','#f0d9ae','#af926a','#443021'),0,0,w,h)
  function trim(x,y,w,h,vertical=false){
   rect(g,grad(g,x,y,x+(vertical?w:0),y+(vertical?0:h),'#47311e','#efd19b','#b18b5a','#ffe5af','#523821'),x,y,w,h)
  }
  for(let x=0;x<w;x+=180){
   for(let [y,h] of [[98,525],[702,177]]){
    trim(x+15,y,150,10);trim(x+15,y+h,150,10)
    trim(x+14,y,10,h,true);trim(x+156,y,10,h,true)
   }
  }
  for(let y of [0,24,37,56,658,677,907,932])trim(0,y,w,20)
  scumble(g,w,h)
  g.drawImage(t.shade,0,0,w,h)
 })
 t.gallery=surface(720,960,g=>{
  g.drawImage(t.wall,0,0)
  rect(g,'#321e13',179,150,368,462)
  g.drawImage(t.portrait,189,159,342,440)
  pool(g,350,470,340,'#ffad5135')
 })
 t.lady=surface(720,960,g=>{
  g.drawImage(t.gallery,0,0)
  g.drawImage(b,515,899,100,200,193,163,333,428)
 })
 t.window=surface(720,960,g=>{
  g.drawImage(t.wall,0,0)
  rect(g,'#392419',94,66,532,734)
  g.drawImage(a,205,5,455,224,106,80,508,706)
  rect(g,grad(g,0,80,0,780,'#adcbdf88','#ffe6bcad','#8ca2ab88'),106,80,508,706)
  for(let i=0;i<=4;i++)rect(g,'#443932',103+i*127,76,i===2?12:6,718)
  for(let i=0;i<=6;i++)rect(g,'#443732',103,76+i*118,512,7)
  rect(g,'#f0c990',70,800,580,13)
  for(let x of [82,627])rect(g,grad(g,x,0,x+18,0,'#331808','#d9a264','#432414'),x,40,18,880)
  scumble(g,720,960,12000)
  pool(g,319,432,429,'#ffdfa851')
 })
 t.drape=surface(320,1024,(g,w,h)=>{
  g.beginPath();g.moveTo(0,0);g.lineTo(w,0);g.bezierCurveTo(298,243,220,484,130,667);g.quadraticCurveTo(180,821,195,h);g.lineTo(0,h);g.clip()
  for(let y=0;y<h;y++){
   let size=y<670?320-190*(y/670)**1.6:130+65*(y-670)/354
   for(let i=0;i<7;i++){
    let x=i*size/7,u=(i+1)*size/7
    rect(g,grad(g,x,y,u,y,'#1a0709','#5b0b17','#92212b','#62101b','#26090d'),x,y,u-x+1,1)
   }
   rect(g,'#dfa45c',size-12,y,4,1)
  }
  rect(g,grad(g,0,653,0,682,'#3c1908','#f3c169','#68370e','#efbc69'),0,653,160,29)
  scumble(g,w,h)
  rect(g,grad(g,0,0,0,h,'#0c0305b3','#0c030526','#0c030566','#0c0305df'),0,0,w,h)
 })
 t.rug=surface(512,768,(g,w,h)=>{
  rect(g,'#6e1920',0,0,w,h)
  for(let x of [4,17,56,67,82])for(let u of [x,w-x])rect(g,'#dba464',u-2,0,4,h)
  for(let y=0;y<h;y+=48)for(let x of [36,476])oval(g,'#daa465',x,y,12,18,.65)
  for(let y of [192,576]){
   for(let r of [167,127,78,34])for(let i=0;i<24;i++){
    let a=i*pi/12
    oval(g,r===127?'#192e2e':'#dfa862',256+r*sin(a),y+r*cos(a),r/12,r/6,-a)
   }
  }
  scumble(g,w,h,55000)
 })
 t.urn=surface(340,600,g=>{
  for(let i=0;i<290;i++){
   let a=rand()*pi*2,r=rand()**.45,x=170+140*r*cos(a),y=178+135*r*sin(a)
   oval(g,rand()>.5?'#24321a':'#121e17',x,y,8,31,a)
   if(rand()<.32){
    let c=rand()<.8?'#a4312e':'#d9a16d'
    for(let j=0;j<9;j++)oval(g,j%3?c:'#531720',x+rand()*17,y+rand()*18,9,6,rand()*pi)
   }
  }
  let metal=grad(g,90,0,250,0,'#1a120c','#7c5529','#2b2418','#e8b468','#281808')
  oval(g,metal,170,377,74,106);rect(g,metal,146,465,48,55)
  for(let y of [285,307,481,525])oval(g,metal,170,y,78,14)
  rect(g,'#d1aa77',60,538,220,62)
  g.globalCompositeOperation='source-atop'
  scumble(g,340,600,4000)
 })
 enrich(t)
 // Isolate the supplied study's painted props so the camera can still travel above them.
 // Open league register. Keep paper grain independent of the film's random stream.
 t.register=surface(1400,940,g=>{
  let seed=42
  const noise=()=>((seed=seed*16807%2147483647)/2147483647)
  rect(g,'#291410',0,0,1400,940)
  for(let i of [9,19,33]){g.strokeStyle='#b58345';g.lineWidth=3;g.strokeRect(i,i,1400-2*i,940-2*i)}
  for(let j=0;j<2;j++){
   const x=45+655*j
   for(let i=14;i>=0;i--)rect(g,i%2?'#57361f':'#ac7743',x+(j?1:-1)*i,31+i*2,655,849)
   rect(g,grad(g,x,0,x+655,0,...(j?['#633714','#d7aa68','#f5d99e','#e8c48c','#af733c']:['#ab723d','#ead098','#f6d69c','#cf9b63','#67401d'])),x,31,655,849)
   g.strokeStyle='#845526';g.lineWidth=2
   for(let i of [39,47])g.strokeRect(x+i,31+i,655-2*i,849-2*i)
   g.textAlign='center';g.fillStyle='#502a16';g.font='bold 27px Georgia'
   g.fillText(j?'T H E   C O M P A N Y':'P R I V A T E',x+327,157)
   if(j){
    for(let i=0;i<5;i++){
     rect(g,'#83522d99',x+116,297+112*i,408,2)
     if(i===4)continue
     g.save();g.translate(x+145,270+112*i);g.rotate(-.09+noise()*.06)
     g.strokeStyle='#472817';g.lineWidth=3
     g.beginPath();g.moveTo(0,18)
     for(let n=0;n<12;n++)g.bezierCurveTo(22*n+45,-noise()*95,22*n-50,noise()*56,22*n+25,12-noise()*21)
     g.quadraticCurveTo(445,-6,30,36);g.stroke();g.restore()
    }
   }else{
    g.font='italic bold 58px Georgia';g.fillText(window.invitation?.league||'Trust No One',x+327,349,515)
    g.font='28px Georgia';g.fillText('L E A G U E   R E G I S T E R',x+327,427,500)
    g.save();oval(g,'#732313',x+327,606,102,81);g.clip();g.drawImage(study,1462,864,205,158,x+226,529,202,158);g.restore()
   }
  }
  for(let i=0;i<78000;i++)oval(g,i%2?'#58220912':'#ffedc318',noise()*1400,noise()*940,noise()*5,noise()*2,noise()*3)
 })
 t.quill=surface(310,900,g=>{
  g.lineCap='round'
  for(let i=0;i<680;i++){
   const u=i/680,x=170-65*u+134*u*u,y=740-i
   for(const k of [-1,1]){
    const a=Math.pow(sin(pi*u),.64)*(k<0?124:71)*(1+.07*sin(i*47))
    g.strokeStyle=['#c0915a','#ecd4a0','#574030','#9b734d','#dfc497'][Math.abs(Math.floor(i/43)%5-2)+i%3]
    g.lineWidth=3;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+k*a*.74,y-22,x+k*a,y-65*sin(pi*u));g.stroke()
   }
  }
  g.strokeStyle='#f7daa3';g.lineWidth=7;g.beginPath();g.moveTo(186,887);g.quadraticCurveTo(90,425,239,60);g.stroke()
 })
 t.letter=matte(study,1152,775,856,327,'M1155 1089 L1282 776 1841 780 2005 1099Z')
 if(window.invitation){
  const ink=t.letter.getContext('2d')
  ink.setTransform(1,0,0,1,0,0)
  ink.textAlign='center';ink.font='italic bold 41px Georgia';ink.fillStyle='#482715'
  ink.fillText(window.invitation.league,410,65,400)
 }
 t.cards=matte(study,1384,567,666,220,'M1387 621 L1558 596 1553 582 1717 570 1720 577 1877 572 1882 609 1908 603 2046 652 1957 782 1785 719 1736 724 1731 713 1557 754Z')
 t.door=surface(720,960,(g,w,h)=>{
  g.drawImage(t.wall,0,0)
  const brass=grad(g,0,526,0,578,'#452509','#fbd38a','#845326','#25170e')
  function frame(x,y,width,height){
   for(let [inset,c] of [[0,'#100e0e'],[5,'#885b35'],[8,'#382118'],[15,'#201614'],[19,'#a07448'],[22,'#180f0e']]){
    g.strokeStyle=c;g.lineWidth=5;g.strokeRect(x+inset,y+inset,width-2*inset,height-2*inset)
   }
  }
  rect(g,'#130e0d',108,114,504,846)
  g.drawImage(t.wood,126,132,468,828)
  frame(100,103,520,895)
  rect(g,'#0a0807',355,128,10,832)
  for(let x of [141,375]){
   for(let [y,height] of [[154,333],[505,123],[647,294]])frame(x,y,204,height)
  }
  for(let s of [-1,1]){
   oval(g,brass,360+s*42,552,13,30)
   oval(g,brass,360+s*56,547,26,8)
  }
  rect(g,grad(g,0,80,0,138,'#130d09','#ae8051','#382417','#0c0907'),80,80,560,58)
  g.drawImage(t.shade,0,0,w,h)
  scumble(g,w,h,10000)
 })
 paintedHall(t,study)
 t.dawn=matte(b,139,166,210,207)
 t.seat=matte(b,203,363,76,110,'M207 472L208 421 217 419 217 393 233 384 241 364 249 387 264 394 264 419 275 421 274 473Z')
 t.cup=matte(b,666,71,235,371,'M671 96 Q785 45 898 96 Q895 245 813 262 L799 271 807 298 798 311 803 357 Q905 394 874 421 Q783 457 694 417 Q674 387 766 359 L769 312 758 292 770 268 Q673 239 671 96')
 for(const [key,x,y,w,h] of [['duchess',531,921,66,157],['earl',648,845,109,158],['heir',808,962,69,156]]){
  t[key]=surface(430,590,(g,w2,h2)=>{
   for(let d=0;d<42;d+=6)
    rect(g,grad(g,0,d,w2,h2,'#352013','#d29647','#553115','#f3c374','#462310'),d,d,w2-d*2,h2-d*2)
   for(let i=15;i<420;i+=10)for(let j of [15,575])oval(g,'#ffe7a375',i,j,3,4,.5)
   g.drawImage(b,x,y,w,h,41,41,348,508)
   g.globalAlpha=.25
   g.drawImage(t.shade,0,0,w2,h2)
   scumble(g,w2,h2,4000)
  })
 }
 t.plate=surface(512,512,g=>{
  for(const [r,c] of [[255,'#524027'],[250,'#e6bb76'],[245,'#e9e4cf'],[234,'#ae8542'],[231,'#eee6d6'],[182,'#ad894e'],[179,'#cbc4b2'],[163,'#eee7cc']])oval(g,c,256,256,r,r)
  for(let i=0;i<96;i++)oval(g,'#435761',256+208*sin(i*pi/48),256+208*cos(i*pi/48),4,13,.6-i*pi/48)
  g.globalCompositeOperation='source-atop'
  rect(g,grad(g,0,0,430,512,'#172732bc','#25303522','#1525399a'),0,0,512,512)
 })
 const gilt=(g,w)=>grad(g,0,0,w,0,'#623117','#e7b872','#744323','#e3bd83','#694022')
 t.hearth=surface(740,540,(g,w,h)=>{
  rect(g,'#140e0d',42,24,656,516)
  for(let x of [40,598]){
   rect(g,grad(g,x,0,x+102,0,'#675141','#ebdbbd','#88705a','#e0c9a8','#524031'),x,30,102,500)
   for(let y of [55,74,451,488,510])rect(g,gilt(g,w),x-11,y,124,14)
  }
  g.fillStyle=grad(g,0,0,0,174,'#564337','#f4debb','#9f8061','#442b16')
  g.fill(new Path2D('M104 38H636V218Q623 94 483 120Q370 145 257 120Q117 94 104 218Z'))
  for(let y of [0,18,34,520])rect(g,gilt(g,w),0,y,w,17)
  for(let i=0;i<18;i++)oval(g,gilt(g,w),370+44*sin(i*.35),80+22*cos(i*.35),9,32,-i*.35)
  for(let i=0;i<100;i++)oval(g,i%3?'#422519':'#ef7a25',180+rand()*380,450+rand()*50,rand()*27,8)
  g.globalCompositeOperation='source-atop';g.drawImage(surface(w,h,scumble),0,0)
 })
 t.chair=surface(320,640,(g,w,h)=>{
  for(let x of [24,266])rect(g,'#301b13',x,180,27,460)
  rect(g,grad(g,0,0,w,0,'#290b10','#9d2531','#731324','#370914'),10,8,300,372)
  for(let i=24;i<310;i+=13){
   oval(g,'#d8aa69',i,22,4,4)
   for(let x of [24,295])oval(g,'#c29a59',x,i,4,4)
  }
  g.globalCompositeOperation='source-atop';g.drawImage(surface(w,h,scumble),0,0)
 })
 t.turned=surface(90,450,(g,w,h)=>{
  for(let y=0;y<h;y++){
   const r=13+9*(1-y/h)+13*Math.pow(sin(y*.023),8)
   rect(g,grad(g,45-r,0,45+r,0,'#20110c','#81472a','#bb7850','#63301c','#160c09'),45-r,y,2*r,1)
  }
  for(let y of [18,39,98,220,375,405])oval(g,gilt(g,w),45,y,32,7)
 })
 t.round=surface(512,512,g=>{
  oval(g,'#fff',256,256,254,254);g.globalCompositeOperation='source-in'
  g.drawImage(t.wood,0,0,512,512)
  g.globalCompositeOperation='source-over'
  for(let r of [226,237,248]){g.strokeStyle='#937040';g.lineWidth=3;g.beginPath();g.arc(256,256,r,0,2*pi);g.stroke()}
 })
 t.garland=surface(800,200,g=>{
  for(let i=0;i<1100;i++){
   const x=45+rand()*710,y=100+(rand()-.5)*96
   oval(g,['#233f31','#435431','#11251b','#7c8347'][i%4],x,y,4,9+rand()*22,rand()*pi)
  }
  for(let i=0;i<55;i++){
   let x=52+rand()*694,y=54+rand()*91
   for(let j=0;j<16;j++)oval(g,['#912128','#d78854','#eed9ae','#701b2f'][i%4],x+rand()*21,y+rand()*19,8,5,rand()*pi)
   oval(g,'#dbab5e',x+10,y+10,5,5)
  }
 })
 for(let i=0;i<19;i++)t['cameo'+i]=surface(180,218,(g,w,h)=>{
  rect(g,gilt(g,w),0,0,w,h)
  rect(g,grad(g,0,0,w,h,'#362421',['#a17446','#748080','#946053'][i%3],'#281920'),10,10,160,198)
  g.beginPath();g.rect(10,10,160,198);g.clip()
  if(i%2){g.translate(w,0);g.scale(-1,1)}
  const ink='#191619',y=84+rand()*20
  oval(g,ink,86,y,29+rand()*12,42+6*sin(i))
  if(i%4===1)oval(g,ink,59,y+31,29,59,-.19)
  if(i%5===2)oval(g,ink,100,y+26,18,36,.2)
  if(i%5===3)for(let k=0;k<14;k++)oval(g,ink,79+33*sin(k),y-12+33*cos(k),13,14)
  if(i%4===0)oval(g,ink,83,y-45,19,15)
  oval(g,ink,70,y-12,26,27+rand()*17)
  if(i%3===0)oval(g,ink,46,y-33,18,20)
  rect(g,ink,69,y+26,34,44)
  oval(g,ink,83,y+114,61+rand()*20,57)
  g.fillStyle=ink;g.fill(new Path2D('M114 '+(y-12)+'l16 20 -17 3Z'))
  scumble(g,w,h,2400)
 })
 t.chamber=matte(b,4,0,461,476)
 t.compass=surface(1536,1536,(g,w,h)=>{
  g.translate(768,768)
  g.beginPath();g.arc(0,0,761,0,2*pi);g.clip()
  g.drawImage(t.wood,-768,-768,w,h)
  const gold=grad(g,-470,-350,510,530,'#825224','#f5d397','#ab6c35','#ffe3a4','#81411e')
  oval(g,'#173034',0,0,562,562)
  oval(g,'#c39b5e',0,0,492,492)
  for(let r of [482,495,552,563,584,712,739,753]){
   g.strokeStyle=gold;g.lineWidth=5;g.beginPath();g.arc(0,0,r,0,2*pi);g.stroke()
  }
  for(let i=0;i<96;i++){
   g.rotate(pi/48)
   rect(g,gold,-2,502,4,i%4?12:39)
   if(i%6===0){
    oval(g,gold,0,651,19,19)
    oval(g,'#1c1311',0,651,13,13)
    rect(g,'#1b0d0c',-2,572,4,171)
   }
  }
  for(let i=0;i<8;i++){
   g.rotate(pi/4)
   for(let s of [-1,1]){
    g.fillStyle=i%2?(s<0?'#6e1721':'#39101b'):(s<0?'#143030':'#07191c')
    g.beginPath();g.moveTo(0,0);g.lineTo(s*78,187);g.lineTo(0,i%2?430:484);g.fill()
   }
  }
  for(let r of [114,99,81,65,36])oval(g,r%2?gold:'#271311',0,0,r,r)
  g.translate(-768,-768);scumble(g,w,h,70000)
  g.drawImage(t.shade,0,0,w,h)
 })
 t.portal=surface(900,900,(g,w,h)=>{
  const arch=new Path2D('M0 0H900V900H715V355Q715 222 450 66Q185 222 185 355V900H0Z')
  g.clip(arch);g.drawImage(t.coffer,0,0,w,h)
  for(let i=0;i<5;i++){
   let d=5+i*11
   g.strokeStyle=i%2?'#271410':'#9d6a39';g.lineWidth=9
   g.stroke(new Path2D('M'+(185-d)+' 900V355Q'+(185-d)+' 222 450 '+(66-d)+' Q'+(715+d)+' 222 '+(715+d)+' 355V900'))
  }
 })
 t.oak=surface(512,1024,(g,w,h)=>{
  g.drawImage(t.wood,0,0,w,h)
  for(let y of [18,525]){
   for(let i=0;i<5;i++){
    g.strokeStyle=['#170e0c','#bb8854','#34190f','#533123','#160c08'][i];g.lineWidth=6
    g.strokeRect(17+i*6,y+i*6,478-i*12,472-i*12)
   }
  }
  for(let i=0;i<10;i++)g.drawImage(t.turned,i*50,66,52,380)
  pool(g,256,920,410,'#fc832584')
  for(let i=0;i<16;i++)rect(g,'#1b100c55',52+i*27,574,6,374)
 })
 t.splat=surface(320,640,(g,w,h)=>{
  g.clip(new Path2D('M17 640L40 232Q-40 20 81 14H239Q360 20 280 232L303 640H267L245 400H75L53 640Z M160 65L113 135L160 195L207 135Z M78 366Q130 203 43 204L64 367Z M242 366Q190 203 277 204L256 367Z'),'evenodd')
  g.drawImage(t.wood,0,0,w,h)
  rect(g,grad(g,0,0,320,0,'#180905','#da954342','#401b1066','#e4a96650','#110705'),0,0,w,h)
  rect(g,'#efa763',12,19,296,5)
  rect(g,'#af6b2b',34,357,252,22)
 })
 t.mark=surface(512,512,g=>{
  for(let r of [179,193,246]){
   g.strokeStyle='#ffd891';g.lineWidth=6;g.beginPath();g.arc(256,256,r,0,2*pi);g.stroke()
  }
 })
 const dial=t.compass.getContext('2d')
 for(let i=0;i<16;i++){
  dial.save();dial.translate(768,768);dial.rotate(i*pi/8)
  dial.strokeStyle='#dba767';dial.lineWidth=3
  dial.beginPath();dial.ellipse(0,651,176,62,0,0,2*pi);dial.stroke()
  for(let j=0;j<8;j++)oval(dial,'#f0cc91',17*sin(j*pi/4),651+17*cos(j*pi/4),6,19,-j*pi/4)
  if(i%2===0){
   for(let r of [43,37,28])oval(dial,r===37?'#381d12':'#ffda92',0,528,r,r)
  }
  dial.restore()
 }
 studyProps(t,b)
 t.dagger=matte(b,485,230,373,485,'M494 262 Q503 227 548 241 L564 257 564 276 607 341 635 347 682 333 Q706 335 716 368 L699 378 681 360 646 376 651 401 850 707 603 450 586 455 568 426 528 420 517 442 506 417 515 399 565 378 580 357 531 293 512 291Z')
 t.silk=matte(b,472,542,230,293)
 trialProps(t)
 Object.keys(rooms).forEach((key,i)=>t[key]=extras[i])
 t.hook=surface(106,240,g=>{
  const metal=grad(g,0,0,94,0,'#190f09','#ad7840','#fff0ba','#54341d','#241912','#d09d60')
  oval(g,metal,53,141,47,83)
  oval(g,'#332114',53,141,38,73)
  for(let y of [90,190])oval(g,metal,53,y,10,10)
  g.lineCap='round'
  for(let [color,width] of [['#120d0a',36],[metal,25],['#ffd59b',4]]){
   g.strokeStyle=color;g.lineWidth=width
   g.stroke(new Path2D('M52 147 Q95 113 60 63 L51 22'))
  }
 })
 for(let i=0;i<4;i++)t['food'+i]=matte(t.relics,543*i,0,543,724)
 groundsProps(t)

 diceProps(t)
 // Hood in silhouette with cold edge light falling across the folds.
 t.stranger=surface(384,816,g=>{
  const shape=new Path2D('M12 790 Q48 630 54 408 L69 231 Q74 182 129 152 Q119 62 170 18 Q194 -5 220 21 Q267 66 254 149 Q317 178 318 241 L337 446 Q344 693 378 786 Q314 811 258 798 Q227 815 175 806 Q132 793 102 809 Z')
  g.fillStyle=grad(g,0,90,355,120,'#354656','#111923','#060a10','#1d2c3a','#718696')
  g.fill(shape);g.strokeStyle='#98aeba';g.lineWidth=5;g.stroke(shape);g.clip(shape)
  for(let i=0;i<14;i++){
   const x=i*29-6
   g.fillStyle=grad(g,x-16,0,x+24,0,'#02050ab0','#28344532','#040710af')
   g.beginPath();g.moveTo(190+(x-190)*.53,162+65*sin(i));g.quadraticCurveTo(x,608,x+26,816);g.lineTo(x-17,816);g.fill()
  }
  g.fillStyle='#03060a';g.fill(new Path2D('M133 145 Q141 58 194 40 Q245 65 250 146 L193 201 Z'))
  g.strokeStyle='#526476';g.lineWidth=6;g.stroke(new Path2D('M121 151 Q166 176 206 211 M259 144 Q233 177 197 197 L165 382'))
  oval(g,'#ab956e',198,206,9,9)
 })
 t.fracture=surface(360,440,g=>{
  // A corner strikes first. Local randomness keeps the rest of the paintings stable.
  let seed=190
  const next=()=>((seed=seed*16807%2147483647)/2147483647)
  function fissure(x,y,angle,length,width){
   const points=[[x,y]]
   for(let d=0;d<length;){
    const step=6+next()*21
    angle+=(next()-.5)*.49
    d+=step;x+=cos(angle)*step;y+=sin(angle)*step
    points.push([x,y])
    if(width>1&&next()<.23)fissure(x,y,angle+(next()<.5?1:-1)*(.37+next()),length*.32*next(),.69)
   }
   for(const [offset,ink,w] of [[1.65,'#0c1019c0',1.8],[0,'#e6f6ffb9',1]]){
    g.beginPath()
    for(const [px,py] of points)g.lineTo(px+offset,py+offset)
    g.strokeStyle=ink;g.lineWidth=w*width;g.stroke()
   }
  }
  g.beginPath();g.rect(15,15,330,410);g.clip()
  for(const [a,len] of [[-2.55,170],[-1.86,350],[-1.18,412],[-.86,402],[-.23,325],[.49,210],[1.29,160],[2.55,110]])fissure(84,338,a,len,1.2+next())
  for(let i=0;i<24;i++)fissure(84,338,next()*6.28,7+next()*47,.8)
 })
 patina(t)
 t.contact=surface(512,256,g=>{
  g.translate(256,128);g.scale(1,.5)
  const ink=g.createRadialGradient(0,0,0,0,0,256)
  for(const [stop,col] of [[0,'#090606'],[.64,'#090605fa'],[.76,'#0b0706a8'],[1,'#150c0800']])ink.addColorStop(stop,col)
  rect(g,ink,-256,-256,512,512)
 })
 t.hedge=surface(640,300,g=>{
  rect(g,grad(g,0,20,0,300,'#384434','#152421','#101417'),0,25,640,275)
  for(let i=0;i<14090;i++){
   const x=rand()*640,y=rand()*291+10+5*sin(x*.17)
   oval(g,rand()<.5?'#030a0de0':y<51?'#caa5565c':'#8095713a',x,y,2+rand()*5,1+rand()*2,3*rand())
  }
 })
 // Miniatures share the faces from the gallery.
 for(const i of [1,4,6,8,11])t['mini'+i]=surface(240,308,g=>{
  const gold=grad(g,0,0,212,300,'#30160b','#ffdb8c','#6e3b19','#cb904e','#452615','#dd9951')
  function frame(d){
   g.beginPath()
   if(i%2)g.ellipse(120,150,105-d,134-d,0,0,2*pi)
   else g.rect(17+d,18+d,206-2*d,263-2*d)
  }
  for(const x of [48,192])oval(g,gold,x,283,12,17)
  frame(0);g.fillStyle=gold;g.fill()
  for(let a=0;a<96;a++){
   const b=a*pi/48
   const r=i%2?1:1/Math.max(Math.abs(cos(b)),Math.abs(sin(b)))
   const x=120+100*r*cos(b),y=150+130*r*sin(b)
   oval(g,gold,x,y,a%12?5:14,a%12?6:16,b)
   oval(g,'#ffdf9c',x-2,y-3,2,2)
  }
  frame(12);g.strokeStyle='#341809';g.lineWidth=6;g.stroke()
  frame(18);g.clip();g.drawImage(t['cameo'+i],23,24,194,258)
  rect(g,grad(g,0,0,180,256,'#ffdfa655','#45261333','#180e0866'),0,0,240,308)
 })
 t.coinEdge=surface(192,24,g=>{
  rect(g,grad(g,0,0,192,0,'#442310','#cc8843','#623820','#bc8145','#311808'),0,0,192,24)
  for(let i=0;i<192;i+=5)rect(g,'#240f0877',i,2,2,21)
  rect(g,'#ffde94',0,0,192,3)
 })
 return t
}

// Age the decorative metal and wood without changing the source paintings.
function patina(t){
 for(const key of ['arm','pan','balance','token','compass','splat','portal']){
  const a=t[key],g=a.getContext('2d'),w=a.width,h=a.height
  g.save();g.globalCompositeOperation='source-atop'
  if(key==='balance'){
   for(let j=0;j<11;j++){
    const y=340+j*29
    for(let k of [-1,1]){
     oval(g,'#452211',180+k*10,y,6,14,k*.52)
     oval(g,'#f6ce82',179+k*10,y,2,10,k*.52)
    }
   }
   for(let x=70;x<=290;x+=11)oval(g,'#613720',x,843+22*cos((x-180)*.012),3,5)
  }
  if(key==='compass'||key==='token'){
   g.save();g.translate(w/2,h/2)
   for(let j=0;j<96;j++){
    g.rotate(pi/48)
    if(key==='compass'){
     oval(g,'#d7b272a0',0,732,4,5)
     rect(g,'#61351069',0,305,2,173)
     if(j%6===3)for(let d of [-1,1])oval(g,'#c99e5e',d*17,649,7,28,d*.9)
    }else oval(g,'#f7daa4',0,79,1,2)
   }
   g.restore()
  }
  if(key==='splat'){
   for(let j=0;j<32;j++)for(let k of [-1,1])oval(g,'#daab6b',160+k*(69+19*cos(j*.16)),60+j*5,2.3,3)
  }
  if(key==='prize')g.drawImage(t.token,244,87,72,72)
  g.globalAlpha=.27;g.drawImage(t.wood,0,0,w,h)
  g.globalAlpha=.14;g.drawImage(t.sky,110,284,620,341,0,0,w,h)
  g.restore()
 }
 for(let j=0;j<19;j++){
  const g=t['cameo'+j].getContext('2d')
  for(let k=0;k<3;k++){
   g.strokeStyle=['#fff1b197','#382216','#efbc70'][k]
   g.strokeRect(2+3*k,2+3*k,176-6*k,214-6*k)
  }
  for(let x of [6,174])for(let y of [6,212])for(let i=0;i<6;i++)
   oval(g,'#f8d68b',x+4*cos(i*pi/3),y+4*sin(i*pi/3),3,2,i*pi/3)
 }
}
function diceProps(t){
 for(let n=1;n<=6;n++)t['die'+n]=surface(192,192,(g,w,h)=>{
  g.beginPath()
  g.moveTo(13,0);g.arcTo(w,0,w,h,13);g.arcTo(w,h,0,h,13);g.arcTo(0,h,0,0,13);g.arcTo(0,0,w,0,13);g.clip()
  rect(g,grad(g,0,0,w,h,'#885834','#edce98','#fff5da','#c7a570'),0,0,w,h)
  rect(g,grad(g,0,0,65,h,'#fff4d6','#e7c590'),5,5,182,182)
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   if(!(i===0&&j===0?n%2:i*j===1?n>=2:i*j===-1?n>=4:n===6&&i))continue
   let x=96+i*51,y=96+j*51
   oval(g,'#fff2be',x,y+2,16,16)
   oval(g,n===1?'#791f14':'#271616',x,y,15,15)
   oval(g,'#ffffff33',x+2,y+8,7,3)
  }
  scumble(g,w,h,1200)
 })
}
function groundsProps(t){
 t.noise=surface(256,256,g=>{
  const pixels=g.createImageData(256,256)
  for(let j=0;j<pixels.data.length;j+=4){
   pixels.data[j]=rand()*255
   pixels.data[j+3]=255
  }
  g.putImageData(pixels,0,0)
 })
 // Borrow the dry stone and heather from the twilight painting.
 t.masonry=surface(768,384,(g,w,h)=>{
  g.drawImage(t.sky,515,530,226,122,0,0,w,h)
  rect(g,'#382b22a0',0,0,w,h)
  for(let y=0;y<h;y+=48){
   rect(g,'#0f15199a',0,y,w,3)
   rect(g,'#f6cc803d',0,y+3,w,2)
   for(let x=y%96?0:74;x<w;x+=145)rect(g,'#0d121792',x,y,3,48)
  }
  scumble(g,w,h,14000)
 })
 t.terrace=surface(1024,512,(g,w,h)=>{
  g.drawImage(t.masonry,0,0,w,h)
  g.fillStyle='#0e1213';g.fill(new Path2D('M338 512V303A174 174 0 0 1 686 303V512Z'))
  for(let r of [176,188,212,224]){
   g.strokeStyle=r===188?'#5e4837':'#b78b58';g.lineWidth=r===188?17:5
   g.beginPath();g.moveTo(512-r,512);g.lineTo(512-r,303)
   g.arc(512,303,r,pi,2*pi);g.lineTo(512+r,512);g.stroke()
  }
  g.save()
  g.beginPath();g.arc(512,303,168,pi,2*pi);g.lineTo(680,512);g.lineTo(344,512);g.clip()
  g.globalAlpha=.49;g.drawImage(t.masonry,344,130,336,382);g.globalAlpha=1
  oval(g,'#987861',512,342,118,19)
  oval(g,'#201e1a',512,339,108,13)
  rect(g,grad(g,415,0,608,0,'#40332a','#ad8963','#3d302a'),410,351,204,75)
  oval(g,'#5b473b',512,425,102,17)
  g.restore()
  for(let x of [80,801]){
   g.drawImage(t.plinth,x,55,143,463)
   pool(g,x+71,391,223,'#ff872962')
  }
  pool(g,512,455,326,'#ff852e85')
  rect(g,grad(g,0,0,0,29,'#b79971','#625342','#251912'),0,0,w,29)
 })
 t.parapet=surface(800,170,(g,w,h)=>{
  g.drawImage(t.masonry,0,0,w,h)
  g.globalCompositeOperation='destination-out'
  for(let x=51;x<w;x+=100)for(let j=0;j<4;j++)oval(g,'black',x+19*sin(j*pi/2),88+19*cos(j*pi/2),19,20)
  g.globalCompositeOperation='source-over'
  for(let y of [0,137])rect(g,grad(g,0,y,0,y+32,'#e4bd8e','#68503a','#211710'),0,y,w,33)
 })
 t.logs=surface(540,140,g=>{
  for(let i=0;i<7;i++){
   g.save();g.translate(117+i*49,76+15*cos(i*4))
   g.rotate(.42*sin(i*2))
   rect(g,grad(g,0,-19,0,19,'#ffab43','#7c3011','#1a0e09','#391407'),-106,-19,212,38)
   for(let j=0;j<37;j++)rect(g,j%3?'#120a08ab':'#ee591995',rand()*178-102,rand()*32-18,rand()*29,2)
   oval(g,'#38160c',102,0,8,19)
   g.restore()
  }
 })
 t.basket=surface(210,540,g=>{
  g.drawImage(t.turned,68,123,74,417)
  g.strokeStyle='#201512';g.lineWidth=12
  for(let i=0;i<6;i++){
   g.beginPath();g.moveTo(13+i*37,17);g.lineTo(67+i*15,148);g.stroke()
  }
  for(let y of [28,100]){g.beginPath();g.ellipse(105,y,100-y*.4,12,0,0,pi*2);g.stroke()}
 })
 t.bowl=surface(720,330,g=>{
  rect(g,grad(g,176,0,544,0,'#1a1715','#9e7452','#cb9061','#5e432f','#171513'),176,122,368,175)
  oval(g,'#251812',360,296,184,24)
  rect(g,grad(g,0,184,0,308,'#100901ef','#1b120e33','#0a0808ce'),176,184,368,124)
  g.fillStyle=grad(g,0,52,0,204,'#ed8f3d','#6e3418','#311811','#140f0c')
  g.fill(new Path2D('M7 57Q40 192 360 198Q680 196 713 57Z'))
  oval(g,'#ffcb67',360,58,353,57)
  oval(g,'#501b0b',360,58,344,51)
  pool(g,360,58,194,'#ffb733')
  for(let i=0;i<155;i++)oval(g,i%3?'#531b09':'#ffce59',175+rand()*370,46+rand()*42,rand()*32,rand()*11,rand())
  g.globalCompositeOperation='source-atop'
  g.globalAlpha=.36;g.drawImage(t.sky,513,540,213,107,0,0,720,330)
  g.globalAlpha=1;g.drawImage(surface(720,330,scumble),0,0)
 })
 t.gravel=surface(1024,1024,g=>{
  rect(g,'#272521',0,0,1024,1024)
  for(let i=0;i<43000;i++)oval(g,['#95725365','#10131991','#4e5146','#514538'][i%4],rand()*1024,rand()*1024,rand()*6,rand()*4,rand()*3)
 })
 t.rail=surface(768,200,g=>{
  for(let i=0;i<12;i++)g.drawImage(t.turned,i*64,0,64,200)
  for(let y of [0,172])rect(g,grad(g,0,y,0,y+28,'#d2a978','#604b37','#271f19'),0,y,768,28)
 })
 for(const [i,word] of ['TRUST','NO','ONE'].entries()){
  t['end'+i]=surface(900,200,g=>{
   g.font='500 128px "Bodoni Moda", Georgia, serif';g.textAlign='center';g.fillStyle=grad(g,0,18,0,165,'#b48f58','#fff3cf','#b9915a')
   // Keep the fine serifs visible after the 900px texture is reduced to phone size.
   g.strokeStyle=g.fillStyle;g.lineWidth=1.3;g.lineJoin='round'
   Array.from(word).forEach((c,j)=>{
    const x=450+(j-(word.length-1)/2)*137
    g.strokeText(c,x,146);g.fillText(c,x,146)
   })
  })
 }
}

function trialProps(t){
 // Original examples, independent of the live daily puzzle boards.
 const words='PAWN KING ROOK BISHOP LOCH GLEN TOR ISLE FIRE WIND RAIN SNOW DAWN NOON DUSK NIGHT'.split(' ')
 for(const word of new Set([...words,...'CROWNSHIELDT'])){
  const w=word.length===1?180:340
  t['type'+word]=surface(w,200,g=>{
   rect(g,grad(g,0,0,w,200,'#875226','#fae4ae','#d1a267','#a57442'),0,0,w,200)
   g.strokeStyle='#644025';g.lineWidth=4;g.strokeRect(10,10,w-20,180)
   g.fillStyle='#361d16';g.textAlign='center';g.textBaseline='middle'
   g.font=word.length===1?'112px Georgia':'64px Georgia'
   g.fillText(word,w/2,106,w-40)
   scumble(g,w,200,1700)
  })
 }
 t.prize=surface(560,700,g=>{
  for(let k of [-1,1]){
   g.save();g.translate(280,0);g.scale(k,1)
   for(let d of [28,21,6]){
    g.lineWidth=d;g.strokeStyle=d===28?'#271508':d===21?grad(g,0,77,0,241,'#4e270d','#d59c4a','#592c11','#c18741','#4e250a'):grad(g,0,80,0,251,'#8b532b','#f9d697','#774927','#ebc07b')
    g.stroke(new Path2D('M109 241C286 219 287 32 170 95Q153 125 193 140'))
   }
   oval(g,'#9f6c39',187,136,17,16)
   oval(g,'#efc886',185,130,9,5)
   g.restore()
  }
  g.drawImage(t.cup,100,0,360,557)
  oval(g,'#231911',280,530,142,22)
  oval(g,grad(g,153,0,399,0,'#471c08','#eab568','#71451f','#dbaf72','#351606'),280,527,137,17)
  rect(g,grad(g,0,0,560,0,'#100905','#704022','#21110b'),76,538,408,148)
  for(let y of [538,668])rect(g,'#b78a52',60,y,440,14)
  rect(g,grad(g,115,0,449,0,'#a86725','#ffdf99','#b97e38'),107,566,346,85)
  g.fillStyle='#341709';g.font='bold 31px Georgia';g.textAlign='center'
  g.globalAlpha=.95;g.fillText('GAMES CHAMPION',280,619,324);g.globalAlpha=1
  g.globalCompositeOperation='source-atop'
  g.drawImage(surface(560,700,scumble),0,0)
 })
}

function studyProps(t,b){
 t.ink=matte(b,11,1386,121,130,'M43 1391 Q68 1380 99 1390 L95 1402 Q141 1419 122 1488 Q69 1537 17 1492 Q4 1420 46 1404Z')
 t.quill=matte(b,0,1213,79,188,'M0 1215 Q47 1251 72 1344 L78 1400 63 1360 Q17 1334 0 1290Z')
 t.ledger=surface(1536,1040,(g,w,h)=>{
  rect(g,'#411710',0,0,w,h)
  for(let x of [24,768]){
   for(let i=12;i>=0;i--)rect(g,i%2?'#835334':'#d7ad71',x,34+i*2,734,944)
   rect(g,grad(g,x,0,x+734,0,'#805133','#e1bb81','#f3d9a3','#e3c08c','#bf915a','#7b5230'),x,28,734,942)
   g.strokeStyle='#85572d';g.lineWidth=3;g.strokeRect(x+51,90,634,811)
   for(let y=320;y<860;y+=104)rect(g,'#6a382761',x+82,y,568,2)
   g.textAlign='center';g.fillStyle='#4d2519'
   g.font='italic 76px Georgia';g.fillText(x===24?'The League':'Predictions',x+366,231)
   g.font='italic 55px Georgia'
   const lines=x===24?['Episode I','Episode II','Episode III','Episode IV','Episode V']:['Murder','Banishment']
   lines.forEach((v,i)=>g.fillText(v,x+309,397+104*i))
  }
  rect(g,'#722219',740,18,34,1021)
  rect(g,'#77251e',913,673,468,137)
  g.strokeStyle='#e8c68e';g.strokeRect(922,682,450,119)
  g.fillStyle='#ffedc8';g.font='68px Georgia';g.fillText('Save picks',1147,762)
  scumble(g,w,h,58000)
 })
 t.tick=surface(100,100,g=>{
  g.fillStyle='#301716';g.fill(new Path2D('M6 47L36 68Q70 16 99 5Q65 39 39 93Z'))
 })
 const brass=(g,w)=>grad(g,0,0,w,0,'#36200d','#c5833f','#ffe0a1','#976127','#442109','#dc9e4f','#44250e')
 t.balance=surface(360,900,g=>{
  const metal=brass(g,360)
  rect(g,grad(g,156,0,204,0,'#522605','#edbb69','#6f4217','#dd9142'),156,95,48,717)
  for(let [y,r] of [[853,177],[827,148],[790,97],[748,72],[703,50],[314,50],[269,67],[198,42],[107,48],[63,27]])
   oval(g,metal,180,y,r,r*.33+11)
  oval(g,metal,180,36,16,34)
  for(let y of [108,150,328,665,690,754,832]){
   oval(g,metal,180,y,y>720?93:36,9)
   oval(g,'#451f09',180,y+6,y>720?90:35,3)
  }
  g.globalCompositeOperation='source-atop'
  g.drawImage(surface(360,900,scumble),0,0)
 })
 t.arm=surface(1024,120,g=>{
  g.fillStyle=grad(g,0,24,0,95,'#28160a','#f8cc81','#6d350b','#cb8949','#261205')
  g.fill(new Path2D('M8 60Q340 52 512 9Q720 55 1016 60Q721 68 512 105Q313 69 8 60Z'))
  for(let x of [16,512,1008])oval(g,brass(g,1024),x,60,x===512?53:16,x===512?53:16)
 })
 t.pan=surface(360,400,g=>{
  for(let x of [12,180,348]){
   g.strokeStyle='#daab63';g.lineWidth=4;g.beginPath();g.moveTo(180,0);g.lineTo(x,320);g.stroke()
  }
  g.fillStyle=brass(g,360);g.fill(new Path2D('M5 318Q180 468 355 318Z'))
  oval(g,'#e7b86e',180,318,175,22);oval(g,'#532910',180,318,165,17)
 })
 t.token=surface(180,180,g=>{
  for(let r of [89,83,76,68])oval(g,r%2?brass(g,180):'#8c4514',90,90,r,r)
  for(let i=0;i<8;i++)oval(g,'#ffd58b',90+25*sin(i*pi/4),90+25*cos(i*pi/4),9,32,-i*pi/4)
 })
}

// Unproject painted strips in the study before mapping them onto the moving set.
function paintedHall(t,a){
 function strip(w,h,top,bottom,vertical=false){
  return surface(w,h,g=>{
   const n=vertical?w:h
   for(let i=0;i<n;i++){
    const [x,y,size]=top.map((v,k)=>v+(bottom[k]-v)*i/n)
    if(vertical)g.drawImage(a,x,y,1,size,i,0,1,h)
    else g.drawImage(a,x,y,size,1,0,i,w,1)
   }
  })
 }
 const panels=strip(340,520,[40,301,348],[104,342,265],true)
 const door=t.door.getContext('2d')
 door.drawImage(panels,103,100,514,860)
 const runner=strip(512,384,[143,696,217],[94,802,315])
 const tile=strip(160,160,[377,706,119],[423,823,100])
 t.parquet=surface(960,800,g=>{
  for(let i=0;i<6;i++)for(let j=0;j<5;j++)g.drawImage(tile,i*160,j*160)
 })
 const panel=strip(256,256,[152,51,218],[174,184,165])
 t.coffer=surface(768,512,g=>{
  for(let i=0;i<3;i++)for(let j=0;j<2;j++)g.drawImage(panel,i*256,j*256)
 })
 t.rug=surface(512,768,g=>{
  g.drawImage(runner,0,0);g.translate(0,768);g.scale(1,-1);g.drawImage(runner,0,0)
 })
 t.arch=matte(a,10,184,497,492,'M10 185H507V674H464V651H474V397H462V369H474 Q466 248 277 233 L262 247 245 233 Q49 244 41 369 H53V397H40V652H52V674H10Z')
 t.velvet=matte(a,856,61,200,684,'M859 64 Q912 304 1006 476 L1005 499 Q968 610 948 739 L1056 744 V218 Q1010 99 859 64')
 t.flowers=matte(a,858,415,66,103,'M887 514L872 511 881 500 877 466 Q847 448 869 424 Q891 402 916 429 Q932 455 902 467 L900 500 909 510Z')
 t.plinth=matte(a,872,515,40,80)
 t.landscape=matte(a,196,1260,164,203)
}

function enrich(t){
 // Layered plaster ribs and a gilt keystone, with the centre open to the next bay.
 t.arch=surface(1024,1024,g=>{
  g.fillStyle=grad(g,0,0,0,420,'#281912','#c09a69','#473222','#ac8154')
  g.fill(new Path2D('M0 0H1024V1024H960V420Q960 102 512 102Q64 102 64 420V1024H0Z'))
  for(let [d,c] of [[0,'#332014'],[7,'#dfa96a'],[12,'#6d4426'],[23,'#f3d096'],[29,'#674020'],[41,'#25190e']]){
   g.strokeStyle=c;g.lineWidth=6
   g.stroke(new Path2D('M'+(64-d)+' 1024V420 Q'+(64-d)+' '+(102-d)+' 512 '+(102-d)+' T'+(960+d)+' 420 V1024'))
  }
  for(let x of [0,932])for(let y of [392,408,433,758,976,997])
   rect(g,grad(g,0,y,0,y+15,'#3a2416','#ebc684','#785031','#23150b'),x,y,92,15)
  for(let i=0;i<12;i++)oval(g,i%2?'#875227':'#dba864',512+23*sin(i*pi/6),88+30*cos(i*pi/6),7,22,-i*pi/6)
  g.globalCompositeOperation='source-atop'
  g.drawImage(surface(1024,1024,scumble),0,0)
 })
 t.shaft=surface(512,512,g=>{
  for(let j=0;j<3;j++){
   g.save();g.transform(1,0,-.85,1,350+j*51,0)
   rect(g,grad(g,0,0,105,0,'#c7e6fe00','#c7e6fe71','#c7e6fe00'),0,0,105,512)
   g.restore()
  }
  g.globalCompositeOperation='destination-in'
  rect(g,grad(g,0,0,0,512,'#ffffff00','#ffffffaa','#ffffff00'),0,0,512,512)
 })
 t.coffer=surface(768,576,(g,w,h)=>{
  g.drawImage(t.wood,0,0,w,h)
  for(let x=0;x<w;x+=256)for(let y=0;y<h;y+=288){
   for(let d of [4,12,24,29]){
    g.strokeStyle=d%3?'#c19058':'#160c07';g.lineWidth=d%3?3:11
    g.strokeRect(x+d,y+d,256-2*d,288-2*d)
   }
   for(let i=0;i<12;i++)oval(g,'#a67440',x+128+24*sin(i*pi/6),y+144+24*cos(i*pi/6),6,24,-i*pi/6)
  }
  g.drawImage(t.shade,0,0,w,h)
 })
 // Leather writing surface with worn gold tooling, corner fans and fine grain.
 t.blotter=surface(2048,1792,(g,w,h)=>{
  rect(g,grad(g,0,0,w,h,'#071413','#233d34','#122421','#081311'),0,0,w,h)
  for(let d of [9,18,27,74,80,98]){
   g.lineWidth=d===18?7:3;g.strokeStyle='#bd8a45';g.strokeRect(d,d,w-d*2,h-d*2)
  }
  for(let i=0;i<4;i++){
   g.save();g.translate(i%2?w:0,i>1?h:0);g.scale(i%2?-1:1,i>1?-1:1)
   for(let x=54;x<w-48;x+=26)oval(g,'#b38749',x,51,6,15,.8)
   for(let j=0;j<17;j++){
    let a=j*pi/32
    for(let r of [86,174,227])oval(g,'#c49552',100+r*cos(a),100+r*sin(a),5,35,a+pi/2)
   }
   g.restore()
  }
  scumble(g,w,h,65000)
 })
 for(let name of ['candle']){
  let src=t[name]
  t[name]=surface(src.width*4,src.height*4,(g,w,h)=>{
   if(name==='candle'){
    g.beginPath();g.moveTo(0,0);g.lineTo(w,0);g.lineTo(w,h-68)
    g.quadraticCurveTo(w*.5,h+16,0,h-68);g.clip()
   }
   g.imageSmoothingQuality='high';g.drawImage(src,0,0,w,h)
   g.globalCompositeOperation='source-atop'
   g.drawImage(surface(w,h,(brush)=>scumble(brush,w,h,15000)),0,0)
  })
 }
}
