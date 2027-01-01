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

const trialsProps={trialsChest:"data:image/webp;base64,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",trialsClue:"data:image/webp;base64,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"}
