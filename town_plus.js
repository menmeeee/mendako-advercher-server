/* メンダコアドベンチャー 3Dタウン拡張(town_plus.js)
   町のまわりに: ひろば(噴水・ゆれるベンチ) / 東京タワー / 商店街(8店) / 遊園地 / 公園 / 小学校 を追加し、
   CPUのお客さん・のりもの・くるま(運転)・ショップ・もちもの・ふく・かぐ・テストを動かします。
   addon.js の 3Dタウンから window.TWX 経由で呼ばれます。サーバー側は town_plus.py */
(()=>{'use strict';
if(window.TWX||!window.THREE)return;
const TH=THREE,PI=Math.PI;
/* ---------- 部品 ---------- */
const MC={},GC={};
const mat=(c,o)=>{const k=c+(o?JSON.stringify(o):'');return MC[k]||(MC[k]=new TH.MeshStandardMaterial(Object.assign({color:c,roughness:.75},o||{})))};
const gb=(w,h,d)=>{const k='b'+w+'_'+h+'_'+d;return GC[k]||(GC[k]=new TH.BoxGeometry(w,h,d))};
const gc=(a,b,h,n)=>{const k='c'+a+'_'+b+'_'+h+'_'+n;return GC[k]||(GC[k]=new TH.CylinderGeometry(a,b,h,n||16))};
const gs=r=>{const k='s'+r;return GC[k]||(GC[k]=new TH.SphereGeometry(r,14,10))};
const gk=(r,h,n)=>{const k='k'+r+'_'+h+'_'+n;return GC[k]||(GC[k]=new TH.ConeGeometry(r,h,n||12))};
const W=new TH.Group();                       // 追加したものぜんぶ
const ANI=[],COL=[],IA=[];                    // 毎フレームの動き / あたり判定 / 近づくと出るボタン
const add=(o,x,y,z,p)=>{o.position.set(x,y,z);(p||W).add(o);return o};
const B=(w,h,d,c,x,y,z,p,o)=>add(new TH.Mesh(gb(w,h,d),mat(c,o)),x,y,z,p);
const C=(rt,rb,h,c,x,y,z,p,n,o)=>add(new TH.Mesh(gc(rt,rb,h,n),mat(c,o)),x,y,z,p);
const S=(r,c,x,y,z,p,o)=>add(new TH.Mesh(gs(r),mat(c,o)),x,y,z,p);
const K=(r,h,c,x,y,z,p,n,o)=>add(new TH.Mesh(gk(r,h,n),mat(c,o)),x,y,z,p);
const G=(x,y,z,p)=>add(new TH.Group(),x,y,z,p);
const GL={transparent:true,opacity:.45,roughness:.1};
const flat=(w,d,c,x,z,y,p)=>{const m=new TH.Mesh(new TH.PlaneGeometry(w,d),mat(c));m.rotation.x=-PI/2;return add(m,x,y||.03,z,p)};
const disc=(r,c,x,z,y)=>add(new TH.Mesh(new TH.CylinderGeometry(r,r,.1,40),mat(c)),x,y||.05,z);
const V3=(a)=>new TH.Vector3(a[0],a[1],a[2]),ZV=new TH.Vector3(0,0,1);
const beam=(a,b,t,c,p)=>{const d=V3(b).sub(V3(a)),L=d.length(),m=new TH.Mesh(new TH.BoxGeometry(t,t,L),mat(c));m.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);m.quaternion.setFromUnitVectors(ZV,d.normalize());(p||W).add(m);return m};
const rr=(c,x,y,w,h,r)=>{c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);c.fill()};
const lbl=(txt,w,h,fs,bg,fg,depth)=>{const sc=2,cv=document.createElement('canvas');cv.width=w*sc;cv.height=h*sc;const c=cv.getContext('2d');c.scale(sc,sc);c.fillStyle=bg||'#000b';rr(c,0,0,w,h,14);c.font='bold '+fs+'px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=fg||'#fff';c.fillText(txt,w/2,h/2+2);
 const sp=new TH.Sprite(new TH.SpriteMaterial({map:new TH.CanvasTexture(cv),transparent:true,depthTest:depth!==false}));sp.scale.set(w/40,h/40,1);return sp};
const solidBox=(cx,cz,hw,hd)=>COL.push({x0:cx-hw,x1:cx+hw,z0:cz-hd,z1:cz+hd});
const solidCirc=(cx,cz,r)=>COL.push({cx,cz,r});
const hit=(x,z,r)=>{for(const c of COL){if(c.r!=null){if(Math.hypot(x-c.cx,z-c.cz)<c.r+r)return true}else if(x>c.x0-r&&x<c.x1+r&&z>c.z0-r&&z<c.z1+r)return true}return false};
const act=(x,z,r,text,fn,show)=>IA.push({x,z,r,text,fn,show});
const rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0];
const tone=(f,d,v)=>{try{if(typeof AC!=='undefined'&&AC&&typeof tn==='function')tn(f,d||.15,'sine',v||.06)}catch(e){}};
/* ---------- 木・街灯・ベンチなど ---------- */
const TM=[new TH.MeshStandardMaterial({color:'#2f8f4a',roughness:.75}),new TH.MeshStandardMaterial({color:'#3aa55a',roughness:.75})];
function tree(x,z,s,p){s=s||1;const g=G(x,0,z,p||W);C(.3*s,.4*s,2*s,'#7a5230',0,s,0,g,6);add(new TH.Mesh(gk(1.7*s,3.6*s,8),TM[0]),0,3.6*s,0,g);add(new TH.Mesh(gk(1.3*s,3*s,8),TM[1]),0,5.2*s,0,g);return g}
const LAMPS=[],LAMPMAT={m:null};let HALO=null;
function halo(){if(HALO)return HALO;const cv=document.createElement('canvas');cv.width=cv.height=64;const x=cv.getContext('2d'),gr=x.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,230,150,1)');gr.addColorStop(.35,'rgba(255,210,110,.45)');gr.addColorStop(1,'rgba(255,200,100,0)');x.fillStyle=gr;x.fillRect(0,0,64,64);return HALO=new TH.CanvasTexture(cv)}
function lamp(x,z,c){const g=G(x,0,z);C(.1,.14,4,'#445',0,2,0,g,8);const b=S(.38,c||'#ffe9a0',0,4.15,0,g,{emissive:c||'#ffd060',emissiveIntensity:.9});LAMPMAT.m=b.material;
 const h=new TH.Sprite(new TH.SpriteMaterial({map:halo(),transparent:true,depthWrite:false,blending:TH.AdditiveBlending,opacity:0}));h.scale.set(4.2,4.2,1);h.position.set(0,4.15,0);h.visible=false;g.add(h);LAMPS.push({x,z,h});return g}
function bench(x,z,r,p){const g=G(x,0,z,p||W);g.rotation.y=r||0;B(2.4,.16,.7,'#b07a42',0,.55,0,g);B(2.4,.7,.12,'#9a6a38',0,.95,-.3,g);[-1,1].forEach(s=>B(.12,.55,.6,'#555',s*1.05,.28,0,g));return g}
function flowerbed(x,z,w,d){const g=G(x,0,z);B(w,.35,d,'#8a6a4a',0,.18,0,g);for(let i=0;i<w*d*.6;i++)S(.18,pick(['#ff6b9a','#ffd23f','#ff9f45','#fff','#c77dff']),rnd(-w/2+.3,w/2-.3),.5,rnd(-d/2+.3,d/2-.3),g);return g}
function balloons(x,z,y){const g=G(x,y||3,z);const cs=['#ff4d6d','#ffd23f','#4dabf7','#69db7c','#da77f2'];const bs=[];cs.forEach((c,i)=>{const b=S(.5,c,Math.cos(i*1.26)*.7,1.6+i%2*.4,Math.sin(i*1.26)*.7,g);b.scale.y=1.2;bs.push(b);beam([0,0,0],[b.position.x,b.position.y-.5,b.position.z],.03,'#ddd',g)});ANI.push(t=>{g.position.y=(y||3)+Math.sin(t/700+x)*.25;g.rotation.y=t/2500});return g}
/* ---------- ゾーンの名前の看板(遠くからも見える) ---------- */
function zoneSign(txt,x,z,y){const s=lbl(txt,300,64,34,'#10243acc','#fff',false);add(s,x,y||9,z);s.scale.multiplyScalar(1.5);return s}
/* ---------- 道・地面 ---------- */
function ground(){
 flat(60,6,'#7d7d86',61,0,.03);flat(6,40,'#7d7d86',0,52,.03);flat(6,62,'#7d7d86',0,-63,.03);flat(60,6,'#7d7d86',-62,0,.03);
 flat(16,100,'#9a9aa4',60,0,.04);                                       // 商店街
 for(let z=-46;z<=46;z+=6)flat(.3,2.4,'#fff',60,z,.05);
 disc(13.5,'#e8dcc0',0,58);disc(9.9,'#d8c9a4',0,58,.07);disc(3.5,'#e8dcc0',0,58,.09);   // ひろば
 flat(64,44,'#efe0c0',51,-65,.04);                                       // 遊園地
 flat(60,42,'#82d46c',-52,-65,.04);                                      // 公園
 flat(44,36,'#d8c7a0',-60,12,.04);                                       // 学校のグラウンド
 flat(8,60,'#7d7d86',0,-63,.03);
 flat(3,12,'#aaa',-40,12,.05);                                           // 学校の門の道
 flat(60,3,'#aaa',-62,12,.05);
}
/* ---------- ひろば: 噴水 + ゆれるベンチ ---------- */
const BENCHES=[];
function plaza(cx,cz){
 const g=G(cx,0,cz);
 C(4.6,4.8,.9,'#cfd6dd',0,.45,0,g,32);
 const wt=C(4.2,4.2,.95,'#5cc4f0',0,.5,0,g,32,{transparent:true,opacity:.85,emissive:'#2288bb',emissiveIntensity:.3});
 C(.9,1.2,2.4,'#d5dbe2',0,1.6,0,g);C(2.5,2.7,.45,'#cfd6dd',0,1.9,0,g,24);C(1.4,1.5,.4,'#d5dbe2',0,3.1,0,g,20);
 [0,1,2,3,4,5,6,7].forEach(k=>{const a=k*PI/4;S(.28,'#fde68a',Math.cos(a)*4.9,1,Math.sin(a)*4.9,g,{emissive:'#ffd060',emissiveIntensity:.7})});
 const N=108,pos=new Float32Array(N*3),geo=new TH.BufferGeometry();geo.setAttribute('position',new TH.BufferAttribute(pos,3));
 const pts=new TH.Points(geo,new TH.PointsMaterial({color:'#c8efff',size:.42,transparent:true,opacity:.95}));pts.frustumCulled=false;g.add(pts);
 ANI.push(t=>{const T=t/1000;let n=0;for(let j=0;j<9;j++)for(let k=0;k<12;k++){const ph=(T*.8+k/12+j*.07)%1,h=4*ph*(1-ph);let x=0,y,z=0;
   if(j==0){y=3.3+h*4.2;x=Math.sin(k*2.1)*.15*ph;z=Math.cos(k*2.1)*.15*ph}else{const a=(j-1)*PI/4+Math.sin(k)*.08,r=.9+ph*3.4;x=Math.cos(a)*r;z=Math.sin(a)*r;y=2.9+h*3.2-ph*.3}
   pos[n++]=x;pos[n++]=y;pos[n++]=z}geo.attributes.position.needsUpdate=true;wt.scale.y=1+Math.sin(T*3)*.05;wt.position.y=.5+Math.sin(T*2)*.02});
 solidCirc(cx,cz,5.2);
 for(let k=0;k<6;k++){const a=k*PI/3+PI/6,bx=cx+Math.cos(a)*9,bz=cz+Math.sin(a)*9,yaw=Math.atan2(-Math.cos(a),-Math.sin(a)),pv=G(bx,0,bz);pv.rotation.y=0;const bn=bench(0,0,yaw,pv);
  BENCHES.push({pv,bn,bx,bz,yaw,sit:0,ph:k*1.3});
  act(bx,bz,3.4,'🪑 すわる(ゆれるベンチ)',()=>sit(BENCHES[k]));}
 BENCHES.forEach(b=>solidCirc(b.bx,b.bz,.9));
 for(let k=0;k<8;k++){const a=k*PI/4+PI/8;tree(cx+Math.cos(a)*16.5,cz+Math.sin(a)*16.5,1.1)}
 for(let k=0;k<4;k++)lamp(cx+Math.cos(k*PI/2+PI/4)*12.5,cz+Math.sin(k*PI/2+PI/4)*12.5);
 [[-8,12],[8,12]].forEach(([a,b])=>flowerbed(cx+a,cz+b-2,5,2));
 balloons(cx-12,cz+3);balloons(cx+12,cz+3);
 zoneSign('⛲ ひろば',cx,cz-3,10);
 ANI.push(t=>{BENCHES.forEach(b=>{b.bn.rotation.z=Math.sin(t/900+b.ph)*(b.sit?.11:.035)})});
}
function sit(b){if(!ready())return;endMode(true);M={kind:'sit',t:0,b};b.sit=1;TW.x=b.bx;TW.z=b.bz;TW.pose={k:2,x:b.bx,z:b.bz,r:b.yaw};tick('🪑 ゆらゆら…(動くと立ちます)')}
/* ---------- 東京タワー ---------- */
let ELV=null;const TOWER={x:0,z:-80};let towerLight;
function tower(cx,cz){
 const g=G(cx,0,cz),OR='#ff5a1f',WH='#f4f4f4';
 const hw1=y=>10-5.5*(y/40),hw2=y=>4.5-2.5*((y-42)/26);
 const ring=(y,h,c)=>{const a=[[-h,y,-h],[h,y,-h],[h,y,h],[-h,y,h]];for(let i=0;i<4;i++)beam(a[i],a[(i+1)%4],.45,c,g)};
 const faces=(y0,y1,h0,h1,c)=>{[[1,0],[0,1],[-1,0],[0,-1]].forEach(([dx,dz])=>{const px=dz?1:0,pz=dx?1:0;
   const P=(s,y,h)=>[dx*h+px*s*h,y,dz*h+pz*s*h];beam(P(-1,y0,h0),P(1,y1,h1),.28,c,g);beam(P(1,y0,h0),P(-1,y1,h1),.28,c,g)})};
 for(let b=0;b<5;b++){const y0=b*8,y1=y0+8,c=b%2?WH:OR;ring(y0,hw1(y0),c);faces(y0,y1,hw1(y0),hw1(y1),c)}
 ring(40,hw1(40),OR);
 [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([sx,sz])=>{beam([sx*10,0,sz*10],[sx*4.5,40,sz*4.5],.9,OR,g);beam([sx*4.5,42,sz*4.5],[sx*2,68,sz*2],.6,OR,g);B(2.6,1.2,2.6,'#999',sx*10,.6,sz*10,g)});
 for(let b=0;b<3;b++){const y0=42+b*8.7,y1=y0+8.7,c=b%2?WH:OR;ring(y0,hw2(y0),c);faces(y0,y1,hw2(y0),hw2(y1),c)}
 ring(68,2,OR);
 const GLS={transparent:true,opacity:.22,emissive:'#7ac8ff',emissiveIntensity:.1,roughness:.05};
 const slabs=(y,w,t,c,hole)=>{const a=(w+hole)/4,l=(w-hole)/2;B(w,t,l,c,0,y,a,g);B(w,t,l,c,0,y,-a,g);B(l,t,hole,c,a,y,0,g);B(l,t,hole,c,-a,y,0,g)};
 const cabin=(y,hw,h)=>{[[0,1],[0,-1],[1,0],[-1,0]].forEach(([dx,dz])=>B(dx?.1:hw*2,h,dz?.1:hw*2,'#cfefff',dx*hw,y+h/2,dz*hw,g,GLS));
   [[-1,-1],[1,-1],[1,1],[-1,1],[0,-1],[0,1],[-1,0],[1,0]].forEach(([a,b])=>B(.45,h,.45,OR,a*hw,y+h/2,b*hw,g));slabs(y+h+.2,hw*2+.8,.45,WH,4.4)};
 slabs(39.4,24,.5,'#9aa3ad',4.4);                                                // 展望台のゆか(まん中はエレベーターの穴)
 [[0,12],[0,-12],[12,0],[-12,0]].forEach(([x,z])=>B(x?.15:24,1,z?.15:24,'#dde',x,40.1,z,g));
 cabin(39.65,11.9,4.2);B(4,4.4,4,OR,0,41.8,0,g);                                  // ガラスばりの展望室 + エレベーターの柱
 slabs(66.2,20,.45,'#aab',4.4);cabin(66.4,4.5,3.6);B(1.8,3.8,1.8,OR,0,68.3,0,g);   // 上の展望室
 ELV=B(3,3.4,3,'#cfefff',cx,1.7,cz,W,GLS);ELV.visible=false;                     // エレベーター(のぼるときだけ見える)
 const ac=[[72,96,.6,.35,OR],[96,112,.35,.22,WH],[112,126,.22,.14,OR],[126,140,.14,.06,WH]];ac.forEach(([a,b,r1,r2,c])=>C(r2,r1,b-a,c,0,(a+b)/2,0,g,8));
 towerLight=S(.7,'#ff2222',0,140.6,0,g,{emissive:'#ff0000',emissiveIntensity:1});
 ANI.push(t=>{towerLight.material.emissiveIntensity=.2+Math.abs(Math.sin(t/500))*1.6;towerLight.scale.setScalar(.8+Math.abs(Math.sin(t/500))*.5)});
 [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([sx,sz])=>solidCirc(cx+sx*9.6,cz+sz*9.6,2.3));solidCirc(cx,cz,3.2);
 for(let k=0;k<6;k++){const a=k*PI/3;lamp(cx+Math.cos(a)*17,cz+Math.sin(a)*17+4)}
 for(let k=0;k<10;k++)tree(cx+rnd(-30,30),cz+rnd(-8,8)-10,1);
 flat(30,30,'#e8dcc0',cx,cz,.05);
 const sg=lbl('🗼 とうきょうタワー',340,64,32,'#c8324acc','#fff');add(sg,cx,14,cz+14);sg.scale.multiplyScalar(1.4);
 zoneSign('🗼 とうきょうタワー',cx,cz,150);
 act(cx,cz+14,4.5,'🗼 展望台にのぼる',()=>towerRide(1));
}

/* ---------- CPUのお客さん・店員 ---------- */
const NPC=[],SKIN=['#e8607a','#5aa0f0','#f0c040','#58c878','#a070e0','#ff8c42','#4ecdc4','#f783ac'];
function fakeAv(label,seed){seed=Math.abs(Math.round(+seed||0));const u={type:seed%5,col:SKIN[seed%SKIN.length]},g=mkAv(u,label);g.scale.setScalar(1.3);return g}
function bubble(g,t){try{showBB(g,t)}catch(e){}}
function spriteOn(g,emo,x,y,z,s){const sp=esp(emo);sp.position.set(x,y,z);sp.scale.set(s,s,1);g.add(sp);return sp}
/* ---------- 商店街のお店 ---------- */
const SHOPD={
 veg:{name:'八百屋',icon:'🥕',c1:'#3a9d4a',c2:'#fff',wall:'#f3ecd2',roof:'#5a7d3a',say:['いらっしゃい!','やさいは新鮮だよ!','今日はトマトが安いよ!']},
 cake:{name:'ケーキ屋',icon:'🍰',c1:'#ff7fa8',c2:'#fff',wall:'#fff0f5',roof:'#e0507a',say:['いらっしゃいませ♪','ケーキはいかが?','おいしいよ!']},
 dag:{name:'駄菓子屋',icon:'🍬',c1:'#e8453c',c2:'#ffe08a',wall:'#e6cf9a',roof:'#7a4a2a',say:['いらっしゃい','10円からあるよ','あたりが出るかな?']},
 fuku:{name:'服屋',icon:'👕',c1:'#8e5be0',c2:'#fff',wall:'#f3eaff',roof:'#5a3c9a',say:['いらっしゃいませ','ぼうしも あるよ','にあうかな?']},
 pop:{name:'ポップコーン屋',icon:'🍿',c1:'#e8302c',c2:'#fff',wall:'#fff7e0',roof:'#b02020',say:['できたてだよ!','アツアツ ポップコーン!','4つのあじがあるよ']},
 jc:{name:'ジュース・チュロス屋',icon:'🥤',c1:'#2d8fe0',c2:'#ffd23f',wall:'#e8f6ff',roof:'#1a5a9a',say:['つめたいよ!','チュロス あげたて!','コーラ・メロン・オレンジ!']},
 fur:{name:'家具屋',icon:'🛋️',c1:'#9a6a3a',c2:'#f4e2c0',wall:'#f1e4cc',roof:'#6a4220',say:['いらっしゃいませ','お部屋に どうぞ','レジも売ってるよ']},
 car:{name:'車屋',icon:'🚗',c1:'#4a5568',c2:'#ff5a5f',wall:'#e8ecf1',roof:'#2d3748',say:['いらっしゃいませ','運転してみませんか?','かっこいい車があるよ']}};
const SHOPPOS={};                                   // 店ごとのまえの位置(CPUが立ち止まる)
function shop(id,sx,sz,face,shopKey){
 const D=SHOPD[id],g=G(sx,0,sz);g.rotation.y=face>0?PI/2:-PI/2;
 B(12,.2,8,id=='fuku'?'#e0d0f0':'#efe4c8',0,.1,0,g);B(12,5,.3,D.wall,0,2.6,-4,g);B(.3,5,8,D.wall,-6,2.6,0,g);B(.3,5,8,D.wall,6,2.6,0,g);B(12.8,.4,8.8,D.roof,0,5.3,0,g);
 const aw=G(0,4.4,4.7,g);aw.rotation.x=.5;for(let i=0;i<6;i++)B(2,.14,2.6,i%2?D.c2:D.c1,(i-2.5)*2,0,0,aw);
 if(id!='car'&&id!='bike'){B(9,1.1,1.2,'#a0703c',0,.7,2.2,g);B(9.4,.12,1.5,'#d9b27a',0,1.3,2.2,g)}
 B(10,1.3,.3,D.c1,0,6.3,4.1,g);const sg=lbl(D.icon+' '+D.name,330,60,32,D.c1+'f2','#fff');add(sg,0,6.3,4.4,g);sg.scale.multiplyScalar(.95);
 SHOPDECO[id](g);
 const kx=id=='car'||id=='bike'?4.2:id=='fur'?-4.3:0,kz=id=='car'||id=='bike'?-2.6:id=='fur'?.5:.2,kp=fakeAv('てんいん',(id.charCodeAt(0)*7)%5);kp.position.set(kx,.15,kz);g.add(kp);
 let sayT=Math.random()*6;ANI.push((t,dt)=>{sayT-=dt;if(sayT<0){sayT=rnd(9,18);if(near(sx,sz,22))bubble(kp,pick(D.say))}kp.position.y=.15+Math.abs(Math.sin(t/700+sx))*.05});
 solidBox(sx-face*.65,sz,3.55,6.2);
 const fx=sx+face*6.8;SHOPPOS[id]={x:fx,z:sz,face};
 act(fx,sz,4.2,D.icon+' '+D.name+'に入る(買う)',()=>openShop(shopKey||id));
 return g;
}
const near=(x,z,r)=>typeof TW!=='undefined'&&Math.hypot(TW.x-x,TW.z-z)<r;
const SHOPDECO={
 veg(g){[[-3,'#e8453c'],[0,'#ffd23f'],[3,'#ff7a2e']].forEach(([x,c],i)=>{B(2.4,.6,1,'#b8864f',x,1.65,2.2,g);for(let k=0;k<6;k++)S(.28,c,x-.9+k*.36,2.05+(k%2)*.12,2.2,g)});
  [[-3.5,'#58c878'],[0,'#e8453c'],[3.5,'#ff9f45']].forEach(([x,c])=>{B(2.6,.5,1,'#b8864f',x,.4,-2.8,g);B(2.6,.5,1,'#b8864f',x,1.2,-2.8,g);for(let k=0;k<6;k++){S(.3,c,x-1+k*.4,.85,-2.8,g);S(.3,c,x-1+k*.4,1.65,-2.8,g)}});
  B(1,1.4,.1,'#2d6a3a',-5.4,3,-3.8,g)},
 cake(g){B(8,1.3,1,'#fff',0,1.95,2.2,g,GL);[[-3,'#ff9ec4'],[-1,'#8a5a3a'],[1,'#fff0a0'],[3,'#ff7fa8']].forEach(([x,c])=>{C(.7,.7,.5,c,x,1.7,2.2,g);C(.72,.72,.14,'#fff',x,2,2.2,g);S(.14,'#e0102a',x,2.18,2.2,g)});
  B(10,.1,1,'#f6d8e4',0,3.2,-3.6,g);for(let k=0;k<5;k++){C(.6,.6,.5,pick(['#ff9ec4','#8a5a3a','#fff0a0']),-4+k*2,3.5,-3.6,g)}},
 dag(g){for(let r=0;r<3;r++)B(10.5,.12,.9,'#6a4a2a',0,1.2+r*1.1,-3.4,g);for(let r=0;r<3;r++)for(let k=0;k<9;k++)C(.3,.3,.6,pick(['#ff6b6b','#ffd93d','#6bcb77','#4d96ff','#ff9f45','#c77dff']),-4.8+k*1.2,1.55+r*1.1,-3.4,g,10);
  for(let k=0;k<4;k++)B(.9,.6,.9,pick(['#ffd93d','#ff6b6b','#4d96ff']),-3.6+k*2.4,1.65,2.2,g);[-4,-1.5,1.5,4].forEach(x=>S(.45,'#e8302c',x,3.9,3.6,g,{emissive:'#a00',emissiveIntensity:.5}))},
 fuku(g){[-3.5,0,3.5].forEach((x,i)=>{C(.12,.18,2.2,'#999',x,1.2,-1,g);const c=['#ff6b9a','#4dabf7','#ffd23f'][i];B(1,1.1,.5,c,x,2.3,-1,g);S(.3,'#f4d6b8',x,3.1,-1,g);B(.35,.9,.3,c,x-.75,2.25,-1,g);B(.35,.9,.3,c,x+.75,2.25,-1,g)});
  B(.1,2.6,3.4,'#bfe3ff',5.8,2.2,-2,g,{transparent:true,opacity:.55,metalness:.6});for(let k=0;k<7;k++)B(.6,1,.06,pick(['#ff6b9a','#4dabf7','#ffd23f','#69db7c','#fff']),-4.3+k*1.2,3,-3.8,g)},
 pop(g){B(2.4,2.6,1.6,'#e8302c',-2.6,2.7,2.2,g);B(2.1,1.6,1.3,'#ffffff',-2.6,3.2,2.2,g,{transparent:true,opacity:.5});const pc=[];for(let k=0;k<14;k++)pc.push(S(.2,'#fff7d6',-3.3+(k%5)*.35,2.7+(k/5|0)*.4,2.2+((k*7)%3-1)*.25,g));
  ANI.push(t=>pc.forEach((p,i)=>{p.position.y=2.7+(i/5|0)*.4+Math.abs(Math.sin(t/200+i*1.7))*.35}));
  [[1,'#ff9ec4'],[2.2,'#7a4a2a'],[3.4,'#ffd23f'],[4.6,'#e8302c']].forEach(([x,c])=>{C(.5,.38,.8,c,x,1.7,2.2,g);for(let k=0;k<3;k++)S(.27,'#fff7d6',x-.2+k*.2,2.15,2.2,g)});B(10,.3,.1,'#e8302c',0,4.1,3.7,g)},
 jc(g){[[-3.4,'#4a2a12'],[-1.8,'#7bd88f'],[-.2,'#ffa94d']].forEach(([x,c])=>{C(.55,.55,1.6,c,x,2.2,2.2,g,16,{transparent:true,opacity:.85});C(.6,.6,.2,'#ddd',x,3.1,2.2,g);B(.12,.12,.4,'#999',x,1.6,2.8,g)});
  for(let k=0;k<5;k++)C(.3,.22,.5,'#fff',2+k*.02,1.65+k*.34,2.2,g);for(let k=0;k<6;k++){const c=C(.12,.12,1.4,'#e8a23a',3+k*.35,2.1,2.4,g,8);c.rotation.z=.25}
  B(2.4,1.8,1,'#fff',-4.9,2.2,-3.2,g,GL);for(let k=0;k<3;k++)C(.15,.15,1,'#e8a23a',-5.4+k*.5,2.4,-3.2,g,8)},
 fur(g){B(3,.6,1.3,'#d95f5f',2.4,.7,-1.5,g);B(3,.9,.3,'#c34a4a',2.4,1.2,-2.1,g);B(.3,.8,1.3,'#c34a4a',.9,.9,-1.5,g);B(.3,.8,1.3,'#c34a4a',3.9,.9,-1.5,g);
  B(2.2,.15,1.3,'#b07a42',-1,1.1,-1.5,g);[[-1.9,-1],[-.1,-1],[-1.9,-2],[-.1,-2]].forEach(([x,z])=>B(.12,1,.12,'#8a5a30',x,.55,z+.5,g));
  B(2.2,3.6,.6,'#8a5a30',-3.8,2,-3.5,g);for(let k=0;k<4;k++)B(1.8,.1,.5,'#b07a42',-3.8,.9+k*.9,-3.2,g);C(.05,.05,2.2,'#555',4.6,1.1,1.5,g,6);C(.5,.7,.6,'#ffe9a0',4.6,2.4,1.5,g,12,{emissive:'#ffd060',emissiveIntensity:.5});
  B(2.4,.5,3,'#9ab6e0',0,.4,3,g);B(2.4,.5,.4,'#7f9dcb',0,.9,1.6,g)},
 car(g){[[-2.9,'#e8453c',0],[2.9,'#4dabf7',1]].forEach(([x,c,i])=>{const m=mkCar(i?'jeep':'sports',true);m.position.set(x,.2,.6);m.rotation.y=i?.3:-.3;g.add(m);ANI.push(t=>{m.rotation.y+=.004*(i?1:-1)})});
  B(3,.2,3,'#555',-2.9,.2,.6,g);B(3,.2,3,'#555',2.9,.2,.6,g)}
};
function street(){
 const L=[['veg',46,-33,1],['cake',46,-11,1],['dag',46,11,1],['fuku',46,33,1],['pop',74,-33,-1],['jc',74,-11,-1],['fur',74,11,-1],['car',74,33,-1]];
 L.forEach(([id,x,z,f])=>shop(id,x,z,f));
 [-44,46].forEach((z,k)=>{[-8.5,8.5].forEach(s=>{C(.3,.3,7,'#c8324a',60+s,3.5,z,W,8)});B(17.5,1.2,.6,'#c8324a',60,7,z,W);B(17.9,.3,.8,'#ffd23f',60,7.8,z,W);const s=lbl('🏪 しょうてんがい',300,56,30,'#c8324af0','#fff');add(s,60,7,z+(k?-.5:.5));s.scale.multiplyScalar(.9)});
 for(let z=-40;z<=40;z+=16){lamp(52.8,z+3);lamp(67.2,z+3)}
 for(let z=-40;z<=40;z+=16){flowerbed(60,z+3,1.6,1.6)}
 [-22,0,22].forEach(z=>{bench(54.2,z,PI/2);bench(65.8,z,-PI/2)});
 for(let z=-40;z<=40;z+=16){const b=lbl('SALE',64,28,16,'#e8302c','#fff');add(b,60,6,z)}
 zoneSign('🏪 しょうてんがい',60,0,12);
 balloons(54,-41);balloons(66,41);
 /* 商店街の入口 / ひろばの入口にも案内 */
}
/* ---------- CPUのお客さんの動かし方 ---------- */
function npcAdd(kind,x,z,seed){const g=fakeAv('おきゃくさん',seed);g.position.set(x,0,z);W.add(g);const n={g,x,z,tx:x,tz:z,wait:rnd(0,4),sp:rnd(1.8,2.6),kind,held:null,ph:Math.random()*9,mode:'go'};NPC.push(n);return n}
const SHOPIDS=['veg','cake','dag','fuku','pop','jc','fur','car'],FOODS={veg:['🍎','🍌','🍅'],cake:['🍰','🍩','🍮'],dag:['🍬','🍭','🍫'],pop:['🍿'],jc:['🥤','🍊','🥖'],fuku:[''],fur:[''],car:['']};
const TALK={veg:['トマトください!','おいしそう!'],cake:['ケーキ たべたい♪','いちごケーキに しよう'],dag:['あたり出るかな','ラムネください'],fuku:['このぼうし かわいい','にあう?'],pop:['ポップコーン おいしい!','キャラメルにしよう'],jc:['のどかわいた〜','チュロス あつい!'],fur:['このソファいいな','お部屋に ほしい'],car:['かっこいい!','運転したいな']};
function nextTarget(n){
 const k=n.kind;
 if(k=='street'){const id=pick(SHOPIDS),p=SHOPPOS[id];n.shop=id;n.tx=p.x-p.face*.4+rnd(-1,1)*.5;n.tz=p.z+rnd(-3,3);n.mode='shop';return}
 n.shop=null;n.mode='go';
 if(k=='plaza'){const a=rnd(0,PI*2),r=rnd(7,13);n.tx=Math.cos(a)*r;n.tz=58+Math.sin(a)*r;return}
 const R={amu:[22,80,-84,-48],park:[-80,-24,-84,-46],school:[-80,-45,-4,26],mall:[24,52,56.5,62],stn:[-78,-47,69,77]}[k];
 for(let i=0;i<12;i++){const x=rnd(R[0],R[1]),z=rnd(R[2],R[3]);if(!hit(x,z,1.5)){n.tx=x;n.tz=z;return}}
}
function npcFrame(dt,t){
 NPC.forEach(n=>{
  if(n.off){n.g.visible=false;return}
  const g=n.g,far=Math.hypot(TW.x-n.x,TW.z-n.z)>70;g.visible=!far;
  if(n.wait>0){n.wait-=dt;if(n.wait<=0){if(n.held){g.remove(n.held);n.held=null}nextTarget(n)}else g.position.y=Math.abs(Math.sin(t/900+n.ph))*.03;return}
  const dx=n.tx-n.x,dz=n.tz-n.z,d=Math.hypot(dx,dz);
  if(d<.3){
   if(n.mode=='shop'){const p=SHOPPOS[n.shop],fd=FOODS[n.shop];g.rotation.y=p.face>0?PI/2:-PI/2;if(fd&&fd[0]&&!far)n.held=spriteOn(g,pick(fd),.6,.5,.45,.8);if(!far)bubble(g,pick(TALK[n.shop]));n.wait=rnd(4,7)}
   else{n.wait=rnd(1.5,5);if(Math.random()<.25&&!far)bubble(g,pick(['たのしい!','いい天気','あそぼう!','おなかすいた']))}
   return}
  const s=Math.min(d,n.sp*dt);n.x+=dx/d*s;n.z+=dz/d*s;g.position.set(n.x,Math.abs(Math.sin(t/110+n.ph))*.08,n.z);g.rotation.y=Math.atan2(dx,dz)});
}
function npcInit(){
 const set=(kind,count,box)=>{for(let i=0;i<count;i++){let x,z;for(let k=0;k<20;k++){x=rnd(box[0],box[1]);z=rnd(box[2],box[3]);if(!hit(x,z,1.5))break}const n=npcAdd(kind,x,z,NPC.length+i);nextTarget(n)}};
 set('street',8,[55.5,64.5,-34,34]);set('plaza',3,[-10,10,48,68]);set('amu',4,[22,80,-84,-48]);set('park',3,[-80,-24,-84,-46]);set('school',2,[-80,-45,-4,26]);set('mall',5,[24,52,56.5,62]);set('stn',3,[-78,-47,69,77]);
}

/* ---------- 遊園地 ---------- */
SHOPD.amu=Object.assign({},SHOPD.pop,{name:'遊園地売店',icon:'🎡',c1:'#ff5a8a',say:['ポップコーンあるよ!','ジュースもあるよ!','楽しんでね!']});
SHOPDECO.amu=g=>{SHOPDECO.pop(g);[-4,4].forEach(x=>S(.5,'#ff5a8a',x,4.2,3.4,g))};
const RIDE={};                                              // のりもの: 名前 → {board(): 乗る}
function fence(x0,x1,z0,z1,gaps,c){                          // 四角いさく。gaps=[[軸,から,まで]...] は出入口
 const seg=(a,b,fix,ax)=>{for(let u=a;u<b;u+=4){const m=Math.min(u+4,b),mid=(u+m)/2;if(gaps.some(q=>q[0]==ax&&q[3]==fix&&mid>q[1]&&mid<q[2]))continue;
   const P=v=>ax=='x'?[v,0,fix]:[fix,0,v];beam([P(u)[0],.6,P(u)[2]],[P(m)[0],.6,P(m)[2]],.12,c,W);beam([P(u)[0],1.2,P(u)[2]],[P(m)[0],1.2,P(m)[2]],.12,c,W);B(.25,1.5,.25,c,P(u)[0],.75,P(u)[2])}};
 seg(x0,x1,z0,'x');seg(x0,x1,z1,'x');seg(z0,z1,x0,'z');seg(z0,z1,x1,'z')}
function ferris(cx,cz){
 const g=G(cx,0,cz),R=11,HY=13.5,wheel=G(0,HY,0,g),gon=[];
 [-2.4,2.4].forEach(z=>{beam([-6,0,z],[0,HY,z],.55,'#e8e8f0',g);beam([6,0,z],[0,HY,z],.55,'#e8e8f0',g)});beam([0,HY,-2.4],[0,HY,2.4],.7,'#c8324a',g);
 const pt=(i,z)=>[Math.cos(i*PI/12)*R,Math.sin(i*PI/12)*R,z];
 [-1.6,1.6].forEach(z=>{for(let i=0;i<24;i++)beam(pt(i,z),pt(i+1,z),.28,i%2?'#ff7aa8':'#fff',wheel);for(let i=0;i<24;i+=2)beam([0,0,z],pt(i,z),.12,'#ddd',wheel)});
 for(let i=0;i<24;i+=2)beam(pt(i,-1.6),pt(i,1.6),.16,'#ddd',wheel);
 const cols=['#ff5a5f','#ffd23f','#4dabf7','#69db7c','#da77f2','#ff9f45'];
 for(let i=0;i<12;i++){const q=G(0,0,0,g);B(1.8,1.3,1.8,cols[i%6],0,.9,0,q);B(2.1,.2,2.1,'#fff',0,1.62,0,q);B(1.5,.6,.1,'#bfe9ff',0,1.1,.95,q,GL);beam([0,1.7,0],[0,2.7,0],.08,'#999',q);gon.push(q)}
 let ang=0;ANI.push((t,dt)=>{ang=t/1000*.12;wheel.rotation.z=ang;gon.forEach((q,i)=>{const a=ang+i*PI/6;q.position.set(Math.cos(a)*R,HY+Math.sin(a)*R-2.7,0)})});
 solidBox(cx,cz,6.4,2.9);
 const lights=[],bulb=(x,y,z,p,r)=>{const m=new TH.MeshStandardMaterial({color:'#fff',emissive:'#ffee88',emissiveIntensity:1,roughness:.4});const o=new TH.Mesh(gs(r||.2),m);add(o,x,y,z,p);lights.push({m,h:lights.length});return o};
 for(let i=0;i<24;i++){const x=Math.cos(i*PI/12)*R,y=Math.sin(i*PI/12)*R;bulb(x,y,2,wheel);bulb(x,y,-2,wheel)}      // 外わの ふちどり(りょうがわ)
 for(let i=0;i<24;i+=2)[.3,.55,.8].forEach(k=>[-1.6,1.6].forEach(z=>bulb(Math.cos(i*PI/12)*R*k,Math.sin(i*PI/12)*R*k,z,wheel,.15)));  // スポークのでんきゅう
 gon.forEach(q=>{bulb(-.9,2.85,.9,q,.13);bulb(.9,2.85,.9,q,.13);bulb(-.9,2.85,-.9,q,.13);bulb(.9,2.85,-.9,q,.13)});            // ゴンドラのランプ
 ANI.push(t=>{let n=0;try{n=nightK(gHour())}catch(e){}const gl=.45+n*2.1;
  lights.forEach(l=>{const h=((l.h*.037)+t/6000)%1,w=.6+.4*Math.sin(t/260-l.h*.45);if(l.m.color&&l.m.color.setHSL){l.m.color.setHSL(h,1,.6);l.m.emissive.setHSL(h,1,n>.05?.55:.5)}l.m.emissiveIntensity=gl*w})});
 RIDE.ferris=()=>{let bi=0,bs=9;gon.forEach((q,i)=>{const a=ang+i*PI/6,s=Math.sin(a);if(s<bs){bs=s;bi=i}});
  startRide({kind:'ferris',dur:2*PI/.12*.95,exit:[cx,cz+7],pos:()=>{const a=ang+bi*PI/6;return[cx+Math.cos(a)*R,HY+Math.sin(a)*R-2.7+.35,cz,0]}},'🎡 かんらんしゃ たかーい!')};
 act(cx,cz+6.5,4.4,'🎡 かんらんしゃにのる',()=>RIDE.ferris(),null);
}
function merry(cx,cz){
 const g=G(cx,0,cz),rot=G(0,.5,0,g),R=4.6,hs=[];
 C(6.8,6.8,.5,'#f4d9a0',0,.25,0,g,32);C(6.4,6.4,.2,'#c8324a',0,.6,0,rot,32);C(.6,.6,7.5,'#ffd23f',0,4,0,rot,12);K(7.6,2.6,'#ff5a8a',0,8.6,0,g,24);C(7.6,7.6,.5,'#fff',0,7.2,0,g,24);
 for(let i=0;i<8;i++){const a=i*PI/4,h=G(Math.cos(a)*R,1,Math.sin(a)*R,rot);h.rotation.y=-a;C(.06,.06,4.6,'#ffd23f',0,2.5,0,h,6);
  const c=['#fff','#ffb3c7','#bfe3ff','#ffe08a'][i%4];B(.55,.6,1.5,c,0,.5,0,h);B(.4,.7,.5,c,0,.95,.8,h);B(.3,.3,.5,c,0,1.3,1.05,h);B(.2,.7,.2,'#fff',0,.1,.55,h);B(.2,.7,.2,'#fff',0,.1,-.5,h);hs.push(h)}
 for(let i=0;i<16;i++){const a=i*PI/8;S(.2,'#fff',Math.cos(a)*7.5,7.2,Math.sin(a)*7.5,g,{emissive:'#ffee88',emissiveIntensity:1})}
 let th=0;ANI.push((t,dt)=>{th=t/1000*.7;rot.rotation.y=th;hs.forEach((h,i)=>{h.position.y=1+Math.sin(th*4+i*1.3)*.5})});
 solidCirc(cx,cz,7);
 RIDE.merry=()=>{let bi=0,bd=1e9;hs.forEach((h,i)=>{const a=i*PI/4+PI*0,wx=cx+Math.cos(th)*Math.cos(a)*R+Math.sin(th)*Math.sin(a)*R,wz=cz-Math.sin(th)*Math.cos(a)*R+Math.cos(th)*Math.sin(a)*R,d=Math.hypot(TW.x-wx,TW.z-wz);if(d<bd){bd=d;bi=i}});
  startRide({kind:'merry',dur:40,exit:[cx,cz+9],pos:()=>{const a=bi*PI/4,lx=Math.cos(a)*R,lz=Math.sin(a)*R;return[cx+Math.cos(th)*lx+Math.sin(th)*lz,.5+hs[bi].position.y+.7,cz-Math.sin(th)*lx+Math.cos(th)*lz,th-a]}},'🎠 メリーゴーランド♪')};
 act(cx,cz+9,4,'🎠 メリーゴーランドにのる',()=>RIDE.merry());
}
function coaster(){
 const P=[[24,1.5,-80],[30,4,-84],[40,12,-84],[50,19,-82],[58,10,-84],[68,5,-84],[76,2,-80],[76,3,-76],[66,7,-75],[58,15,-77],[48,8,-76],[38,3,-75],[28,2,-76]];
 const cv=new TH.CatmullRomCurve3(P.map(p=>new TH.Vector3(p[0],p[1],p[2])),true),L=cv.getLength(),N=150,pts=[];
 for(let i=0;i<N;i++)pts.push(cv.getPointAt(i/N));
 for(let i=0;i<N;i++){const a=pts[i],b=pts[(i+1)%N];[0,-.7,.7].forEach(o=>beam([a.x,a.y,a.z+o],[b.x,b.y,b.z+o],o?.14:.2,o?'#dde':'#c8324a'));
  if(i%5==0)beam([a.x,0,a.z],[a.x,a.y-.2,a.z],.3,'#8a93a0')}
 const cart=new TH.Group();B(2.6,.5,1.5,'#e8302c',0,.35,0,cart);B(.9,.5,1.5,'#e8302c',1.4,.45,0,cart);B(.5,.8,1.5,'#ffd23f',-.9,.8,0,cart);add(cart,0,0,0);
 let u=0;const SP=15/L,tmp=new TH.Vector3();
 const state=()=>{const p=cv.getPointAt(u),tg=cv.getTangentAt(u);return{p,tg}};
 ANI.push((t,dt)=>{u=(u+SP*dt)%1;const s=state();cart.position.copy(s.p);cart.quaternion.setFromUnitVectors(new TH.Vector3(1,0,0),new TH.Vector3(s.tg.x,s.tg.y,s.tg.z).normalize())});
 B(8,.5,6,'#e8dcc0',28,.25,-72);B(.3,3,.3,'#c8324a',24,1.5,-69);
 const sg=lbl('🎢 ジェットコースター',300,56,30,'#c8324af0','#fff');add(sg,28,6,-72);sg.scale.multiplyScalar(.9);
 RIDE.coaster=()=>startRide({kind:'coaster',dur:2*L/15,exit:[28,-70.5],pos:()=>{const s=state();return[s.p.x,s.p.y+.55,s.p.z,Math.atan2(s.tg.x,s.tg.z)]}},'🎢 ジェットコースター!!');
 act(28,-70,4.2,'🎢 ジェットコースターにのる',()=>RIDE.coaster());
}
function swingRide(cx,cz){
 const g=G(cx,0,cz),top=G(0,12,0,g),ch=[];C(.5,.8,12,'#e8e8f0',0,6,0,g,12);C(1.4,1.4,.4,'#c8324a',0,.2,0,g,16);K(5.6,1.6,'#ffd23f',0,.8,0,top,16);C(5.2,5.2,.3,'#ff5a8a',0,0,0,top,24);
 for(let i=0;i<8;i++){const m=new TH.Mesh(new TH.BoxGeometry(.05,.05,1),mat('#ddd'));g.add(m);const seat=G(0,0,0,g);B(.9,.15,.9,['#ff5a5f','#ffd23f','#4dabf7','#69db7c'][i%4],0,0,0,seat);B(.9,.7,.12,'#fff',0,.4,-.4,seat);ch.push({m,seat})}
 let ph=0,spin=0;const seatPos=(i)=>{const sw=(.5+.5*Math.sin(ph/4))*.75,a=spin+i*PI/4,r=4.6+5.2*Math.sin(sw),y=12-5.2*Math.cos(sw);return{x:Math.cos(a)*r,y,z:Math.sin(a)*r,a,rr:4.6}};
 ANI.push((t,dt)=>{ph=t/1000;spin=t/1000*1.2;top.rotation.y=-spin;ch.forEach((c,i)=>{const p=seatPos(i);c.seat.position.set(p.x,p.y,p.z);c.seat.rotation.y=-p.a+PI/2;
   const A=new TH.Vector3(Math.cos(p.a)*4.6,12,Math.sin(p.a)*4.6),Bv=new TH.Vector3(p.x,p.y+.9,p.z),d=Bv.clone().sub(A);c.m.position.copy(A).add(Bv).multiplyScalar(.5);c.m.scale.z=d.length();c.m.quaternion.setFromUnitVectors(ZV,d.normalize())})});
 solidCirc(cx,cz,1.4);
 RIDE.swing=()=>{let bi=0,bd=1e9;ch.forEach((c,i)=>{const p=seatPos(i),d=Math.hypot(TW.x-(cx+p.x),TW.z-(cz+p.z));if(d<bd){bd=d;bi=i}});
  startRide({kind:'swing',dur:32,exit:[cx,cz+11],pos:()=>{const p=seatPos(bi);return[cx+p.x,p.y+.35,cz+p.z,-p.a+PI/2]}},'💫 ブランコがまわる〜!')};
 act(cx,cz+7.5,4,'💫 そらのブランコにのる',()=>RIDE.swing());
}
function amusement(){
 fence(19,83,-87,-43,[['x',47,55,-43],['z',-70,-62,19]],'#ffd0e0');
 [-4.2,4.2].forEach(s=>{C(.4,.5,8,'#ff5a8a',51+s,4,-43,W,10);S(.7,'#ffd23f',51+s,8.3,-43,W,{emissive:'#ffcc33',emissiveIntensity:.7})});B(9.6,1.2,.5,'#ff5a8a',51,8,-43);
 const gs=lbl('🎡 ゆうえんち',300,60,34,'#ff5a8af2','#fff');add(gs,51,9.6,-43.2);gs.scale.multiplyScalar(1.1);
 zoneSign('🎡 ゆうえんち',51,-65,32);
 ferris(70,-66);merry(36,-60);coaster();swingRide(48,-56);
 shop('amu',25,-51,1,'amu');
 for(let x=24;x<=80;x+=8)[-46,-70].forEach(z=>{if(!hit(x,z,2))lamp(x,z)});
 [[46,-47],[56,-47],[62,-58],[24,-62]].forEach(([x,z])=>bench(x,z,PI));
 for(let i=0;i<10;i++){const x=rnd(22,80),z=rnd(-86,-46);if(!hit(x,z,6)&&Math.abs(x-51)>5)balloons(x,z,2.5)}
 for(let i=0;i<6;i++)flowerbed(rnd(22,80),-46.5,3,1.5);
 for(let i=0;i<8;i++)tree(rnd(20,82),-86,1);
}
/* ---------- 公園 ---------- */
function parkArea(){
 fence(-83,-21,-87,-43,[['x',-56,-48,-43],['z',-68,-60,-21]],'#c8a070');
 zoneSign('🌳 こうえん',-52,-65,12);
 const gs=lbl('🌳 こうえん',260,56,32,'#2f8f4af2','#fff');add(gs,-52,6,-43.3);gs.scale.multiplyScalar(1.1);[-4.5,4.5].forEach(s=>C(.3,.3,5,'#7a5230',-52+s,2.5,-43,W,8));
 /* 池 */
 const pond=new TH.Mesh(new TH.CylinderGeometry(6.5,6.5,.12,32),mat('#4cc3ee',{emissive:'#1b7fb0',emissiveIntensity:.25,roughness:.2}));add(pond,-68,.07,-74);
 for(let i=0;i<14;i++){const a=i*PI/7;S(.55,'#9aa3ad',-68+Math.cos(a)*6.7,.25,-74+Math.sin(a)*6.7)}solidCirc(-68,-74,6.9);
 const ducks=[0,1,2].map(i=>{const d=esp('🦆');d.scale.set(1.3,1.3,1);W.add(d);return d});ANI.push(t=>{ducks.forEach((d,i)=>{const a=t/2600*(i%2?1:-1)+i*2.1,r=2+i*1.4;d.position.set(-68+Math.cos(a)*r,.75+Math.sin(t/300+i)*.05,-74+Math.sin(a)*r)});pond.scale.set(1+Math.sin(t/900)*.01,1,1+Math.sin(t/900)*.01)});
 /* ブランコ */
 {const cx=-52,cz=-56,g=G(cx,0,cz);[-4,4].forEach(x=>{beam([x,0,-1.6],[x,4.4,0],.22,'#d95f5f',g);beam([x,0,1.6],[x,4.4,0],.22,'#d95f5f',g)});beam([-4,4.4,0],[4,4.4,0],.3,'#c8324a',g);
  const sw=[-2.5,0,2.5].map(x=>{const q=G(x,4.4,0,g);beam([-.35,0,0],[-.35,-3,0],.05,'#999',q);beam([.35,0,0],[.35,-3,0],.05,'#999',q);B(.9,.12,.45,['#ffd23f','#4dabf7','#69db7c'][Math.abs(x)|0%3],0,-3,0,q);return q});
  let amp=.5;ANI.push((t,dt)=>{sw.forEach((q,i)=>{q.rotation.x=Math.sin(t/650+i)*(M&&M.kind=='pswing'&&M.i==i?M.amp:.18)})});
  RIDE.pswing=()=>{let bi=0,bd=1e9;sw.forEach((q,i)=>{const d=Math.abs(TW.x-(cx-2.5+i*2.5));if(d<bd){bd=d;bi=i}});
   const m={kind:'pswing',i:bi,amp:.2,dur:25,exit:[cx,cz+3.5],pos:()=>{m.amp=Math.min(.9,m.amp+.004);const a=sw[bi].rotation.x;return[cx-2.5+bi*2.5,4.4-3*Math.cos(a)+.45,cz+3*Math.sin(a)*-1,0]}};startRide(m,'🛝 ブランコ ゆらゆら♪',1)};
  act(cx,cz+3,3.6,'🛝 ブランコにのる',()=>RIDE.pswing());solidBox(cx,cz,4.4,.6)}
 /* すべり台 */
 {const cx=-38,cz=-56,g=G(cx,0,cz);B(1.6,.2,1.6,'#4dabf7',0,3,-1.4,g);[-.7,.7].forEach(x=>{beam([x,0,-2.1],[x,3,-2.1],.14,'#ccc',g);beam([x,0,-.7],[x,3,-.7],.14,'#ccc',g)});for(let k=0;k<5;k++)B(1.3,.1,.15,'#ddd',0,.5+k*.5,-2.3,g);
  const sl=new TH.Mesh(new TH.BoxGeometry(1.4,.1,6.4),mat('#ff6b6b'));sl.position.set(0,1.55,1.6);sl.rotation.x=.47;g.add(sl);[-.75,.75].forEach(x=>{const r=B(.1,.3,6.4,'#e8453c',x,1.65,1.6,g);r.rotation.x=.47});
  RIDE.slide=()=>{const m={kind:'slide',dur:4.2,exit:[cx,cz+5.2],pos:()=>{const t=m.t;if(t<1.2){const k=t/1.2;return[cx,.2+k*3.1,cz-3.2+k*1.9-(k>.5?0:0),Math.PI]}const k=Math.min(1,(t-1.2)/2.2),e=k*k*.6+k*.4;return[cx,3.3-e*3.05,cz-1.3+e*6.2,0]}};startRide(m,'🛝 すべり台〜!',1)};
  act(cx,cz+2,3.6,'🛝 すべり台であそぶ',()=>RIDE.slide());solidBox(cx,cz-1.4,1.4,1)}
 /* シーソー */
 {const cx=-62,cz=-56,g=G(cx,0,cz),pl=G(0,1,0,g);B(.5,1,1.2,'#888',0,.5,0,g);B(7,.2,.9,'#ffd23f',0,0,0,pl);B(.7,.5,.9,'#e8453c',3.2,.3,0,pl);B(.7,.5,.9,'#e8453c',-3.2,.3,0,pl);let am=.25;
  ANI.push(t=>{pl.rotation.z=Math.sin(t/700)*(M&&M.kind=='seesaw'?.4:.12)});
  RIDE.seesaw=()=>{const sg=TW.x<cx?-1:1;startRide({kind:'seesaw',dur:20,exit:[cx,cz+3],pos:()=>[cx+sg*3.2*Math.cos(pl.rotation.z),1+sg*3.2*Math.sin(pl.rotation.z)+.5,cz,sg>0?-PI/2:PI/2]},'⚖️ シーソー ぎったん♪',1)};
  act(cx,cz+2,3.6,'⚖️ シーソーにのる',()=>RIDE.seesaw());solidBox(cx,cz,.6,.8)}
 /* ジャングルジム */
 {const cx=-40,cz=-72,g=G(cx,0,cz);for(let i=0;i<=4;i++)for(let j=0;j<=3;j++){beam([-2.5+i*1.25,0,-2.5],[-2.5+i*1.25,j*1.2,-2.5],.1,'#4dabf7',g)}
  for(const lv of [1.2,2.4,3.6])for(let i=0;i<=4;i++){beam([-2.5+i*1.25,lv,-2.5],[-2.5+i*1.25,lv,2.5],.1,'#ff6b6b',g);beam([-2.5,lv,-2.5+i*1.25],[2.5,lv,-2.5+i*1.25],.1,'#ffd23f',g)}
  [[-2.5,-2.5],[2.5,-2.5],[2.5,2.5],[-2.5,2.5]].forEach(([x,z])=>beam([x,0,z],[x,3.7,z],.14,'#4dabf7',g));
  RIDE.jg=()=>startRide({kind:'jg',dur:12,exit:[cx,cz+4.2],pos:()=>{const t=M.t,k=Math.min(1,t/2);return[cx+Math.sin(t*.9)*.8*k,Math.min(3.8,k*3.8)+.2,cz+2.3*Math.cos(t*.9)*.3,t*.9]}},'🧗 ジャングルジムを のぼった!',1);
  act(cx,cz+4,3.6,'🧗 ジャングルジムにのぼる',()=>RIDE.jg());solidBox(cx,cz,2.7,2.7)}
 /* すなば */
 {const cx=-52,cz=-76,g=G(cx,0,cz);B(6,.4,6,'#c8a070',0,.2,0,g);B(5.4,.45,5.4,'#f1d9a0',0,.25,0,g);C(.8,1,.9,'#f1d9a0',-1,.7,-1,g,12);K(.7,1,'#f1d9a0',-1,1.6,-1,g,12);solidBox(cx,cz,3.1,3.1);
  act(cx,cz+4,3.8,'🏖️ すなあそび',()=>{if(!tired(2))return;tick('🏖️ すなでおしろを つくった!');const sp=spriteOn(TW.av,'🏰',0,1.8,0,1.2);setTimeout(()=>TW.av.remove(sp),2500);tone(520,.1);tone(660,.1)})}
 /* サッカー */
 {const gx=-24,gz=-62;beam([gx,0,gz-3],[gx,2.4,gz-3],.2,'#fff');beam([gx,0,gz+3],[gx,2.4,gz+3],.2,'#fff');beam([gx,2.4,gz-3],[gx,2.4,gz+3],.2,'#fff');B(.1,2.4,6,'#fff',gx-1.2,1.2,gz,W,{transparent:true,opacity:.3});
  flat(1,22,'#fff',-34,gz,.05);flat(30,.4,'#fff',-48,gz-11,.05);flat(30,.4,'#fff',-48,gz+11,.05);
  const bl=S(.55,'#fff',-36,.55,gz);BALL.m=bl;BALL.gz=gz;BALL.gx=gx;BALL.reset();
  const sg=lbl('⚽ ゴール',160,44,24,'#2d8fe0f0','#fff');add(sg,gx,3.6,gz);
  act(()=>BALL.x,()=>BALL.z,3.2,'⚽ ボールをける',()=>BALL.kick())}
 for(let i=0;i<22;i++){const x=rnd(-80,-24),z=rnd(-86,-46);if(!hit(x,z,3)&&!(x>-46&&x<-30&&z>-75&&z<-55)&&Math.hypot(x+68,z+74)>8)tree(x,z,rnd(.8,1.3))}
 for(let i=0;i<6;i++)flowerbed(rnd(-78,-26),-45.5,3,1.5);
 [[-60,-47],[-46,-47],[-76,-60],[-30,-80]].forEach(([x,z])=>bench(x,z,PI));[-76,-30].forEach(x=>lamp(x,-47));
 const pc=G(-30,0,-78);B(2.4,.1,2.4,'#e8453c',0,.05,0,pc);B(1.2,.4,1.2,'#a0703c',0,.3,0,pc);S(.35,'#ffd23f',.2,.7,0,pc);
}
const BALL={m:null,x:0,z:0,vx:0,vz:0,gx:0,gz:0,goal:0,n:0,
 reset(){this.x=-36;this.z=this.gz;this.vx=this.vz=0;this.goal=0;if(this.m)this.m.position.set(this.x,.55,this.z)},
 kick(){if(!tired(1))return;const r=TW.av.rotation.y;this.vx=Math.sin(r)*15;this.vz=Math.cos(r)*15;tone(300,.08,.1)},
 frame(dt){if(!this.m)return;const d=Math.hypot(TW.x-this.x,TW.z-this.z);if(d<1.4&&!M){const k=(d||1);this.vx=(this.x-TW.x)/k*6;this.vz=(this.z-TW.z)/k*6}
  this.x+=this.vx*dt;this.z+=this.vz*dt;const f=Math.pow(.35,dt);this.vx*=f;this.vz*=f;
  if(this.x<-82){this.x=-82;this.vx=Math.abs(this.vx)}if(this.z<-86||this.z>-44){this.z=Math.max(-86,Math.min(-44,this.z));this.vz*=-1}
  if(this.x>-24.5){if(Math.abs(this.z-this.gz)<3&&!this.goal){this.goal=1;this.n++;tick('⚽ ゴール!!('+this.n+'かいめ)');tone(660,.2);setTimeout(()=>tone(880,.3),180);setTimeout(()=>this.reset(),1800)}else{this.x=-24.5;this.vx=-Math.abs(this.vx)*.6}}
  this.m.position.set(this.x,.55+Math.abs(Math.sin(Math.hypot(this.vx,this.vz)*.15))*.3*Math.min(1,Math.hypot(this.vx,this.vz)/6),this.z);this.m.rotation.x+=this.vz*dt*.5;this.m.rotation.z-=this.vx*dt*.5}};
/* ---------- 小学校 ---------- */
function school(){
 const cx=-72,cz=12;fence(-83,-41,-6,30,[['z',9,15,-41],['x',-68,-52,30]],'#8a93a0');
 B(10,9,30,'#f4e8d0',cx,4.7,cz);B(10.4,.6,30.4,'#c85a4a',cx,9.3,cz);B(.4,1.2,30,'#7a8896',-66.9,4.7,cz,W,{});
 for(let r=0;r<2;r++)for(let k=0;k<8;k++)B(.2,1.8,2,'#9fd8ff',-66.8,2.3+r*4,cz-12+k*3.4,W,{emissive:'#9fd8ff',emissiveIntensity:.25});
 B(3,5,7,'#e0cfa8',-66,2.5,cz);B(3.4,.5,7.4,'#c85a4a',-66,5.2,cz);B(.2,3,2.4,'#6b4a2b',-64.4,1.5,cz);B(.2,3,2.4,'#6b4a2b',-64.4,1.5,cz);
 C(2,2,6,'#f4e8d0',-69,12,cz,W,4);K(2.2,2.5,'#c85a4a',-69,15.2,cz,W,4);const ck=lbl('🕘',64,64,40,'#fffffff0','#000');add(ck,-67.3,12.5,cz);ck.scale.multiplyScalar(1.2);
 const sg=lbl('🏫 しょうがっこう',320,60,32,'#2d8fe0f2','#fff');add(sg,-64,6.6,cz);sg.scale.multiplyScalar(1.1);zoneSign('🏫 しょうがっこう',-62,12,17);
 C(.12,.12,9,'#ccc',-56,4.5,12,W,8);const fl=B(2.2,1.3,.05,'#fff',-54.9,8.2,12);S(.6,'#e8302c',-54.9,8.2,12.05,W);ANI.push(t=>{fl.rotation.y=Math.sin(t/300)*.25});
 solidBox(cx,cz,5.3,15.4);solidBox(-66,cz,1.8,3.7);
 [-8,2,22,28].forEach(z=>tree(-42,z,1));for(let z=-4;z<=28;z+=8){tree(-80,z,1.1)}
 bench(-60.5,4,PI/2);bench(-60.5,20,PI/2);
 const tp=fakeAv('せんせい',2);tp.position.set(-63,0,cz+3.5);tp.rotation.y=PI/2;W.add(tp);let bt=3;ANI.push((t,dt)=>{bt-=dt;if(bt<0){bt=rnd(10,20);if(near(-63,cz,25))bubble(tp,pick(['テストを うけていく?','1ねんせい〜6ねんせい','がんばってね!']))}});
 act(-62.5,cz,5.4,'🏫 小学校に入る(じゅぎょう・テスト)',()=>enterRoom('hall',[-61,cz]));
 for(let z=0;z<=24;z+=12)lamp(-42,z+3);
 SHOPPOS.school={x:-62.5,z:cz,face:1};
}
/* ---------- 車 ---------- */
const CARSTY={mini:{c:'#e8453c',L:3,W:1.7,H:.8,cab:.7,sy:.15},jeep:{c:'#4a9d4a',L:3.4,W:1.9,H:1,cab:.9,sy:.35},sports:{c:'#ffd23f',L:3.9,W:1.9,H:.55,cab:.45,sy:-.05},bus:{c:'#2d8fe0',L:6.4,W:2.3,H:1.9,cab:0,sy:.9,bus:1},schoolbus:{c:'#ffc800',L:6.6,W:2.3,H:1.9,cab:0,sy:.9,bus:1,roof:'#ffc800',band:'#222',nm:'スクールバス',sp:7.5},police:{c:'#2b2f3a',L:3.7,W:1.9,H:.8,cab:.7,sy:.15,siren:1}};
const SIR=[];
function mkCar(id,show){const D=CARSTY[id]||CARSTY.mini,g=new TH.Group();
 B(D.W,D.H,D.L,D.c,0,.4+D.H/2,0,g);
 if(D.bus){B(D.W*.96,.8,D.L*.9,'#bfe9ff',0,1.9,0,g,{transparent:true,opacity:.7});B(D.W,.2,D.L,D.roof||'#fff',0,2.9,0,g);B(D.W+.02,.5,D.L,D.band||'#fff',0,.9,0,g);if(id=='schoolbus'){const sl=lbl('スクールバス',160,36,20,'#ffc800','#222');add(sl,0,3.6,0,g);sl.scale.multiplyScalar(.8)}}
 else{B(D.W*.82,D.cab,D.L*.4,D.c,0,.4+D.H+D.cab/2,-.2,g);B(D.W*.78,D.cab*.6,D.L*.36,'#bfe9ff',0,.4+D.H+D.cab*.55,-.2,g,{transparent:true,opacity:.7})}
 if(id=='police'){B(D.W+.02,.3,1.3,'#fff',0,.75,.3,g);const sr=B(.6,.25,.3,'#ff2222',0,1.95,-.2,g,{emissive:'#ff0000',emissiveIntensity:1});SIR.push(sr)}
 if(id=='jeep')B(D.W*.7,.15,1.5,'#333',0,2.3,-.8,g);
 [[-1,1],[1,1],[-1,-1],[1,-1]].forEach(([sx,sz])=>{const w=C(.45,.45,.3,'#222',sx*D.W/2,.45,sz*D.L*.32,g,12);w.rotation.z=PI/2});
 [-1,1].forEach(s=>{S(.17,'#fff8c0',s*D.W*.32,.75,D.L/2,g,{emissive:'#ffee88',emissiveIntensity:.9});S(.15,'#ff3030',s*D.W*.32,.75,-D.L/2,g,{emissive:'#ff2020',emissiveIntensity:.6})});
 g.userData={id,sy:D.sy,L:D.L};return g}
ANI.push(t=>{SIR.forEach(s=>s.material=mat(Math.floor(t/180)%2?'#ff2222':'#2255ff',{emissive:Math.floor(t/180)%2?'#ff0000':'#0033ff',emissiveIntensity:1}))});

/* ---------- 状態(サーバーの tp_me で更新) ---------- */
const ST={bk:[],ready:0,gen:100,inv:{},cars:['mini'],car:'mini',fur:[],cl:[],fk:{head:'',face:'',body:''},sch:{},cat:null,held:''};
let M=null,lastGen=100,genAcc=0,idleAcc=0,saveT=0,lastPos=[0,0];
const ready=()=>{if(!ST.ready){tick('じゅんびちゅう… すこし待ってね');send({t:'tp_me'});return false}return true};
const tired=n=>{if(ST.gen<n){tick('😮‍💨 元気がたりないよ… 🎒のたべものを食べよう');return false}ST.gen-=n;return true};
/* ---------- のりもの / 運転 / 展望台 ---------- */
function startRide(m,msg,free){if(!ready())return;if(M&&M.kind!='sit')return;endMode(true);if(!free&&!tired(5))return;m.t=0;M=m;TW.pose={k:2,x:TW.x,z:TW.z,r:0};tick(msg||'')}
function endMode(silent){if(!M)return;const m=M;M=null;if(!silent&&m.kind=='room'&&m.back){enterRoom(m.back[0],m.back[3],[m.back[1],m.back[2]]);return}if(m.b)m.b.sit=0;if(m.car){W.remove(m.car)}if(ELV)ELV.visible=false;TW.yo=0;TW.pose=null;TW.cd=0;if(m.exit&&m.kind!='sit'){TW.x=m.exit[0];TW.z=m.exit[1];TW.ax=TW.x;TW.az=TW.z}if(!silent)tick(m.kind=='drive'?'🚗 車をおりました(車庫にもどりました)':'おりました')}
const DECK=[0,{y:39.7,lim:11.2,inn:2.8,sp:4.6},{y:66.45,lim:4.2,inn:1.4,sp:2.6}];
function towerRide(lv){if(!ready())return;const D=DECK[lv];
 if(M&&M.kind=='deck'){M.lv=lv;M.arr=0;M.t=0;M.y0=TW.yo;M.y1=D.y;TW.x=TOWER.x;TW.z=TOWER.z;TW.cd=6;if(ELV)ELV.visible=true;tick('🛗 エレベーターで '+(lv==1?'のぼります…':'もどります…'));return}
 endMode(true);if(!tired(3))return;M={kind:'deck',lv,arr:0,t:0,y0:0,y1:D.y,exit:[TOWER.x,TOWER.z+16]};TW.x=TOWER.x;TW.z=TOWER.z;TW.cd=6;if(ELV)ELV.visible=true;tick('🛗 エレベーターで のぼります…')}
function driveStart(id){if(!ready())return;endMode(true);const car=mkCar(id),sp=ST.cat&&ST.cat.cars[id]?ST.cat.cars[id].speed:((CARSTY[id]&&CARSTY[id].sp)||9);W.add(car);
 M={kind:'drive',bike:!!(CARSTY[id]&&CARSTY[id].bike),id,car,sp:0,yaw:TW.av?TW.av.rotation.y:0,max:sp,acc:0};car.position.set(TW.x,0,TW.z);TW.yo=car.userData.sy;TW.cd=11;TW.pose={k:2,x:TW.x,z:TW.z,r:M.yaw};tick('🚗 '+(ST.cat&&ST.cat.cars[id]?ST.cat.cars[id].name:((CARSTY[id]&&CARSTY[id].nm)||'くるま'))+' にのった! 矢印/WASD/スティックで運転')}
const angd=(a,b)=>{let d=b-a;while(d>PI)d-=2*PI;while(d<-PI)d+=2*PI;return d};
function input(mx,mz,dt){
 if(!M)return false;
 if(M.kind=='sit'){if(Math.hypot(mx,mz)>.15){endMode(true);return false}return true}
 if(M.kind=='drive'){
  const c=M.car,mxs=ST.gen<=0?M.max*.5:M.max,tg=mz*mxs;M.sp+=(tg-M.sp)*Math.min(1,dt*(Math.abs(mz)>.05?2.2:1.4));
  M.yaw-=mx*dt*1.9*Math.max(-1,Math.min(1,M.sp/(M.max*.6)));
  let nx=TW.x+Math.sin(M.yaw)*M.sp*dt,nz=TW.z+Math.cos(M.yaw)*M.sp*dt;nx=Math.max(-88,Math.min(88,nx));nz=Math.max(-88,Math.min(88,nz));
  const q=fixAll(nx,nz,TW.x,TW.z,M.bike?1:1.7);if(q[0]!=nx||q[1]!=nz)M.sp*=.4;TW.x=q[0];TW.z=q[1];
  c.position.set(TW.x,0,TW.z);c.rotation.y=M.yaw;c.rotation.z=-mx*.04*Math.min(1,Math.abs(M.sp)/8);
  TW.pose={k:2,x:TW.x,z:TW.z,r:M.yaw};TW.cy+=angd(TW.cy,M.yaw+PI)*Math.min(1,dt*2.5);
  if(Math.abs(M.sp)>1){M.acc+=dt;if(M.acc>9){M.acc=0;ST.gen=Math.max(0,ST.gen-1)}}
  return true}
 if(M.kind=='deck'){
  if(!M.arr)return true;
  const D=DECK[M.lv];walkIn(mx,mz,dt,D.sp,(nx,nz)=>{nx=Math.max(-D.lim,Math.min(D.lim,nx-TOWER.x));nz=Math.max(-D.lim,Math.min(D.lim,nz-TOWER.z));return[nx+TOWER.x,nz+TOWER.z]},(x,z)=>Math.abs(x-TOWER.x)<D.inn&&Math.abs(z-TOWER.z)<D.inn);
  return true}
 if(M.kind=='room'){walkIn(mx,mz,dt,4.5,(nx,nz)=>[Math.max(M.b[0],Math.min(M.b[1],nx)),Math.max(M.b[2],Math.min(M.b[3],nz))],(x,z)=>M.walls.some(w=>x>w[0]&&x<w[1]&&z>w[2]&&z<w[3]));return true}
 return true}                                   /* のりもの: 動かない */
function walkIn(mx,mz,dt,sp,clamp,blocked){const l=Math.hypot(mx,mz);if(l<=.1)return;const k=Math.min(1,l)*sp*dt/l,sn=Math.sin(TW.cy),c=Math.cos(TW.cy),dx=(mx*c-mz*sn)*k,dz=(-mx*sn-mz*c)*k;
 const t=clamp(TW.x+dx,TW.z+dz);let nx=t[0],nz=t[1];if(blocked(nx,nz)){if(!blocked(nx,TW.z))nz=TW.z;else if(!blocked(TW.x,nz))nx=TW.x;else{nx=TW.x;nz=TW.z}}
 TW.x=nx;TW.z=nz;TW.av.rotation.y=Math.atan2(dx,dz)}
function fixAll(nx,nz,ox,oz,r){if(!hit(nx,nz,r))return[nx,nz];if(!hit(nx,oz,r))return[nx,oz];if(!hit(ox,nz,r))return[ox,nz];return[ox,oz]}
function pre(dt){
 if(!M){const mv=Math.hypot(TW.x-lastPos[0],TW.z-lastPos[1])>.01;lastPos=[TW.x,TW.z];
  if(mv&&!TW.in){genAcc+=dt;if(genAcc>10){genAcc=0;ST.gen=Math.max(0,ST.gen-1)}}else if(!mv){idleAcc+=dt;if(idleAcc>12){idleAcc=0;if(ST.gen<30)ST.gen++}}}
 else{if(M.kind=='deck'){if(!M.arr){M.t+=dt;const k=Math.min(1,M.t/5),e=k*k*(3-2*k);TW.yo=M.y0+(M.y1-M.y0)*e;if(ELV)ELV.position.y=TW.yo+1.7;if(k>=1){M.arr=1;TW.cd=0;if(ELV)ELV.visible=false;TW.x=TOWER.x;TW.z=TOWER.z+(M.lv==1?4.6:2.6);tick('🗼 展望台に とうちゃく! ガラスごしの景色を見ながら歩けます(右下で上下の展望台へ)')}}}
  else if(M.pos){M.t+=dt;const p=M.pos();TW.x=p[0];TW.yo=p[1];TW.z=p[2];TW.pose={k:2,x:p[0],z:p[2],r:p[3]||0};if(M.t>=M.dur)endMode(false)}}
 saveT+=dt;if(saveT>15){saveT=0;if(Math.abs(ST.gen-lastGen)>=3){lastGen=ST.gen;send({t:'tp_gen',v:Math.round(ST.gen)})}}
 BALL.frame(dt)}
/* ---------- 手に持つもの・ふく(自分も他の人も) ---------- */
/* ---------- カチューシャ(遊園地の売店): あたまに かぶる 3D ---------- */
const KC={h_kc_plain:['#ff7aa8'],h_kc_neko:['#222','cone','#ffb3c7','#ff7aa8'],h_kc_usa:['#fff','long','#fff','#ffb3c7'],h_kc_kuma:['#8a5a30','ball','#a8703c','#e0b48a'],h_kc_heart:['#ff3a7a','spr','💖'],h_kc_star:['#ffd23f','spr','⭐'],h_kc_flower:['#6cc060','spr','🌸'],h_kc_horn:['#222','cone','#e8302c','#a01010']};
function kcMake(id,put){const d=KC[id],R=.52;
 const band=new TH.Mesh(new TH.TorusGeometry(R,.045,8,24,PI),mat(d[0]));band.position.set(0,.12,0);put(band);
 if(!d[1]){const bow=esp('🎀');bow.position.set(.38,.62,.05);bow.scale.set(.42,.42,1);put(bow);return}
 [-1,1].forEach(sx=>{const x=sx*.3,y=.12+Math.sqrt(R*R-x*x)-.02;
  if(d[1]=='cone'){const c=new TH.Mesh(new TH.ConeGeometry(.15,.32,4),mat(d[2]));c.position.set(x,y+.14,0);c.rotation.z=-sx*.25;put(c);const i=new TH.Mesh(new TH.ConeGeometry(.08,.2,4),mat(d[3]));i.position.set(x,y+.12,.07);i.rotation.z=-sx*.25;put(i)}
  else if(d[1]=='long'){const e=new TH.Mesh(gs(.14),mat(d[2]));e.scale.set(.7,2.1,.5);e.position.set(x*.85,y+.3,0);e.rotation.z=-sx*.2;put(e);const i=new TH.Mesh(gs(.08),mat(d[3]));i.scale.set(.6,2,.4);i.position.set(x*.85,y+.3,.06);i.rotation.z=-sx*.2;put(i)}
  else if(d[1]=='ball'){const e=new TH.Mesh(gs(.15),mat(d[2]));e.position.set(x,y+.08,0);put(e);const i=new TH.Mesh(gs(.08),mat(d[3]));i.position.set(x,y+.08,.1);put(i)}
  else{const s=esp(d[2]);s.position.set(x,y+.2,.02);s.scale.set(.42,.42,1);put(s)}})}
function dress(av,f,h){
 (av.userData.tpl||[]).forEach(o=>av.remove(o));const L=av.userData.tpl=[],C_=ST.cat,put=o=>{o.userData.tpx=1;av.add(o);L.push(o);return o};
 if(h&&C_&&C_.food[h]){const s=esp(C_.food[h].icon);s.position.set(.62,.5,.42);s.scale.set(.85,.85,1);put(s)}
 f=f||[];const cl=C_?C_.cloth:{};
 if(f[0]&&cl[f[0]]&&KC[f[0]])kcMake(f[0],put);
 else if(f[0]&&cl[f[0]]){const s=esp(cl[f[0]].icon);s.position.set(0,1.12,0);s.scale.set(.95,.95,1);put(s)}
 if(f[1]&&cl[f[1]]){const s=esp(cl[f[1]].icon);s.position.set(0,.52,.56);s.scale.set(.62,.62,1);put(s)}
 const b=f[2];if(b){if(b.startsWith('b_scarf')){const t=new TH.Mesh(new TH.TorusGeometry(.5,.1,8,18),mat(b=='b_scarf_r'?'#e8302c':'#2d8fe0'));t.rotation.x=PI/2;t.position.set(0,.3,0);put(t)}
  else if(b.startsWith('b_cape')){const c=new TH.Mesh(new TH.PlaneGeometry(1.1,1.2),new TH.MeshStandardMaterial({color:b=='b_cape_r'?'#e8302c':'#2d8fe0',side:2}));c.position.set(0,.2,-.55);c.rotation.x=.12;put(c)}
  else if(b=='b_pack'){const k=new TH.Mesh(gb(.6,.7,.3),mat('#e0762a'));k.position.set(0,.35,-.62);put(k)}}
 av.userData.tpk=[h,...f].join('|')}
const OC={};
function post(t,dt){
 for(const id in TW.oth){const o=TW.oth[id],k=[o.h||'',...(o.f||[])].join('|');if(o.av.userData.tpk!=k)dress(o.av,o.f,o.h);
  o.av.position.y+=(o.y||0);
  if(o.v&&!TW.in){let c=OC[id];if(!c||c.userData.id!=o.v){if(c)W.remove(c);c=OC[id]=mkCar(o.v);W.add(c)}c.visible=o.av.visible;c.position.set(o.av.position.x,0,o.av.position.z);c.rotation.y=o.av.rotation.y;o.av.position.y+=.3-(o.y||0)+c.userData.sy}
  else if(OC[id]){W.remove(OC[id]);delete OC[id]}}
 for(const id in OC)if(!TW.oth[id]){W.remove(OC[id]);delete OC[id]}
 const av=TW.av;if(av){const k=[ST.held,ST.fk.head,ST.fk.face,ST.fk.body].join('|');if(av.userData.tpk!=k)dress(av,[ST.fk.head,ST.fk.face,ST.fk.body],ST.held)}
 ANI.forEach(f=>f(t,dt));npcFrame(dt,t);ui(dt)}
/* ---------- 画面(ボタン・パネル) ---------- */
const el=(tag,css,html)=>{const e=document.createElement(tag);if(css)e.style.cssText=css;if(html!=null)e.innerHTML=html;return e};
const btn=(t,f,c,css)=>{const b=el('button','min-width:80px;padding:6px 12px;font-size:15px;'+(css||''),t);if(c)b.className=c;b.onclick=f;return b};
let UI={},PN={cur:null};
function initUI(F){
 const root=TW.ui,col=UI.col=el('div','position:absolute;right:6px;top:246px;pointer-events:auto;display:flex;flex-direction:column;gap:5px;align-items:flex-end');
 UI.gen=el('div','background:#0009;border-radius:10px;padding:3px 10px;font-size:13px;min-width:132px','');
 col.append(UI.gen,btn('🎒 もちもの',()=>openBag(),'s'),btn('🚗 くるま',()=>openCars(),'s'),btn('👕 ふく',()=>openWear(),'s'),btn('🧭 ワープ',()=>openWarp(),'s'));
 const ab=UI.ab=el('div','position:absolute;left:50%;transform:translateX(-50%);bottom:64px;pointer-events:auto;display:none;flex-direction:column;gap:6px;align-items:center;z-index:6');
 UI.go=btn('',()=>{},'r','font-size:17px;padding:10px 18px;border-radius:14px');UI.stop=btn('⏹ おりる',()=>endMode(false),'g','font-size:15px');UI.stop.style.display='none';ab.append(UI.go,UI.stop);
 const pn=UI.pn=el('div','position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:auto;display:none;background:#10243af2;border:3px solid var(--red,#c8324a);border-radius:14px;padding:12px;min-width:min(92vw,420px);max-width:94vw;max-height:84vh;overflow:auto;z-index:8;text-align:left');
 root.append(col,ab,pn);
 TW.pn.append(btn('🛋 かぐ(買った)',()=>openFur(F),'s'));
 UI.F=F;
}
function panel(title,build,keep){const pn=UI.pn;PN.cur=keep||null;pn.innerHTML='';pn.style.display='block';const h=el('div','display:flex;align-items:center;gap:8px;margin-bottom:8px','<b style="font-size:17px;flex:1">'+title+'</b>');h.append(btn('✕ とじる',()=>closePanel(),'g','min-width:60px'));pn.append(h);build(pn)}
function closePanel(){UI.pn.style.display='none';PN.cur=null}
const row=(icon,name,sub,btns)=>{const r=el('div','display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid #ffffff22');r.append(el('span','font-size:26px;width:34px;text-align:center',icon),el('div','flex:1;font-size:14px','<b>'+esc(name)+'</b><div style="font-size:12px;color:#9fd">'+sub+'</div>'));btns.forEach(b=>r.append(b));return r};
const star=()=>'<div style="font-size:14px;margin-bottom:6px">★'+(me?me.stars:0)+' ・ 💗元気 '+Math.round(ST.gen)+'/100</div>';
function rerender(){const c=PN.cur;if(!c||UI.pn.style.display=='none')return;if(c.k=='shop')openShop(c.key,1);else if(c.k=='bag')openBag(1);else if(c.k=='cars')openCars(1);else if(c.k=='wear')openWear(1);else if(c.k=='fur')openFur(UI.F,1)}
function openShop(key,re){if(!ST.cat){send({t:'tp_me'});return tick('じゅんびちゅう… もう一度おしてね')}const S=ST.cat.shops[key];if(!S)return;
 panel(S.icon+' '+S.name,pn=>{pn.append(el('div','',star()));if(saleOn(key))pn.append(el('div','background:#ffd23f;color:#a01010;border-radius:8px;padding:4px 8px;font-weight:700;margin:4px 0;font-size:14px','🛍 商店街セール中! ぜんぶ 2わりびき(15:00まで)'));
  S.items.forEach(it=>{const bs=[];let sub='';
   if(it.heal!=null){sub='💗 元気 +'+it.heal+' ・ もっている '+(ST.inv[it.id]||0);bs.push(btn('買う ★'+sp(it.price,key),()=>send({t:'tp_buy',sh:saleOn(key)?key:'',id:it.id,n:1}),'s','min-width:70px'),btn('×5',()=>send({t:'tp_buy',sh:saleOn(key)?key:'',id:it.id,n:5}),'s','min-width:44px'))}
   else if(it.slot){const own=ST.cl.includes(it.id);sub=({head:'あたま',face:'かお',body:'からだ'})[it.slot];bs.push(own?btn(ST.fk[it.slot]==it.id?'ぬぐ':'きる',()=>send({t:'tp_wear',slot:it.slot,id:ST.fk[it.slot]==it.id?'':it.id}),'s'):btn('買う ★'+sp(it.price,key),()=>send({t:'tp_buy',sh:saleOn(key)?key:'',id:it.id}),'s'))}
   else if(it.speed!=null){const own=ST.cars.includes(it.id);sub='🏁 スピード '+it.speed;bs.push(own?btn('のる',()=>{closePanel();driveStart(it.id)},'s'):btn('買う ★'+sp(it.price,key),()=>send({t:'tp_buy',sh:saleOn(key)?key:'',id:it.id}),'s'))}
   else if(it.book){const own=(ST.bk||[]).includes(it.id);sub=it.desc;bs.push(own?btn('📖 よむ',()=>readBook(it.id,0),'r','min-width:60px'):btn('買う ★'+sp(it.price,key),()=>send({t:'tp_buy',sh:saleOn(key)?key:'',id:it.id}),'s'))}
   else if(it.fid!=null){const own=ST.fur.includes(it.fid);sub='家の中に置けます';bs.push(own?el('span','font-size:13px;color:#9f9','もってる ✅'):btn('買う ★'+sp(it.price,key),()=>send({t:'tp_buy',sh:saleOn(key)?key:'',id:it.id}),'s'))}
   pn.append(row(it.icon,it.name,sub,bs))});
  if(key=='car'){pn.append(row('🚗','ミニカー','むりょうでかしてくれます',[btn('のる',()=>{closePanel();driveStart('mini')},'s')]))}},{k:'shop',key})}
function openBag(re){panel('🎒 もちもの',pn=>{pn.append(el('div','',star()));const ids=Object.keys(ST.inv);
  if(!ids.length)pn.append(el('div','font-size:14px;color:#cde','まだ何も持っていません。商店街や遊園地で買えます。'));
  ids.forEach(id=>{const f=ST.cat&&ST.cat.food[id];if(!f)return;pn.append(row(f.icon,f.name+' ×'+ST.inv[id],'💗 元気 +'+f.heal,[btn('たべる',()=>tsend({t:'tp_use',id}),'s','min-width:60px'),btn(ST.held==id?'しまう':'もつ',()=>{ST.held=ST.held==id?'':id;rerender()},'g','min-width:60px')]))});
  pn.append(el('div','margin-top:8px;font-size:12px;color:#cde','「もつ」と、手に持った姿がみんなに見えます。'))},{k:'bag'})}
function openCars(re){panel('🚗 くるま',pn=>{pn.append(el('div','font-size:13px;color:#cde;margin-bottom:6px','車屋で買うと、ふえます。のったあと「おりる」で車庫にもどります。'));
  ST.cars.forEach(id=>{const c=ST.cat&&ST.cat.cars[id];if(!c)return;pn.append(row(c.icon,c.name,'🏁 スピード '+c.speed,[btn('のる',()=>{closePanel();driveStart(id)},'r','min-width:60px')]))})},{k:'cars'})}
function openWear(re){panel('👕 ふく',pn=>{const cl=ST.cl;if(!cl.length)pn.append(el('div','font-size:14px;color:#cde','まだ服を持っていません。服屋(商店街)で買えます。'));
  cl.forEach(id=>{const c=ST.cat&&ST.cat.cloth[id];if(!c)return;const on=ST.fk[c.slot]==id;pn.append(row(c.icon,c.name,({head:'あたま',face:'かお',body:'からだ'})[c.slot]+(on?' ・きている':''),[btn(on?'ぬぐ':'きる',()=>send({t:'tp_wear',slot:c.slot,id:on?'':id}),'s','min-width:60px')]))})},{k:'wear'})}
const PLACES=[['🏠 じぶんの町',0,36],['⛲ ひろば',0,44],['🗼 とうきょうタワー',0,-62],['🏪 しょうてんがい',60,0],['🎡 ゆうえんち',51,-40],['🌳 こうえん',-52,-40],['🏫 しょうがっこう',-50,12],['🏬 モール',43,63],['🚉 えき',-62,56],['🏍️ バイクや',63,50],['🔮 うらないや',-34,47],['♨ おんせん',26,-8]];
function openWarp(){panel('🧭 ワープ',pn=>{PLACES.forEach(p=>pn.append(btn(p[0],()=>{endMode(true);TW.x=p[1];TW.z=p[2];TW.ax=TW.x;TW.az=TW.z;TW.in=null;closePanel()},'s','display:block;width:100%;margin:5px 0;font-size:16px')))})}
function openFur(F,re){panel('🛋 買ったかぐ',pn=>{if(!TW.in||TW.o!=me.id)return pn.append(el('div','','自分の家の中でつかえます。'));
  if(!ST.fur.length)pn.append(el('div','font-size:14px;color:#cde','まだ特別なかぐはありません。家具屋(商店街)で買えます。'));
  ST.fur.forEach(fid=>{const c=ST.cat&&ST.cat.fur[fid];if(!c)return;pn.append(row(c.icon,c.name,'おく',[btn('おく',()=>{if(TW.fl.length>=80)return tick('置けるのは80個までです');const a=TW.cy,cl=v=>Math.max(-4.4,Math.min(4.4,Math.round(v*4)/4));TW.fl.push([fid,cl(TW.x-Math.sin(a)*2),cl(TW.z-Math.cos(a)*2),0]);TW.sel=TW.fl.length-1;TW.ed=1;TW.eb.textContent='🎮 あそぶ';F.twF(1);closePanel();tick(c.name+' を置きました(ドラッグで移動)')},'s','min-width:60px')]))})},{k:'fur'})}
/* ---------- 小学校のテスト ---------- */
let QZ=null;
function quiz(m){QZ={m,i:0,a:[]};quizShow()}
function quizShow(){const{m,i}=QZ,q=m.qs[i];panel('📝 '+m.grade+'年生 もんだい '+(i+1)+'/'+m.qs.length,pn=>{pn.append(el('div','font-size:18px;font-weight:900;margin:8px 0 12px',esc(q.q)));
  q.c.forEach((c,k)=>pn.append(btn(esc(c),()=>{QZ.a.push(k);if(i+1>=m.qs.length){panel('📝 さいてん中…',p=>p.append('採点しています…'));send({t:'tp_ans',tid:m.tid,a:QZ.a})}else{QZ.i++;quizShow()}},'s','display:block;width:100%;margin:6px 0;font-size:17px;padding:10px')))})}
function quizRes(r){const m=QZ&&QZ.m;panel(r.ok?'🎉 ごうかく!':'📝 おしい!',pn=>{pn.append(el('div','font-size:20px;font-weight:900;margin:6px 0',r.score+' / '+r.n+' もん せいかい'));
  pn.append(el('div','font-size:15px;margin-bottom:8px',r.ok?(r.stars?'★'+r.stars+' もらいました!'+(r.first?'(はじめての合格ボーナス)':''):'もう一度とけたね!(★は少しあとでまたもらえます)'):'あと少し! もう一度ちょうせんしてね。'));
  if(m)m.qs.forEach((q,k)=>{const okk=QZ.a[k]==r.ans[k];pn.append(el('div','font-size:13px;padding:3px 0;border-bottom:1px solid #ffffff22',(okk?'⭕ ':'❌ ')+esc(q.q)+' → <b>'+esc(q.c[r.ans[k]])+'</b>'))});
  const b=btn('もう一度',()=>openSchool(),'s');b.style.marginTop='8px';pn.append(b)});if(r.ok){tone(660,.15);setTimeout(()=>tone(880,.25),160)}}
/* ---------- 近くにあるものを出す / 元気メーター ---------- */
let uiT=0,curIA=null;
function ui(dt){
 uiT+=dt;if(uiT<.12)return;uiT=0;
 const g=Math.round(ST.gen);UI.gen.innerHTML='💗 元気 <span style="display:inline-block;vertical-align:middle;width:64px;height:9px;background:#fff3;border-radius:5px;overflow:hidden"><span style="display:block;height:100%;width:'+g+'%;background:'+(g<25?'#e5383b':g<60?'#fcc419':'#2fb344')+'"></span></span> '+g;
 let best=null,bd=1e9;
 if(!TW.in)for(const a of IA){const ok=a.show?a.show():!M;if(!ok)continue;const x=typeof a.x=='function'?a.x():a.x,z=typeof a.z=='function'?a.z():a.z,d=Math.hypot(TW.x-x,TW.z-z);if(d<a.r&&d<bd){bd=d;best=a}}
 curIA=best;const showStop=M&&M.kind!='sit'&&!(M.room=='train');UI.stop.style.display=showStop?'block':'none';UI.stop.textContent=M&&M.kind=='drive'?'⏹ 車をおりる':M&&M.kind=='deck'?'⏹ 地上にもどる':M&&M.kind=='room'?'⏹ そとに出る':'⏹ おりる';
 if(best){UI.go.style.display='block';if(UI.go.dataset.t!=best.text){UI.go.dataset.t=best.text;UI.go.textContent=best.text}UI.go.onclick=()=>best.fn()}else{UI.go.style.display='none';UI.go.dataset.t=''}
 UI.ab.style.display=(best||showStop)&&!TW.in?'flex':'none'}
/* ---------- 家の中の特別な家具(id 300〜) ---------- */
function mkFur(id){const g=new TH.Group(),b=(w,h,d,c,x,y,z,o)=>B(w,h,d,c,x,y,z,g,o),s=(r,c,x,y,z,o)=>S(r,c,x,y,z,g,o);
 switch(id){
  case 316:b(1.4,.08,.7,'#b08a5a',0,.78,0);[-.6,.6].forEach(x=>b(.08,.78,.6,'#8a6a40',x,.39,0));b(.6,.4,.4,'#2a2a30',-.45,.28,0);b(.9,.55,.06,'#222',0,1.2,-.1);b(.82,.47,.03,'#5ac8ff',0,1.2,-.07,{emissive:'#5ac8ff',emissiveIntensity:.9});b(.5,.03,.18,'#ddd',0,.84,.2);b(.3,.04,.2,'#ccc',.5,.85,.2);break;
  case 300:b(1.6,.9,.7,'#a0703c',0,.45,0);b(.5,.3,.4,'#333',.4,1.05,0);b(.4,.25,.05,'#7ad',.4,1.3,-.1,{emissive:'#7ad',emissiveIntensity:.6});break;
  case 301:b(1.8,1.8,.5,'#b8864f',0,.9,0);for(let k=0;k<3;k++){b(1.6,.08,.5,'#8a5a30',0,.5+k*.55,0);for(let j=0;j<4;j++)b(.28,.28,.28,['#e8453c','#ffd23f','#4dabf7','#69db7c'][j],-.6+j*.4,.7+k*.55,0)}break;
  case 302:b(1.8,1,.8,'#fff',0,.8,0,GL);b(1.9,.3,.9,'#a0703c',0,.15,0);for(let j=0;j<3;j++){C(.2,.2,.2,'#ff9ec4',-.5+j*.5,.5,0,g);s(.07,'#e0102a',-.5+j*.5,.66,0)}break;
  case 303:b(1,1.9,.8,'#f4f6f8',0,.95,0);b(.8,1.4,.04,'#9fd8ff',0,1.1,.42,{emissive:'#9fd8ff',emissiveIntensity:.4});for(let k=0;k<3;k++)C(.1,.1,.35,['#4a2a12','#7bd88f','#ffa94d'][k],-.25+k*.25,1.1,.42,g,8);break;
  case 304:b(1,1.4,.9,'#e8302c',0,.7,0);b(.9,.8,.8,'#fff',0,1.8,0,GL);for(let k=0;k<8;k++)s(.13,'#fff7d6',-.2+(k%4)*.14,1.5+(k>>2)*.2,0);break;
  case 305:b(1.8,1,.8,'#111',0,.9,0);b(1.7,.2,.5,'#fff',0,1.45,.45);for(let k=0;k<7;k++)b(.04,.12,.3,'#111',-.65+k*.22,1.57,.5);b(.1,.9,.1,'#111',-.8,.45,.3);b(.1,.9,.1,'#111',.8,.45,.3);break;
  case 306:b(1.6,1,.8,'#7ad8ff',0,1,0,{transparent:true,opacity:.4});b(1.7,.2,.9,'#555',0,.4,0);{const f=[0,1,2].map(i=>{const q=esp('🐠');q.scale.set(.5,.5,1);g.add(q);return q});g.userData.fish=f;g.userData.fn=t=>f.forEach((q,i)=>q.position.set(Math.sin(t/900+i*2)*.6,.9+i*.15+Math.sin(t/500+i)*.08,0))}break;
  case 307:C(.3,.25,.4,'#b8643c',0,.2,0,g,10);K(.35,.9,'#3aa55a',0,.85,0,g,8);K(.28,.7,'#2f8f4a',.2,.75,.1,g,8);break;
  case 308:C(.03,.03,.7,'#555',0,2.65,0,g,6);C(.5,.3,.2,'#ffe9a0',0,2.2,0,g,12,{emissive:'#ffd060',emissiveIntensity:.8});for(let k=0;k<6;k++)s(.1,'#fff',Math.cos(k*1.05)*.5,2.1,Math.sin(k*1.05)*.5,{emissive:'#ffd060',emissiveIntensity:.9});break;
  case 309:b(1.5,.9,.1,'#111',0,1.1,0);b(1.35,.75,.04,'#222',0,1.1,.06,{emissive:'#335',emissiveIntensity:.3});g.userData.scr=g.children[g.children.length-1];b(.6,.1,.4,'#333',0,.65,0);b(.1,.4,.1,'#333',0,.85,0);break;
  case 310:b(.9,1.7,.7,'#4a4dd8',0,.85,0);b(.7,.5,.04,'#111',0,1.3,.36,{emissive:'#6f6',emissiveIntensity:.5});b(.7,.1,.5,'#ddd',0,.9,.4);s(.07,'#e8302c',-.2,1,.5);s(.07,'#ffd23f',.2,1,.5);break;
  case 311:s(.4,'#c98a5a',0,.4,0);s(.28,'#c98a5a',0,.95,0);s(.1,'#c98a5a',-.2,1.2,0);s(.1,'#c98a5a',.2,1.2,0);s(.04,'#111',-.1,1,.25);s(.04,'#111',.1,1,.25);break;
  case 312:b(1.8,2,.45,'#8a5a30',0,1,0);for(let k=0;k<4;k++){b(1.6,.06,.45,'#6a4220',0,.4+k*.5,.02);for(let j=0;j<6;j++)b(.18,.38,.3,['#e8453c','#4dabf7','#ffd23f','#69db7c','#da77f2','#ff9f45'][j],-.65+j*.26,.62+k*.5,.04)}break;
  case 313:C(.8,.9,.4,'#cfd6dd',0,.2,0,g,20);C(.6,.6,.1,'#5cc4f0',0,.42,0,g,20,{emissive:'#2288bb',emissiveIntensity:.4});C(.1,.15,.8,'#cfd6dd',0,.8,0,g,8);for(let k=0;k<6;k++)s(.07,'#c8efff',Math.cos(k)*.25,1,Math.sin(k)*.25);break;
  case 314:b(1.6,1.2,.6,'#9a6a4a',0,.6,0);b(.9,.7,.1,'#222',0,.5,.28);{const fl=K(.25,.6,'#ff7a2e',0,.5,.3,g,8,{emissive:'#ff5a1e',emissiveIntensity:1.2});g.userData.fire=fl;g.userData.fn=t=>{if(fl.visible)fl.scale.y=1+Math.sin(t/90)*.25}}break;
  default:b(.12,1.4,.12,'#8a5a30',0,.7,0);{const q=lbl('🪧',64,64,40,'#fff','#000');q.position.set(0,1.6,0);g.add(q)}}
 g.userData.fid=id;if(g.userData.fn)ANI.push((t,dt)=>g.userData.fn(t));return g}
function furAct(q,f){const id=q[0],g=f;
 if(id==316){openPC();return}
 if(id==309){const sc=g.userData.scr;if(sc){const on=sc.material.emissiveIntensity<1;sc.material=sc.material.clone();sc.material.emissive.set(on?'#5af':'#335');sc.material.emissiveIntensity=on?1.3:.3;bubble(TW.av,on?'📺 つけた!':'📺 けした')}}
 else if(id==305){[523,587,659,784,659,587,523].forEach((fr,i)=>setTimeout(()=>tone(fr,.25,.09),i*200));bubble(TW.av,'🎹 ポロン♪')}
 else if(id==310){[880,988,1175,1319].forEach((fr,i)=>setTimeout(()=>tone(fr,.1,.06),i*110));bubble(TW.av,'🕹️ ピコピコ!')}
 else if(id==304){bubble(TW.av,'🍿 ポンポンポン!');tone(300,.05,.1);setTimeout(()=>tone(380,.05,.1),90)}
 else if(id==314&&g.userData.fire){g.userData.fire.visible=!g.userData.fire.visible;bubble(TW.av,g.userData.fire.visible?'🔥 ぽかぽか':'🔥 けした')}
 else if(id==300){tone(1200,.08,.08);bubble(TW.av,'🧾 ピッ! ありがとうございます')}
 else if(id==306){bubble(TW.av,'🐠 すいすい…')}
 else bubble(TW.av,'すてき!')}

/* ---------- 建物の中(空の高いところに隠してある): 学校の教室 / コンビニ ---------- */
const ROOMS={};
const LESS={
1:[{i:'🔤',t:'こくご「ひらがな」',p:[['あいうえお かきくけこ','「あ」は あひる の あ。「い」は いぬ の い。'],['ひらがなは ぜんぶで 46もじ。','「ん」は さいごの もじだよ。'],['ことばを つくろう','「あ」+「り」=「あり」 「い」+「ぬ」=「いぬ」']]},
   {i:'➕',t:'さんすう「かず」',p:[['1こ、2こ、3こ…と かぞえよう','10までの かずを いえるかな?'],['たしざん 1+1=2','2+3=5  3+4=7'],['ひきざん 5-2=3','10-4=6  ひくと へるね']]},
   {i:'🌱',t:'せいかつ「あいさつ」',p:[['あさは「おはよう」','ひるは「こんにちは」 よるは「こんばんは」'],['「ありがとう」と「ごめんなさい」','いえると みんな うれしいね'],['おともだちと なかよく','じゅんばんを まもろう']]}],
2:[{i:'🈶',t:'こくご「かん字」',p:[['山・川・日・月','「山」は やまの かたちから できたよ'],['かん字には よみかたが ふたつ','「山」→ やま(くん)・サン(おん)'],['かん字で ことば','火+山=火山  日+記=日記']]},
   {i:'✖️',t:'さんすう「九九」',p:[['2のだん','2×1=2  2×2=4  2×3=6  2×4=8'],['3のだん','3×3=9  3×4=12  3×5=15'],['九九は うたって おぼえよう','5のだんは 5・10・15・20…']]},
   {i:'🐛',t:'せいかつ「いきもの」',p:[['チョウは たまご→ようちゅう→さなぎ→せいちゅう','かわるのを「へんたい」というよ'],['たねを まくと め が でる','ひまわりは 大きく なるよ'],['いきものを だいじに','えさや みずを わすれずに']]}],
3:[{i:'🔡',t:'こくご「ローマ字」',p:[['あ=a い=i う=u え=e お=o','か=ka き=ki く=ku け=ke こ=ko'],['なまえを ローマ字で かこう','mendako = めんだこ'],['パソコンで うつときに つかうよ','しゅうしゅう=syuusyuu']]},
   {i:'➗',t:'さんすう「わり算」',p:[['12こを 3人で おなじ数ずつ わける','12÷3=4 (ひとり4こ)'],['わり算は 九九の ぎゃく','3×4=12 だから 12÷3=4'],['あまりが でるときも あるよ','13÷3=4あまり1']]},
   {i:'🦋',t:'りか「こん虫」',p:[['こん虫の からだは あたま・むね・はら','あしは 6本 むねに ついているよ'],['チョウ・カブトムシ・バッタ','クモは あし8本だから こん虫じゃないよ'],['こん虫の そだちかた','たまご→ようちゅう→(さなぎ)→せいちゅう']]}],
4:[{i:'📖',t:'こくご「漢字と熟語」',p:[['熟語は 漢字が 2つ以上 くっついた ことば','「学校」=学+校'],['はんたいの いみ','大⇔小  上⇔下  明⇔暗'],['同じ読みの 漢字','「公園」「講演」「後援」']]},
   {i:'📐',t:'算数「小数と面積」',p:[['0.1が 10こで 1','0.5+0.3=0.8  1.2-0.4=0.8'],['長方形の面積=たて×よこ','3cm×5cm=15cm²'],['正方形の面積=1辺×1辺','4cm×4cm=16cm²']]},
   {i:'🗾',t:'社会「都道府県」',p:[['日本には 47の 都道府県','1都(東京) 1道(北海道) 2府(京都・大阪) 43県'],['東京都は 日本の 首都','東京タワーも 東京に あるよ'],['地図を 見て 場所を さがそう','北海道 → 本州 → 四国 → 九州']]}],
5:[{i:'🍰',t:'算数「分数と平均」',p:[['分数 1/2+1/4=3/4','分母を そろえて たすよ(2/4+1/4)'],['平均=合計÷個数','テスト 80点と 90点と 100点→平均90点'],['速さ=道のり÷時間','120km を 2時間 → 時速60km']]},
   {i:'☁️',t:'理科「天気とメダカ」',p:[['天気は 雲の 量で きまる','雲が 0〜8 → 晴れ、9〜10 → くもり'],['雲は 西から 東へ うごく','天気も 西から 変わるよ'],['メダカの たまごは 約11日で かえる','おすと めすは ひれの 形が ちがう']]},
   {i:'🏭',t:'社会「日本の産業」',p:[['米づくりは 春に 田植え、秋に いねかり','新潟・北海道・秋田が 有名'],['工業地帯は 太平洋ぞい','中京・阪神・京浜 など'],['漁業 と 林業','「育てる漁業」も ふえているよ']]}],
6:[{i:'⭕',t:'算数「円の面積と比」',p:[['円の面積=半径×半径×3.14','半径 10cm → 314cm²'],['比 2:3','2:3=4:6 (同じ数を かけても 同じ)'],['速さ・時間・道のり','道のり=速さ×時間  60km/h×3時間=180km']]},
   {i:'⚖️',t:'理科「てこと電気」',p:[['てこの きまり','支点から 力点までの きょり×力 = 作用点…も おなじ'],['電気は 作る・ためる・つかう','発電は 水力・火力・風力・太陽光'],['光合成','葉に 日光が あたると でんぷんが できる']]},
   {i:'🏯',t:'社会「歴史」',p:[['むかしの 日本','縄文 → 弥生 → 古墳 → 飛鳥 → 奈良 → 平安'],['鎌倉・室町・戦国','武士の せかい。織田信長・豊臣秀吉・徳川家康'],['江戸 → 明治 → 令和','江戸時代は 約260年 つづいたよ']]}]};
function board(R,title,lines){const c=R.bc,x=c.getContext('2d');x.fillStyle='#1f4a38';x.fillRect(0,0,c.width,c.height);x.strokeStyle='#8a5a30';x.lineWidth=10;x.strokeRect(0,0,c.width,c.height);
 x.fillStyle='#ffe98a';x.font='bold 34px sans-serif';x.fillText(title||'',24,56);x.fillStyle='#fff';x.font='28px sans-serif';(lines||[]).forEach((t,i)=>x.fillText(t,24,110+i*46));R.bt.needsUpdate=true}
function mkBoard(g,R,w,h,x,y,z){const c=document.createElement('canvas');c.width=640;c.height=Math.round(640*h/w);R.bc=c;R.bt=new TH.CanvasTexture(c);const m=new TH.Mesh(new TH.PlaneGeometry(w,h),new TH.MeshBasicMaterial({map:R.bt}));add(m,x,y,z,g);board(R,'メンダコ小学校',['きょうも がんばろう!'])}
function seated(g,label,seed,x,y,z,ry){const a=fakeAv(label,seed);a.position.set(x,y,z);a.rotation.y=ry;g.add(a);return a}
function buildClass(){
 const Y=250,g=G(0,Y,0),R={g,y:Y,b:[-7.2,7.2,-6.2,6.2],spawn:[5.8,5.0],walls:[]};
 R.h=4.3;B(16,.3,14,'#d9b98a',0,-.15,0,g);B(16,.3,14,'#fbf7ee',0,4.7,0,g);
 B(16.6,4.8,.3,'#f6efe0',0,2.4,-7.1,g);B(16.6,4.8,.3,'#f6efe0',0,2.4,7.1,g);B(.3,4.8,14.2,'#f6efe0',8.1,2.4,0,g);B(.3,4.8,14.2,'#f6efe0',-8.1,2.4,0,g);
 for(let k=0;k<4;k++)B(.12,1.6,2.4,'#9fd8ff',-7.9,2.6,-4.5+k*3,g,{emissive:'#cfeaff',emissiveIntensity:.5});
 for(let k=0;k<4;k++)B(.12,1.6,2.4,'#9fd8ff',7.9,2.6,-4.5+k*3,g,{emissive:'#cfeaff',emissiveIntensity:.5});
 mkBoard(g,R,8,2.8,0,2.5,-6.9);B(8.4,.2,.3,'#8a5a30',0,1.0,-6.85,g);
 B(2.6,.9,1.1,'#a0703c',0,.45,-5,g);B(1.2,.12,.8,'#fff',-.5,.96,-5,g);
 const t=seated(g,'せんせい',2,0,0,-5.9,0);R.teacher=t;
 const SEATS=[];for(let r=0;r<3;r++)for(let c=0;c<3;c++){const x=-4.2+c*4.2,z=-2+r*2.9;SEATS.push([x,z]);B(1.6,.8,1,'#d9a35b',x,.4,z,g);R.walls.push([x-.8,x+.8,z-.5,z+.5]);B(.7,.45,.7,'#b07a42',x,.23,z+.95,g)}
 R.walls.push([-1.4,1.4,-5.6,-4.4]);
 R.stu=[];[[0,1],[2,3],[4,5],[6,7],[8,4]].forEach(([k,s],i)=>{const [x,z]=SEATS[k];R.stu.push(seated(g,'せいと',s+3,x,.2,z+.95,PI));R.walls.push([x-.45,x+.45,z+.5,z+1.4])});
 B(1.1,3.2,.5,'#a0703c',7.4,1.6,-6.7,g);for(let k=0;k<4;k++){B(1,.06,.45,'#6a4220',7.4,.6+k*.7,-6.68,g)}R.walls.push([6.8,8,-7,-6.2]);
 const ck=lbl('🕘',64,64,40,'#fffffff0','#000');add(ck,-5.5,3.9,-6.8,g);
 B(1.8,2.8,.14,'#6b4a2b',6,1.4,6.9,g);const ds=lbl('🚪 でぐち',180,44,24,'#000a','#fff');add(ds,6,3.2,6.8,g);
 g.add(new TH.PointLight('#fff4dc',.9,40));g.children[g.children.length-1].position.set(0,4,0);
 ANI.push((tt,dt)=>{if(M&&M.kind=='room'&&M.room=='class'&&R.say>0){R.say-=dt;if(R.say<=0&&R.stu.length){R.say=rnd(6,12);bubble(pick(R.stu),pick(['はーい!','わかった!','なるほど','ふむふむ']))}}});R.say=4;
 const rl=['じゅぎょうを きいてね','しずかに きこう','さんすう すき?','しゅくだいは ないよ!'];let bt=3;ANI.push((tt,dt)=>{if(M&&M.kind=='room'&&M.room=='class'){bt-=dt;if(bt<0){bt=rnd(9,16);bubble(t,pick(rl))}}});
 const sh=()=>M&&M.kind=='room'&&M.room=='class';
 IA.push({x:0,z:-3.3,r:3.4,text:'👩‍🏫 せんせいに はなしかける',fn:()=>openSchool(),show:sh},{x:6,z:6,r:2.6,text:'🚪 そとへ出る',fn:()=>endMode(false),show:sh});
 return R}
function buildConv(){
 const Y=350,g=G(0,Y,0),R={g,y:Y,b:[-5.4,5.4,-4,4.4],spawn:[-4,3.6],walls:[]};
 R.h=3.3;B(12,.3,10,'#e9eef2',0,-.15,0,g);B(12,.3,10,'#fff',0,3.6,0,g);
 B(12.6,3.8,.3,'#f4f7fa',0,1.9,-5.1,g);B(12.6,3.8,.3,'#f4f7fa',0,1.9,5.1,g);B(.3,3.8,10.2,'#f4f7fa',6.1,1.9,0,g);B(.3,3.8,10.2,'#f4f7fa',-6.1,1.9,0,g);
 B(12.6,.5,.35,'#1c9a4a',0,3.2,5.1,g);B(12.6,.25,.35,'#2d6fe0',0,2.8,5.1,g);
 B(8,2.4,.8,'#dff0ff',-1,1.2,-4.6,g,{transparent:true,opacity:.5});R.walls.push([-5,3,-5,-4.2]);
 ['🥤','🧃','🍵','🥛','🍊','🍈'].forEach((e,i)=>{const s=esp(e);s.position.set(-4.4+i*1.4,1.4,-4.15);s.scale.set(.9,.9,1);g.add(s)});
 [[-2.5,-1.8],[-2.5,.8]].forEach(([x,z])=>{B(3.4,1.7,.7,'#cfd6dd',x,.85,z,g);R.walls.push([x-1.7,x+1.7,z-.4,z+.4]);['🍙','🍫','🍿','🍰','🍎','🍪'].forEach((e,i)=>{const s=esp(e);s.position.set(x-1.4+i*.56,1.3,z+.42);s.scale.set(.5,.5,1);g.add(s)})});
 B(1.2,1,3,'#2d6fe0',3.8,.5,-1.2,g);R.walls.push([3.2,4.4,-2.7,.3]);B(.5,.3,.5,'#222',3.8,1.15,-.5,g);const rg=seated(g,'てんいん',4,4.9,0,-1.2,-PI/2);R.clerk=rg;
 const sg=lbl('🏪 コンビニ',240,52,30,'#1c9a4a','#fff');add(sg,0,3.0,-4.9,g);
 B(1.8,2.6,.14,'#bfe',-4,1.3,5.0,g,{transparent:true,opacity:.5});
 g.add(new TH.PointLight('#ffffff',.95,30));g.children[g.children.length-1].position.set(0,3.2,0);
 let bt=3;ANI.push((tt,dt)=>{if(M&&M.kind=='room'&&M.room=='conv'){bt-=dt;if(bt<0){bt=rnd(8,14);bubble(rg,pick(['いらっしゃいませー!','おべんとう あたためますか?','ありがとうございます!']))}}});
 const sh=()=>M&&M.kind=='room'&&M.room=='conv';
 IA.push({x:2.4,z:-1.2,r:2.8,text:'🛒 かいものする(コンビニ)',fn:()=>openShop('con'),show:sh},{x:-4,z:4.0,r:2.2,text:'🚪 そとへ出る',fn:()=>endMode(false),show:sh});
 return R}
const RBUILD={};const RMSG={};
function room(kind){if(ROOMS[kind])return ROOMS[kind];const f=RBUILD[kind]||({class:buildClass,conv:buildConv,mall:buildMall,cinema:buildCinema,train:buildTrain}[kind]);const R=ROOMS[kind]=f();R.g.visible=false;return R}
function enterRoom(kind,exit,spawn,back){if(!ready())return;let R;try{R=room(kind)}catch(e){console.error('room build',kind,e);tick('へやの よみこみに しっぱいしました: '+e.message);return}if(kind=='mall'){try{room('mall2')}catch(e){console.error('mall2',e)}}endMode(true);for(const k in ROOMS)ROOMS[k].g.visible=roomShown(k,kind);M={kind:'room',room:kind,exit:exit||[TW.x,TW.z+3],b:R.b,walls:R.walls,back};spawn=spawn||R.spawn;
 TW.x=spawn[0];TW.z=spawn[1];TW.ax=TW.x;TW.az=TW.z;TW.yo=R.y;TW.cd=4.4;TW.cy=0;TW.pose=null;TW.zm=0;TW.vm=0;
 tick({class:'🏫 学校に入りました(せんせいに はなしかけよう)',conv:'🏪 いらっしゃいませ!',mall:'🏬 メンダモールへ ようこそ!',cinema:'🎬 シネマへ ようこそ'}[kind]||RMSG[kind]||'')}
function cam(cx,cy,cz){if(!(M&&M.kind=='room'))return[cx,cy,cz];const R=ROOMS[M.room],h=R.h||4;return[Math.max(R.b[0]-.4,Math.min(R.b[1]+.4,cx)),Math.min(cy,R.y+h),Math.max(R.b[2]-.4,Math.min(R.b[3]+.4,cz))]}
function conv(i){const p=TW.pl[i];enterRoom('conv',[p.x,p.z+5.5])}
/* ---------- 授業 ---------- */
function openSchool(){if(!ready())return;panel('🏫 小学校',pn=>{pn.append(el('div','font-size:13px;color:#cde;margin-bottom:6px','じゅぎょうを きいてから、テスト(5問中4問で合格★)に ちょうせんしよう'));
  for(let g=1;g<=6;g++){const r=ST.sch[g]||{};pn.append(row('🏫',g+'年生',r.pass?'✅ 合格ずみ(さいこう '+r.best+'/5)':(r.best?'さいこう '+r.best+'/5':'まだ'),[btn('📖 じゅぎょう',()=>lessonList(g),'s','min-width:70px'),btn('📝 テスト',()=>send({t:'tp_test',grade:g}),'s','min-width:60px')]))}})}
function lessonList(g){panel('📖 '+g+'年生の じゅぎょう',pn=>{LESS[g].forEach((L,k)=>pn.append(row(L.i,L.t,L.p.length+'ページ',[btn('きく',()=>lesson(g,k,0),'s','min-width:60px')])));
  const b=btn('◀ もどる',()=>openSchool(),'g');b.style.marginTop='8px';pn.append(b)})}
function lesson(g,k,p){const L=LESS[g][k],pg=L.p[p],R=ROOMS.class;if(R)board(R,g+'年 '+L.t,pg);if(R&&R.teacher)bubble(R.teacher,pg[0]);tone(523,.12,.06);
 panel('📖 '+L.t+'  ('+(p+1)+'/'+L.p.length+')',pn=>{pn.append(el('div','font-size:48px;text-align:center','👩‍🏫'));
  pn.append(el('div','background:#fff;color:#223;border-radius:12px;padding:12px;margin:8px 0;font-size:19px;line-height:1.7;font-weight:700',pg.map(esc).join('<br>')));
  const r=el('div','display:flex;gap:8px;justify-content:center;flex-wrap:wrap');
  if(p>0)r.append(btn('◀ まえ',()=>lesson(g,k,p-1),'g'));
  if(p<L.p.length-1)r.append(btn('つぎ ▶',()=>lesson(g,k,p+1),'r'));
  else{r.append(btn('📝 テストをうける',()=>send({t:'tp_test',grade:g}),'r'),btn('じゅぎょう一覧',()=>lessonList(g),'s'));tone(784,.2,.07)}
  pn.append(r)})}
IA.push({x:()=>TOWER.x,z:()=>TOWER.z,r:7,get text(){return M&&M.lv==1?'🔼 さらに上の展望室へ':'🔽 下の展望室へ'},fn:()=>towerRide(M&&M.lv==1?2:1),show:()=>M&&M.kind=='deck'&&M.arr});

/* ================= バイク屋 / モール(ゲームセンター・シネマ) / 駅 ================= */
/* ---------- バイクの形 ---------- */
Object.assign(CARSTY,{bike_sc:{c:'#ff7a2e',bike:1,L:2.1,W:.7,H:.5,sy:.3},bike_cr:{c:'#8a8f99',bike:1,L:2.6,W:.8,H:.5,sy:.3},bike_mt:{c:'#2b2f3a',bike:1,L:2.3,W:.7,H:.5,sy:.3},bike_sp:{c:'#e8302c',bike:1,L:2.3,W:.7,H:.5,sy:.3}});
const _mkCar=mkCar;
mkCar=function(id,show){const D=CARSTY[id];if(!(D&&D.bike))return _mkCar(id,show);const g=new TH.Group();
 B(.32,.4,D.L*.55,D.c,0,.75,.05,g);B(.34,.28,.8,D.c,0,1.0,-.2,g);B(.4,.12,.7,'#222',0,1.18,-.45,g);
 [-1,1].forEach(s=>{const w=C(.45,.45,.2,'#1a1a1a',0,.45,s*D.L*.36,g,14);w.rotation.z=PI/2;C(.2,.2,.24,'#bbb',0,.45,s*D.L*.36,g,8).rotation.z=PI/2});
 B(.9,.07,.07,'#444',0,1.28,.55,g);S(.17,'#fff8c0',0,1.05,D.L*.5,g,{emissive:'#ffee88',emissiveIntensity:.9});S(.12,'#ff3030',0,.9,-D.L*.45,g,{emissive:'#ff2020',emissiveIntensity:.6});
 if(id=='bike_sp')B(.5,.45,.5,D.c,0,1.25,.4,g);
 g.userData={id,sy:D.sy,L:D.L};return g};
SHOPD.bike={name:'バイク屋',icon:'🏍️',c1:'#2b2f3a',c2:'#ffd23f',wall:'#e8e8ee',roof:'#444',say:['いらっしゃい!','バイクは かっこいいよ','ヘルメットは かぶってね']};
SHOPDECO.bike=g=>{['bike_sc','bike_mt','bike_sp'].forEach((id,i)=>{const x=-3.4+i*3.4,m=mkCar(id,true);m.position.set(x,.3,.6);m.rotation.y=Math.PI/2+i*.3;g.add(m);B(2.2,.2,2.2,'#555',x,.2,.6,g);ANI.push(t=>{m.rotation.y+=.004})})};
/* ---------- モールの入口・ちゅうしゃじょう ---------- */
const MALL={x:43,z:79,door:[43,67.8]};
function mall(){
 flat(10,28,'#9a9aa4',60,55,.04);flat(10,14,'#9a9aa4',60,49.5,.04);
 flat(38,19,'#4a4d55',36.5,59.5,.045);for(let k=0;k<=8;k++)flat(.18,5,'#fff',19+k*4.2,54,.05),flat(.18,5,'#fff',19+k*4.2,65,.05);
 const hy=(w,h,d,c,x,y,z,o)=>B(w,h,d,c,MALL.x+x,y,MALL.z+z,W,o);
 hy(42,16,18,'#efe6d6',0,8,0);hy(42.6,1.6,18.6,'#c2185b',0,15.6,0);hy(42.6,.6,18.6,'#fff',0,14.6,0);hy(43,.5,19,'#7a1040',0,16.6,0);hy(42.6,.5,18.6,'#fff',0,5.1,0);hy(42.6,.5,18.6,'#fff',0,10.6,0);
 for(let k=0;k<7;k++)[7.6,11.4].forEach(wy=>{hy(4,2.2,.15,'#9fd8ff',-15+k*5,wy,-9.1,{emissive:'#9fd8ff',emissiveIntensity:.25});hy(4,2.2,.15,'#9fd8ff',-15+k*5,wy,9.1,{emissive:'#9fd8ff',emissiveIntensity:.25})});
 hy(9,5,.2,'#bfe9ff',0,2.5,-9.1,{transparent:true,opacity:.55,emissive:'#bfe9ff',emissiveIntensity:.25});hy(12,.4,4.4,'#c2185b',0,5.4,-11.2);[-5.5,5.5].forEach(s=>hy(.5,5.4,.5,'#fff',s,2.7,-12.8));
 const sg=lbl('🏬 メンダモール',420,70,40,'#c2185bf2','#fff');add(sg,MALL.x,17.6,MALL.z-9.4);sg.scale.multiplyScalar(1.5);
 zoneSign('🏬 メンダモール(3かい)',MALL.x,MALL.z-20,21);const ps=lbl('🅿 ちゅうしゃじょう',260,56,30,'#2d6fe0e0','#fff');add(ps,36.5,5.5,50.5);ps.scale.multiplyScalar(1.1);C(.12,.12,5,'#ccc',36.5,2.5,50.5,W,8);
 solidBox(MALL.x,MALL.z,21.3,9.3);
 const stalls=[];for(let r=0;r<2;r++)for(let k=0;k<9;k++)stalls.push([19+k*4.2+2.1-.1,r?65.4:54.2,r?PI:0]);
 stalls.forEach(([x,z,ry],i)=>{if(x>54||Math.random()<.4)return;const m=mkCar(pick(['mini','jeep','sports','mini','police']),true);m.position.set(x,.1,z);m.rotation.y=ry+rnd(-.05,.05);W.add(m);solidBox(x,z,1,1.9)});
 for(let k=0;k<6;k++)lamp(20+k*7,59.5);[-1,1].forEach(s=>flowerbed(MALL.x+s*9,MALL.z-11,3,1.6));
 bench(MALL.x-12,66.6,0);bench(MALL.x+12,66.6,0);for(let k=0;k<5;k++)tree(22+k*10.5,68.5,.9);
 act(MALL.door[0],MALL.door[1],4.2,'🏬 モールに入る(ゲームセンター・シネマ・おみせ)',()=>enterRoom('mall',[MALL.door[0],MALL.door[1]-1]));
}
/* ---------- モールの中(空の高いところ) ---------- */
const SCR=new TH.MeshBasicMaterial({color:'#ffffff'});
const AN={cv:document.createElement('canvas')};AN.cv.width=640;AN.cv.height=360;AN.c=AN.cv.getContext('2d');AN.tx=new TH.CanvasTexture(AN.cv);SCR.map=AN.tx;
const CIN={mode:'anime'};let LIB=[];
const inScreenRoom=()=>M&&M.kind=='room'&&(M.room=='cinema'||M.room=='mall');
function shopFront(g,R,x,z,key,name,icon,col,sk,rm){rm=rm||'mall'; // おみせの入口(かべぎわ)
 const front=z<0?1:-1;B(5,.5,.4,col,x,3.4,z,g);const sg=lbl(icon+' '+name,230,50,28,col+'f2','#fff');add(sg,x,3.4,z+front*.3,g);
 B(4.2,.9,.9,'#a0703c',x,.45,z+front*1.2,g);B(4.4,.12,1.1,'#d9b27a',x,.95,z+front*1.2,g);R.walls.push([x-2.1,x+2.1,z+front*1.2-.5,z+front*1.2+.5]);
 const k=fakeAv('てんいん',sk);k.position.set(x+1.2,0,z+front*.3);k.rotation.y=front>0?0:PI;g.add(k);let bt=rnd(2,8);ANI.push((t,dt)=>{if(M&&M.kind=='room'&&M.room==rm){bt-=dt;if(bt<0){bt=rnd(9,16);bubble(k,pick(['いらっしゃいませ!','ゆっくり みていってね','セール中です!']))}}});
 IA.push({x,z:z+front*2.6,r:2.6,text:icon+' '+name+'で かいものする',fn:()=>openShop(key),show:()=>M&&M.kind=='room'&&M.room==rm})}
function mallStairs(g,R,rm,fl){ // エスカレーター(上り: x=11 / 下り: x=14.6)
 const up=fl<3,dn=fl>1,Y=rm=='mall'?0:0;B(3.2,.5,7,'#8a93a0',11,.25,-5,g);B(3.2,.2,.5,'#c8ccd4',11,1.2,-8.4,g);for(let k=0;k<7;k++)B(3,.1,.9,k%2?'#aab':'#99a',11,.5+k*.22,-8+k*.9,g);
 R.walls.push([9.3,12.7,-8.6,-1.4]);
 const sh=()=>M&&M.kind=='room'&&M.room==rm;
 if(up){const l=lbl('🔼 '+(fl+1)+'かいへ',160,40,24,'#2d6fe0','#fff');add(l,11,3.6,-8.4,g);IA.push({x:11,z:-.4,r:2.4,text:'🔼 '+(fl+1)+'かいへ(エスカレーター)',fn:()=>goRoom(fl==1?'mall2':'mall3',[11,1.8]),show:sh})}
 if(dn){const l=lbl('🔽 '+(fl-1)+'かいへ',160,40,24,'#e08a2d','#fff');add(l,14.6,3.6,-8.4,g);B(2.2,.12,3,'#c8ccd4',14.6,.1,-6,g);IA.push({x:14.6,z:-3.6,r:2.4,text:'🔽 '+(fl-1)+'かいへ(エスカレーター)',fn:()=>goRoom(fl==2?'mall':'mall2',[14.6,.6]),show:sh})}
}
function buildMall(){
 const Y=450,g=G(0,Y,0),R={g,y:Y,b:[-17.2,17.2,-11.2,11.2],spawn:[0,8.8],walls:[]};
 B(36,.3,24,'#efe7da',0,-.15,0,g);for(let i=-8;i<8;i++)for(let j=-5;j<5;j++)if((i+j)%2==0)B(2.2,.02,2.2,'#e0d4c0',i*2.2+1.1,.01,j*2.2+1.1,g);
 B(36,.3,24,'#fff',0,5.2,0,g);B(10,.05,20,'#bfe9ff',0,5.02,0,g,{emissive:'#e8f6ff',emissiveIntensity:1});
 B(36.6,5.4,.3,'#f8f3ea',0,2.6,-12.1,g);B(36.6,5.4,.3,'#f8f3ea',0,2.6,12.1,g);B(.3,5.4,24.2,'#f8f3ea',18.1,2.6,0,g);B(.3,5.4,24.2,'#f8f3ea',-18.1,2.6,0,g);
 /* ゲームセンター(左) */
 B(12,.04,24,'#3a1f5c',-12,.03,0,g);const gs=lbl('🕹️ GAME CENTER',320,60,34,'#8a2be2','#fff');add(gs,-13.5,4.4,-11.8,g);gs.scale.multiplyScalar(1.1);
 const neon=[];for(let k=0;k<4;k++){const s=lbl('★',40,40,28,'#0000','#ff4dd2');add(s,-17.5,4.2-k*.01,-9+k*6,g);neon.push(s)}
 for(let k=0;k<3;k++){const z=-9+k*2.4;B(1.8,2.6,1.6,'#e8453c',-16.4,1.3,z,g);B(1.5,1.5,.05,'#bfe9ff',-15.5,1.6,z,g,{transparent:true,opacity:.35});B(.1,.1,1.4,'#ccc',-16.1,2.7,z,g);
  ['🧸','🍬','🐙'].forEach((e,i)=>{const s=esp(e);s.position.set(-16,.9+(i%2)*.1,z-.4+i*.4);s.scale.set(.5,.5,1);g.add(s)});R.walls.push([-17.4,-15.4,z-.9,z+.9])}
 for(let k=0;k<4;k++){const z=3+k*2;B(1.4,1.2,1.4,'#e8302c',-16.5,.6,z,g);S(.65,'#ffd23f',-16.5,1.85,z,g,{transparent:true,opacity:.7,emissive:'#ffd23f',emissiveIntensity:.3});R.walls.push([-17.3,-15.7,z-.7,z+.7])}
 for(let k=0;k<3;k++){const z=-9+k*3.4,m=B(1.2,2,1,'#2d6fe0',-8,1,z,g);const sc=B(.9,.6,.04,'#222',-7.45,1.5,z,g,{emissive:'#6f6',emissiveIntensity:.5});ANI.push(t=>{sc.material=mat(Math.floor(t/300+k)%2?'#46e':'#e64',{emissive:Math.floor(t/300+k)%2?'#46e':'#e64',emissiveIntensity:.7})});R.walls.push([-8.7,-7.3,z-.6,z+.6])}
 /* ひろば(まん中): 噴水 + ベンチ + 植木 */
 C(2.8,3,.7,'#9aa6b4',2,.35,0,g,24);C(2.3,2.3,.2,'#7ad8ff',2,.65,0,g,24,{emissive:'#2288bb',emissiveIntensity:.3});C(.25,.25,1.6,'#ccc',2,1.3,0,g,10);S(.4,'#cfeaff',2,2.2,0,g);R.walls.push([-.9,4.9,-3,3]);
 [[2,-4.2,0],[2,4.2,PI],[-1.6,0,PI/2]].forEach(([x,z,r])=>bench(x,z,r,g));
 [[-5,-10.5],[6.5,-6.5],[-5,10.5],[16.6,-8],[16.6,8]].forEach(([x,z])=>{C(.5,.4,.8,'#b8643c',x,.4,z,g,10);S(.8,'#3aa55a',x,1.4,z,g)});
 /* おみせ */
 shopFront(g,R,5,-11.3,'sup','スーパー','🛒','#1c9a4a',1);shopFront(g,R,10.8,-11.3,'pop','ポップコーン','🍿','#e8302c',3);shopFront(g,R,16,-11.3,'dag','だがし','🍬','#a0703c',2);
 shopFront(g,R,7,11.3,'cake','ケーキ','🍰','#ff7fa8',4);shopFront(g,R,13.5,11.3,'jc','ジュース','🥤','#f08a24',0);
 /* シネマの入口(うしろのかべ) */
 B(3,3.2,.3,'#222',-2.5,1.6,-11.9,g);B(2.4,2.8,.1,'#7a1040',-2.5,1.5,-11.7,g);const cs=lbl('🎬 シネマ',200,48,28,'#7a1040','#fff');add(cs,-2.5,3.5,-11.7,g);
 IA.push({x:-2.5,z:-9.6,r:2.8,text:'🎬 シネマに入る',fn:()=>enterRoom('cinema',[MALL.door[0],MALL.door[1]-1],[8,4.5],['mall',-2.5,-9.4,[MALL.door[0],MALL.door[1]-1]]),show:()=>M&&M.kind=='room'&&M.room=='mall'});
 /* 大画面(みぎのかべ) */
 B(10.4,5.6,.3,'#111',17.7,3.1,0,g);const sc=new TH.Mesh(new TH.PlaneGeometry(10,5.2),SCR);add(sc,17.5,3.1,0,g);sc.rotation.y=-PI/2;const al=lbl('📺 AI短編アニメ / メンダーライブラリー',380,44,22,'#000a','#fff');add(al,17.4,.5,0,g);al.rotation.y=-PI/2;
 IA.push({x:14.6,z:0,r:3.2,text:'📺 大画面の えいぞうを えらぶ',fn:()=>openCinema(),show:()=>M&&M.kind=='room'&&M.room=='mall'});
 /* ゲーム */
 IA.push({x:-14.6,z:-6.6,r:3.2,text:'🕹️ クレーンゲーム ★'+3,fn:()=>openGame('crane'),show:()=>M&&M.kind=='room'&&M.room=='mall'},{x:-14.4,z:6,r:3.4,text:'🎰 ガチャ ★10',fn:()=>openGame('gacha'),show:()=>M&&M.kind=='room'&&M.room=='mall'});
 mallStairs(g,R,'mall',1);
 /* でぐち */
 B(5,3.2,.3,'#bfe9ff',0,1.6,11.9,g,{transparent:true,opacity:.45});const ds=lbl('🚪 でぐち',180,44,26,'#000a','#fff');add(ds,0,3.5,11.7,g);
 IA.push({x:0,z:10,r:2.6,text:'🚪 そとへ出る',fn:()=>endMode(false),show:()=>M&&M.kind=='room'&&M.room=='mall'});
 g.add(new TH.PointLight('#fff4e0',.9,60));g.children[g.children.length-1].position.set(-8,4,0);g.add(new TH.PointLight('#fff4e0',.9,60));g.children[g.children.length-1].position.set(8,4,0);
 /* おきゃくさん(CPU) */
 for(let k=0;k<5;k++){const a=fakeAv('おきゃくさん',k+9),n={g:a,x:rnd(-4,10),z:rnd(-6,8),tx:0,tz:0,wait:rnd(0,4)};a.position.set(n.x,0,n.z);g.add(a);
  ANI.push((t,dt)=>{if(!(M&&M.kind=='room'&&M.room=='mall'))return;if(n.wait>0){n.wait-=dt;if(n.wait<=0){n.tx=rnd(-4,15);n.tz=rnd(-7,8);if(R.walls.some(w=>n.tx>w[0]-.4&&n.tx<w[1]+.4&&n.tz>w[2]-.4&&n.tz<w[3]+.4))n.tx=n.x,n.tz=n.z}return}
   const dx=n.tx-n.x,dz=n.tz-n.z,d=Math.hypot(dx,dz);if(d<.3){n.wait=rnd(2,6);if(Math.random()<.3)bubble(a,pick(['どれにしよう','ゲームしたい!','映画 みたいな','おなかすいた']));return}
   const s=Math.min(d,2*dt),nx=n.x+dx/d*s,nz=n.z+dz/d*s;if(R.walls.some(w=>nx>w[0]-.4&&nx<w[1]+.4&&nz>w[2]-.4&&nz<w[3]+.4)){n.wait=.5;n.tx=n.x;n.tz=n.z;return}n.x=nx;n.z=nz;a.position.set(nx,Math.abs(Math.sin(t/110))*.06,nz);a.rotation.y=Math.atan2(dx,dz)})}
 return R}
/* ---------- シネマ ---------- */
function buildCinema(){
 const Y=550,g=G(0,Y,0),R={g,y:Y,b:[-9.3,9.3,-5.8,6.4],spawn:[8,4.5],walls:[]};
 B(20,.3,14,'#5a1020',0,-.15,0,g);B(20,.3,14,'#222',0,5,0,g);B(20.6,5.2,.3,'#1a1a22',0,2.5,-7.1,g);B(20.6,5.2,.3,'#1a1a22',0,2.5,7.1,g);B(.3,5.2,14.2,'#1a1a22',10.1,2.5,0,g);B(.3,5.2,14.2,'#1a1a22',-10.1,2.5,0,g);
 B(12.6,7,.3,'#000',0,3.7,-6.85,g);const sc=new TH.Mesh(new TH.PlaneGeometry(12,6.75),SCR);add(sc,0,3.7,-6.68,g);
 for(let r=0;r<4;r++)[[-3.6],[3.6]].forEach(([x])=>{const z=-.4+r*2.2;B(5,.7,.9,'#b02a3a',x,.4,z,g);B(5,.9,.25,'#8a1f2c',x,.95,z+.4,g);R.walls.push([x-2.5,x+2.5,z-.5,z+.6])});
 [[-8,-1],[-8,4],[8,-1]].forEach(([x,z],i)=>{const a=fakeAv('おきゃくさん',i+20);a.position.set(x,0,z);a.rotation.y=Math.PI;g.add(a)});
 B(2,3,.2,'#6b4a2b',9.9,1.5,4.5,g);const ds=lbl('🚪 でぐち',160,40,24,'#000a','#fff');add(ds,9.8,3.4,4.5,g);ds.rotation.y=-PI/2;
 const ls=[[-6,3.5],[6,3.5]];ls.forEach(([x,z])=>{S(.2,'#ffd88a',x,4.6,z,g,{emissive:'#ffd060',emissiveIntensity:.8})});
 g.add(new TH.PointLight('#ffe0b0',.45,30));g.children[g.children.length-1].position.set(0,4,1);
 IA.push({x:0,z:4.6,r:4,text:'🎬 えいぞうを えらぶ',fn:()=>openCinema(),show:()=>M&&M.kind=='room'&&M.room=='cinema'},{x:8.6,z:4.5,r:2,text:'🚪 モールにもどる',fn:()=>endMode(false),show:()=>M&&M.kind=='room'&&M.room=='cinema'});
 return R}
/* ---------- AIがつくった短編アニメ「メンダコの だいぼうけん」(コードで描くアニメ) ---------- */
const SUB=['ふかい うみの そこに メンダコの「メンちゃん」が すんでいました','ある日、とおくに ふしぎな ひかりを みつけました','ひかりの しょうたいは ちょうちんアンコウの「ランタンくん」!','ふたりは なかよく たからばこを さがしに でかけます','たからばこの なかには…みんなで たべる ポップコーン!'];
function men(c,x,y,s,t,smile){c.save();c.translate(x,y);c.scale(s,s);
 c.fillStyle='#f58aa6';c.beginPath();c.moveTo(-46,10);for(let i=0;i<8;i++){const a=-46+i*11.5;c.quadraticCurveTo(a+5.7,34+Math.sin(t*4+i)*6,a+11.5,10)}c.fill();
 c.fillStyle='#ff9fb8';[-1,1].forEach(d=>{c.save();c.translate(d*38,-34);c.rotate(d*(.5+Math.sin(t*6)*.25));c.beginPath();c.ellipse(0,0,15,22,0,0,6.3);c.fill();c.restore()});
 c.fillStyle='#ffb3c6';c.beginPath();c.ellipse(0,-12,48,44,0,0,6.3);c.fill();
 [-1,1].forEach(d=>{c.fillStyle='#fff';c.beginPath();c.ellipse(d*17,-14,11,13,0,0,6.3);c.fill();c.fillStyle='#222';c.beginPath();c.arc(d*17+2,-12,6,0,6.3);c.fill();c.fillStyle='#fff';c.beginPath();c.arc(d*17+4,-15,2,0,6.3);c.fill();c.fillStyle='#ff7a9a';c.beginPath();c.ellipse(d*30,0,7,4,0,0,6.3);c.fill()});
 c.strokeStyle='#a33';c.lineWidth=2.5;c.beginPath();c.arc(0,2,smile?8:4,.1,3.04);c.stroke();c.restore()}
function lantern(c,x,y,s,t){c.save();c.translate(x,y);c.scale(s,s);const gl=c.createRadialGradient(0,-60,2,0,-60,70);gl.addColorStop(0,'#fff6a0ff');gl.addColorStop(1,'#fff6a000');c.fillStyle=gl;c.beginPath();c.arc(0,-60,70+Math.sin(t*5)*5,0,6.3);c.fill();
 c.strokeStyle='#443';c.lineWidth=4;c.beginPath();c.moveTo(0,-20);c.quadraticCurveTo(10,-70,0,-60);c.stroke();c.fillStyle='#fff6a0';c.beginPath();c.arc(0,-60,8,0,6.3);c.fill();
 c.fillStyle='#3a3a58';c.beginPath();c.ellipse(0,0,50,38,0,0,6.3);c.fill();c.fillStyle='#fff';[-1,1].forEach(d=>{c.beginPath();c.ellipse(d*18,-8,9,11,0,0,6.3);c.fill();c.fillStyle='#222';c.beginPath();c.arc(d*18,-7,4,0,6.3);c.fill();c.fillStyle='#fff'});
 c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(0,6,16,.15,3);c.stroke();c.fillStyle='#fff';for(let i=0;i<5;i++)c.fillRect(-14+i*7,11,3,5);c.fillStyle='#4a4a70';c.beginPath();c.moveTo(48,0);c.lineTo(72,-14+Math.sin(t*6)*5);c.lineTo(72,14-Math.sin(t*6)*5);c.fill();c.restore()}
function drawAnime(t){const c=AN.c,W_=640,H=360,T=t%45,sc=Math.min(4,T/9|0),k=(T%9)/9;
 const gr=c.createLinearGradient(0,0,0,H),pal=[['#0b3d6b','#04132b'],['#0a2a55','#020a1c'],['#10365a','#04122a'],['#0f4a60','#06223a'],['#14507a','#082c4a']][sc];gr.addColorStop(0,pal[0]);gr.addColorStop(1,pal[1]);c.fillStyle=gr;c.fillRect(0,0,W_,H);
 c.fillStyle='#ffffff0c';for(let i=0;i<5;i++){const a=((t*8+i*130)%700)-30;c.beginPath();c.moveTo(a,0);c.lineTo(a+40,0);c.lineTo(a-60,H);c.lineTo(a-120,H);c.fill()}
 c.fillStyle='#1a4a5a';c.beginPath();c.moveTo(0,H);for(let x=0;x<=W_;x+=40)c.lineTo(x,H-30-Math.sin(x*.03+1)*14);c.lineTo(W_,H);c.fill();
 c.font='44px serif';[['🪸',60],['🪸',250],['🌿',420],['🪸',590]].forEach(([e,x],i)=>c.fillText(e,x,H-18+Math.sin(t*1.5+i)*3));
 c.fillStyle='#ffffff55';for(let i=0;i<14;i++){c.beginPath();c.arc((i*97+Math.sin(t+i)*14)%W_,H-((t*30+i*61)%H),2+i%3,0,6.3);c.fill()}
 if(sc==0){men(c,320,170+Math.sin(t*2)*8,1.4,t,1)}
 else if(sc==1){const gl=c.createRadialGradient(560,150,2,560,150,90);gl.addColorStop(0,'#fff8b0');gl.addColorStop(1,'#fff8b000');c.fillStyle=gl;c.beginPath();c.arc(560,150,70+Math.sin(t*6)*10,0,6.3);c.fill();men(c,110+k*250,200+Math.sin(t*3)*6,1.2,t,0)}
 else if(sc==2){lantern(c,470,190+Math.sin(t*2)*6,1.4,t);men(c,190,210+Math.sin(t*3)*6,1.2,t,1);if(k>.25){c.fillStyle='#fff';c.fillRect(300,60,150,40);c.fillStyle='#222';c.font='bold 20px sans-serif';c.fillText('こんにちは!',312,88)}}
 else if(sc==3){const o=k*120;men(c,160+o,200+Math.sin(t*3)*8,1.1,t,1);lantern(c,330+o,215+Math.sin(t*3+1)*6,1,t);c.font='40px serif';c.fillText('🪼',(100+t*40)%700-30,120+Math.sin(t)*20);c.fillText('🐟',700-(t*70)%800,300);c.fillText('🪼',(400+t*30)%700-30,70+Math.sin(t*1.3)*16)}
 else{const op=Math.min(1,k*2);c.fillStyle='#8a5a30';c.fillRect(250,250,140,70);c.fillStyle='#ffd23f';c.fillRect(250,250,140,10);c.save();c.translate(250,250);c.rotate(-op*1.1);c.fillStyle='#a06a38';c.fillRect(0,-30,140,30);c.restore();
  c.font='34px serif';for(let i=0;i<16;i++){const a=i*.9+t*.4,q=(k*1.5*2+i*.17)%1.4;if(op>.4)c.fillText(i%3?'🍿':'✨',320+Math.sin(a*3)*(60+q*130),255-q*190)}
  men(c,150,210+Math.sin(t*3)*8,1.1,t,1);lantern(c,520,225+Math.sin(t*3+1)*6,1,t);if(k>.6){c.fillStyle='#fff';c.font='bold 52px sans-serif';c.textAlign='center';c.fillText('おしまい',320,120);c.textAlign='left'}}
 c.fillStyle='#000a';c.fillRect(0,H-56,W_,46);c.fillStyle='#fff';c.font='bold 22px sans-serif';c.textAlign='center';c.fillText(SUB[sc],320,H-25);c.textAlign='left';
 if(T<3.5){c.fillStyle='#000b';c.fillRect(70,110,500,110);c.fillStyle='#ffe98a';c.font='bold 36px sans-serif';c.textAlign='center';c.fillText('メンダコの だいぼうけん',320,162);c.fillStyle='#fff';c.font='18px sans-serif';c.fillText('AIが かいた たんぺんアニメ',320,196);c.textAlign='left'}
 AN.tx.needsUpdate=true}
ANI.push(t=>{if(CIN.mode=='anime'&&inScreenRoom())drawAnime(t/1000)});
ANI.push(()=>{if(CIN.mode=='video'&&!inScreenRoom()){if(CIN.v)CIN.v.pause();setScreen('anime')}});
function setScreen(mode,tex){CIN.mode=mode;SCR.map=tex||AN.tx;SCR.needsUpdate=true}
function playVideo(f,title){const v=CIN.v||(CIN.v=document.createElement('video'));v.crossOrigin='anonymous';v.playsInline=true;v.src='/rec/'+f;try{if(typeof mu=='function')mu(1)}catch(e){}
 if(!CIN.vt)CIN.vt=new TH.VideoTexture(v);v.onended=()=>setScreen('anime');const pr=v.play();setScreen('video',CIN.vt);if(pr&&pr.catch)pr.catch(()=>{tick('えいぞうを さいせいできませんでした');setScreen('anime')});tick('▶ '+title);closePanel()}
function openCinema(){send({t:'rlist'});cinemaPanel()}
function cinemaPanel(){panel('🎬 えいぞうを えらぶ',pn=>{
  pn.append(row('🎞️','AIたんぺんアニメ「メンダコの だいぼうけん」','約45秒・ループ',[btn('▶ みる',()=>{if(CIN.v)CIN.v.pause();setScreen('anime');closePanel();tick('🎞️ たんぺんアニメを さいせいします')},'r','min-width:70px')]));
  FILMS.forEach(f=>pn.append(row(f.icon,f.ti,'AIたんぺんアニメ・約40秒・ループ',[btn('▶ みる',()=>playFilm(f.id),'r','min-width:70px')])));
  pn.append(el('div','margin:8px 0 4px;font-size:14px;font-weight:700','📼 メンダーライブラリー'));
  if(!LIB.length)pn.append(el('div','font-size:13px;color:#cde','(まだ録画がありません。ライブラリーに動画が追加されると、ここに出ます)'));
  LIB.slice(0,40).forEach(r=>pn.append(row('📼',r.ti||r.f,esc(r.u||'')+(r.ts?' ・ '+new Date(r.ts*1000).toLocaleDateString('ja-JP'):''),[btn('▶ みる',()=>playVideo(r.f,r.ti||r.f),'s','min-width:60px')])));
  pn.append(btn('⏹ とめる',()=>{if(CIN.v)CIN.v.pause();setScreen('anime');closePanel()},'g','margin-top:8px'))},{k:'cin'})}
/* ---------- ゲームセンター ---------- */
function openGame(kind,res){const crane=kind=='crane';panel(crane?'🕹️ クレーンゲーム':'🎰 ガチャ',pn=>{pn.append(el('div','',star()));
  pn.append(el('div','font-size:60px;text-align:center;margin:6px',res?(res.win?res.icon:'💨'):(crane?'🧸':'🎰')));
  pn.append(el('div','font-size:17px;font-weight:900;text-align:center;margin-bottom:8px',res?(res.win?(res.win==2?'🎉 だいあたり! ':'あたり! ')+esc(res.name)+' をゲット!':'ざんねん…はずれ'):(crane?'★3 で 1回。つかめるかな?(あたりは たべもの)':'★10 で 1回。ふく・かぐ・たべものが でるよ!')));
  pn.append(btn((res?'もう1回 ':'あそぶ ')+'★'+(crane?3:10),()=>{GM.k=kind;send({t:crane?'tp_crane':'tp_gacha'})},'r','display:block;margin:6px auto;font-size:18px'))},{k:'game',kind})}
const GM={};
/* ---------- 駅 ---------- */
const ST_={x:-62,z:61,gate:[-66,-58],period:20};
const TRAIN={g:null,x:-100};
const trainPhase=()=>(Date.now()/1000)%ST_.period;
const trainStopped=()=>{const p=trainPhase();return p>=5&&p<14};
function trainX(p){const e=k=>k*k*(3-2*k);if(p<5)return -105+43*e(p/5);if(p<14)return -62;const k=(p-14)/6;return -62+90*k*k}
function station(){
 const gx=-62,gz=66;
 flat(40,28,'#d9d4c8',-62,68,.045);flat(36,10,'#c9c9cf',-62,73,.05);flat(36,.5,'#ffd23f',-62,77.6,.06);flat(36,.2,'#fff',-62,67.4,.06);
 B(34,.5,12,'#2d6fe0',-62,6.3,61);[[-78,55],[-46,55],[-78,66],[-46,66]].forEach(([x,z])=>B(.6,6,.6,'#fff',x,3,z));
 B(34,.5,7,'#2d6fe0',-62,5.6,73);[[-78,70],[-46,70],[-78,76],[-46,76]].forEach(([x,z])=>B(.4,5.4,.4,'#ddd',x,2.7,z));
 const sg=lbl('🚉 メンダ駅',340,64,36,'#2d6fe0f2','#fff');add(sg,-62,8.3,55.4);sg.scale.multiplyScalar(1.3);zoneSign('🚉 メンダ駅',-62,56,14);
 B(.6,1,4,'#f4f4f4',-62,.5,gz-.6);for(let k=-3;k<=3;k++){const x=gx+k*4.4,open=Math.abs(k)==1;B(.7,1.3,1.4,open?'#2d6fe0':'#9aa',x,.65,gz);B(.5,.1,.5,open?'#46e07a':'#e84',x,1.4,gz,W,{emissive:open?'#46e07a':'#e84',emissiveIntensity:.9});if(!open)B(1.6,.12,.12,'#f4f4f4',x+.9,1,gz-.5)}
 solidBox(-62,gz,18,.7);
 solidBox(-80.5,72,.6,7);solidBox(-43.5,72,.6,7);solidBox(-62,78.5,18,.5);
 for(let k=0;k<2;k++){const x=-50-k*2.4;B(1.3,2.2,1.1,'#2d6fe0',x,1.1,58,W);B(.9,.7,.05,'#bfe9ff',x,1.6,57.4,W,{emissive:'#7ac8ff',emissiveIntensity:.7});B(.5,.1,.3,'#ddd',x,.95,57.3)}
 solidBox(-51.2,58,1.7,.8);
 const sk=fakeAv('えきいん',3);sk.position.set(-70,0,63);sk.rotation.y=PI;W.add(sk);
 for(let x=-95;x<=-25;x+=1.3)B(.3,.12,2.6,'#6a5a46',x,.08,82);beam([-95,.35,81.2],[-25,.35,81.2],.14,'#aab',W);beam([-95,.35,82.8],[-25,.35,82.8],.14,'#aab',W);flat(80,6,'#8a8780',-60,82,.03);
 const tg=TRAIN.g=G(-105,0,82);['#f4f4f4','#f4f4f4','#f4f4f4'].forEach((c,i)=>{const z=i*7.3-7.3;B(7,3.3,2.8,c,z,2.1,0,tg);B(7.05,.5,2.85,'#2d6fe0',z,1.2,0,tg);B(7.05,.35,2.85,'#ffd23f',z,.8,0,tg);for(let w=0;w<3;w++)B(1.5,1.1,.05,'#9fd8ff',z-2.2+w*2.2,2.6,1.43,tg,{emissive:'#9fd8ff',emissiveIntensity:.3}),B(1.5,1.1,.05,'#9fd8ff',z-2.2+w*2.2,2.6,-1.43,tg,{emissive:'#9fd8ff',emissiveIntensity:.3});B(7,.4,3,'#556',z,3.9,0,tg);[-2.4,2.4].forEach(x=>C(.5,.5,2.8,'#222',z+x,.5,0,tg,12).rotation.x=PI/2)});
 {const nose=B(1.5,2.4,2.6,'#2d6fe0',11.2,1.9,0,tg);S(.2,'#fff8c0',11.9,1.6,.8,tg,{emissive:'#ffee88',emissiveIntensity:.9});S(.2,'#fff8c0',11.9,1.6,-.8,tg,{emissive:'#ffee88',emissiveIntensity:.9})}
 const sc=document.createElement('canvas');sc.width=512;sc.height=128;const sx=sc.getContext('2d'),stx=new TH.CanvasTexture(sc),sm=new TH.Mesh(new TH.PlaneGeometry(6,1.5),new TH.MeshBasicMaterial({map:stx,transparent:true}));add(sm,-62,4.6,70.2);let lastS=-1;
 ANI.push(t=>{const p=trainPhase();tg.position.x=trainX(p);if(Math.abs(TW.x+62)<60&&Math.abs(TW.z-75)<45){const s=Math.floor(p);if(s!=lastS){lastS=s;const st=p>=5&&p<14,nx=p<5?5-p:(p<14?0:ST_.period-p+5);sx.fillStyle='#10243a';sx.fillRect(0,0,512,128);sx.fillStyle=st?'#46e07a':'#ffd23f';sx.font='bold 40px sans-serif';sx.fillText('🚉 1ばんせん',16,52);sx.fillStyle='#fff';sx.font='bold 34px sans-serif';sx.fillText(st?'でんしゃが とまっています':(p<5?'まもなく 電車が きます':'つぎの電車 あと '+Math.ceil(nx)+'びょう'),16,104);stx.needsUpdate=true}}});
 [-76,-48].forEach(x=>bench(x,74.5,PI));for(let k=0;k<3;k++)tree(-84+k*0,58+k*6,1);for(let k=0;k<4;k++)lamp(-76+k*10,53);
 IA.push({x:-51.2,z:60,r:3.4,get text(){return '🎫 きっぷを買う ★10(もってる '+(ST.tk||0)+'まい)'},fn:()=>send({t:'tp_ticket',n:1}),show:()=>!M},
  {x:ST_.gate[0],z:63.6,r:2.3,get text(){return '🚪 改札を通る(きっぷ1まい)'},fn:()=>{if(!(ST.tk>0))return tick('きっぷがありません。券売機(右の青い機械)で買ってね');GM.gate=1;send({t:'tp_gate'})},show:()=>!M},
  {x:ST_.gate[1],z:68.5,r:2.3,text:'🚪 改札を出る',fn:()=>{TW.x=ST_.gate[1];TW.z=63.6;TW.ax=TW.x;TW.az=TW.z;tick('改札を出ました')},show:()=>!M},
  {x:-62,z:74,r:11,get text(){return trainStopped()?'🚃 電車にのる(行き先をえらぶ)':'🚃 つぎの電車まで あと '+Math.ceil((p=>p<5?5-p:ST_.period-p+5)(trainPhase()))+'びょう'},fn:()=>{if(!trainStopped())return tick('まだ電車が きていません。もうすこし まってね');boardAsk()},show:()=>!M&&TW.x>-80&&TW.x<-44&&TW.z>67&&TW.z<78.6})}
const STN={};
function boardAsk(){STN.wait=1;send({t:'tinvlist'});tick('いきさきを しらべています…')}
function boardMenu(l){STN.wait=0;if(!trainStopped())return tick('電車は いってしまいました…つぎの電車を まってね');
 panel('🚃 どこへ いく?',pn=>{pn.append(el('div','font-size:13px;color:#cde;margin-bottom:6px','招待された町や、じぶんの町へ いけます。'));
  pn.append(row('🏠','じぶんの町','',[btn('のる',()=>boardGo(me.id),'r','min-width:50px')]));
  if(!l.length)pn.append(el('div','font-size:13px;color:#cde;margin:6px 0','まだ招待された町はありません。(ともだちに「町に招待」してもらうと、ここに出ます)'));
  l.forEach(id=>pn.append(row('🏘️',id+' さんの町','招待されました',[btn('のる',()=>boardGo(id),'r','min-width:50px')])))})}
function boardGo(o){if(!trainStopped())return tick('電車は いってしまいました…');STN.dest=o;send({t:'tp_board',o})}
const ARR={on:0};
function fadeGo(o){ARR.on=1;let f=UI.fade;if(!f){f=UI.fade=el('div','position:absolute;inset:0;background:#000;color:#fff;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:900;opacity:0;transition:opacity .8s;pointer-events:none;z-index:20','🚃 ガタンゴトン…');TW.ui.append(f)}
 closePanel();f.style.display='flex';f.style.opacity=0;setTimeout(()=>{f.style.opacity=1},30);setTimeout(()=>{send({t:'tenter',o});setTimeout(()=>{f.style.opacity=0;setTimeout(()=>f.style.display='none',900)},700)},1900);tone(330,.3,.06)}
/* ---------- 電車の中(15秒、まどから景色がながれる) ---------- */
const SC={tx:[],ready:0};
function sceneryTex(far){const w=1024,h=256,cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d');
 const wrap=(f)=>{[0,-w].forEach(o=>{c.save();c.translate(o,0);f();c.restore()})};
 if(far){const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#5ab4ff');g.addColorStop(.7,'#d4f1ff');g.addColorStop(1,'#bfe6a8');c.fillStyle=g;c.fillRect(0,0,w,h);
  wrap(()=>{c.fillStyle='#fff';[[120,50],[380,36],[640,64],[900,44]].forEach(([x,y])=>{[0,28,-26].forEach((d,i)=>{c.beginPath();c.ellipse(x+d,y+(i?8:0),34-Math.abs(d)/3,16,0,0,6.3);c.fill()})});
   c.fillStyle='#8fc7a0';c.beginPath();c.moveTo(0,h);for(let x=0;x<=w;x+=16)c.lineTo(x,150-Math.sin(x/w*6.283*2)*26-Math.sin(x/w*6.283*5)*8);c.lineTo(w,h);c.fill();
   c.fillStyle='#6fb086';c.beginPath();c.moveTo(0,h);for(let x=0;x<=w;x+=16)c.lineTo(x,185-Math.sin(x/w*6.283*3+1)*14);c.lineTo(w,h);c.fill();
   c.fillStyle='#9aa8b8';[[250,150,10],[320,140,14],[560,150,12],[760,146,9]].forEach(([x,y,ww])=>c.fillRect(x,y-40-ww*2,ww,40+ww*2));
   c.fillStyle='#ff5a1f';c.beginPath();c.moveTo(830,170);c.lineTo(842,60);c.lineTo(854,170);c.fill();c.fillStyle='#fff';c.fillRect(836,100,12,5);c.fillRect(834,130,16,5)});
 }else{c.clearRect(0,0,w,h);
  wrap(()=>{c.fillStyle='#4a8f4a';c.fillRect(0,214,w,42);c.fillStyle='#6b5a46';c.fillRect(0,236,w,20);
   for(let x=40;x<w;x+=170){c.fillStyle='#7a5230';c.fillRect(x-4,150,8,70);c.fillStyle='#2f8f4a';c.beginPath();c.arc(x,140,30,0,6.3);c.fill();c.beginPath();c.arc(x-18,158,20,0,6.3);c.fill()}
   [[130,'#f4d6b8','#c85a4a'],[470,'#e8e2d4','#2d6fe0'],[800,'#f9e3a8','#8a3a2a']].forEach(([x,wc,rc])=>{c.fillStyle=wc;c.fillRect(x,164,70,56);c.fillStyle=rc;c.beginPath();c.moveTo(x-8,164);c.lineTo(x+35,128);c.lineTo(x+78,164);c.fill();c.fillStyle='#9fd8ff';c.fillRect(x+10,178,16,16);c.fillRect(x+44,178,16,16)});
   [300,620,960].forEach(x=>{c.fillStyle='#555';c.fillRect(x,70,6,150);c.fillRect(x-24,84,54,5);c.strokeStyle='#333';c.lineWidth=2;c.beginPath();c.moveTo(x-24,86);c.quadraticCurveTo(x-100,110,x-170,86);c.stroke()})})}
 const tx=new TH.CanvasTexture(cv);tx.wrapS=TH.RepeatWrapping;tx.repeat&&tx.repeat.set&&tx.repeat.set(.4,1);return tx}
function buildTrain(){
 const Y=650,g=G(0,Y,0),R={g,y:Y,h:2.7,b:[-4.5,4.5,-1.5,1.5],spawn:[0,0],walls:[[-4.7,4.7,-2,-1.15],[-4.7,4.7,1.15,2]]};
 if(!SC.ready){SC.ready=1;SC.far=sceneryTex(1);SC.near=sceneryTex(0)}
 B(10.4,.2,4.4,'#6b6b78',0,-.1,0,g);B(10.4,.2,4.4,'#f4f4f4',0,3.1,0,g);B(.2,3.2,4.4,'#dde',5.2,1.6,0,g);B(.2,3.2,4.4,'#dde',-5.2,1.6,0,g);
 [-1,1].forEach(s=>{const z=s*2.1;B(10.4,1,.2,'#e8eaf0',0,.5,z,g);B(10.4,.8,.2,'#e8eaf0',0,2.8,z,g);B(10.4,.3,.2,'#2d6fe0',0,1.1,z,g);[-5,-1.7,1.7,5].forEach(x=>B(.35,1.8,.25,'#cfd3dc',x,1.9,z,g));
  const fp=new TH.Mesh(new TH.PlaneGeometry(14,3.4),new TH.MeshBasicMaterial({map:SC.far}));fp.position.set(0,1.7,s*3.6);fp.rotation.y=s>0?PI:0;g.add(fp);
  const np=new TH.Mesh(new TH.PlaneGeometry(10,2.6),new TH.MeshBasicMaterial({map:SC.near,transparent:true}));np.position.set(0,1.45,s*2.7);np.rotation.y=s>0?PI:0;g.add(np);
  B(9,.5,.8,'#2d6fe0',0,.3,s*1.55,g);B(9,.8,.22,'#1f56b8',0,.85,s*1.85,g);for(let k=0;k<4;k++)B(.1,.9,.1,'#ccc',-3.6+k*2.4,2.4,s*1.0,g)});
 for(let k=0;k<4;k++)B(1.4,.08,.5,'#fffbe0',-3.6+k*2.4,3.04,0,g,{emissive:'#fffbe0',emissiveIntensity:1});
 const ds=lbl('🚃 メンダ線  つぎは…',280,44,24,'#000a','#ffd23f');add(ds,0,2.9,-1.99,g);
 g.add(new TH.PointLight('#ffffff',.8,16));g.children[g.children.length-1].position.set(0,2.6,0);
 R.tick=(dt)=>{SC.far.offset.x+=dt*.012;SC.near.offset.x+=dt*.05};return R}
function rideTrain(o){enterRoom('train',[-62,70.5]);if(!M||M.room!='train')return;M.dest=o;M.tl=15;M.clk=0;TW.x=0;TW.z=0;TW.cd=2.4;tone(523,.3,.07);tick('🚃 でんしゃが でました!まどの 景色を たのしもう(15びょう)')}
ANI.push((t,dt)=>{if(!(M&&M.kind=='room'&&M.room=='train'))return;const R=ROOMS.train;R.tick(dt);M.tl-=dt;M.clk-=dt;TW.cy+=Math.sin(t/700)*.0004;
 if(M.clk<=0){M.clk=.62;tone(110,.07,.05)}
 if(!M.sent&&Math.ceil(M.tl)<=5&&!M.s5){M.s5=1;tick('🚃 まもなく とうちゃくします')}
 if(M.tl<=0&&!M.sent){M.sent=1;const o=M.dest;fadeGo(o)}});
/* ---------- サーバーからのへんじ(追加ぶん) ---------- */
function extMsg(m){
 if(m.t=='rlist'){LIB=m.l||[];if(PN.cur&&PN.cur.k=='cin'&&UI.pn.style.display!='none')cinemaPanel();return false}
 if(m.t=='tinvl'&&STN.wait){boardMenu(m.l||[]);return true}
 if(m.t=='tp_gate'){if(m.ok&&GM.gate){GM.gate=0;TW.x=ST_.gate[0];TW.z=68.4;TW.ax=TW.x;TW.az=TW.z;tick('🎫 改札を通りました。ホームで電車をまちましょう')}return true}
 if(m.t=='tp_go'){if(m.ok&&STN.dest){const o=STN.dest;STN.dest=null;rideTrain(o)}return true}
 if(m.t=='tp_play'){tone(m.win?880:200,.2,.07);openGame(m.game,m);return true}
 return false}
/* ---------- ばしょ設定 ---------- */
function setupExtra(){shop('bike',70,50,-1);mall();station()}

/* ---------- ゲーム内の時計・朝昼夜・イベント(通勤ラッシュ/セール/夜の街灯)・ネームタグ・本 ---------- */
// 現実の1秒 = ゲーム内の1分(10秒で10分)。24時間 = 1440秒。サーバーの時計とそろえます(tp_me の now)
const DAYX={off:0,key:'',last:0,lamp:-1,pl:[],sale:null,rush:null,fx:0};
const gMin=()=>(((Date.now()+DAYX.off)/1000)%1440+1440)%1440;
const gHour=()=>gMin()/60;
const hhmm=()=>{const m=Math.floor(gMin());return String(m/60|0).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
const inR=(h,a,b)=>h>=a&&h<b;
const rushOf=h=>inR(h,8,10)?1:inR(h,17,19)?2:0;       // 1=通勤 2=帰宅
const isSale=h=>inR(h,12,15);
const lampOn=h=>h>=21||h<3;                             // 21時〜翌3時
const nightK=h=>h>=21?Math.min(1,(h-21)*2):h<2.5?1:h<3?(3-h)*2:0;
const saleOn=k=>!!(ST.cat&&ST.cat.sale&&ST.cat.sale.includes(k))&&isSale(gHour())&&!(M&&M.kind=='room');
const sp=(p,k)=>saleOn(k)?Math.max(1,Math.ceil(p*.8-1e-9)):p;
let SKY=null;
function skyInit(){if(SKY||!TW.sc)return;SKY={n:-1,w:new TH.Color(),c1:new TH.Color('#ffffff'),c2:new TH.Color('#0b1030'),warm:new TH.Color('#ffb27a'),moon:null,stars:null};
 try{const m=new TH.Mesh(new TH.SphereGeometry(14,16,12),new TH.MeshBasicMaterial({color:'#f4f1d0',fog:false}));m.position.set(-230,310,260);m.visible=false;TW.sc.add(m);SKY.moon=m;
  const N=260,pos=new Float32Array(N*3);for(let i=0;i<N;i++){const a=Math.random()*PI*2,e=Math.random()*1.25+.12,r=540;pos[i*3]=Math.cos(a)*Math.cos(e)*r;pos[i*3+1]=Math.sin(e)*r;pos[i*3+2]=Math.sin(a)*Math.cos(e)*r}
  const geo=new TH.BufferGeometry();geo.setAttribute('position',new TH.BufferAttribute(pos,3));const st=new TH.Points(geo,new TH.PointsMaterial({color:'#ffffff',size:2.4,sizeAttenuation:false,transparent:true,opacity:0,fog:false}));st.visible=false;TW.sc.add(st);SKY.stars=st}catch(e){}}
function lampPL(){if(DAYX.pl.length||!TW.sc)return;for(let i=0;i<4;i++){const p=new TH.PointLight('#ffd98a',0,24);p.visible=false;TW.sc.add(p);DAYX.pl.push(p)}}
function dayApply(h,force){
 if(!TW.sc||!TW.hl||!TW.dl)return;skyInit();
 const room=M&&M.kind=='room',inh=!!TW.in;let n=nightK(h);
 const dusk=(h>=17&&h<21?Math.min(1,(h-17)/2):h>=3&&h<6?1-(h-3)/3:0)*(1-n),key=n.toFixed(2)+'_'+dusk.toFixed(2)+(room?'r':'');
 if(key!=DAYX.key||force){DAYX.key=key;
  const w=SKY.w;w.copy(SKY.c1).lerp(SKY.warm,dusk*.5).lerp(SKY.c2,n);if(TW.sky)TW.sky.material.color.copy(w);
  TW.hl.intensity=room?.38-.2*n:.85-.62*n;TW.hl.color.set('#ffffff').lerp(SKY.warm,dusk*.45).lerp(new TH.Color('#7080d0'),n);
  TW.dl.intensity=room?.12-.08*n:.7-.6*n;TW.dl.color.set('#ffffff').lerp(SKY.warm,dusk*.7).lerp(new TH.Color('#8a98ff'),n);
  if(TW.sun){TW.sun.visible=n<.6;TW.sun.material.color.set('#fff3a0').lerp(new TH.Color('#ff8a40'),dusk)}
  if(SKY.moon)SKY.moon.visible=n>.15;if(SKY.stars){SKY.stars.visible=n>.15;SKY.stars.material.opacity=Math.min(1,n*1.2)}
  if(TW.cl)TW.cl.forEach(c=>c.children.forEach(s=>{s.material.color.set('#ffffff').lerp(new TH.Color('#3a4266'),n*.85).lerp(SKY.warm,dusk*.3)}))}
 const on=!room&&!inh&&lampOn(h);
 if(on!==DAYX.lamp||force){DAYX.lamp=on;if(LAMPMAT.m)LAMPMAT.m.emissiveIntensity=on?1.7:.08;LAMPS.forEach(l=>{l.h.visible=on});lampPL();DAYX.pl.forEach(p=>{p.visible=on})}
 if(on){LAMPS.forEach(l=>{l.h.material.opacity=.35+.6*nightK(h)})}}
function lampLights(){if(!DAYX.lamp||!DAYX.pl.length)return;const k=nightK(gHour());const a=LAMPS.map(l=>[(l.x-TW.x)*(l.x-TW.x)+(l.z-TW.z)*(l.z-TW.z),l]).sort((p,q)=>p[0]-q[0]);DAYX.pl.forEach((p,i)=>{const l=a[i];if(!l){p.intensity=0;return}p.position.set(l[1].x,4.2,l[1].z);p.intensity=.15+1.3*k})}
/* ---------- イベント: 通勤ラッシュ / 帰宅ラッシュ / 商店街セール ---------- */
const CROWD={rush:[],sale:[],tgR:null,tgS:null,state:{r:-1,s:-1}};
function crowdInit(){
 for(let i=0;i<14;i++){const x=rnd(-78,-47),z=rnd(69,77),n=npcAdd('stn',x,z,40+i);n.off=true;n.g.visible=false;nextTarget(n);CROWD.rush.push(n)}
 for(let i=0;i<12;i++){const x=rnd(53,67),z=rnd(-42,42),n=npcAdd('street',x,z,60+i);n.off=true;n.g.visible=false;nextTarget(n);CROWD.sale.push(n)}
 const mk=(t,col,x,y,z,ry)=>{const s=lbl(t,380,68,34,col+'f2','#fff');add(s,x,y,z);s.scale.multiplyScalar(1.4);s.visible=false;return s};
 CROWD.tgR=[mk('🚃 つうきん ラッシュ!(えきが こんでいます)','#e8453c',-62,11.6,55.4),mk('🏠 きたく ラッシュ!(えきが こんでいます)','#e8802c',-62,11.6,55.4)];
 CROWD.tgS=mk('🛍 しょうてんがい セール! 2わりびき(12〜15じ)','#e8302c',60,10.5,-40);
 CROWD.tgS2=mk('🛍 しょうてんがい セール! 2わりびき(12〜15じ)','#e8302c',60,10.5,40);
}
function eventsApply(h){const r=rushOf(h),s=isSale(h)?1:0;
 if(r!=CROWD.state.r){const first=CROWD.state.r<0;CROWD.state.r=r;CROWD.rush.forEach(n=>{n.off=!r;if(r){n.g.visible=true;nextTarget(n)}});CROWD.tgR.forEach((b,i)=>b.visible=r==i+1);
  if(!first&&r&&TW.on)tick(r==1?'🚃 通勤ラッシュのじかん! えきが こんでいます':'🏠 帰宅ラッシュのじかん! えきが こんでいます')}
 if(s!=CROWD.state.s){const first=CROWD.state.s<0;CROWD.state.s=s;CROWD.sale.forEach(n=>{n.off=!s;if(s){n.g.visible=true;nextTarget(n)}});CROWD.tgS.visible=CROWD.tgS2.visible=!!s;
  if(!first&&s&&TW.on)tick('🛍 商店街セール はじまり! 2わりびき(15:00まで)')}}
/* ---------- 画面: 時計・ネームタグボタン ---------- */
let CLK=null,ntBtn=null,clkT=0;
function ntLoad(){try{TWX.ntOff=localStorage.getItem('twx_nt')=='0'}catch(e){TWX.ntOff=false}}
function ntApply(){const on=!TWX.ntOff;try{TW.sc.traverse(o=>{if(o.userData&&o.userData.nt)o.visible=on})}catch(e){}if(ntBtn)ntBtn.textContent='🏷 ネームタグ '+(on?'ON':'OFF')}
function ntToggle(){TWX.ntOff=!TWX.ntOff;try{localStorage.setItem('twx_nt',TWX.ntOff?'0':'1')}catch(e){}ntApply();tick(TWX.ntOff?'🏷 ネームタグを かくしました':'🏷 ネームタグを 出しました')}
function clockUI(){CLK=el('div','background:#0009;border-radius:10px;padding:3px 10px;font-size:13px;min-width:132px;line-height:1.5','');
 ntBtn=btn('🏷 ネームタグ ON',ntToggle,'s');
 if(UI.col.insertBefore&&UI.col.firstChild)UI.col.insertBefore(CLK,UI.col.firstChild);else UI.col.append(CLK);UI.col.append(btn('📚 ほんだな',()=>openBooks(),'s'),ntBtn);ntApply()}
function clockFrame(dt,t){
 const h=gHour();clkT-=dt;
 DAYX.fx-=dt;if(DAYX.fx<=0||(M&&M.kind=='room')!=DAYX.inRoom||!!TW.in!=DAYX.inHouse){DAYX.fx=.25;DAYX.inRoom=!!(M&&M.kind=='room');DAYX.inHouse=!!TW.in;dayApply(h,false);eventsApply(h);lampLights()}
 if(CLK&&clkT<=0){clkT=.4;const n=nightK(h),ic=n>.5?'🌙':h>=17&&h<21?'🌇':h>=3&&h<6?'🌅':'☀️',r=rushOf(h),b=[];
  if(r)b.push(r==1?'🚃 通勤ラッシュ(えき)':'🏠 帰宅ラッシュ(えき)');if(isSale(h))b.push('🛍 セール 2わりびき');if(lampOn(h))b.push('💡 がいとう点灯');
  CLK.innerHTML='<b style="font-size:15px">'+ic+' '+hhmm()+' '+(typeof SEA!=='undefined'?SEA[seasonIdx()].i+SEA[seasonIdx()].n:'')+'</b>'+(b.length?'<div style="font-size:11px;color:#ffe08a">'+b.join('<br>')+'</div>':'')}
 if(M&&M.kind=='room'){for(const k in ROOMS){const v=roomShown(k,M.room);if(ROOMS[k].g.visible!==v)ROOMS[k].g.visible=v}}}
ANI.push(clockFrame);
/* ---------- へやの移動(同じ建物の中の階だんなど) ---------- */
function goRoom(kind,spawn){const ex=M&&M.exit,bk=M&&M.back;enterRoom(kind,ex,spawn,bk)}
/* ---------- 本(本屋で買って、ほんだなでよむ) ---------- */
const BOOKTXT={
 bk_mendako:['📘 メンダコのひみつ',[['メンダコは 深い海に すむ タコの なかま','あたまの 上の ヒレが 耳みたいで かわいいよ'],['ふつうの タコと ちがって','ヒレを ぱたぱた して ふわふわ およぐよ'],['ひらべったく なると','まるで 空きがらみたい。はずかしがりやさん']]],
 bk_sea:['📗 うみのいきものずかん',[['海には いろんな いきものが いるよ','サメ・イルカ・クラゲ・ウミガメ…'],['水族館の ずかんを うめよう','30しゅるい ぜんぶ 見つけられるかな?'],['深い海ほど くらくて つめたい','そこに すむ いきものは ふしぎな すがた']]],
 bk_space:['📙 うちゅうのえほん',[['ほしは よぞらで きらきら','たいようも ほしの ひとつだよ'],['つきは 地球の まわりを まわる','1しゅうで 約1か月'],['ロケットで 宇宙へ!','カウントダウン 3・2・1 …']]],
 bk_train:['📕 でんしゃのえほん',[['電車は レールの 上を 走る','駅で とまって おきゃくさんを のせるよ'],['朝と夕方は ラッシュアワー','たくさんの 人が 乗り降りするよ'],['メンダ駅は 20びょうごとに 電車が くる','きっぷを もって 改札へ!']]],
 bk_cook:['📒 おりょうりブック',[['カレーライス','たまねぎ・にんじん・じゃがいもを いためて ルーを とかす'],['いちごケーキ','スポンジに クリームと いちごを のせよう'],['おにぎり','あたたかい ごはんを にぎって のりを まく']]],
 bk_math:['📓 さんすうドリル',[['7 + 8 = ?','こたえは 15'],['6 × 7 = ?','こたえは 42'],['12 ÷ 3 = ?','こたえは 4']]],
 bk_nov1:['📖 ふしぎな森のぼうけん',[['むかしむかし、ふかい森の おくに','小さな 扉が ありました'],['扉を あけると きらきらの みち','リスが 「こっちだよ」と よんでいます'],['みちの さきには 大きな 木の いえ','そこで みんなは おいしい スープを のみました。おしまい']]],
 bk_nov2:['📔 ケロケロ城のなぞ',[['町の はずれに みどりの 大きな 塔が あります','だれが いつ たてたのか だれも しりません'],['てっぺんの ガラスの へやからは','町じゅうが ちいさく 見えるそうです'],['さあ、あなたも のぼってみよう!','(けろっぴの塔に 入れるよ)']]],
 bk_manga:['📚 まんが メンダコ日記',[['1) あさ: メンダコ「ふぁ〜…」','2) ひる: ごはんの じかん「もぐもぐ」'],['3) よる: 水族館で ともだちに あう','「やあ、タコさん」'],['4) ねる: 「おやすみ…ぷかぷか」','おしまい']]],
 bk_art:['🎨 おえかきのほん',[['まるを かいて さんかくを のせると','おうちの できあがり'],['いろは 3つまで にすると きれい','あか・きいろ・あお から はじめよう'],['すきな ものを まいにち かこう','きっと じょうずに なるよ']]]};
function readBook(id,p){const B_=BOOKTXT[id];if(!B_)return;const pg=B_[1][p];tone(523,.1,.05);
 panel(B_[0]+'  ('+(p+1)+'/'+B_[1].length+')',pn=>{pn.append(el('div','background:#fff8e6;color:#223;border-radius:12px;padding:14px;margin:8px 0;font-size:19px;line-height:1.8;font-weight:700',pg.map(esc).join('<br>')));
  const r=el('div','display:flex;gap:8px;justify-content:center;flex-wrap:wrap');
  if(p>0)r.append(btn('◀ まえ',()=>readBook(id,p-1),'g'));if(p<B_[1].length-1)r.append(btn('つぎ ▶',()=>readBook(id,p+1),'r'));r.append(btn('📚 ほんだな',()=>openBooks(),'s'));pn.append(r)})}
function openBooks(){panel('📚 ほんだな',pn=>{const l=ST.bk||[];if(!l.length)pn.append(el('div','font-size:14px;color:#cde','まだ 本を もっていません。本屋(ひろばのちかく・モール2かい)で 買えます。'));
  l.forEach(id=>{const b=ST.cat&&ST.cat.books&&ST.cat.books[id];if(!b)return;pn.append(row(b.icon,b.name,b.desc,[btn('📖 よむ',()=>readBook(id,0),'r','min-width:60px')]))})},{k:'books'})}
/* ---------- 本屋(ひろばのとなり) ---------- */
SHOPD.book={name:'本屋',icon:'📚',c1:'#7a4ad0',c2:'#ffe08a',wall:'#f6efe0',roof:'#4a2a90',say:['いらっしゃいませ','えほんも まんがも あるよ','よんでいって ね']};
SHOPDECO.book=g=>{const cs=['#e8453c','#2d8fe0','#ffd23f','#58c878','#a070e0','#ff8c42'];
 [-4.3,-1.4,1.5,4.4].forEach((x,i)=>{B(2.6,3.4,.7,'#8a5a30',x,1.9,-3.5,g);for(let r=0;r<4;r++)for(let k=0;k<7;k++)B(.26,.6,.5,cs[(r*3+k+i)%6],x-1.05+k*.36,.7+r*.8,-3.1,g)});
 B(2,.8,1.4,'#a0703c',-2,.5,.4,g);for(let k=0;k<5;k++)B(.5,.08,.7,cs[k%6],-2.7+k*.3,1,.4,g);B(2,.8,1.4,'#a0703c',2,.5,.4,g);for(let k=0;k<5;k++)B(.5,.08,.7,cs[(k+2)%6],1.3+k*.3,1,.4,g)};

/* ---------- 新しい建物: グラウンド / 食堂 / けろっぴの塔 / 水族館 / モール2・3階 ---------- */
const inRoom=rm=>()=>M&&M.kind=='room'&&M.room==rm;
function roomCrowd(g,R,rm,count,xr,zr,seed0,says){for(let k=0;k<count;k++){const a=fakeAv('おきゃくさん',seed0+k),n={x:rnd(xr[0],xr[1]),z:rnd(zr[0],zr[1]),tx:0,tz:0,wait:rnd(0,3)};a.position.set(n.x,0,n.z);g.add(a);
 const bad=(x,z)=>R.walls.some(w=>x>w[0]-.5&&x<w[1]+.5&&z>w[2]-.5&&z<w[3]+.5);
 ANI.push((t,dt)=>{if(!(M&&M.kind=='room'&&M.room==rm))return;if(n.wait>0){n.wait-=dt;if(n.wait<=0){n.tx=rnd(xr[0],xr[1]);n.tz=rnd(zr[0],zr[1]);if(bad(n.tx,n.tz)){n.tx=n.x;n.tz=n.z}}return}
  const dx=n.tx-n.x,dz=n.tz-n.z,d=Math.hypot(dx,dz);if(d<.3){n.wait=rnd(2,6);if(Math.random()<.3)bubble(a,pick(says));return}
  const s=Math.min(d,2*dt),nx=n.x+dx/d*s,nz=n.z+dz/d*s;if(bad(nx,nz)){n.wait=.5;n.tx=n.x;n.tz=n.z;return}n.x=nx;n.z=nz;a.position.set(nx,Math.abs(Math.sin(t/110))*.06,nz);a.rotation.y=Math.atan2(dx,dz)})}}
function roomShell(Y,w,d,h,fl,wall,ceil){const g=G(0,Y,0);B(w,.3,d,fl,0,-.15,0,g);B(w,.3,d,ceil||'#fff',0,h+.1,0,g);
 B(w+.6,h+.2,.3,wall,0,h/2,-d/2-.1,g);B(w+.6,h+.2,.3,wall,0,h/2,d/2+.1,g);B(.3,h+.2,d+.2,wall,w/2+.1,h/2,0,g);B(.3,h+.2,d+.2,wall,-w/2-.1,h/2,0,g);return g}
function roomLights(g,pts,c,i,d){pts.forEach(([x,y,z])=>{const l=new TH.PointLight(c||'#fff4dc',i||.9,d||40);l.position.set(x,y,z);g.add(l)})}
function exitSign(g,R,rm,x,z,ry,txt){B(2.4,2.8,.14,'#6b4a2b',x,1.4,z+(z>0?.1:-.1),g);const s=lbl('🚪 '+(txt||'でぐち'),180,44,24,'#000a','#fff');add(s,x,3.2,z+(z>0?-.1:.1),g);IA.push({x,z:z+(z>0?-1.6:1.6),r:2.6,text:'🚪 そとへ出る',fn:()=>endMode(false),show:inRoom(rm)})}
/* ===== グラウンド(学校の運動場: トラック) ===== */
const GR={cx:-51,rr:6.25,best:0,on:0,t0:0,cp:0};
function ovalPos(s,rr){const cx=GR.cx,Ls=12,La=PI*rr,L=2*Ls+2*La;s=((s%L)+L)%L;
 if(s<Ls/2)return[cx+rr,12-s];s-=Ls/2;
 if(s<La){const a=s/rr;return[cx+rr*Math.cos(a),6-rr*Math.sin(a)]}s-=La;
 if(s<Ls)return[cx-rr,6+s];s-=Ls;
 if(s<La){const b=PI-s/rr;return[cx+rr*Math.cos(b),18+rr*Math.sin(b)]}s-=La;
 return[cx+rr,18-s]}
function groundArea(){
 const cx=GR.cx,R=8,r=4.6,track='#c8553d',grass='#62bd5c';
 flat(2*R,12,track,cx,12,.095);disc(R,track,cx,6,.04);disc(R,track,cx,18,.04);
 flat(2*r,12,grass,cx,12,.125);disc(r,grass,cx,6,.07);disc(r,grass,cx,18,.07);
 for(let k=-1;k<=1;k+=2){flat(.25,12,'#fff',cx+k*(r+.05),12,.13);flat(.25,12,'#fff',cx+k*(R-.05),12,.13)}
 flat(3.4,.5,'#fff',cx+6.3,12,.135);flat(3.4,.5,'#ffd23f',cx+6.3,11.4,.135);
 B(2.2,.25,6,'#f1d9a0',cx,.24,12);const sg=lbl('🏃 グラウンド',230,52,30,'#e8453cf2','#fff');add(sg,cx,5,2);sg.scale.multiplyScalar(1.2);
 const sb=G(cx,0,-3.2);B(7,2.4,.3,'#223',0,3.6,0,sb);C(.12,.12,2.4,'#999',-3,2.4,0,sb,6);C(.12,.12,2.4,'#999',3,2.4,0,sb,6);const bt=lbl('🏁 1しゅう はしろう!',300,56,28,'#10243a','#ffe08a');add(bt,0,3.6,.2,sb);
 [-1,1].forEach(s=>{const x=cx+s*2.2;beam([x,0,6.5],[x,2.6,6.5],.12,'#fff');beam([x,0,17.5],[x,2.6,17.5],.12,'#fff')});beam([cx-2.2,2.6,6.5],[cx+2.2,2.6,6.5],.12,'#fff');beam([cx-2.2,2.6,17.5],[cx+2.2,2.6,17.5],.12,'#fff');
 for(let k=0;k<5;k++){B(8,.5,.7,'#9aa6b4',cx,.25+k*.5,-5.5+k*-.01,W);}
 try{GR.best=+localStorage.getItem('twx_run')||0}catch(e){}
 const CPS=[[cx,-.25],[cx-6.25,12],[cx,24.25],[cx+6.25,12]];
 IA.push({x:cx+6.25,z:12,r:2.8,get text(){return GR.on?'🏃 はしって! つぎは '+(GR.cp+1)+'/4 ばんめ':'🏃 かけっこ スタート!(1しゅう'+(GR.best?' ベスト '+GR.best.toFixed(1)+'びょう':'')+')'},fn:()=>{if(GR.on){tick('🏃 はしって はしって!');return}if(M)return;if(!tired(3))return;GR.on=1;GR.cp=0;GR.t0=Date.now();tick('🏁 よーい… ドン! トラックを 1しゅう はしろう');tone(660,.15,.08)},show:()=>!M});
 ANI.push((t,dt)=>{if(!GR.on)return;if(M||TW.in){GR.on=0;return}const p=CPS[GR.cp];if(Math.hypot(TW.x-p[0],TW.z-p[1])<3.4){GR.cp++;tone(600+GR.cp*100,.08,.06);if(GR.cp>=4){GR.on=0;const sec=(Date.now()-GR.t0)/1000;let msg='🏁 ゴール! '+sec.toFixed(1)+'びょう';if(!GR.best||sec<GR.best){GR.best=sec;try{localStorage.setItem('twx_run',String(sec))}catch(e){}msg+=' (ベストこうしん!)'}tick(msg);tone(880,.2,.08);setTimeout(()=>tone(1100,.3,.08),180)}else tick('✅ '+GR.cp+'/4 つうか')}});
 const RN=[5.2,6.25,7.3].map((rr,i)=>{const a=fakeAv('はしる子',i+20);a.position.set(cx+rr,0,12);W.add(a);return{a,rr,s:i*9,sp:3.6+i*.8}});
 ANI.push((t,dt)=>{const far=Math.hypot(TW.x-cx,TW.z-12)>60;RN.forEach(n=>{n.a.visible=!far;if(far)return;n.s+=n.sp*dt;const p=ovalPos(n.s,n.rr),q=ovalPos(n.s+.3,n.rr);n.a.position.set(p[0],Math.abs(Math.sin(t/90+n.rr))*.12,p[1]);n.a.rotation.y=Math.atan2(q[0]-p[0],q[1]-p[1])})});
 NPC.filter(n=>n.kind=='school').forEach(n=>{n.tx=-60;n.tz=26})}
/* ===== 学校の大きな食堂 ===== */
const CAFE={x:-62,z:40};
function cafeteriaOut(){const g=G(CAFE.x,0,CAFE.z);B(26,6,14,'#fff1d6',0,3,0,g);B(27,.7,15,'#e8802c',0,6.3,0,g);B(28,.3,16,'#c25a10',0,6.8,0,g);
 for(let k=0;k<6;k++){B(3,2.2,.15,'#9fd8ff',-10+k*4,3.3,-7.1,g,{emissive:'#9fd8ff',emissiveIntensity:.25});B(3,2.2,.15,'#9fd8ff',-10+k*4,3.3,7.1,g,{emissive:'#9fd8ff',emissiveIntensity:.25})}
 B(4.4,3.8,.3,'#6b4a2b',0,1.9,-7.1,g);B(5,.5,.6,'#e8802c',0,4.2,-7.2,g);C(.7,.7,4,'#bbb',8,8.2,2,g,8);
 const sg=lbl('🍱 がっこう しょくどう',380,64,34,'#e8802cf2','#fff');add(sg,0,8.4,-7.4,g);sg.scale.multiplyScalar(1.15);
 solidBox(CAFE.x,CAFE.z,13.3,7.3);bench(CAFE.x-8,CAFE.z-9,0);bench(CAFE.x+8,CAFE.z-9,0);tree(CAFE.x-16,CAFE.z-6,1);tree(CAFE.x+16,CAFE.z-6,1);flowerbed(CAFE.x,CAFE.z-10.5,6,1.4);
 act(CAFE.x,CAFE.z-9,3.6,'🍱 しょくどうに入る',()=>enterRoom('cafe',[CAFE.x,CAFE.z-9.2]))}
function buildCafe(){const Y=950,g=roomShell(Y,24,16,5,'#e8d6b0','#fff6e0'),R={g,y:Y,b:[-11.2,11.2,-7.2,7.2],spawn:[0,5.8],walls:[],h:4.8},rm='cafe';
 for(let k=0;k<5;k++){B(2.4,1.6,.15,'#9fd8ff',-9+k*4.5,2.6,-7.9,g,{emissive:'#cfeaff',emissiveIntensity:.5})}
 B(16,1.1,1.4,'#cfd6dd',0,.55,-5.2,g);B(16.4,.12,1.7,'#e8ecf1',0,1.15,-5.2,g);R.walls.push([-8.2,8.2,-5.9,-4.5]);B(16,.2,.15,'#e8802c',0,2.2,-4.45,g);
 [['c_curry','🍛'],['c_udon','🍜'],['c_tonkatsu','🍱'],['c_salad','🥗'],['c_milk','🥛'],['c_onigiri','🍙'],['c_pudding','🍮']].forEach(([id,e],i)=>{const s=esp(e);s.position.set(-6.6+i*2.2,1.7,-5);s.scale.set(.9,.9,1);g.add(s)});
 const ladies=[seated(g,'きゅうしょくの おばさん',1,-3,0,-6.6,0),seated(g,'きゅうしょくの おじさん',6,3,0,-6.6,0)];
 const mn=lbl('🍱 きょうの きゅうしょく: カレー・うどん・とんかつ・サラダ',560,56,26,'#8a4a10','#fff');add(mn,0,3.7,-7.7,g);
 [[-6.5],[6.5]].forEach(([x])=>[-1.2,1.8,4.6].forEach((z,j)=>{B(5.6,.15,1.3,'#d9a35b',x,.9,z,g);B(.2,.9,1.1,'#8a5a30',x-2.4,.45,z,g);B(.2,.9,1.1,'#8a5a30',x+2.4,.45,z,g);B(5.6,.12,.5,'#b07a42',x,.5,z-1,g);B(5.6,.12,.5,'#b07a42',x,.5,z+1,g);R.walls.push([x-2.9,x+2.9,z-1.3,z+1.3]);
  const fs=['🍛','🍜','🍱','🍙'];for(let k=0;k<3;k++){const s=esp(pick(fs));s.position.set(x-1.8+k*1.8,1.25,z);s.scale.set(.5,.5,1);g.add(s)}
  if((j+(x>0))%3!=1||true){for(let k=0;k<2;k++){if(Math.random()<.75)seated(g,'せいと',j*3+k+(x>0?9:0),x-1.5+k*3,.15,z+(k?-1:1)*1,k?0:PI)}}}));
 exitSign(g,R,rm,0,7.9,0,'でぐち');
 roomLights(g,[[-6,4,0],[6,4,0]],'#fff4dc',.95,40);
 IA.push({x:0,z:-3.4,r:3.6,text:'🍱 しょくどうで たべものを買う',fn:()=>openShop('cafe'),show:inRoom(rm)});
 let bt=3;ANI.push((t,dt)=>{if(inRoom(rm)()){bt-=dt;if(bt<0){bt=rnd(6,12);bubble(pick(ladies),pick(['おかわり ありますよ!','しっかり たべてね','きょうは カレーだよ','いただきます!']))}}});
 roomCrowd(g,R,rm,3,[-9,9],[-3.5,6.2],60,['おいしい!','おなかすいた','いただきます','なに たべよう?']);
 return R}
/* ===== けろっぴの塔(町のはずれの大きな緑の城) ===== */
const CAS={x:-66,z:-28};
function castleOut(){const cx=CAS.x,cz=CAS.z,g=G(cx,0,cz);
 flat(38,30,'#58b4ee',cx,cz,.04);flat(34,26,'#6bbf5a',cx,cz,.05);
 B(30,12,20,'#bfe8b8',0,6,0,g);B(30.6,1,20.6,'#2f8f4a',0,12.4,0,g);
 for(let x=-14;x<=14;x+=2.4){[-10.1,10.1].forEach(z=>B(1.4,1.2,.8,'#a8d8a0',x,13.5,z,g))}for(let z=-9;z<=9;z+=2.4){[-15.1,15.1].forEach(x=>B(.8,1.2,1.4,'#a8d8a0',x,13.5,z,g))}
 [[-15,-10],[15,-10],[-15,10],[15,10]].forEach(([x,z])=>{C(4,4.3,18,'#a8d8a0',x,9,z,g,16);C(4.6,4.6,.8,'#2f8f4a',x,18.2,z,g,16);K(5,6.5,'#2fa05a',x,21.6,z,g,16);S(.6,'#ffd23f',x,25.2,z,g);
  for(let k=0;k<3;k++){const w=C(.7,.7,.2,'#fff7b0',x,7+k*4,z+(z>0?4.2:-4.2),g,12,{emissive:'#ffe070',emissiveIntensity:.5});w.rotation.x=PI/2}});
 C(5.2,5.8,36,'#c8ecc0',0,18,0,g,20);C(6.2,6.2,1,'#2f8f4a',0,36.5,0,g,20);K(7.2,10,'#2fa05a',0,42,0,g,20);S(.9,'#ffd23f',0,47.4,0,g);
 {const pole=C(.1,.1,6,'#ccc',0,50.5,0,g,6);const fl=B(3,1.6,.1,'#58c878',1.6,52.5,0,g);ANI.push(t=>{fl.rotation.y=Math.sin(t/300)*.3})}
 for(let k=0;k<5;k++){const w=C(.8,.8,.2,'#fff7b0',0,8+k*6,5.3,g,12,{emissive:'#ffe070',emissiveIntensity:.5});w.rotation.x=PI/2}
 B(6.4,7.4,1.2,'#5a8a52',0,3.7,10.4,g);B(5,6.2,.4,'#6b4a2b',0,3.1,10.9,g);C(3.2,3.2,.4,'#6b4a2b',0,6.2,10.9,g,16).rotation.x=PI/2;
 [-9,9].forEach(x=>{for(let k=0;k<3;k++){B(2,2.4,.15,'#fff7b0',x+(k-1)*3.4*.5,6.5,10.2,g,{emissive:'#ffe070',emissiveIntensity:.35})}});
 B(5,.35,4,'#a0703c',0,.2,13.8+0,g);for(let k=0;k<2;k++)B(.3,1.2,4,'#7a4a2a',-2.6+k*5.2,.6,13.8,g);
 const sg=lbl('🏰 けろっぴの塔',380,70,40,'#2f8f4af2','#fff');add(sg,0,16,10.9,g);sg.scale.multiplyScalar(1.5);zoneSign('🏰 けろっぴの塔',cx,cz+16,20);
 for(let k=0;k<4;k++){const f=B(.12,.9,1.4,k%2?'#ffd23f':'#58c878',-12+k*8,16,10.5,g)}
 solidBox(cx,cz,15.3,10.3);[[-15,-10],[15,-10],[-15,10],[15,10]].forEach(([x,z])=>solidCirc(cx+x,cz+z,4.5));
 [-22,22].forEach(dx=>{tree(cx+dx*.8,cz-6,1.2);tree(cx+dx*.8,cz+4,1.1)});lamp(cx-6,cz+16);lamp(cx+6,cz+16);flowerbed(cx-10,cz+15.5,6,1.4);flowerbed(cx+10,cz+15.5,6,1.4);
 act(cx,cz+14.5,4.4,'🏰 けろっぴの塔に入る',()=>enterRoom('castle',[cx,cz+15.2]))}
function stairsUp(g,R,rm,x,z,to,toSp,txt,col){B(3,.3,3.4,'#8a7a62',x,.15,z,g);for(let k=0;k<5;k++)B(3,.25,.6,k%2?'#a89a82':'#9a8c74',x,.35+k*.35,z-1.2+k*.6,g);R.walls.push([x-1.6,x+1.6,z-1.8,z+1.8]);
 const l=lbl(txt,200,44,24,col||'#2f8f4a','#fff');add(l,x,3.2,z-1.9,g);IA.push({x,z:z+2.7,r:2.5,text:txt,fn:()=>goRoom(to,toSp),show:inRoom(rm)})}
function buildCastle(){const Y=1050,rm='castle',g=roomShell(Y,26,18,8,'#d9d2c0','#cfe8c8'),R={g,y:Y,b:[-12,12,-8,8],spawn:[0,6.4],walls:[],h:7.6};
 B(3.4,1,.01,'#c8324a',0,.03,0,g);B(3.4,.02,14,'#c8324a',0,.05,.5,g);
 B(7,.7,3.4,'#8a7a62',0,.35,-6,g);R.walls.push([-3.6,3.6,-7.8,-4.3]);B(1.6,2.2,.8,'#ffd23f',0,1.8,-6.8,g);B(1.8,.3,1,'#ffd23f',0,.95,-6.4,g);B(1.1,.9,.7,'#c8324a',0,1.1,-6.2,g);
 const king=seated(g,'おうさま',3,0,.7,-5.2,0);
 [[-8,-4],[-8,1],[-8,5],[8,-4],[8,1],[8,5]].forEach(([x,z])=>{C(.7,.8,7.6,'#f0ecdc',x,3.8,z,g,12);R.walls.push([x-.9,x+.9,z-.9,z+.9]);C(.9,.9,.3,'#d9c070',x,7.5,z,g,12)});
 [-6,6].forEach(x=>{B(2.6,4.8,.1,'#2fa05a',x,4.6,-8.9,g);const e=esp('🏰');e.position.set(x,4.6,-8.8);e.scale.set(1.6,1.6,1);g.add(e)});
 [-4,4].forEach(x=>{S(.9,'#ffe9a0',x,6.4,0,g,{emissive:'#ffd060',emissiveIntensity:.9});beam([x,7.6,0],[x,6.9,0],.05,'#999',g)});
 [-1,1].forEach(s=>{for(let k=0;k<2;k++){const kn=fakeAv('へいたい',70+k+(s>0?3:0));kn.position.set(s*3.2,0,-2+k*5);kn.rotation.y=PI;g.add(kn);R.walls.push([s*3.2-.4,s*3.2+.4,-2+k*5-.4,-2+k*5+.4])}});
 const cs=esp('🧰');cs.position.set(-10.5,.7,-6.5);cs.scale.set(1.3,1.3,1);g.add(cs);
 stairsUp(g,R,rm,9.6,-5.2,'castle2',[9.6,-1.2],'🔼 2かいへ');
 exitSign(g,R,rm,0,8.9,0,'でぐち');roomLights(g,[[-5,6,0],[5,6,0]],'#fff0c8',1,45);
 let bt=3;ANI.push((t,dt)=>{if(inRoom(rm)()){bt-=dt;if(bt<0){bt=rnd(8,14);bubble(king,pick(['ようこそ けろっぴの塔へ!','上のかいも 見ていってね','てっぺんの へやから 町が見えるよ','ゆっくり していってね']))}}});
 return R}
function buildCastle2(){const Y=1150,rm='castle2',g=roomShell(Y,22,16,6.5,'#c9a878','#efe0c0'),R={g,y:Y,b:[-10,10,-7,7],spawn:[9.6,-1.2],walls:[],h:6.2};
 const cs=['#e8453c','#2d8fe0','#ffd23f','#58c878','#a070e0','#ff8c42'];
 [-6.5,-2.2,2.2,6.5].forEach((x,i)=>{B(3.4,5.4,.9,'#7a4a2a',x,2.7,-7.2,g);for(let r=0;r<6;r++)for(let k=0;k<9;k++)B(.3,.7,.55,cs[(r+k+i)%6],x-1.4+k*.35,.6+r*.85,-6.7,g)});R.walls.push([-8.2,8.2,-7.7,-6.1]);
 [[-6,0],[6,2]].forEach(([x,z])=>{B(3,.2,1.6,'#a0703c',x,1,z,g);B(.2,1,1.4,'#7a4a2a',x-1.3,.5,z,g);B(.2,1,1.4,'#7a4a2a',x+1.3,.5,z,g);R.walls.push([x-1.6,x+1.6,z-.9,z+.9]);const s=esp('📖');s.position.set(x,1.5,z);s.scale.set(.7,.7,1);g.add(s)});
 [[-9,-5],[-9,5],[9,5]].forEach(([x,z],i)=>{B(1.8,1.1,1,'#7a4a2a',x,.55,z,g);B(1.8,.3,1,'#ffd23f',x,1.2,z,g);const e=esp(['💎','👑','🗝️'][i]);e.position.set(x,1.9,z);e.scale.set(1,1,1);g.add(e);R.walls.push([x-1,x+1,z-.6,z+.6])});
 B(.3,3,3,'#9fd8ff',-10.8,3.4,0,g,{emissive:'#cfeaff',emissiveIntensity:.5});
 const queen=seated(g,'としょかんの せんせい',4,0,0,-4.8,0);
 IA.push({x:0,z:-2.6,r:3,text:'📚 ほんだなを ひらく(もっている本)',fn:()=>openBooks(),show:inRoom(rm)});
 stairsUp(g,R,rm,7.6,-3.4,'castle3',[0,2.4],'🔼 てっぺんへ','#a070e0');
 IA.push({x:9.6,z:1.2,r:2.2,text:'🔽 1かいへ おりる',fn:()=>goRoom('castle',[9.6,-1.2]),show:inRoom(rm)});
 roomLights(g,[[-4,5,0],[4,5,0]],'#fff0c8',1,40);
 let bt=3;ANI.push((t,dt)=>{if(inRoom(rm)()){bt-=dt;if(bt<0){bt=rnd(8,14);bubble(queen,pick(['しずかに よんでね','本屋で かった本も よめるよ','むかしの おはなしが いっぱい']))}}});
 return R}
function buildCastle3(){const Y=1250,rm='castle3',g=roomShell(Y,12,12,5,'#e8dcc0','#c8f0c8'),R={g,y:Y,b:[-5.2,5.2,-5.2,5.2],spawn:[0,2.4],walls:[],h:4.8};
 C(.7,.7,3.4,'#999',0,1.9,-2,g,10);const tl=C(.35,.5,2.2,'#c8a050',0,3.6,-2.8,g,10);tl.rotation.x=-1.0;
 [-4.8,4.8].forEach(x=>B(.2,2.6,4,'#9fd8ff',x,2.6,0,g,{emissive:'#cfeaff',emissiveIntensity:.6}));
 const cr=esp('👑');cr.position.set(0,4.1,-5.4);cr.scale.set(2,2,1);g.add(cr);
 IA.push({x:0,z:-1,r:3,text:'🔭 ぼうえんきょう(町の ばしょを えらんで とぶ)',fn:()=>openWarp(),show:inRoom(rm)},{x:0,z:4.4,r:2.2,text:'🔽 2かいへ おりる',fn:()=>goRoom('castle2',[7.6,-.2]),show:inRoom(rm)});
 roomLights(g,[[0,4,0]],'#fff0c8',1.1,30);return R}
/* ===== 水族館(通路式 30しゅるい) ===== */
const AQ={x:78,z:74};
const FISH=[
 ['メンダコ','🐙','ふわふわ およぐ しんかいの にんきもの。耳みたいな ヒレが ちゃームポイント。'],['クマノミ','🐠','イソギンチャクの なかで くらすよ。'],['ナンヨウハギ','🐟','あおい からだに くろい もよう。'],['チョウチョウウオ','🐠','ひらひら ちょうちょうの ように およぐ。'],
 ['マンボウ','🐡','せかい さいだいきゅうの 硬骨魚。ひなたぼっこが すき。'],['フグ','🐡','おこると ぷくーっと ふくらむよ。'],['ハリセンボン','🐡','とげが たくさん! ふくらむと まんまる。'],['ジンベエザメ','🦈','せかいいち 大きな 魚。やさしい プランクトンたべ。'],
 ['ホオジロザメ','🦈','つよくて はやい 海の ハンター。'],['マンタ','🐟','ひろい ひれで 海の中を とぶように およぐ。'],['アオウミガメ','🐢','なんじゅうねんも いきる。砂浜で たまごを うむよ。'],['バンドウイルカ','🐬','あたまが よくて ジャンプが とくい。'],
 ['シャチ','🐋','ハクジラの なかまで 海の さいきょうの ハンター。'],['ザトウクジラ','🐳','おおきな こえで うたう。ジャンプも する!'],['アシカ','🦭','ボールあそびが じょうず。みみが あるよ。'],['ペンギン','🐧','とべない かわりに 水の中を ぐんぐん およぐ。'],
 ['マダコ','🐙','8ほんの あしと 3つの しんぞう。かくれんぼの めいじん。'],['ヤリイカ','🦑','やりの ような かたち。すいすい およぐ。'],['イセエビ','🦞','かたい からを もつ 海の おうさま。'],['タカアシガニ','🦀','あしを ひろげると 3メートルいじょう!'],
 ['ミズクラゲ','🪼','ほとんど 水で できている。ゆらゆら ただよう。'],['ウツボ','🐍','いわの あなに かくれて えものを まつ。'],['タツノオトシゴ','🐴','おとうさんが 赤ちゃんを うむ ふしぎな 魚。'],['ヒトデ','⭐','うでが きれても また はえてくる。'],
 ['ウニ','🦔','とげとげ だけど おいしい。'],['アザラシ','🦭','ころころ ふとって かわいい。'],['カワウソ','🦦','手をつないで ねる ことが あるよ。'],['カツオ','🐟','およぎ つづけないと いきられない 魚。'],
 ['サンマ','🐟','あきの おいしい 魚。ほそながい からだ。'],['チンアナゴ','🐍','すなの 中から ひょっこり。みんなで ゆらゆら。']];
let ZK=new Set();try{ZK=new Set(JSON.parse(localStorage.getItem('twx_zukan')||'[]'))}catch(e){}
function zkSave(){try{localStorage.setItem('twx_zukan',JSON.stringify([...ZK]))}catch(e){}}
function fishPanel(i){const f=FISH[i];ZK.add(i);zkSave();panel(f[1]+' '+f[0],pn=>{pn.append(el('div','font-size:72px;text-align:center','<span>'+f[1]+'</span>'));pn.append(el('div','background:#fff;color:#223;border-radius:12px;padding:12px;margin:8px 0;font-size:18px;line-height:1.7;font-weight:700',esc(f[2])));pn.append(el('div','text-align:center;color:#9fd8ff','📖 ずかん '+ZK.size+'/30'));const b=btn('📖 ずかんを ひらく',()=>zukan(),'s');b.style.marginTop='8px';pn.append(b)})}
function zukan(){panel('📖 すいぞくかん ずかん  '+ZK.size+'/30',pn=>{pn.append(el('div','font-size:13px;color:#cde;margin-bottom:6px',ZK.size>=30?'🎉 コンプリート! ぜんぶ 見つけたよ':'水族館の 通路で 生き物の まえに 立つと ずかんに のるよ'));
 FISH.forEach((f,i)=>pn.append(row(ZK.has(i)?f[1]:'❓',ZK.has(i)?f[0]:'???',ZK.has(i)?f[2]:'まだ 見つけていないよ',ZK.has(i)?[btn('見る',()=>fishPanel(i),'s','min-width:44px')]:[])))})}
function aquariumOut(){const g=G(AQ.x,0,AQ.z);B(20,9,20,'#d6eefa',0,4.5,0,g);B(20.8,.8,20.8,'#1b7fc4',0,9.4,0,g);
 for(let k=0;k<5;k++){C(2.2,2.2,21,'#2d9fe0',-8+k*4,10,0,g,16).rotation.x=PI/2}
 for(let k=0;k<5;k++)B(3,3.4,.15,'#7ad8ff',-8+k*4,4.5,-10.1,g,{emissive:'#7ad8ff',emissiveIntensity:.35});
 B(.3,3.6,5,'#7ad8ff',-10.1,2,0,g,{emissive:'#7ad8ff',emissiveIntensity:.3});
 const sg=lbl('🐠 メンダ すいぞくかん',360,64,36,'#1b7fc4f2','#fff');add(sg,-10.4,7.4,0,g);sg.rotation.y=-PI/2;sg.scale.multiplyScalar(1.4);zoneSign('🐠 すいぞくかん',AQ.x-4,AQ.z,15);
 [[-11,-6],[-11,6]].forEach(([dx,dz])=>{C(1.4,1.6,1,'#8a93a0',dx,.5,dz,g,16);const e=esp('🐋');e.position.set(dx,2.2,dz);e.scale.set(2.4,2.4,1);g.add(e)});
 solidBox(AQ.x,AQ.z,10.3,10.3);lamp(AQ.x-13,AQ.z-5);lamp(AQ.x-13,AQ.z+5);
 act(AQ.x-12.6,AQ.z,3.6,'🐠 すいぞくかんに入る(30しゅるい)',()=>enterRoom('aquarium',[AQ.x-13.6,AQ.z]))}
function buildAquarium(){const Y=1350,rm='aquarium',L=60,g=G(0,Y,0),R={g,y:Y,b:[-29,29,-3.2,3.2],spawn:[-26.5,0],walls:[],h:4.3};
 B(L,.3,8,'#1d3f6a',0,-.15,0,g);B(L,.3,8,'#0e2a4e',0,4.5,0,g);B(L+.6,4.8,.3,'#0e2a4e',0,2.2,-4.1,g);B(L+.6,4.8,.3,'#0e2a4e',0,2.2,4.1,g);B(.3,4.8,8.2,'#10315a',L/2+.1,2.2,0,g);B(.3,4.8,8.2,'#10315a',-L/2-.1,2.2,0,g);
 [-1,1].forEach(s=>{B(L-1,3.8,.12,'#aee4ff',0,2.2,s*3.7,g,{transparent:true,opacity:.18,emissive:'#7ad8ff',emissiveIntensity:.15});B(L-1,4.6,6.5,'#1a86d0',0,2.3,s*7.4,g,{transparent:true,opacity:.55,emissive:'#0a5aa0',emissiveIntensity:.35});B(L,.4,.5,'#333',0,.2,s*3.7,g);B(L,.3,.5,'#333',0,4.1,s*3.7,g)});
 for(let k=0;k<12;k++)B(.6,.05,3,'#cfeaff',-27+k*5,4.2,0,g,{emissive:'#cfeaff',emissiveIntensity:1});
 B(5,.2,.15,'#fff',-26.5,.02,0,g);
 const fish=[];
 FISH.forEach((f,i)=>{const side=i%2?1:-1,k=i>>1,x=-26+k*3.7,big=/クジラ|シャチ|ジンベエ|マンタ|ホオジロ|ウミガメ|イルカ/.test(f[0]);
  const pl=lbl(f[1]+' '+f[0],200,44,24,'#0a3a6acc','#fff');add(pl,x,.95,side*3.55,g);pl.scale.multiplyScalar(.8);
  for(let c=0;c<(big?1:3);c++){const sp=esp(f[1]);const sc=big?2.6:(.9+Math.random()*.4);sp.scale.set(sc,sc,1);const o={sp,x0:x,y0:1.2+Math.random()*2.2,z0:side*(4.6+Math.random()*4.6),ph:Math.random()*6.28,am:big?.8:1.4+Math.random()*.4,sp2:.5+Math.random()*.6};sp.position.set(x,o.y0,o.z0);g.add(sp);fish.push(o)}
  IA.push({x,z:side*1.9,r:1.9,text:f[1]+' '+f[0]+' を 見る',fn:()=>fishPanel(i),show:inRoom(rm)})});
 for(let k=0;k<26;k++){const b=esp('🫧');b.scale.set(.35,.35,1);const o={sp:b,x0:rnd(-28,28),y0:rnd(0,4),z0:(Math.random()<.5?-1:1)*rnd(4.4,9),ph:rnd(0,6),bub:1};b.position.set(o.x0,o.y0,o.z0);g.add(b);fish.push(o)}
 ANI.push((t,dt)=>{if(!inRoom(rm)())return;fish.forEach(o=>{if(o.bub){o.y0+=dt*.5;if(o.y0>4.1)o.y0=.1;o.sp.position.set(o.x0+Math.sin(t/700+o.ph)*.2,o.y0,o.z0);return}
   o.sp.position.set(o.x0+Math.sin(t/1000*o.sp2+o.ph)*o.am,o.y0+Math.sin(t/800+o.ph)*.25,o.z0)});
  FISH.forEach((f,i)=>{if(ZK.has(i))return;const side=i%2?1:-1,x=-26+(i>>1)*3.7;if(Math.abs(TW.x-x)<1.9&&Math.abs(TW.z-side*1.9)<2.2){ZK.add(i);zkSave();tick('📖 ずかんに とうろく: '+f[1]+' '+f[0]+'('+ZK.size+'/30)');tone(740,.12,.06);if(ZK.size>=30)setTimeout(()=>tick('🎉 ずかん コンプリート! おめでとう'),1500)}})});
 const gw=esp('🐋');gw.scale.set(5,5,1);gw.position.set(28.4,2.4,0);g.add(gw);const bt=lbl('🌊 おおきな すいそう',260,48,26,'#0a3a6a','#fff');add(bt,28.6,3.8,0,g);bt.rotation.y=-PI/2;
 IA.push({x:-20,z:0,r:3,text:'📖 ずかん('+ZK.size+'/30)を ひらく',fn:()=>zukan(),show:inRoom(rm)},{x:-27.8,z:0,r:2.2,text:'🚪 そとへ出る',fn:()=>endMode(false),show:inRoom(rm)});
 const exb=lbl('🚪 でぐち',160,40,22,'#000a','#fff');add(exb,-28.7,2.8,0,g);exb.rotation.y=PI/2;
 roomLights(g,[[-15,3.8,0],[15,3.8,0]],'#bfe9ff',1,45);
 roomCrowd(g,R,rm,5,[-24,24],[-2.6,2.6],80,['きれい!','あれ なんだろう','おおきい!','かわいい']);
 return R}
/* ===== モール 2かい・3かい ===== */
function mallBase(Y,rm,fl){const g=G(0,Y,0),R={g,y:Y,b:[-17.2,17.2,-11.2,11.2],spawn:[11,1.8],walls:[],h:5.2};
 B(36,.3,24,fl==3?'#f4ead0':'#efe7da',0,-.15,0,g);for(let i=-8;i<8;i++)for(let j=-5;j<5;j++)if((i+j)%2==0)B(2.2,.02,2.2,'#e0d4c0',i*2.2+1.1,.01,j*2.2+1.1,g);
 B(36,.3,24,'#fff',0,5.2,0,g);B(10,.05,20,'#bfe9ff',0,5.02,0,g,{emissive:'#e8f6ff',emissiveIntensity:1});
 B(36.6,5.4,.3,'#f8f3ea',0,2.6,-12.1,g);B(36.6,5.4,.3,'#f8f3ea',0,2.6,12.1,g);B(.3,5.4,24.2,'#f8f3ea',18.1,2.6,0,g);B(.3,5.4,24.2,'#f8f3ea',-18.1,2.6,0,g);
 roomLights(g,[[-8,4,0],[8,4,0]],'#fff4e0',.9,60);return{g,R}}
function buildMall2(){const rm='mall2',{g,R}=mallBase(750,rm,2);
 shopFront(g,R,-12,-11.3,'fuku','ファッション','👕','#9c4dcc',3,rm);shopFront(g,R,-5,-11.3,'fur','かぐ','🛋️','#a0703c',2,rm);shopFront(g,R,2,-11.3,'book','ほんや','📚','#7a4ad0',4,rm);
 shopFront(g,R,-12,11.3,'bike','バイク','🏍️','#2d6fe0',1,rm);shopFront(g,R,-5,11.3,'car','くるま','🚗','#4a5568',5,rm);
 const fm=lbl('👗 ファッション・かぐ・ほんや・のりもの 2F',480,56,26,'#9c4dccf2','#fff');add(fm,-4,4.6,-11.8,g);
 [[-2,0],[4,2]].forEach(([x,z])=>{C(1.2,1.4,.5,'#8a93a0',x,.25,z,g,16);S(.8,'#3aa55a',x,1.3,z,g);R.walls.push([x-1.4,x+1.4,z-1.4,z+1.4])});
 [[-8,2.5,0],[0,5,PI],[-8,-2.5,PI]].forEach(([x,z,r])=>bench(x,z,r,g));
 [[-12,-3,30],[-8.6,-3,31]].forEach(([x,z,sd])=>{const a=fakeAv('マネキン',sd);a.position.set(x,0,z);g.add(a);R.walls.push([x-.5,x+.5,z-.5,z+.5])});
 mallStairs(g,R,rm,2);roomCrowd(g,R,rm,5,[-14,6],[-8,8],90,['かわいい服!','本を見たい','どれにしよう','くるま かっこいい']);return R}
function buildMall3(){const rm='mall3',{g,R}=mallBase(850,rm,3);
 shopFront(g,R,-10,-11.3,'fcA','めん・カレー','🍜','#c8452c',1,rm);shopFront(g,R,-2,-11.3,'fcB','バーガー・ポテト','🍔','#e8a020',3,rm);shopFront(g,R,6,-11.3,'fcC','スイーツ・アイス','🍨','#e868a8',5,rm);
 const fc=lbl('🍴 フードコート',360,64,36,'#e8802cf2','#fff');add(fc,-3,4.7,-5,g);fc.scale.multiplyScalar(1.3);
 const fs=['🍜','🍛','🍔','🍟','🍨','🥞','🍕','🍧'];
 [-13,-5,3].forEach((x,a)=>[-3.2,1.6,6.4].forEach((z,b)=>{B(3.4,.15,1.7,'#e8d6b0',x,.95,z,g);C(.25,.25,.9,'#888',x,.5,z,g,8);R.walls.push([x-1.8,x+1.8,z-1,z+1]);
  for(let k=0;k<2;k++){B(3.4,.5,.5,'#b07a42',x,.3,z+(k?-1.3:1.3),g);if(Math.random()<.8)seated(g,'おきゃくさん',a*3+b+k*5+100,x+(Math.random()<.5?-.8:.8),.2,z+(k?-1.3:1.3),k?0:PI)}
  const s=esp(pick(fs));s.position.set(x-.6,1.35,z);s.scale.set(.5,.5,1);g.add(s)}));
 mallStairs(g,R,rm,3);const win=lbl('🌇 ひろい まどから ひるも よるも きれい',460,48,24,'#000a','#fff');add(win,-18,3.2,0,g);win.rotation.y=PI/2;
 roomCrowd(g,R,rm,4,[-16,8],[-9,9],110,['いい におい','なに たべよう','いただきます','おなかすいた']);return R}
RBUILD.cafe=buildCafe;RBUILD.castle=buildCastle;RBUILD.castle2=buildCastle2;RBUILD.castle3=buildCastle3;RBUILD.aquarium=buildAquarium;RBUILD.mall2=buildMall2;RBUILD.mall3=buildMall3;
Object.assign(RMSG,{cafe:'🍱 しょくどうへ ようこそ!',castle:'🏰 けろっぴの塔へ ようこそ',castle2:'📚 2かい: としょかん',castle3:'👑 てっぺんの へや',aquarium:'🐠 すいぞくかんへ ようこそ(30しゅるい)',mall2:'🏬 2かい(ファッション・本・のりもの)',mall3:'🍴 3かい フードコート'});
PLACES.push(['🏃 グラウンド',-47,2],['🍱 しょくどう',-62,31],['🏰 けろっぴの塔',-66,-10],['📚 本屋',-17,52],['🐠 すいぞくかん',64,74]);
function extraBuild(){groundArea();cafeteriaOut();castleOut();aquariumOut();shop('book',-26,52,1,'book')}

/* ---------- メンジャン屋(メンダコじゃんけん): 町のすみにぽつんとある お店 ---------- */
const JAN={ai:0,x:34,z:-34,w:0,l:0,d:0,st:0,best:0,busy:0};
try{Object.assign(JAN,JSON.parse(localStorage.getItem('twx_jan')||'{}'))}catch(e){}
const jsave=()=>{try{localStorage.setItem('twx_jan',JSON.stringify({w:JAN.w,l:JAN.l,d:JAN.d,best:JAN.best}))}catch(e){}};
const HANDS=[['✊','グー'],['✌️','チョキ'],['✋','パー']];
function janOut(){const g=G(JAN.x,0,JAN.z);flat(14,14,'#d9cfa8',JAN.x,JAN.z,.045);B(8,5,7,'#ffe3ee',0,2.5,0,g);B(9,.6,8,'#e8588a',0,5.3,0,g);B(9.4,.3,8.4,'#a02a58',0,5.7,0,g);
 B(2.2,3.2,.2,'#6b4a2b',0,1.6,3.6,g);B(1.8,1.6,.12,'#9fd8ff',-2.8,2.6,3.55,g,{emissive:'#9fd8ff',emissiveIntensity:.3});B(1.8,1.6,.12,'#9fd8ff',2.8,2.6,3.55,g,{emissive:'#9fd8ff',emissiveIntensity:.3});
 const e=esp('🐙');e.position.set(0,7.6,0);e.scale.set(2.6,2.6,1);g.add(e);const hs=['✊','✌️','✋'].map((h,i)=>{const s=esp(h);s.position.set(-2.4+i*2.4,6.6,3.9);s.scale.set(1.1,1.1,1);g.add(s);return s});
 const sg=lbl('✊✌️✋ メンジャン屋',340,64,34,'#e8588af2','#fff');add(sg,0,4.3,4.0,g);sg.scale.multiplyScalar(1.2);
 const sg2=lbl('メンダコじゃんけん',240,44,26,'#10243a','#ffe08a');add(sg2,0,3.4,3.9,g);
 ANI.push(t=>{hs.forEach((s,i)=>{s.position.y=6.6+Math.sin(t/300+i*1.5)*.25})});
 solidBox(JAN.x,JAN.z,4.3,3.8);tree(JAN.x-8,JAN.z-4,1);tree(JAN.x+8,JAN.z+3,1.1);bench(JAN.x+5.5,JAN.z+5.5,PI);lamp(JAN.x-5,JAN.z+6);
 act(JAN.x,JAN.z+5.6,3.6,'🐙 メンジャン屋に入る(メンダコじゃんけん)',()=>enterRoom('jan',[JAN.x,JAN.z+6]))}
function buildJan(){const Y=1450,rm='jan',g=roomShell(Y,10,8,4,'#ffd9e8','#fff0f6'),R={g,y:Y,b:[-4.4,4.4,-3.4,3.4],spawn:[0,2.6],walls:[],h:3.8};
 B(4,.4,2.4,'#e8588a',0,.2,-1.6,g);B(3.4,.2,1.8,'#fff',0,.5,-1.6,g);R.walls.push([-2.2,2.2,-2.9,-.3]);
 const m=esp('🐙');m.position.set(0,1.9,-1.6);m.scale.set(2.6,2.6,1);g.add(m);
 [-3.4,3.4].forEach(x=>{const s=lbl('✊ ✌️ ✋',160,44,28,'#e8588a','#fff');add(s,x,2.8,-3.7,g)});
 const sg=lbl('メンジャン屋 ─ メンダコと じゃんけん!',480,56,26,'#a02a58','#fff');add(sg,0,3.3,-3.8,g);
 exitSign(g,R,rm,0,3.9,0,'でぐち');roomLights(g,[[0,3.2,0]],'#fff0f6',1,25);
 IA.push({x:0,z:0,r:2.8,text:'🐙 メンダコと じゃんけんする!',fn:()=>openJan(''),show:inRoom(rm)});
 let bt=3;ANI.push((t,dt)=>{if(inRoom(rm)()){m.position.y=1.9+Math.sin(t/500)*.12;bt-=dt;if(bt<0){bt=rnd(6,11);bubble(g.children[0],pick(['じゃんけん しよう!','ぷかぷか…','まけないよ〜']))}}});
 return R}
function openJan(msg,hand){panel('🐙 メンダコじゃんけん',pn=>{
  pn.append(el('div','font-size:64px;text-align:center','🐙'+(hand?'<span style="font-size:56px"> '+hand+'</span>':'')));
  pn.append(el('div','text-align:center;font-size:18px;font-weight:700;min-height:28px;margin:4px 0',msg||(JAN.ai?'あいこで… どれを だす?':'じゃんけん… どれを だす?')));
  const r=el('div','display:flex;gap:10px;justify-content:center;margin:8px 0');
  HANDS.forEach((h,i)=>r.append(btn(h[0]+' '+h[1],()=>playJan(i),'r','font-size:20px;min-width:90px')));pn.append(r);
  pn.append(el('div','text-align:center;font-size:13px;color:#cde',JAN.w+'勝 '+JAN.l+'敗 '+JAN.d+'あいこ ・ いまの連勝 '+JAN.st+' ・ さいこう連勝 '+JAN.best))},{k:'jan'})}
function playJan(me){if(JAN.busy)return;JAN.busy=1;const seq=JAN.ai?['あいこで…','メン!']:['じゃん…','けん…','ぽん!'];const n=seq.length;let i=0;tone(440,.1,.06);
 const step=()=>{if(i<n){openJan(seq[i]);tone(440+i*120,.08,.06);i++;setTimeout(step,420);return}
  const cp=Math.random()*3|0,d=(me-cp+3)%3;let msg;
  if(d==0){JAN.d++;JAN.ai=1;msg='あいこ! つぎは「あいこで メン!」';tone(520,.15,.06)}
  else if(d==2){JAN.ai=0;JAN.w++;JAN.st++;JAN.best=Math.max(JAN.best,JAN.st);msg='🎉 あなたの勝ち! ('+JAN.st+'連勝)';tone(880,.2,.08);setTimeout(()=>tone(1100,.25,.08),180)}
  else{JAN.ai=0;JAN.l++;JAN.st=0;msg='😢 メンダコの勝ち! ぷかぷか';tone(260,.3,.07)}
  JAN.busy=0;jsave();openJan(msg+'  あなた '+HANDS[me][0]+' / メンダコ',HANDS[cp][0])};
 step()}
RBUILD.jan=buildJan;RMSG.jan='🐙 メンジャン屋へ ようこそ!';PLACES.push(['✊ メンジャン屋',34,-27]);

/* ---------- 四季(ゲーム内1日ごとに 春→夏→秋→冬) / 季節と時間帯の音楽 / セールのメンダコ ---------- */
const SEA=[{n:'春',i:'🌸',g:'#86d672',t1:'#ffb3cc',t2:'#ffc9dc',pk:'🌸'},{n:'夏',i:'🌻',g:'#4fb04a',t1:'#2f8f4a',t2:'#3aa55a',pk:''},
 {n:'秋',i:'🍁',g:'#c4a84c',t1:'#d9531e',t2:'#e8a020',pk:'🍂'},{n:'冬',i:'⛄',g:'#e8f1f6',t1:'#c9dccf',t2:'#f2f8fa',pk:'❄️'}];
const seasonIdx=()=>Math.floor((Date.now()+DAYX.off)/1000/1440)%4;
const SS={cur:-1,pools:{},cb:null,xm:null,xmat:[],fl:null,flc:[],cbW:null,cbG:null,t:0,mn:[]};
function seasonApply(s,first){const S=SEA[s];SS.cur=s;
 const cs=(m,c)=>{if(m&&m.color&&m.color.set)m.color.set(c)};cs(TM[0],S.t1);cs(TM[1],S.t2);cs(TW.tm1,S.t1);
 if(TW.gr)cs(TW.gr.material,S.g);cs(MC['#82d46c'],S.g);
 if(TW.cl)TW.cl.forEach(c=>c.visible=s!=1);if(SS.cb)SS.cb.visible=s==1;if(SS.xm)SS.xm.visible=s==3;
 if(TW.sun&&TW.sun.scale&&TW.sun.scale.setScalar)TW.sun.scale.setScalar(s==1?1.5:1);
 for(const k in SS.pools)SS.pools[k].g.visible=SEA[s].pk==k;
 if(!first&&TW.on)tick(S.i+' '+S.n+'に なりました!'+(s==3?' ライトアップ・クリスマス':s==1?' つよい 日ざしと にゅうどう雲':s==0?' 桜が さいたよ':' 紅葉と おちば'))}
/* 落ちる花びら・葉・雪 */
function poolInit(k){if(SS.pools[k]||!k)return;const g=new TH.Group();g.visible=false;W.add(g);const L=[];for(let i=0;i<46;i++){const sp=esp(k);const sc=k=='❄️'?.38:.55;sp.scale.set(sc,sc,1);sp.position.set(rnd(-30,30),rnd(0,16),rnd(-30,30));g.add(sp);L.push({sp,v:k=='❄️'?rnd(.7,1.4):rnd(1,2),ph:rnd(0,6),sw:rnd(.6,1.6)})}SS.pools[k]={g,L}}
function poolFrame(t,dt){const k=SEA[SS.cur>=0?SS.cur:0].pk;const P=SS.pools[k];if(!P||!P.g.visible)return;const out=!!(TW.in||(M&&M.kind=='room'));P.g.visible=!out;if(out)return;
 P.L.forEach(o=>{const p=o.sp.position;p.y-=o.v*dt;p.x+=Math.sin(t/700*o.sw+o.ph)*dt*1.2;p.z+=Math.cos(t/900*o.sw+o.ph)*dt*.8;
  if(p.y<0){p.y=14+rnd(0,4);p.x=TW.x+rnd(-30,30);p.z=TW.z+rnd(-30,30)}if(Math.abs(p.x-TW.x)>32)p.x=TW.x+rnd(-30,30);if(Math.abs(p.z-TW.z)>32)p.z=TW.z+rnd(-30,30)})}
/* 夏の積乱雲 */
function cbBuild(){const g=new TH.Group();SS.cbW=new TH.MeshBasicMaterial({color:'#ffffff'});SS.cbG=new TH.MeshBasicMaterial({color:'#a9b3c6'});
 for(let i=0;i<7;i++){const a=i/7*PI*2+rnd(-.2,.2),d=rnd(250,330),tw=new TH.Group();tw.position.set(Math.cos(a)*d,0,Math.sin(a)*d);
  for(let k=0;k<7;k++){const r=30-k*2.4;for(let j=0;j<4;j++){const m=new TH.Mesh(gs(r*rnd(.7,1)),k<2?SS.cbG:SS.cbW);m.position.set(rnd(-10,10),24+k*13,rnd(-10,10));m.scale.y=.85;tw.add(m)}}
  const an=new TH.Mesh(gs(30),SS.cbW);an.scale.set(2.4,.32,2.4);an.position.set(0,118,0);tw.add(an);const an2=new TH.Mesh(gs(24),SS.cbW);an2.scale.set(2.8,.22,2.8);an2.position.set(6,112,4);tw.add(an2);g.add(tw)}
 g.visible=false;W.add(g);SS.cb=g}
/* 太陽のまわりの丸いフレア */
function flareBuild(){try{const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:4;display:none;overflow:hidden';
 const cols=['255,230,150','255,160,120','150,220,255','200,255,170','255,190,240','255,255,200'];
 for(let i=0;i<7;i++){const c=document.createElement('div');c.style.cssText='position:absolute;border-radius:50%;transform:translate(-50%,-50%);background:'+(i==0?'radial-gradient(circle,rgba(255,250,210,.95),rgba(255,230,150,.35) 40%,rgba(255,220,120,0) 70%)':'radial-gradient(circle,rgba('+cols[i-1]+',.05) 55%,rgba('+cols[i-1]+',.45) 78%,rgba('+cols[i-1]+',0) 80%)');d.append(c);SS.flc.push(c)}
 document.body.append(d);SS.fl=d}catch(e){}}
const _v=()=>new TH.Vector3();let V1=null,V2=null;
function flareFrame(){const d=SS.fl;if(!d)return;const ok=SS.cur==1&&TW.on&&!TW.in&&!(M&&M.kind=='room')&&nightK(gHour())<.4&&TW.sun&&TW.cm&&UI.pn&&UI.pn.style.display=='none';
 if(!ok){d.style.display='none';return}try{V1=V1||_v();V2=V2||_v();TW.cm.getWorldDirection(V1);V2.copy(TW.sun.position).sub(TW.cm.position).normalize();const dot=V1.x*V2.x+V1.y*V2.y+V1.z*V2.z;
 if(dot<.55){d.style.display='none';return}V2.copy(TW.sun.position).project(TW.cm);const W_=innerWidth,H_=innerHeight,sx=(V2.x*.5+.5)*W_,sy=(-V2.y*.5+.5)*H_,k=Math.min(1,(dot-.55)/.3),cx=W_/2,cy=H_/2;
 d.style.display='block';d.style.opacity=k;const sz=[W_*.35,W_*.05,W_*.09,W_*.04,W_*.12,W_*.07,W_*.06],ps=[0,.35,.6,.9,1.25,1.6,-.25];
 SS.flc.forEach((c,i)=>{const px=i==0?sx:sx+(cx-sx)*(ps[i]*1.6),py=i==0?sy:sy+(cy-sy)*(ps[i]*1.6);c.style.left=px+'px';c.style.top=py+'px';c.style.width=c.style.height=Math.max(8,sz[i])+'px'})}catch(e){d.style.display='none'}}
/* 冬: ライトアップ・クリスマス */
function xmasBuild(){const g=new TH.Group();g.visible=false;W.add(g);
 const cs=['#ff3b3b','#ffd23f','#3bd0ff','#6fff6f','#ff7ae6'];SS.xmat=cs.map(c=>new TH.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:1}));
 const bulb=(x,y,z,i)=>{const m=new TH.Mesh(gs(.16),SS.xmat[i%5]);m.position.set(x,y,z);g.add(m)};
 const tree=(x,z,sc)=>{const t=G(x,0,z,g);C(.5*sc,.6*sc,2*sc,'#7a5230',0,sc,0,t,8);const gm=new TH.MeshStandardMaterial({color:'#1f7a3a'});[[3.6,4,2.4],[2.8,3.6,4.6],[2,3.2,6.8]].forEach(([r,h,y])=>{add(new TH.Mesh(gk(r*sc,h*sc,12),gm),0,y*sc,0,t);for(let k=0;k<12;k++){const a=k/12*PI*2+y;const rr=r*sc*(.62);bulb(x+Math.cos(a)*rr,(y-.5)*sc,z+Math.sin(a)*rr,k+(y|0))}});
  const st=new TH.Mesh(gs(.5*sc),new TH.MeshStandardMaterial({color:'#ffe060',emissive:'#ffd020',emissiveIntensity:1.2}));st.position.set(x,8.6*sc,z);g.add(st);solidCirc(x,z,2.2*sc)};
 tree(-11,63,1.3);tree(11,63,1.3);tree(60,-31,1.1);tree(60,31,1.1);
 for(const x of [56.6,63.4]){beam([x,5.4,-27],[x,5.4,27],.05,'#222',g);for(let z=-27;z<=27;z+=2){const sag=Math.sin(((z+27)%6)/6*PI)*.55;bulb(x,5.4-sag,z,(z/2|0)+(x>60?2:0))}}
 for(let k=0;k<28;k++){const a=k/28*PI*2;bulb(TOWER.x+Math.cos(a)*15,.5,TOWER.z+Math.sin(a)*15,k)}
 [[-16,52],[16,52],[-6,45]].forEach(([x,z])=>{const s=G(x,0,z,g);S(.9,'#fff',0,.9,0,s);S(.65,'#fff',0,2.1,0,s);S(.45,'#fff',0,3,0,s);K(.12,.5,'#ff7a1a',0,3,.45,s,6).rotation.x=PI/2;S(.06,'#222',-.15,3.1,.4,s);S(.06,'#222',.15,3.1,.4,s);B(.9,.1,.9,'#c8324a',0,3.5,0,s)});
 for(let k=0;k<7;k++){const x=-4+k*1.3,z=47+((k*37)%3);B(.8,.7,.8,['#e8453c','#2d8fe0','#ffd23f','#58c878'][k%4],x,.35,z,g);B(.85,.12,.15,'#fff',x,.5,z,g)}
 const sg=lbl('🎄 メリークリスマス! 🎅',420,70,38,'#c8324af2','#fff');add(sg,0,9,47,g);sg.scale.multiplyScalar(1.4);
 const sa=esp('🎅');sa.position.set(0,2.4,45);sa.scale.set(3,3,1);g.add(sa);
 SS.xm=g}
function xmasFrame(t){if(!SS.xm||!SS.xm.visible)return;const k=.5+.5*nightK(gHour());SS.xmat.forEach((m,i)=>{m.emissiveIntensity=(.5+.5*Math.sin(t/300+i*1.3))*k*1.6+.15})}
/* セールのメンダコ(商店街にふえる) */
function saleMendako(){for(let i=0;i<12;i++){const sp=esp('🐙');sp.scale.set(1.7,1.7,1);const o={sp,x:rnd(55,65),z:rnd(-28,28),tx:0,tz:0,w:rnd(0,3),ph:rnd(0,6)};sp.position.set(o.x,1.2,o.z);sp.visible=false;W.add(sp);SS.mn.push(o)}}
function mendakoFrame(t,dt){const on=CROWD.state.s==1;SS.mn.forEach((o,i)=>{o.sp.visible=on&&Math.hypot(TW.x-60,TW.z-o.z)<90;if(!on)return;
 if(o.w>0){o.w-=dt;if(o.w<=0){o.tx=rnd(55,65);o.tz=rnd(-28,28)}}else{const dx=o.tx-o.x,dz=o.tz-o.z,d=Math.hypot(dx,dz);if(d<.4){o.w=rnd(1,4);if(Math.random()<.25)try{bubble(o.sp,pick(['セールだよ!','2わりびき!','ぷかぷか','おかいもの〜']))}catch(e){}}else{const s=Math.min(d,1.6*dt);o.x+=dx/d*s;o.z+=dz/d*s}}
 o.sp.position.set(o.x,1.3+Math.sin(t/400+o.ph)*.3,o.z)})}
/* ---------- 音楽(季節 × 時間帯で変わる。WebAudioで自動演奏) ---------- */
const MUS={src:null,mkey:'',buf:{},on:true,key:'',tg:null,next:0,step:0,timer:0};
try{MUS.on=localStorage.getItem('twx_mus')!='0'}catch(e){}
const mf=m=>440*Math.pow(2,(m-69)/12);
const slotOf=h=>h>=5&&h<11?0:h>=11&&h<17?1:h>=17&&h<21?2:3,SLN=['あさ','ひる','ゆうがた','よる'];
const SMUS=[{root:60,sc:[0,2,4,7,9],bpm:100,w:'triangle',pr:[0,5,7,5],ar:[0,4,7]},{root:62,sc:[0,2,4,5,7,9,10],bpm:120,w:'triangle',pr:[0,5,7,5],ar:[0,4,7]},
 {root:57,sc:[0,3,5,7,10],bpm:84,w:'sine',pr:[0,-4,-2,-5],ar:[0,3,7]},{root:65,sc:[0,2,4,7,9],bpm:92,w:'sine',pr:[0,5,7,0],ar:[0,4,7]}];
const JB=[[4,2],[4,2],[4,4],[4,2],[4,2],[4,4],[4,2],[7,2],[0,3],[2,1],[4,8],[5,2],[5,2],[5,3],[5,1],[5,2],[4,2],[4,2],[4,1],[4,1],[4,2],[2,2],[2,2],[4,2],[2,4],[7,4]];  // ジングルベル(さびの音: C=0の半音数, 長さ=8分音符)
function jbList(){const L=[];let s=0;JB.forEach(([n,d])=>{L.push([s,n,d]);s+=d});return{L,len:s}}
const JBL=jbList();
function note(m,t,d,type,v){if(!AC||!MUS.tg)return;const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(mf(m),t);g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(v,t+.02);g.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(g);g.connect(MUS.tg);o.start(t);o.stop(t+d+.05)}
function rng(seed){let a=seed|0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function musStep(){const s=SS.cur<0?0:SS.cur,h=gHour(),sl=slotOf(h),P=SMUS[s],xm=s==3&&sl>=2;
 let bpm=P.bpm*[.92,1,.8,.65][sl]*(CROWD.state.s==1?1.12:1);if(xm)bpm=112;const e=60/bpm/2,t=MUS.next,st=MUS.step++,bar=(st/8|0);
 const vol=[.9,1,.85,.7][sl];
 if(xm){const pos=st%JBL.len;JBL.L.forEach(([a,n,d])=>{if(a==pos){note(72+n,t,e*d*.9,'triangle',.12);note(84+n,t,e*d*.5,'sine',.04)}});if(st%4==0)note(48+[0,0,5,7][(st/8|0)%4],t,e*3,'sine',.12);if(st%2==1)note(100,t,.06,'square',.008);return e}
 const r=rng(s*131+sl*17+(bar%8)*7+1),sc=P.sc,L=sc.length,pr=P.pr[bar%4],i8=st%8;
 if(i8%4==0)note(P.root-12+pr,t,e*3.6,'sine',.16*vol);
 if(sl<=1&&i8%2==1)note(P.root+pr+P.ar[(i8>>1)%3],t,e*.9,'sine',.05*vol);
 const prob=[.62,.7,.5,.38][sl];if(r()<prob||i8==0){if(MUS.idx==null)MUS.idx=L;MUS.idx=Math.max(0,Math.min(L*2,MUS.idx+[-2,-1,-1,0,1,1,2][r()*7|0]));const m=P.root+12*((MUS.idx/L)|0)+sc[MUS.idx%L]+(sl==3?0:12*0);const dur=e*(sl>=2?(r()<.5?3:2):(r()<.3?2:1.2));
  note(m+12,t,dur,P.w,.1*vol);if(s==3)note(m+24,t,dur*.5,'sine',.03)}
 if(s==1&&sl==1&&i8%4==2)note(P.root+24+sc[r()*L|0],t,.1,'sine',.04);
 return e}
function mp3Stop(){if(MUS.src){try{MUS.src.stop()}catch(e){}MUS.src=null}}
function mp3Check(s,sl){const mk='town_'+s+'_'+sl+'.mp3';
 if(mk!=MUS.mkey){mp3Stop();MUS.mkey=mk;
  if(MUS.buf[mk]===undefined){MUS.buf[mk]=0;try{fetch(mk).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>AC.decodeAudioData(b)).then(d=>{MUS.buf[mk]=d;MUS.mkey='';}).catch(()=>{MUS.buf[mk]=null})}catch(e){MUS.buf[mk]=null}}}
 if(!MUS.src&&MUS.buf[mk]&&MUS.mkey==mk){const sr=AC.createBufferSource();sr.buffer=MUS.buf[mk];sr.loop=true;sr.connect(MUS.tg);sr.start();MUS.src=sr}}
function musTick(){if(!AC||!TW.on||!MUS.on||!MUS.tg||AC.state!='running'){if(MUS.src&&(!TW.on||!MUS.on))mp3Stop();return}
 const key=(SS.cur<0?0:SS.cur)+'_'+slotOf(gHour())+(CROWD.state.s==1?'s':'');if(key!=MUS.key){MUS.key=key;MUS.idx=null;MUS.step=0;MUS.next=AC.currentTime+.1}
 mp3Check(SS.cur<0?0:SS.cur,slotOf(gHour()));if(MUS.src)return;
 if(MUS.next<AC.currentTime-.5)MUS.next=AC.currentTime+.1;
 let guard=0;while(MUS.next<AC.currentTime+.4&&guard++<24){const e=musStep();MUS.next+=e}}
function musVol(){if(!MUS.tg)return;const on=MUS.on&&TW.on&&!(typeof mute!=='undefined'&&mute);MUS.tg.gain.setTargetAtTime(on?.55:0,AC.currentTime,.3)}
function musInitAudio(){if(!AC||MUS.tg)return;try{MUS.tg=AC.createGain();MUS.tg.gain.value=0;MUS.tg.connect(AC.destination)}catch(e){MUS.tg=null}}
function musEnter(){try{musInitAudio();if(MUS.on){if(typeof stopTrack==='function')stopTrack();if(typeof bt!=='undefined')clearInterval(bt)}musVol()}catch(e){}if(!MUS.timer)MUS.timer=setInterval(()=>{try{musInitAudio();musTick();musVol()}catch(e){}},120)}
let musBtn=null;
function musToggle(){MUS.on=!MUS.on;try{localStorage.setItem('twx_mus',MUS.on?'1':'0')}catch(e){}if(musBtn)musBtn.textContent='🎵 まちの音楽 '+(MUS.on?'ON':'OFF');if(MUS.on){MUS.key='';musEnter()}else musVol();tick(MUS.on?'🎵 季節と時間でかわる音楽を ながします':'🎵 まちの音楽を とめました')}
function seasonBuild(){cbBuild();xmasBuild();flareBuild();['🌸','🍂','❄️'].forEach(poolInit);saleMendako();
 musBtn=btn('🎵 まちの音楽 '+(MUS.on?'ON':'OFF'),musToggle,'s');UI.col.append(musBtn);seasonApply(seasonIdx(),true)}
ANI.push((t,dt)=>{SS.t-=dt;if(SS.t<=0){SS.t=.5;const s=seasonIdx();if(s!=SS.cur)seasonApply(s,false)}
 poolFrame(t,dt);xmasFrame(t);flareFrame();mendakoFrame(t,dt);
 try{if(SS.cb&&SS.cb.visible&&SS.cbW){const n=nightK(gHour());SS.cbW.color.set('#ffffff').lerp(new TH.Color('#2a3050'),n*.85);SS.cbG.color.set('#a9b3c6').lerp(new TH.Color('#1a2038'),n*.85)}}catch(e){}});

/* ---------- 働くモード(商店街のお店で はたらいて★) / お使いモード ---------- */
const WORKS=['pop','jc','veg','cake','dag','fuku','fur','car','bike','book'];
const WK={on:0,key:'',i:0,ok:0,tries:0,t0:0,cool:0};
const shName=id=>(SHOPD[id]||{name:id}).name;
function workIA(){WORKS.forEach(id=>{const p=SHOPPOS[id];if(!p)return;IA.push({x:p.x,z:p.z+4.3,r:2.3,get text(){return '💼 '+shName(id)+'で はたらく(★がもらえる)'},fn:()=>workStart(id),show:()=>!M})})}
function workStart(key){if(!ready())return;if(WK.on&&Date.now()-WK.t0<120000){wkCustomer();return}
 if(ST.gen<5)return tick('😮‍💨 元気がたりないよ… 🎒のたべものを食べよう');if(!ST.cat||!ST.cat.shops[key])return;
 WK.key=key;send({t:'tp_work',a:'start',sh:key})}
function wkMsg(m){
 if(m.ok){ST.gen-=5;WK.on=1;WK.i=0;WK.ok=0;WK.tries=0;WK.t0=Date.now();tone(660,.12,.06);wkCustomer();return}
 if(m.done){WK.on=0;panel('💼 おしごと おわり',pn=>{pn.append(el('div','font-size:60px;text-align:center','🎉'));pn.append(el('div','text-align:center;font-size:20px;font-weight:700;margin:6px 0',m.n+'人の おきゃくさんに こたえました'));
  pn.append(el('div','text-align:center;font-size:24px;color:#ffe08a;font-weight:700','★ +'+m.pay));pn.append(el('div','text-align:center;font-size:12px;color:#cde;margin-top:6px','つぎの おしごとまで すこし やすんでね'));if(m.pay)tone(880,.2,.08)})}}
function wkCustomer(){const items=(ST.cat.shops[WK.key]||{items:[]}).items;if(!items.length){WK.on=0;return}
 const t=pick(items),opts=[t];let g=0;while(opts.length<Math.min(4,items.length)&&g++<30){const o=pick(items);if(!opts.includes(o))opts.push(o)}opts.sort(()=>Math.random()-.5);
 const cust=pick(['🧑','👩','👴','👧','👦','🧓','👨‍🍳']);
 panel('💼 '+shName(WK.key)+' で はたらく  ('+(WK.i+1)+'/5)',pn=>{pn.append(el('div','font-size:56px;text-align:center',cust));
  pn.append(el('div','background:#fff;color:#223;border-radius:12px;padding:10px;margin:6px 0;font-size:20px;font-weight:700;text-align:center','「'+t.icon+' '+esc(t.name)+' ください!」'));
  const r=el('div','display:flex;gap:8px;justify-content:center;flex-wrap:wrap');opts.forEach(o=>r.append(btn(o.icon+' '+o.name,()=>wkPick(o===t),'r','font-size:16px;min-width:110px')));pn.append(r);
  const b=btn('✋ やめる',()=>{WK.on=0;closePanel()},'g');b.style.marginTop='8px';pn.append(b)})}
function wkPick(good){if(!WK.on)return;
 if(!good){WK.tries++;tick('ちがうよ〜 もういちど えらんでね');tone(240,.15,.06);return}
 if(!WK.tries)WK.ok++;WK.tries=0;WK.i++;tone(780,.1,.06);
 const gap=Math.max(600,WK.t0+WK.i*4300-Date.now());
 panel('💼 おしごと',pn=>{pn.append(el('div','font-size:48px;text-align:center','😊'));pn.append(el('div','text-align:center;font-size:18px;font-weight:700','ありがとう!'+(WK.i<5?' つぎの おきゃくさんを まっています…':' おかたづけ中…'))) });
 setTimeout(()=>{if(!WK.on)return;if(WK.i>=5){WK.on=0;send({t:'tp_work',a:'end',n:WK.ok})}else wkCustomer()},WK.i>=5?Math.max(gap,Math.max(0,WK.t0+21500-Date.now())):gap)}
/* ---------- お使い ---------- */
const ED={school:'🏫 小学校',park:'🌳 公園',tower:'🗼 東京タワー',station:'🚉 駅',plaza:'⛲ 広場',amu:'🎡 遊園地',mall:'🏬 モール',aqua:'🐠 水族館',castle:'🏰 けろっぴの塔',cafe:'🍱 学校の食堂',book:'📚 本屋',jan:'✊ メンジャン屋'};
const DESTC={school:[-62,18],park:[-52,-50],tower:[0,-62],station:[-68,63],plaza:[0,44],amu:[51,-40],mall:[43,63],aqua:[65,74],castle:[-66,-12],cafe:[-62,31],book:[-17,52],jan:[34,-27]};
function errIA(){Object.keys(DESTC).forEach(k=>{const[x,z]=DESTC[k];IA.push({x,z,r:3.6,get text(){return '📦 お使いを とどける('+ED[k]+')'},fn:()=>send({t:'tp_er',a:'done',dest:k}),show:()=>!M&&ST.er&&ST.er.dest==k})})}
function erShop(it){for(const k of ['veg','cake','dag','pop','jc']){const S=ST.cat&&ST.cat.shops[k];if(S&&S.items.some(x=>x.id==it))return k}return ''}
function erWarp(x,z){endMode(true);TW.x=x;TW.z=z;TW.ax=x;TW.az=z;TW.in=null;closePanel()}
function openErrand(){if(!ready())return;panel('📮 お使い',pn=>{const er=ST.er;
  if(!er){pn.append(el('div','font-size:14px;color:#cde;margin-bottom:8px','お店で ものを 買って、ばしょまで とどけると ★がもらえます。(お金は じぶんの ★で 先に 買います。もらえる★は 買った ねだん+ボーナス)'));
   pn.append(btn('📮 新しい お使いを もらう',()=>send({t:'tp_er',a:'new'}),'r','font-size:17px'));return}
  const f=ST.cat&&ST.cat.food[er.it]||{icon:'?',name:er.it},sk=erShop(er.it),have=ST.inv[er.it]||0;
  pn.append(row('1️⃣','「'+(sk?shName(sk):'お店')+'」で '+f.icon+' '+f.name+' を 買う','いま もっている: '+have+'こ '+(have?'✅':''),SHOPPOS[sk]?[btn('🧭 お店へ',()=>erWarp(SHOPPOS[sk].x,SHOPPOS[sk].z),'s','min-width:70px')]:[]));
  pn.append(row('2️⃣',ED[er.dest]+' へ とどける','ついたら「📦 お使いを とどける」ボタン',[btn('🧭 とどけ先へ',()=>erWarp(DESTC[er.dest][0],DESTC[er.dest][1]),'s','min-width:70px')]));
  pn.append(el('div','text-align:center;font-size:20px;color:#ffe08a;font-weight:700;margin:8px 0','ごほうび ★'+er.rw));
  pn.append(btn('やめる',()=>send({t:'tp_er',a:'cancel'}),'g'))},{k:'errand'})}
function erMsg(m){ST.er=m.er||null;if(PN.cur&&PN.cur.k=='errand')openErrand()}
function workBuild(){workIA();errIA()}
function workUI(){UI.col.append(btn('📮 お使い',()=>openErrand(),'s'))}

/* ---------- 学校のろうか / 大きなモール(1〜2かいふきぬけ) / 天文台 ---------- */
const roomShown=(k,cur)=>k==cur||((cur=='mall'||cur=='mall2')&&(k=='mall'||k=='mall2'));
/* ===== 学校のろうか(教室・食堂・図書室へつながる) ===== */
function goClass(n,x){const ex=M&&M.exit;enterRoom('class',ex,null,['hall',x,-1.6,ex]);const R=ROOMS.class;if(R)board(R,n+'年生の 教室',['きょうも がんばろう!','せんせいに はなしかけてね'])}
function buildHall(){const Y=1200,rm='hall',g=roomShell(Y,46,7,3.6,'#d9c9a8','#f4efe4'),R={g,y:Y,b:[-22,22,-3.1,3.1],spawn:[19.5,0],walls:[],h:3.4};
 for(let k=0;k<11;k++)B(.1,.05,6,'#e8dcc0',-20+k*4,.01,0,g);
 const sh=inRoom(rm);
 [-17,-10,-3,4,11,18].forEach((x,i)=>{const n=i+1;B(2.2,2.8,.16,'#8a5a30',x,1.4,-3.4,g);B(1.4,1,.05,'#9fd8ff',x,2.0,-3.32,g,{emissive:'#cfeaff',emissiveIntensity:.4});const pl=lbl('🏫 '+n+'年生',150,40,22,'#2d8fe0','#fff');add(pl,x,3.15,-3.3,g);
  IA.push({x,z:-1.6,r:2.1,text:'🚪 '+n+'年生の 教室に入る',fn:()=>goClass(n,x),show:sh})});
 [-13.5,-6.5,0.5,7.5,14.5].forEach((x,i)=>{B(2,1.3,.05,'#fff7d0',x,2.1,-3.4,g);const e=lbl(['🖼️ ずがこうさく','📢 おしらせ','🏆 かけっこ 1ばん!','🌸 きせつの かざり','📅 こんげつの よてい'][i],200,40,20,'#8a5a30','#fff');add(e,x,2.1,-3.35,g)});
 const cols=['#2d6fe0','#58c878','#ff8c42','#a070e0'];for(let x=-21;x<=21;x+=1.3){if((x>-16&&x<-12)||(x>-6&&x<-2)||x>20)continue;B(.9,2.2,.5,cols[(x*3|0)%4==0?0:Math.abs(x*7|0)%4],x,1.1,3.2,g)}
 B(2.4,2.8,.16,'#c8452c',-14,1.4,3.4,g);const cf=lbl('🍱 しょくどう',180,40,22,'#e8802c','#fff');add(cf,-14,3.15,3.3,g);
 B(2.4,2.8,.16,'#5a4ab0',-4,1.4,3.4,g);const lb=lbl('📚 としょしつ',180,40,22,'#5a4ab0','#fff');add(lb,-4,3.15,3.3,g);
 IA.push({x:-14,z:1.7,r:2.1,text:'🍱 しょくどうへ',fn:()=>{const ex=M&&M.exit;enterRoom('cafe',ex,null,['hall',-14,1.6,ex])},show:sh},{x:-4,z:1.7,r:2.1,text:'📚 としょしつ(ほんだな)',fn:()=>openBooks(),show:sh},{x:21,z:0,r:2.3,text:'🚪 校庭へ出る',fn:()=>endMode(false),show:sh});
 B(.2,2.8,3.4,'#bfe9ff',22.3,1.5,0,g,{transparent:true,opacity:.5});const ck=lbl('🕘',64,64,40,'#fffffff0','#000');add(ck,0,3.2,-3.3,g);
 const tc=seated(g,'せんせい',2,10,0,2,PI);
 let bt=3;ANI.push((t,dt)=>{if(inRoom(rm)()){bt-=dt;if(bt<0){bt=rnd(8,14);bubble(tc,pick(['ろうかは はしらないでね','おはよう','しょくどうは あっちだよ','じゅぎょうが はじまるよ']))}}});
 roomCrowd(g,R,rm,5,[-20,16],[-1.8,1.8],130,['おはよう!','きょうの きゅうしょく なにかな','こくごの しゅくだい した?','あそぼう!']);
 roomLights(g,[[-14,3,0],[0,3,0],[14,3,0]],'#fff4dc',.9,30);return R}
/* ===== 大きなモール ===== */
const MW=32,MD=20;
function buildMall1(){const Y=450,g=G(0,Y,0),R={g,y:Y,b:[-MW+.8,MW-.8,-MD+.8,MD-.8],spawn:[0,16.6],walls:[],h:10.2},rm='mall',sh=inRoom(rm);
 B(2*MW,.3,2*MD,'#efe7da',0,-.15,0,g);for(let i=-7;i<7;i++)for(let j=-4;j<4;j++)if((i+j)%2==0)B(4.4,.02,4.4,'#e0d4c0',i*4.4+2.2,.01,j*4.4+2.2,g);
 B(2*MW,.3,2*MD,'#fff',0,10.5,0,g);B(10,.05,30,'#bfe9ff',0,10.3,0,g,{emissive:'#e8f6ff',emissiveIntensity:1});
 B(2*MW+.6,10.7,.3,'#f8f3ea',0,5.3,-MD-.1,g);B(2*MW+.6,10.7,.3,'#f8f3ea',0,5.3,MD+.1,g);B(.3,10.7,2*MD+.2,'#f8f3ea',MW+.1,5.3,0,g);B(.3,10.7,2*MD+.2,'#f8f3ea',-MW-.1,5.3,0,g);
 /* ゲームセンター(左はし) */
 B(12,.04,2*MD,'#3a1f5c',-26,.03,0,g);const gs_=lbl('🕹️ GAME CENTER',360,64,36,'#8a2be2','#fff');add(gs_,-26,5,-MD+.4,g);gs_.scale.multiplyScalar(1.4);
 for(let k=0;k<6;k++){const z=-16+k*2.6;B(1.8,2.6,1.6,'#e8453c',-30.4,1.3,z,g);B(1.5,1.5,.05,'#bfe9ff',-29.5,1.6,z,g,{transparent:true,opacity:.35});B(.1,.1,1.4,'#ccc',-30.1,2.7,z,g);['🧸','🍬','🐙'].forEach((e,i)=>{const s=esp(e);s.position.set(-30,.9+(i%2)*.1,z-.4+i*.4);s.scale.set(.5,.5,1);g.add(s)});R.walls.push([-31.4,-29.4,z-.9,z+.9])}
 for(let k=0;k<5;k++){const z=3+k*2.6;B(1.4,1.2,1.4,'#e8302c',-30.5,.6,z,g);S(.65,'#ffd23f',-30.5,1.85,z,g,{transparent:true,opacity:.7,emissive:'#ffd23f',emissiveIntensity:.3});R.walls.push([-31.3,-29.7,z-.7,z+.7])}
 for(let k=0;k<5;k++){const z=-15+k*3.4,m=B(1.2,2,1,'#2d6fe0',-22,1,z,g);const sc=B(.9,.6,.04,'#222',-21.45,1.5,z,g,{emissive:'#6f6',emissiveIntensity:.5});ANI.push(t=>{if(!sh())return;sc.material=mat(Math.floor(t/300+k)%2?'#46e':'#e64',{emissive:Math.floor(t/300+k)%2?'#46e':'#e64',emissiveIntensity:.7})});R.walls.push([-22.7,-21.3,z-.6,z+.6])}
 IA.push({x:-28.4,z:-8,r:4,text:'🕹️ クレーンゲーム ★'+3,fn:()=>openGame('crane'),show:sh},{x:-28.4,z:9,r:4,text:'🎰 ガチャ ★10',fn:()=>openGame('gacha'),show:sh});
 /* 中央ひろば: ふきぬけの大きな噴水 */
 C(4.6,5,.8,'#9aa6b4',0,.4,0,g,28);C(4,4,.2,'#7ad8ff',0,.7,0,g,28,{emissive:'#2288bb',emissiveIntensity:.3});C(.3,.3,5,'#ccc',0,3,0,g,10);S(.55,'#cfeaff',0,5.6,0,g);R.walls.push([-5.2,5.2,-5.2,5.2]);
 for(let k=0;k<6;k++){const a=k/6*PI*2;S(.25,'#cfeaff',Math.cos(a)*2.2,3.2,Math.sin(a)*2.2,g);}
 [[8,0,PI/2],[-8,0,-PI/2],[0,8,PI],[0,-8,0]].forEach(([x,z,r])=>bench(x,z,r,g));
 for(let k=0;k<8;k++){const a=k/8*PI*2+.4,x=Math.cos(a)*12.5,z=Math.sin(a)*8.5;C(.6,.5,.9,'#b8643c',x,.45,z,g,10);S(.9,'#3aa55a',x,1.5,z,g)}
 /* おみせ(うしろのかべ・まえのかべ) */
 const bz=-(MD-.8),fz=MD-.8;shopFront(g,R,-10,bz,'sup','スーパー','🛒','#1c9a4a',1);shopFront(g,R,-3.5,bz,'pop','ポップコーン','🍿','#e8302c',3);shopFront(g,R,3,bz,'dag','だがし','🍬','#a0703c',2);shopFront(g,R,9.5,bz,'cake','ケーキ','🍰','#ff7fa8',4);shopFront(g,R,16,bz,'jc','ジュース','🥤','#f08a24',0);
 shopFront(g,R,-10,fz,'con','コンビニ','🏪','#1c9a4a',5);shopFront(g,R,-3.5,fz,'veg','やおや','🥕','#3a9d4a',1);
 /* シネマ・大画面 */
 B(3,3.2,.3,'#222',26.5,1.6,-MD+.1,g);B(2.4,2.8,.1,'#7a1040',26.5,1.5,-MD+.3,g);const cs_=lbl('🎬 シネマ',200,48,28,'#7a1040','#fff');add(cs_,26.5,3.5,-MD+.4,g);
 IA.push({x:26.5,z:-17.4,r:2.8,text:'🎬 シネマに入る',fn:()=>{const ex=M&&M.exit;enterRoom('cinema',ex,[8,4.5],['mall',26.5,-17,ex])},show:sh});
 B(14.4,7.4,.3,'#111',MW-.3,4.6,2,g);const scr=new TH.Mesh(new TH.PlaneGeometry(14,7),SCR);add(scr,MW-.5,4.6,2,g);scr.rotation.y=-PI/2;const al=lbl('📺 AI短編アニメ / メンダーライブラリー',420,44,22,'#000a','#fff');add(al,MW-.6,.6,2,g);al.rotation.y=-PI/2;
 IA.push({x:27.8,z:2,r:3.6,text:'📺 大画面の えいぞうを えらぶ',fn:()=>openCinema(),show:sh});
 /* エスカレーター(2かいへ) */
 for(let k=0;k<9;k++)B(3.4,.2,.9,k%2?'#aab':'#99a',22,.3+k*.6,-14+k*.9,g);B(.2,1,8.6,'#c8ccd4',20.2,3,-9.6,g);B(.2,1,8.6,'#c8ccd4',23.8,3,-9.6,g);R.walls.push([20.1,23.9,-14.6,-5.4]);
 const up=lbl('🔼 2かいへ',160,40,24,'#2d6fe0','#fff');add(up,22,3.8,-15.2,g);
 IA.push({x:22,z:-16.4,r:2.4,text:'🔼 2かいへ(エスカレーター)',fn:()=>goRoom('mall2',[22,-1]),show:sh});
 /* でぐち */
 B(7,3.2,.3,'#bfe9ff',0,1.6,MD-.1,g,{transparent:true,opacity:.45});const ds=lbl('🚪 でぐち',180,44,26,'#000a','#fff');add(ds,0,3.5,MD-.3,g);
 IA.push({x:0,z:18.2,r:2.8,text:'🚪 そとへ出る',fn:()=>endMode(false),show:sh});
 const hs=lbl('🏬 メンダモール 1F',360,56,34,'#c2185bf2','#fff');add(hs,0,9,-MD+.6,g);hs.scale.multiplyScalar(1.5);
 roomLights(g,[[-16,6,0],[16,6,0],[0,9,0],[0,6,-14]],'#ffe9c8',.6,60);
 roomCrowd(g,R,rm,10,[-19,18],[-17,17],140,['どれにしよう','ゲームしたい!','映画 みたいな','おなかすいた','ひろいね!']);
 return R}
function buildMall2(){const Y=455.4,g=G(0,Y,0),R={g,y:Y,b:[-MW+.8,MW-.8,-MD+.8,MD-.8],spawn:[22,-1],walls:[],h:5},rm='mall2',sh=inRoom(rm);
 for(let cx=-30;cx<=30;cx+=4)for(let cz=-18;cz<=18;cz+=4){const atr=Math.abs(cx)+2<=12&&Math.abs(cz)+2<=8,esc=(cx==20||cx==24)&&cz>=-14&&cz<=-6;if(atr||esc)continue;B(4,.3,4,((cx+cz)/4)%2?'#efe7da':'#e6dcc8',cx,-.15,cz,g)}
 const gl={transparent:true,opacity:.28,emissive:'#bfe9ff',emissiveIntensity:.3};
 B(24.4,1.1,.12,'#bfe9ff',0,.55,-8.1,g,gl);B(24.4,1.1,.12,'#bfe9ff',0,.55,8.1,g,gl);B(.12,1.1,16.4,'#bfe9ff',-12.1,.55,0,g,gl);B(.12,1.1,16.4,'#bfe9ff',12.1,.55,0,g,gl);
 B(8.4,1.1,.12,'#bfe9ff',22,.55,-16.1,g,gl);B(8.4,1.1,.12,'#bfe9ff',22,.55,-3.9,g,gl);B(.12,1.1,12.4,'#bfe9ff',17.9,.55,-10,g,gl);B(.12,1.1,12.4,'#bfe9ff',26.1,.55,-10,g,gl);
 R.walls.push([-12.3,12.3,-8.3,8.3],[17.7,26.3,-16.3,-3.9]);
 const ch=S(1.3,'#ffe9a0',0,3.6,0,g,{emissive:'#ffd060',emissiveIntensity:.9});beam([0,3.6,0],[0,5.1,0],.06,'#888',g);for(let k=0;k<6;k++){const a=k/6*PI*2;S(.3,'#ffe9a0',Math.cos(a)*1.9,3.3,Math.sin(a)*1.9,g,{emissive:'#ffd060',emissiveIntensity:.8})}
 const bz=-(MD-.8);shopFront(g,R,-10,bz,'fuku','ファッション','👕','#9c4dcc',3,rm);shopFront(g,R,-3.5,bz,'fur','かぐ','🛋️','#a0703c',2,rm);shopFront(g,R,3,bz,'book','ほんや','📚','#7a4ad0',4,rm);shopFront(g,R,9.5,bz,'bike','バイク','🏍️','#2d6fe0',1,rm);shopFront(g,R,16,bz,'car','くるま','🚗','#4a5568',5,rm);
 const fm=lbl('🏬 2F ファッション・かぐ・ほんや・のりもの',520,56,26,'#9c4dccf2','#fff');add(fm,-2,4.4,-MD+.5,g);
 [-24,-18,-12,12,18,24].forEach((x,i)=>{const a=fakeAv('マネキン',30+i);a.position.set(x,0,16);a.rotation.y=PI;g.add(a);R.walls.push([x-.5,x+.5,15.5,16.5])});
 const bn=lbl('👗 あたらしい ふく ぞくぞく!',360,52,26,'#e85a9a','#fff');add(bn,-18,3.6,MD-.5,g);bn.rotation.y=PI;
 [[-18,8,0],[18,8,PI],[-4,13,PI]].forEach(([x,z,r])=>bench(x,z,r,g));
 for(let k=0;k<5;k++){B(3.4,.2,.9,k%2?'#aab':'#99a',-22,.2+k*.35,-18+k*.5,g)}B(3.4,2.4,1.8,'#8a93a0',-22,1.2,-18.6,g);R.walls.push([-23.8,-20.2,-19.5,-17.2]);
 const t3=lbl('🔼 3かい フードコート',220,40,22,'#e8802c','#fff');add(t3,-22,3.2,-17.6,g);
 IA.push({x:-22,z:-15.6,r:2.4,text:'🔼 3かいへ(フードコート)',fn:()=>goRoom('mall3',[-22,-12.6]),show:sh},{x:22,z:-1.6,r:2.2,text:'🔽 1かいへ(エスカレーター)',fn:()=>goRoom('mall',[22,-18.6]),show:sh},{x:0,z:12,r:3,text:'🔽 ふきぬけ(したに 1かいの 噴水)',fn:()=>tick('⛲ ふきぬけから 1かいの 噴水が 見えるよ。エスカレーターで おりられます'),show:sh});
 roomLights(g,[[-16,4,0],[16,4,0],[0,4,14]],'#ffe9c8',.55,50);
 roomCrowd(g,R,rm,8,[-28,28],[-17,17],150,['かわいい服!','本を見たい','くるま かっこいい','たかいね!']);
 return R}
function buildMall3(){const Y=850,g=G(0,Y,0),R={g,y:Y,b:[-MW+.8,MW-.8,-MD+.8,MD-.8],spawn:[-22,-12.6],walls:[],h:5.2},rm='mall3',sh=inRoom(rm);
 B(2*MW,.3,2*MD,'#f4ead0',0,-.15,0,g);for(let i=-7;i<7;i++)for(let j=-4;j<4;j++)if((i+j)%2==0)B(4.4,.02,4.4,'#e8dcc0',i*4.4+2.2,.01,j*4.4+2.2,g);
 B(2*MW,.3,2*MD,'#fff',0,5.2,0,g);B(2*MW+.6,5.4,.3,'#f8f3ea',0,2.6,-MD-.1,g);B(2*MW+.6,5.4,.3,'#f8f3ea',0,2.6,MD+.1,g);B(.3,5.4,2*MD+.2,'#f8f3ea',MW+.1,2.6,0,g);B(.3,5.4,2*MD+.2,'#f8f3ea',-MW-.1,2.6,0,g);
 for(let k=0;k<6;k++)B(8,.05,2.4,'#fff4d0',-24+k*9.6,5.02,0,g,{emissive:'#fff4d0',emissiveIntensity:1});
 const bz=-(MD-.8);shopFront(g,R,-10,bz,'fcA','めん・カレー','🍜','#c8452c',1,rm);shopFront(g,R,-3.5,bz,'fcB','バーガー・ポテト','🍔','#e8a020',3,rm);shopFront(g,R,3,bz,'fcC','スイーツ・アイス','🍨','#e868a8',5,rm);shopFront(g,R,9.5,bz,'cake','ケーキ','🍰','#ff7fa8',4,rm);shopFront(g,R,16,bz,'jc','ジュース','🥤','#f08a24',0,rm);
 const fc=lbl('🍴 フードコート',420,70,40,'#e8802cf2','#fff');add(fc,0,4.4,-MD+.6,g);fc.scale.multiplyScalar(1.4);
 const fs=['🍜','🍛','🍔','🍟','🍨','🥞','🍕','🍧'];
 [-24,-16,-8,0,8,16,24].forEach((x,a)=>[-6,1,8,14].forEach((z,b)=>{if(x<-20&&z<-3)return;B(3.4,.15,1.7,'#e8d6b0',x,.95,z,g);C(.25,.25,.9,'#888',x,.5,z,g,8);R.walls.push([x-1.8,x+1.8,z-1,z+1]);
  for(let k=0;k<2;k++){B(3.4,.5,.5,'#b07a42',x,.3,z+(k?-1.3:1.3),g);if(Math.random()<.45)seated(g,'おきゃくさん',a*4+b+k*5+160,x+(Math.random()<.5?-.8:.8),.2,z+(k?-1.3:1.3),k?0:PI)}
  const s=esp(pick(fs));s.position.set(x-.6,1.35,z);s.scale.set(.5,.5,1);g.add(s)}));
 for(let k=0;k<4;k++){B(.12,3.2,6,'#bfe9ff',MW,2.6,-12+k*8,g,{transparent:true,opacity:.35,emissive:'#bfe9ff',emissiveIntensity:.3})}
 const win=lbl('🌇 ひろい まどから ひるも よるも きれい',460,48,24,'#000a','#fff');add(win,MW-.5,3.4,0,g);win.rotation.y=-PI/2;
 for(let k=0;k<3;k++){const x=-22,z=-16+k*0;}
 B(3.4,2.4,1.8,'#8a93a0',-22,1.2,-18.6,g);R.walls.push([-23.8,-20.2,-19.5,-17.2]);const d3=lbl('🔽 2かいへ',180,40,22,'#2d6fe0','#fff');add(d3,-22,3.2,-17.6,g);
 IA.push({x:-22,z:-15.6,r:2.4,text:'🔽 2かいへ',fn:()=>goRoom('mall2',[-22,-12.6]),show:sh});
 roomLights(g,[[-16,4,0],[16,4,0],[0,4,12]],'#ffe9c8',.55,50);
 roomCrowd(g,R,rm,6,[-28,28],[-4,16],170,['いい におい','なに たべよう','いただきます','おなかすいた']);
 return R}
/* ===== 天文台 ===== */
const OBS={x:-14,z:-66,tg:null};
const MOON=['🌑','🌒','🌓','🌔','🌕','🌖','🌗','🌘'];
const SKYOBJ=[
 ['🌙','つき','きょうの つき',()=>{const d=Math.floor((Date.now()+DAYX.off)/1000/1440)%8;return MOON[d]+'('+['しんげつ','みかづき','じょうげんの つき','じゅうさんや','まんげつ','いざよい','かげんの つき','ありあけ'][d]+')'},'つきは 地球の まわりを 回っています。ぼうえんきょうで 見ると クレーター(でこぼこ)が はっきり 見えるよ。'],
 ['🪐','どせい','わく星','わっかが きれい!','土星は 氷の つぶの わっかを もつ ガスの 星。うかぶ くらい かるい(水より かるい)よ。'],
 ['🟠','もくせい','わく星','しまもようと 大きな 赤い はん点','太陽系で いちばん 大きな わく星。ガリレオ衛星の 4つの つきが 小さな 点で 見えます。'],
 ['🔴','かせい','わく星','赤く 光る 星','赤さびの 色の 砂で できた 星。むかしは 水が あったかも。'],
 ['⭐','きんせい','わく星','よいの みょうじょう','夕方に いちばん 明るく 光る 星。つきの ように 満ち欠けも するよ。'],
 ['🌌','あまのがわ','銀河','星の おびが 空を よこぎる','わたしたちの 銀河を 内がわから 見た すがた。数千おくの 星が あるよ。'],
 ['🏹','オリオンざ','冬の星ざ','3つ ならんだ 星が めじるし','冬の 夜空の 王様。ベテルギウス(赤)と リゲル(青)が 目立つよ。'],
 ['🥄','ほくとしちせい','春の星ざ','ひしゃくの かたち','おおぐま座の 一部。ひしゃくの はしの 2つの 星を のばすと 北極星が 見つかるよ。'],
 ['☄️','すいせい','太陽系','長い しっぽ','氷と ちりの かたまり。太陽に 近づくと 長い しっぽが のびるよ。'],
 ['🐙','メンダコざ(オリジナル)','オリジナル星ざ','ふわふわ ヒレの 形','メンダコ座は この町だけの 星座。ひらべったい 体と 耳のような ヒレを 星で つないだよ。']];
const CONS={オリオン:[[.34,.28],[.62,.3],[.4,.5],[.48,.5],[.56,.5],[.36,.72],[.64,.74]],
 ほくと:[[.2,.3],[.3,.34],[.4,.4],[.5,.45],[.55,.58],[.7,.6],[.72,.44]],
 メンダコ:[[.5,.3],[.62,.36],[.7,.5],[.6,.62],[.5,.68],[.4,.62],[.3,.5],[.38,.36],[.28,.28],[.72,.28]]};
function planetarium(sel){const c=OBS.cv,x=c.getContext('2d');const g=x.createRadialGradient(256,256,20,256,256,256);g.addColorStop(0,'#101a40');g.addColorStop(1,'#03050f');x.fillStyle=g;x.fillRect(0,0,512,512);
 const r=rng_(7);x.fillStyle='rgba(180,200,255,.12)';x.save();x.translate(256,256);x.rotate(-.6);x.fillRect(-300,-30,600,60);x.restore();
 for(let i=0;i<260;i++){const px=r()*512,py=r()*512,sz=r()<.1?2.4:1.2;x.fillStyle='rgba(255,255,'+(200+r()*55|0)+','+(.4+r()*.6)+')';x.beginPath();x.arc(px,py,sz,0,6.3);x.fill()}
 const key=sel&&sel[1].startsWith('オリオン')?'オリオン':sel&&sel[1].startsWith('ほくと')?'ほくと':sel&&sel[1].startsWith('メンダコ')?'メンダコ':'';
 if(key){const P=CONS[key].map(p=>[p[0]*512,p[1]*512]);x.strokeStyle='#ffe08a';x.lineWidth=2;x.beginPath();P.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.stroke();P.forEach(p=>{x.fillStyle='#fff';x.beginPath();x.arc(p[0],p[1],5,0,6.3);x.fill()});x.fillStyle='#ffe08a';x.font='bold 28px sans-serif';x.textAlign='center';x.fillText(sel[1],256,60)}
 else if(sel){x.font='64px serif';x.textAlign='center';x.fillText(sel[0],256,270);x.fillStyle='#ffe08a';x.font='bold 28px sans-serif';x.fillText(sel[1],256,330)}
 OBS.tx.needsUpdate=true}
function rng_(s){let a=s;return()=>{a=(a*1664525+1013904223)%4294967296;return a/4294967296}}
function openObs(){panel('🔭 てんもんだい',pn=>{pn.append(el('div','font-size:13px;color:#cde;margin-bottom:6px','ぼうえんきょうで 見たい ものを えらぼう。天井の プラネタリウムにも うつるよ。(いまの ゲーム内時刻 '+hhmm()+(nightK(gHour())>.5?' 🌙 よぞらが きれいな じかん!':' ☀️ ひるは 星が見えにくいけど プラネタリウムで ぜんぶ 見られるよ')+')'));
  SKYOBJ.forEach((o,i)=>pn.append(row(o[0],o[1],o[2],[btn('見る',()=>seeSky(i),'s','min-width:50px')])))},{k:'obs'})}
function seeSky(i){const o=SKYOBJ[i];planetarium(o);tone(660,.1,.05);panel('🔭 '+o[1],pn=>{pn.append(el('div','font-size:80px;text-align:center',o[0]));pn.append(el('div','text-align:center;color:#ffe08a;font-weight:700;margin:2px 0',typeof o[3]=='function'?o[3]():o[3]));
  pn.append(el('div','background:#fff;color:#223;border-radius:12px;padding:12px;margin:8px 0;font-size:17px;line-height:1.7;font-weight:700',esc(o[4])));const b=btn('◀ もどる',()=>openObs(),'g');pn.append(b)})}
function obsOut(){const cx=OBS.x,cz=OBS.z,g=G(cx,0,cz);C(5.5,6,7,'#e8eef8',0,3.5,0,g,24);C(6.4,6.4,.5,'#4a5a8a',0,7.2,0,g,24);
 const dm=G(0,0,0,g),dome=S(5.6,'#f4f7ff',0,7,0,dm,{roughness:.3});dome.scale.set(1,.95,1);B(1.8,6,.3,'#10182c',0,9.2,5.1,dm,{emissive:'#223366',emissiveIntensity:.5});const tb=C(.5,.7,4.4,'#cfd6e0',0,10.2,4,dm,12);tb.rotation.x=-.9;
 ANI.push(t=>{dm.rotation.y=t/5000});
 B(2,3.2,.3,'#4a5a8a',0,1.6,5.9,g);const sg=lbl('🔭 てんもんだい',280,56,32,'#2a3a7af2','#fff');add(sg,0,9.2,-6.5,g);sg.scale.multiplyScalar(1.2);const sg2=lbl('🔭 てんもんだい',280,56,32,'#2a3a7af2','#fff');add(sg2,0,5,6.2,g);sg2.scale.multiplyScalar(1.1);
 for(let k=0;k<8;k++){const e=esp('✨');const a=k/8*PI*2;e.position.set(Math.cos(a)*7.6,11+Math.sin(k)*.6,Math.sin(a)*7.6);e.scale.set(1.1,1.1,1);g.add(e)}
 solidCirc(cx,cz,6.6);tree(cx-9,cz+3,1.1);tree(cx+9,cz+2,1);bench(cx+5,cz+9,PI);lamp(cx-4,cz+10);lamp(cx+4,cz+10);
 act(cx,cz+8.6,3.6,'🔭 てんもんだいに入る',()=>enterRoom('obs',[cx,cz+9]))}
function buildObs(){const Y=1300,rm='obs',g=roomShell(Y,16,16,6,'#2a3050','#1a2040','#0a1230'),R={g,y:Y,b:[-7.2,7.2,-7.2,7.2],spawn:[0,5.5],walls:[],h:5.8};
 OBS.cv=document.createElement('canvas');OBS.cv.width=OBS.cv.height=512;OBS.tx=new TH.CanvasTexture(OBS.cv);const pl=new TH.Mesh(new TH.PlaneGeometry(15,15),new TH.MeshBasicMaterial({map:OBS.tx}));pl.rotation.x=PI/2;add(pl,0,6.0,0,g);planetarium(null);
 B(2,.5,2,'#555a6a',0,.25,-1,g);C(.3,.4,1.8,'#888',0,1.2,-1,g,10);const tb=C(.55,.8,4.2,'#cfd6e0',.4,3.2,-1,g,14);tb.rotation.z=.55;tb.rotation.x=.2;C(.62,.62,.3,'#2a3a7a',1.6,4.5,-1.4,g,14);R.walls.push([-1.4,1.4,-2.4,.4]);
 [[-6,-6],[6,-6],[-6,6],[6,6]].forEach(([x,z])=>{B(1.4,.6,1.4,'#7a5a3a',x,.3,z,g);const e=esp(['🪐','🌙','☄️','🌌'][((x>0)|0)+((z>0)|0)*2]);e.position.set(x,1.4,z);e.scale.set(1.3,1.3,1);g.add(e);R.walls.push([x-.9,x+.9,z-.9,z+.9])});
 const st=seated(g,'はかせ',5,-3.6,0,-3,PI/2);const bd=lbl('🌌 きょうの ほしぞら',240,44,24,'#000a','#ffe08a');add(bd,0,3.2,-7.6,g);
 IA.push({x:.4,z:1.6,r:3.2,text:'🔭 ぼうえんきょうで 見る(星・わく星)',fn:()=>openObs(),show:inRoom(rm)});
 exitSign(g,R,rm,0,7.9,0,'でぐち');roomLights(g,[[0,3.5,0]],'#8aa0ff',1.1,28);
 let bt=3;ANI.push((t,dt)=>{if(inRoom(rm)()){bt-=dt;if(bt<0){bt=rnd(8,14);bubble(st,pick(['きょうは よく 見えるよ','星は 光の 昔ばなし','メンダコ座を さがしてね']))}}});
 return R}
RBUILD.mall=buildMall1;RBUILD.mall2=buildMall2;RBUILD.mall3=buildMall3;RBUILD.hall=buildHall;RBUILD.obs=buildObs;
Object.assign(RMSG,{hall:'🏫 しょうがっこうの ろうか',obs:'🔭 てんもんだいへ ようこそ',mall:'🏬 メンダモールへ ようこそ(1かい・ふきぬけ)',mall2:'🏬 2かい(ふきぬけ・ファッション・本)',mall3:'🍴 3かい フードコート'});
PLACES.push(['🔭 てんもんだい',-14,-58]);

/* ================= シネマ: 短編アニメ5本追加(コードで描くアニメ) ================= */
const FILMS=[
 {id:'sp',icon:'🚀',ti:'メンダコの うちゅうさんぽ',sub:['メンちゃんは ロケットに のって','きらきらの ほしの うみを すすみます','わっかのある わくせいを はっけん!','ながれぼしに おねがいごと…','また あした!おしまい']},
 {id:'fw',icon:'🎆',ti:'なつまつりの よる',sub:['なつまつりの よるが やってきました','ちょうちんが ぽつぽつ ともります','ドーン!おおきな はなびが さきました','みんなで そらを みあげます','らいねんも また こようね']},
 {id:'mu',icon:'🎵',ti:'うみの おんがくかい',sub:['うみの なかで おんがくかいが はじまります','おさかなたちの ごうしょう♪','くらげの ダンス','メンちゃんが しきしゃです','ぱちぱちぱち!おしまい']},
 {id:'tr',icon:'🚃',ti:'でんしゃで おでかけ',sub:['メンダえきから でんしゃに のります','まどの そとを まちが ながれていきます','やまを こえて…','うみが みえてきました!','とうちゃく!おしまい']},
 {id:'sn',icon:'⛄',ti:'ゆきの まちの クリスマス',sub:['しんしんと ゆきが ふっています','まちの ツリーに あかりが ともります','メンちゃんは プレゼントを もっています','みんなに メリークリスマス!','おやすみなさい おしまい']}];
function filmFrame(c,f,t,T,k,sc){const W_=640,H=360;
 const bg=(a,b)=>{const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(0,0,W_,H)};
 const stars=(n,col)=>{c.fillStyle=col||'#fff';for(let i=0;i<n;i++){const x=(i*127)%W_,y=(i*61)%(H-60),r=1+((i+Math.floor(t*2))%3)*.6;c.fillRect(x,y,r,r)}};
 const em=(s,x,y,sz)=>{c.font=(sz||40)+'px serif';c.fillText(s,x,y)};
 if(f=='sp'){bg('#0a0830','#2a1a55');stars(90);
  c.fillStyle='#e8a050';c.beginPath();c.arc(520,90+Math.sin(t)*6,42,0,6.3);c.fill();c.strokeStyle='#ffe0a0';c.lineWidth=5;c.beginPath();c.ellipse(520,90+Math.sin(t)*6,70,14,-.3,0,6.3);c.stroke();
  c.fillStyle='#6fb6ff';c.beginPath();c.arc(110,260,50,0,6.3);c.fill();c.fillStyle='#4aa860';c.beginPath();c.ellipse(100,255,22,14,.5,0,6.3);c.fill();
  const rx=80+k*400+sc*40,ry=200+Math.sin(t*2)*12;c.fillStyle='#ff9a3a66';c.beginPath();c.moveTo(rx-20,ry);c.lineTo(rx-90-Math.sin(t*12)*14,ry+6);c.lineTo(rx-20,ry+14);c.fill();
  c.fillStyle='#eee';c.beginPath();c.ellipse(rx+20,ry+7,44,18,0,0,6.3);c.fill();c.fillStyle='#e84';c.beginPath();c.moveTo(rx+60,ry+7);c.lineTo(rx+78,ry+7);c.lineTo(rx+58,ry-8);c.fill();
  men(c,rx+14,ry-18,.45,t,1);
  if(sc==3){const q=(k*1.2)%1;c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.moveTo(600-q*400,20+q*120);c.lineTo(640-q*400,q*120);c.stroke()}}
 else if(f=='fw'){bg('#080a28','#1a1f50');stars(40,'#fff8');
  c.fillStyle='#111';c.fillRect(0,290,W_,70);for(let i=0;i<6;i++){c.fillStyle=i%2?'#a33':'#c74';c.fillRect(30+i*105,250,80,40);c.fillStyle='#612';c.beginPath();c.moveTo(24+i*105,250);c.lineTo(70+i*105,222);c.lineTo(116+i*105,250);c.fill()}
  for(let i=0;i<12;i++){const x=20+i*54;c.fillStyle='#ff6a3a';c.beginPath();c.ellipse(x,230+Math.sin(t*2+i)*2,10,13,0,0,6.3);c.fill();c.fillStyle='#ffd06a55';c.beginPath();c.arc(x,230,22,0,6.3);c.fill()}
  const nf=sc>=2?4:1;for(let j=0;j<nf;j++){const p=((t*.5+j*.27)%1),cx=120+j*140+(j%2)*40,cy=90+(j%3)*25,r=p*90,col=['#ff5a8a','#ffe45a','#5af0ff','#9a7aff'][j%4];
   if(p<.15){c.fillStyle='#fff';c.fillRect(cx,cy+(1-p/.15)*140,3,10)}else{c.fillStyle=col;for(let a=0;a<18;a++){const an=a/18*6.283,x=cx+Math.cos(an)*r,y=cy+Math.sin(an)*r+p*p*40;c.globalAlpha=Math.max(0,1-p);c.beginPath();c.arc(x,y,3,0,6.3);c.fill()}c.globalAlpha=1}}
  men(c,320,255,.8,t,1)}
 else if(f=='mu'){bg('#0a4a7a','#04183a');c.fillStyle='#ffffff10';for(let i=0;i<4;i++){const a=i*170+((t*10)%40);c.beginPath();c.moveTo(a,0);c.lineTo(a+40,0);c.lineTo(a-50,H);c.lineTo(a-110,H);c.fill()}
  [['🐟',100],['🐠',220],['🐡',420],['🐟',540]].forEach(([e,x],i)=>{const y=210+Math.sin(t*3+i)*(sc>=1?18:6);em(e,x,y,44)});
  if(sc>=2)for(let i=0;i<3;i++)em('🪼',80+i*200+Math.sin(t+i)*20,110+Math.cos(t*1.5+i)*22,40);
  for(let i=0;i<8;i++){const q=(t*.5+i*.13)%1;c.globalAlpha=1-q;em(i%2?'♪':'♫',90+i*70,250-q*220,34);c.globalAlpha=1}
  c.fillStyle='#d8c27a';c.fillRect(0,320,W_,40);men(c,320,235+Math.sin(t*4)*5,1,t,1);c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.moveTo(350,190);c.lineTo(390+Math.sin(t*6)*30,150);c.stroke()}
 else if(f=='tr'){const day=sc<3?'#9fd8ff':'#ffd9a0';bg(day,'#e8f6ff');const sp=t*80;
  c.fillStyle='#8ab';for(let i=0;i<4;i++){const x=((i*260-sp*.2)%1000+1000)%1000-200;c.beginPath();c.moveTo(x,260);c.lineTo(x+120,120);c.lineTo(x+240,260);c.fill()}
  if(sc>=3){c.fillStyle='#2d8fe0';c.fillRect(0,230,W_,60)}else{c.fillStyle='#6cb85a';c.fillRect(0,250,W_,70)}
  c.fillStyle='#555';c.fillRect(0,300,W_,8);c.fillStyle='#8a6a40';for(let i=0;i<20;i++)c.fillRect(((i*60-sp*2)%1200+1200)%1200-60,308,34,8);
  for(let i=0;i<3;i++){const x=((i*260+80-sp*1.2)%900+900)%900-120;c.fillStyle='#d9a';c.fillRect(x,230,60,50);c.fillStyle='#a56';c.beginPath();c.moveTo(x-6,230);c.lineTo(x+30,200);c.lineTo(x+66,230);c.fill()}
  for(let i=0;i<3;i++){const x=120+i*180,y=190+Math.sin(t*10+i)*1.5;c.fillStyle='#2d6fe0';c.fillRect(x-80+i*0,y,170,80);c.fillStyle='#bfe9ff';c.fillRect(x-60,y+14,40,30);c.fillRect(x-10,y+14,40,30);c.fillRect(x+40,y+14,40,30);c.fillStyle='#fff';c.fillRect(x-80,y+60,170,6)}
  men(c,160,226+Math.sin(t*10)*1.5,.42,t,1)}
 else{bg('#10203f','#2a3a66');stars(30,'#fff8');
  c.fillStyle='#eef';c.fillRect(0,300,W_,60);for(let i=0;i<4;i++){c.fillStyle='#c9b';c.fillRect(30+i*160,230,90,70);c.fillStyle='#ffe07a';c.fillRect(50+i*160,250,20,20);c.fillRect(80+i*160,250,20,20)}
  const tx=sc>=1?460:-999;if(tx>0){c.fillStyle='#2a7a3a';[[70,60],[52,100],[34,140]].forEach(([w,y])=>{c.beginPath();c.moveTo(tx,y+120-60);c.lineTo(tx-w,y+160);c.lineTo(tx+w,y+160);c.fill()});c.fillStyle='#6a4a2a';c.fillRect(tx-8,300-8,16,18);
   for(let i=0;i<14;i++){c.fillStyle=['#f55','#ff5','#5cf','#f9f'][i%4];if((Math.floor(t*3)+i)%3)c.fillRect(tx-40+(i*37)%80,150+(i*23)%130,5,5)}c.fillStyle='#ffe45a';em('★',tx-18,130,36)}
  men(c,200,265,.9,t,1);if(sc>=2){c.fillStyle='#d33';c.fillRect(250,258,34,30);c.fillStyle='#ffd23f';c.fillRect(264,258,6,30)}
  c.fillStyle='#fff';for(let i=0;i<70;i++){const x=(i*53+Math.sin(t+i)*10)%W_,y=((t*40+i*37)%H);c.beginPath();c.arc(x,y,1.5+i%2,0,6.3);c.fill()}}
 c.fillStyle='#000a';c.fillRect(0,H-56,W_,46);c.fillStyle='#fff';c.font='bold 22px sans-serif';c.textAlign='center';c.fillText(FILMS.find(x=>x.id==f).sub[sc],320,H-25);c.textAlign='left';
 if(T<3.5){const F=FILMS.find(x=>x.id==f);c.fillStyle='#000b';c.fillRect(70,110,500,110);c.fillStyle='#ffe98a';c.font='bold 34px sans-serif';c.textAlign='center';c.fillText(F.ti,320,162);c.fillStyle='#fff';c.font='18px sans-serif';c.fillText('AIが かいた たんぺんアニメ',320,196);c.textAlign='left'}}
ANI.push(t=>{if(CIN.mode=='film'&&inScreenRoom()){const T=(t/1000)%40,sc=Math.min(4,T/8|0),k=(T%8)/8;filmFrame(AN.c,CIN.film,t/1000,T,k,sc);AN.tx.needsUpdate=true}});
function playFilm(id){if(CIN.v)CIN.v.pause();CIN.film=id;setScreen('film');closePanel();tick('🎞️ '+FILMS.find(x=>x.id==id).ti+' を さいせいします')}
/* ================= おしゃれカフェ「MENDA COFFEE」 ================= */
const SBX={x:-28,z:24};
function sbxOut(){const cx=SBX.x,cz=SBX.z,g=G(cx,0,cz);flat(18,16,'#d8cdb8',cx,cz+1,.045);
 B(12,5.2,9,'#f3ece0',0,2.6,0,g);B(12.6,.5,9.6,'#1e5a3a',0,5.4,0,g);B(12.8,.25,9.8,'#0f3d27',0,5.75,0,g);
 B(8.4,3.4,.15,'#bfe9ff',0,2.4,4.55,g,{transparent:true,opacity:.55,emissive:'#ffe8b0',emissiveIntensity:.35});B(.25,3.4,.25,'#222',-2.1,2.4,4.6,g);B(.25,3.4,.25,'#222',2.1,2.4,4.6,g);
 B(2.2,3.2,.2,'#5a3a22',-4.6,1.6,4.6,g);B(1.2,.2,.2,'#d9b27a',-4.6,3.35,4.7,g);
 const e=esp('☕');e.position.set(0,7.5,4.6);e.scale.set(2.2,2.2,1);g.add(e);
 const sg=lbl('☕ MENDA COFFEE',360,64,34,'#1e5a3af2','#fff');add(sg,0,4.7,4.75,g);sg.scale.multiplyScalar(1.1);
 const ob=lbl('メンダ・コーヒー',220,40,24,'#0f3d27','#ffe9b0');add(ob,0,3.9,4.7,g);
 [[-3.5],[3.5]].forEach(([x])=>{B(1.6,.1,1.6,'#4a2f1a',x,.85,6.6,g);C(.08,.08,.8,'#222',x,.45,6.6,g,6);[-1.1,1.1].forEach(dx=>{C(.3,.3,.1,'#1e5a3a',x+dx,.55,6.6,g,8)})});
 B(.9,.9,.9,'#2d7a4a',-7.2,.45,5.8,g);S(.7,'#58a868',-7.2,1.3,5.8,g);B(.9,.9,.9,'#2d7a4a',7.2,.45,5.8,g);S(.7,'#58a868',7.2,1.3,5.8,g);
 solidBox(cx,cz,6.4,5);tree(cx-9,cz+2,.9);tree(cx+9,cz+2,.9);lamp(cx-7,cz+8);lamp(cx+7,cz+8);
 act(cx-4.6,cz+6.4,3.4,'☕ MENDA COFFEEに入る',()=>enterRoom('sbx',[cx-4.6,cz+7]))}
function buildSbx(){const Y=1500,rm='sbx',g=roomShell(Y,24,16,4.6,'#7a5a3a','#3a2a20','#2b2018'),R={g,y:Y,b:[-11.2,11.2,-7.2,7.2],spawn:[0,5.8],walls:[],h:4.4};
 B(24.4,4.6,.15,'#244a36',0,2.3,-7.95,g);
 B(10,3,.12,'#1b1612',0,2.5,-7.8,g);const mb=lbl('☕ MENU  ラテ・モカ・フラペ・ティー',560,52,26,'#1b1612','#ffe9b0');add(mb,0,3.7,-7.7,g);
 for(let k=0;k<6;k++){const s=lbl(['☕ ラテ','🍫 モカ','🥤 フラペ','🍵 ティー','🍪 クッキー','🥪 サンド'][k],140,34,20,'#2b2018','#fff');add(s,-6.2+k*2.5,2.6,-7.7,g)}
 B(14,1.15,1.5,'#3a281a',0,.58,-4.6,g);B(14.4,.14,1.8,'#d8b078',0,1.2,-4.6,g);R.walls.push([-7.2,7.2,-5.4,-3.8]);
 B(1.4,.7,.8,'#bfc4c8',-4,1.6,-5,g);B(.6,.9,.6,'#8a9096',-4.8,1.7,-5,g);C(.18,.18,.3,'#222',-3.4,1.4,-4.6,g,8);
 B(3,1,1,'#bfe9ff',3.8,1.6,-4.4,g,{transparent:true,opacity:.45});[0,1,2].forEach(k=>{const s=esp(['🍰','🥐','🍪'][k]);s.position.set(2.8+k*1,1.65,-4.4);s.scale.set(.55,.55,1);g.add(s)});
 for(let k=0;k<5;k++){const x=-8+k*4;C(.03,.03,1.8,'#111',x,3.7,-1,g,4);const sp=S(.45,'#ffd89a',x,2.7,-1,g,{emissive:'#ffc060',emissiveIntensity:1.1});const pl=new TH.PointLight('#ffcf8a',.5,9);pl.position.set(x,2.6,-1);g.add(pl)}
 for(let k=0;k<4;k++)[-1,1].forEach(s=>{B(.4,.1,.4,'#222',-6+k*4,.1,-3.4+s*0,g,{})});
 [[-7,2],[-1,3.4],[5,2.4],[8.5,-.5]].forEach(([x,z])=>{B(1.5,.08,1.5,'#d8b078',x,.82,z,g);C(.06,.06,.8,'#222',x,.4,z,g,6);C(.5,.5,.06,'#3a281a',x,.03,z,g,10);[[-1.1,0],[1.1,0]].forEach(([dx,dz])=>{C(.28,.28,.12,'#1e5a3a',x+dx,.55,z+dz,g,8);C(.04,.04,.5,'#222',x+dx,.28,z+dz,g,4)});R.walls.push([x-.8,x+.8,z-.8,z+.8]);const s=esp('☕');s.position.set(x,1.1,z);s.scale.set(.4,.4,1);g.add(s)});
 B(7,.8,1.6,'#2d7a4a',-8,.4,-6.4,g);B(7,1,.35,'#256240',-8,1.1,-7.2,g);R.walls.push([-11.5,-4.5,-7.2,-5.6]);
 B(6,.8,1.6,'#b8794a',8,.4,-6.4,g);B(6,1,.35,'#9a603a',8,1.1,-7.2,g);R.walls.push([5,11,-7.2,-5.6]);
 [[-10.3,4.5],[10.3,4.5],[-10.3,-1.5],[10.3,-1.5]].forEach(([x,z])=>{C(.5,.4,.8,'#6a4a2e',x,.4,z,g,8);S(.8,'#58a868',x,1.3,z,g)});
 for(let k=0;k<4;k++)B(2.6,1.7,.12,'#bfe9ff',-8+k*5.3,2.5,7.9,g,{transparent:true,opacity:.5,emissive:'#ffd8a0',emissiveIntensity:.3});
 const bar=[seated(g,'バリスタ',2,-1.5,0,-6.0,0),seated(g,'バリスタ',4,1.5,0,-6.0,0)];
 exitSign(g,R,rm,0,7.9,0,'でぐち');
 roomLights(g,[[-7,3.6,0],[0,3.6,0],[7,3.6,0]],'#ffd9a0',.75,28);
 IA.push({x:0,z:-2.4,r:3.6,text:'☕ ちゅうもんする(ドリンク・おかし)',fn:()=>openShop('sbx'),show:inRoom(rm)});
 let bt=3;ANI.push((t,dt)=>{if(inRoom(rm)()){bt-=dt;if(bt<0){bt=rnd(6,12);bubble(pick(bar),pick(['いらっしゃいませ☕','ラテ いかがですか?','フラペ おすすめです','ごゆっくりどうぞ']))}}});
 roomCrowd(g,R,rm,4,[-9,9],[-2,6],60,['いいにおい…','ラテ おいしい','まったり〜','ここ すき!']);
 return R}
RBUILD.sbx=buildSbx;RMSG.sbx='☕ MENDA COFFEEへ ようこそ(おしゃれカフェ)';PLACES.push(['☕ メンダコーヒー',-28,30]);

/* ================= 電柱 + ポスター(エディターつき・町にくる人にも見える) ================= */
const POLES=[[53,-29,PI/2],[67,-13,-PI/2],[53,3,PI/2],[67,19,-PI/2],[53,35,PI/2],[-8,41,0],[8,41,0],[-18,62,0],[18,62,0],[-36,36,PI/2]];
const WIRES=[[0,2],[2,4],[1,3],[5,6],[7,8]];
const PO={o:'',v:{},bd:[],t:0,ch:0};
function poBlank(k,own){const b=PO.bd[k];if(!b)return;const c=b.c.getContext('2d');c.fillStyle='#f6edd2';c.fillRect(0,0,256,358);c.strokeStyle='#c9b27a';c.lineWidth=6;c.strokeRect(5,5,246,348);c.fillStyle='#8a6a30';c.textAlign='center';c.font='bold 30px sans-serif';c.fillText('📋 ポスター',128,140);c.font='20px sans-serif';c.fillText(own?'じぶんの ポスターを':'まだ はられて',128,190);c.fillText(own?'はろう!(おして)':'いません',128,220);c.textAlign='left';b.tx.needsUpdate=true;b.has=0}
function poSet(k,img){const b=PO.bd[k];if(!b)return;const im=new Image();im.onload=()=>{try{b.c.getContext('2d').drawImage(im,0,0,256,358);b.tx.needsUpdate=true;b.has=1;b.src=img}catch(e){}};im.src=img}
function polesBuild(){
 POLES.forEach(([x,z,ry],k)=>{const g=G(x,0,z);g.rotation.y=ry;
  C(.16,.21,8,'#7a6a58',0,4,0,g,8);B(2.6,.14,.14,'#5a4a38',0,7.5,0,g);B(2,.12,.12,'#5a4a38',0,6.9,0,g);[-1.1,0,1.1].forEach(dx=>S(.09,'#d8e8f0',dx,7.68,0,g));
  C(.42,.42,.9,'#8a929a',.5,6.1,0,g,10);B(.5,.14,.14,'#444',.5,5.6,0,g);
  B(1.8,2.5,.07,'#e8dcc0',0,2.9,.2,g);
  const c=document.createElement('canvas');c.width=256;c.height=358;let tx=null,mesh=null;
  try{tx=new TH.CanvasTexture(c);mesh=new TH.Mesh(new TH.PlaneGeometry(1.6,2.24),new TH.MeshBasicMaterial({map:tx,side:2}));add(mesh,0,2.9,.25,g)}catch(e){tx={needsUpdate:0}}
  PO.bd[k]={c,tx,mesh,has:0};poBlank(k,1);
  IA.push({x:x+Math.sin(ry)*2.2,z:z+Math.cos(ry)*2.2,r:2.6,get text(){return TW.o==me.id?'📋 でんちゅうの ポスターを はる/かえる':'📋 ポスターを みる'},fn:()=>TW.o==me.id?posterEdit(k):posterView(k),show:()=>!(M&&M.kind=='room')&&!TW.in})});
 WIRES.forEach(([a,b])=>{const p=POLES[a],q=POLES[b],dx=q[0]-p[0],dz=q[1]-p[1],L=Math.hypot(dx,dz),w=B(L,.04,.04,'#222',(p[0]+q[0])/2,7.55,(p[1]+q[1])/2);w.rotation.y=-Math.atan2(dz,dx)})}
function poMsg(m){if(m.o!==TW.o)return;if(PO.o!==m.o){PO.o=m.o;PO.v={};PO.bd.forEach((b,k)=>poBlank(k,TW.o==me.id))}
 const l=m.l||{};if(!m.part)PO.bd.forEach((b,k)=>{if(!(k in l)&&PO.v[k]!=null){delete PO.v[k];poBlank(k,TW.o==me.id)}});
 for(const k in l){const d=l[k];if(d==null){delete PO.v[k];poBlank(+k,TW.o==me.id);continue}PO.v[k]=d.v;if(d.img)poSet(+k,d.img)}}
ANI.push((t,dt)=>{if(!TW.on||!me)return;PO.t-=dt;if(PO.o!==TW.o&&!PO.ch){PO.ch=1;PO.t=.6}if(PO.t<=0){PO.t=PO.o!==TW.o?1.5:8;PO.ch=0;send({t:'tp_po',vs:PO.v})}});
function posterView(k){const b=PO.bd[k];panel('📋 ポスター',pn=>{if(b&&b.has&&b.src){const im=el('img','display:block;margin:0 auto;max-width:min(80vw,300px);border-radius:8px');im.src=b.src;pn.append(im)}else pn.append(el('div','text-align:center;padding:20px;color:#cde','まだ ポスターは はられていません'));pn.append(el('div','text-align:center;font-size:13px;color:#9fd;margin-top:6px',esc(TW.o)+' さんの 町'))})}
const PE={bg:'#fff3c4',tc:'#222',img:null,title:'',cap:'',stk:[],pick:'⭐'};
function peDraw(cv){const c=cv.getContext('2d');c.fillStyle=PE.bg;c.fillRect(0,0,256,358);c.strokeStyle='#0003';c.lineWidth=6;c.strokeRect(3,3,250,352);
 if(PE.img){const w=PE.img.width,h=PE.img.height,ar=232/190,sa=w/h;let sx=0,sy=0,sw=w,sh=h;if(sa>ar){sw=h*ar;sx=(w-sw)/2}else{sh=w/ar;sy=(h-sh)/2}c.drawImage(PE.img,sx,sy,sw,sh,12,62,232,190)}else{c.fillStyle='#0001';c.fillRect(12,62,232,190)}
 c.fillStyle=PE.tc;c.textAlign='center';c.font='bold 26px sans-serif';peWrap(c,PE.title||'タイトル',128,40,236,28,2);c.font='16px sans-serif';peWrap(c,PE.cap||'せつめい',128,278,236,20,3);c.textAlign='left';
 PE.stk.forEach(s=>{c.font='34px serif';c.textAlign='center';c.fillText(s[0],s[1],s[2]+12);c.textAlign='left'})}
function peWrap(c,t,x,y,mw,lh,ml){let line='',n=0;for(const ch of String(t)){if(c.measureText(line+ch).width>mw){if(++n>=ml)break;c.fillText(line,x,y);y+=lh;line=ch}else line+=ch}c.fillText(line,x,y)}
function posterEdit(k){PE.stk=[];PE.title='';PE.cap='';PE.img=null;
 panel('📋 ポスターエディター(電柱'+(k+1)+')',pn=>{
  const cv=el('canvas','display:block;margin:0 auto;width:min(60vw,216px);border-radius:6px;background:#fff;touch-action:none');cv.width=256;cv.height=358;pn.append(cv);const rd=()=>peDraw(cv);rd();
  cv.onclick=e=>{const r=cv.getBoundingClientRect();PE.stk.push([PE.pick,(e.clientX-r.left)/r.width*256,(e.clientY-r.top)/r.height*358]);if(PE.stk.length>30)PE.stk.shift();rd()};
  const inp=(ph,fn,max)=>{const i=el('input','width:100%;margin:3px 0;font-size:15px;padding:5px;border-radius:8px;box-sizing:border-box');i.placeholder=ph;i.maxLength=max;i.oninput=()=>{fn(i.value);rd()};['keydown','keyup','keypress'].forEach(ev=>i.addEventListener(ev,e=>e.stopPropagation()));return i};
  pn.append(inp('タイトル(20字まで)',v=>PE.title=v,20),inp('せつめい(60字まで)',v=>PE.cap=v,60));
  const fi=el('input','margin:4px 0;font-size:13px;max-width:100%');fi.type='file';fi.accept='image/*';fi.onchange=()=>{const f=fi.files&&fi.files[0];if(!f)return;if(f.size>12e6)return tick('画像が大きすぎます');const fr=new FileReader();fr.onload=()=>{const im=new Image();im.onload=()=>{PE.img=im;rd()};im.onerror=()=>tick('画像を読めませんでした');im.src=fr.result};fr.readAsDataURL(f)};
  pn.append(el('div','font-size:13px;color:#9fd;margin-top:4px','🖼 画像をアップロード'),fi);
  const sw=el('div','display:flex;gap:4px;flex-wrap:wrap;margin:4px 0;align-items:center','背景:');['#fff3c4','#ffd6e0','#d6f0ff','#d9f5d0','#e4d6ff','#222','#ffffff'].forEach(c=>{const b=el('button','width:30px;height:30px;border-radius:50%;border:2px solid #fff;background:'+c);b.onclick=()=>{PE.bg=c;PE.tc=c=='#222'?'#fff':'#222';rd()};sw.append(b)});pn.append(sw);
  const st=el('div','display:flex;gap:2px;flex-wrap:wrap;margin:4px 0;align-items:center','スタンプ(えらんで ポスターを タップ):');['⭐','❤️','🐙','🌸','🎵','🍰','☀️','🎉','🔥','👍','🐟','🏮'].forEach(e=>{const b=el('button','font-size:22px;padding:2px 5px',e);b.onclick=()=>{PE.pick=e;tick('スタンプ '+e+' を ポスターに タップ')};st.append(b)});pn.append(st);
  const bs=el('div','display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:8px');
  bs.append(btn('↩ スタンプけす',()=>{PE.stk.pop();rd()},'g'),btn('✅ はる',()=>{let q=.8,d=cv.toDataURL('image/jpeg',q);while(d.length>60000&&q>.3){q-=.1;d=cv.toDataURL('image/jpeg',q)}if(d.length>65000)return tick('画像が大きすぎます');send({t:'tp_post',k,img:d});closePanel()},'r'),btn('🗑 はがす',()=>{send({t:'tp_podel',k});closePanel()},'g'));pn.append(bs)})}
/* ================= 自由配置(いえ・き・ふんすい など) ================= */
const OBJS=[['🏠','あかい やねの いえ'],['🏡','みどりの いえ'],['🏘️','おおきな いえ(2かい)'],['🏪','ちいさな おみせ'],['🌳','き'],['🌸','さくら'],['⛲','ふんすい'],['🪑','ベンチ'],['💡','がいとう'],['🌷','はなだん'],['🧱','へい'],['⛺','テント'],['🏮','ちょうちん'],['🗿','せきぞう'],['🎪','カラフルな テント'],['🪧','かんばん']];
const OBG={g:null,key:''};
function mkOb(ty,g){const N=(w,h,d,c,x,y,z,o)=>B(w,h,d,c,x,y,z,g,o);
 if(ty<=2){const w=ty==2?5:3.6,h=ty==2?5.6:3,cl=[['#f3e6c8','#d9442c'],['#d9f0c8','#3a8f4a'],['#fff3e0','#4a6fd0']][ty];N(w,h,w,cl[0],0,h/2,0);K(w*.82,2.2,cl[1],0,h+1.1,0,g,4).rotation.y=PI/4;N(.9,1.7,.1,'#6b4a2b',0,.85,w/2+.03);N(.9,.9,.1,'#9fd8ff',-w/3,h*.6,w/2+.03,{emissive:'#ffe8a0',emissiveIntensity:.3});N(.9,.9,.1,'#9fd8ff',w/3,h*.6,w/2+.03,{emissive:'#ffe8a0',emissiveIntensity:.3});if(ty==2){N(w+.2,.2,w+.2,'#fff',0,3,0)}}
 else if(ty==3){N(4.4,2.8,3,'#fff0d8',0,1.4,0);N(4.8,.3,3.4,'#e8588a',0,2.95,0);for(let i=0;i<4;i++)N(1.2,.4,1.2,i%2?'#fff':'#e8588a',-1.8+i*1.2,2.5,1.6,{});N(1.4,1.8,.1,'#6b4a2b',0,.9,1.52)}
 else if(ty==4){C(.3,.4,2,'#7a5230',0,1,0,g,6);K(1.7,3.6,'#2f8f4a',0,3.8,0,g,8)}
 else if(ty==5){C(.3,.4,2,'#7a5230',0,1,0,g,6);S(1.9,'#ffb3cc',0,3.4,0,g)}
 else if(ty==6){C(2.4,2.6,.7,'#cfd6dd',0,.35,0,g,20);C(2.1,2.1,.72,'#5cc4f0',0,.38,0,g,20,{transparent:true,opacity:.85});C(.3,.4,1.6,'#d5dbe2',0,1.3,0,g,10);C(1,1.1,.3,'#cfd6dd',0,2.2,0,g,14)}
 else if(ty==7){N(2.2,.16,.7,'#b07a42',0,.55,0);N(2.2,.7,.12,'#9a6a38',0,.95,-.3);[-1,1].forEach(s=>N(.12,.55,.6,'#555',s*1,.28,0))}
 else if(ty==8){C(.1,.14,4,'#445',0,2,0,g,8);S(.38,'#ffe9a0',0,4.15,0,g,{emissive:'#ffd060',emissiveIntensity:.9})}
 else if(ty==9){N(2,.35,1.2,'#8a6a4a',0,.18,0);for(let i=0;i<10;i++)S(.18,['#ff6b9a','#ffd23f','#ff9f45','#fff','#c77dff'][i%5],-.8+(i*.37)%1.7,.5,-.4+(i*.23)%.8,g)}
 else if(ty==10){for(let i=0;i<6;i++)N(.14,1.1,.14,'#e8d9b8',-1.25+i*.5,.55,0);N(3,.1,.1,'#e8d9b8',0,.85,0);N(3,.1,.1,'#e8d9b8',0,.4,0)}
 else if(ty==11){K(3,2.6,'#e8a020',0,1.5,0,g,4).rotation.y=PI/4;N(.1,1.3,.1,'#6b4a2b',0,.65,0);N(1.6,1.2,.05,'#3a2a20',0,.6,1.35)}
 else if(ty==12){for(let i=0;i<5;i++){S(.28,'#ff6a3a',-1.6+i*.8,2.6+Math.sin(i*1.2)*.1,0,g,{emissive:'#ff8a50',emissiveIntensity:.9})}C(.08,.08,2.6,'#6b4a2b',-1.9,1.3,0,g,6);C(.08,.08,2.6,'#6b4a2b',1.9,1.3,0,g,6)}
 else if(ty==13){N(1.2,.5,1.2,'#9a9a9a',0,.25,0);N(.9,2,.9,'#aaa',0,1.5,0);S(.55,'#b4b4b4',0,2.9,0,g)}
 else if(ty==14){C(.1,3.6,3.5,'#e8302c',0,1.75,0,g,12);K(3.4,2,'#ffd23f',0,4.8,0,g,12);for(let i=0;i<6;i++)C(.1,3.62,3.52,i%2?'#fff':'#2d6fe0',0,1.75,0,g,12).rotation.y=i*PI/6;S(.2,'#ff4d7d',0,5.9,0,g)}
 else if(ty==15){C(.08,.1,2,'#6b4a2b',0,1,0,g,6);N(1.8,1,.1,'#f2d9a0',0,2.1,0);N(1.9,.1,.12,'#8a5a30',0,2.62,0);N(1.9,.1,.12,'#8a5a30',0,1.6,0)}}
function obList(){const t=TW.o==me.id?me.town:TW.vt;return (t&&t.ob)||[]}
function obRefresh(force){const l=obList(),k=JSON.stringify(l)+TW.o;if(k==OBG.key&&!force)return;OBG.key=k;
 if(!OBG.g)OBG.g=G(0,0,0);else OBG.g.children.slice().forEach(c=>OBG.g.remove(c));
 l.forEach(([ty,x,z,ro])=>{try{const g=G(x,0,z,OBG.g);g.rotation.y=ro;mkOb(ty,g)}catch(e){}})}
ANI.push((t,dt)=>{if(!TW.on||!me)return;OBG.t=(OBG.t||0)-dt;if(OBG.t>0)return;OBG.t=.5;obRefresh()});
let obT=0;function obSave(l){me.town=me.town||{p:[],f:{}};me.town.ob=l.map(a=>a.slice());obRefresh();clearTimeout(obT);obT=setTimeout(()=>send({t:'tp_ob',l}),400)}
function obFront(){const a=TW.cy||0;return[Math.round((TW.x-Math.sin(a)*3)*2)/2,Math.round((TW.z-Math.cos(a)*3)*2)/2]}
function placePanel(){if(TW.o!=me.id)return tick('おけるのは じぶんの町だけです');if(TW.in||M)return tick('そとで つかってね');
 panel('🏗 じゆうに おく(いえ・き・ふんすい など)',pn=>{const l=(me.town&&me.town.ob)?me.town.ob.map(a=>a.slice()):[];
  pn.append(el('div','font-size:13px;color:#9fd;margin-bottom:6px','えらぶと いま立っている ところの 前に おけます('+l.length+'/40)'));
  const gr=el('div','display:grid;grid-template-columns:repeat(4,1fr);gap:4px');OBJS.forEach(([e,n],ty)=>{const b=btn(e+'<br><small>'+n+'</small>',()=>{if(l.length>=40)return tick('おけるのは 40こまでです');const [x,z]=obFront();l.push([ty,x,z,(TW.cy||0)+PI]);obSave(l);placePanel()},'s','min-width:0;padding:4px;font-size:22px;line-height:1.1');gr.append(b)});pn.append(gr);
  if(l.length){pn.append(el('div','margin:8px 0 2px;font-weight:700','おいたもの'));l.forEach((a,i)=>{pn.append(row(OBJS[a[0]][0],OBJS[a[0]][1],'('+Math.round(a[1])+', '+Math.round(a[2])+')',[btn('⟲',()=>{a[3]=(a[3]+PI/4)%(2*PI);obSave(l);placePanel()},'s','min-width:36px'),btn('📍',()=>{const [x,z]=obFront();a[1]=x;a[2]=z;obSave(l);placePanel()},'s','min-width:36px'),btn('🗑',()=>{l.splice(i,1);obSave(l);placePanel()},'g','min-width:36px')]))})}
 },{k:'place'})}
function tp15Init(){UI.col.append(btn('🏗 おく',()=>placePanel(),'s'))}

/* ================= 夏祭り(夏の日の夕方〜夜、ひろばの南に屋台が出る) ================= */
const FEST={g:null,on:0,fw:[],ft:0,crowd:[]};
const FSTALL=[['🐙','たこやき','#e8302c',-18,70,PI/2],['🍭','わたあめ','#ff7fa8',-18,78,PI/2],['🍧','かき氷','#2d8fe0',-18,86,PI/2],['🍌','チョコバナナ','#8a5a30',18,70,-PI/2],['🦑','やきいか','#e8a020',18,78,-PI/2],['🎈','ヨーヨー','#8e5be0',18,86,-PI/2],['🐟','きんぎょすくい','#2d8fe0',0,89,PI]];
function festBuild(){const g=FEST.g=G(0,0,0);g.visible=false;
 flat(40,28,'#d9cba0',0,77,.047);
 /* やぐら */
 const y=G(0,0,77,g);[[-2,-2],[2,-2],[-2,2],[2,2]].forEach(([x,z])=>B(.4,3,.4,'#8a5a30',x,1.5,z,y));B(5,.4,5,'#a0703c',0,3.1,0,y);B(5.4,.3,5.4,'#e8302c',0,3.5,0,y);
 for(let i=0;i<8;i++)B(.6,1.2,.1,i%2?'#fff':'#e8302c',-2.2+i*.64,3.4+.9,2.6,y);
 K(4.2,1.6,'#6a3a20',0,6.2,0,y,4).rotation.y=PI/4;[-2.1,2.1].forEach(x=>[-2.1,2.1].forEach(z=>C(.1,.1,2.4,'#6b4a2b',x,4.9,z,y,6)));
 const dr=esp('🥁');dr.position.set(0,4.6,0);dr.scale.set(2,2,1);y.add(dr);const ys=lbl('🏮 なつまつり',300,56,32,'#c8324af2','#fff');add(ys,0,8.4,0,y);ys.scale.multiplyScalar(1.3);
 /* ちょうちんの ひも */
 [[-18,0],[0,-1],[18,0]].forEach(([x0,dz],r)=>{});
 for(let r=0;r<3;r++){const z=66+r*10;for(let i=0;i<14;i++){const x=-18+i*36/13,s=S(.24,['#ff6a3a','#ffd23f','#ff4d7d'][i%3],x,5.6+Math.sin(i*.5)*.2-Math.abs(i-6.5)*.05,z,g,{emissive:['#ff6a3a','#ffd23f','#ff4d7d'][i%3],emissiveIntensity:.9})}}
 /* 屋台 */
 FSTALL.forEach(([e,n,c,x,z,ry],i)=>{const s=G(x,0,z,g);s.rotation.y=ry;B(5,.2,3,'#d9b27a',0,.1,0,s);B(4.6,1,1.2,'#8a5a30',0,.6,1.1,s);B(4.8,.1,1.5,'#e8cfa0',0,1.15,1.1,s);[-2.2,2.2].forEach(dx=>B(.15,3.2,.15,'#6b4a2b',dx,1.6,1.7,s));
  const aw=G(0,3.3,1.5,s);aw.rotation.x=.45;for(let k=0;k<6;k++)B(.8,.1,2,k%2?'#fff':c,-2+k*.8,0,0,aw);
  const sg=lbl(e+' '+n,230,48,26,c+'f2','#fff');add(sg,0,4.2,2.2,s);const sp=esp(e);sp.position.set(0,1.9,1.1);sp.scale.set(.9,.9,1);s.add(sp);
  const v=fakeAv('てんいん',i+60);v.position.set(0,0,-.2);s.add(v);let bt=rnd(1,8);ANI.push((t,dt)=>{if(!FEST.on)return;bt-=dt;if(bt<0){bt=rnd(9,18);if(near(x,z,24))bubble(v,pick(['いらっしゃい!','おいしいよ!','まつりだよ〜!','1つ どう?']))}});
  const ia={x:x-Math.sin(ry)*3.4,z:z-Math.cos(ry)*3.4,r:2.4,text:e+' '+n+'(なつまつりの 屋台)',fn:()=>openShop('fest'),show:()=>FEST.on&&!(M&&M.kind=='room')&&!TW.in};IA.push(ia)});
 /* ゆかたの お客さん */
 for(let i=0;i<10;i++){const a=fakeAv('おきゃくさん',i+80);const n={g:a,x:rnd(-14,14),z:rnd(70,86),tx:0,tz:0,w:rnd(0,4)};a.position.set(n.x,0,n.z);g.add(a);FEST.crowd.push(n)}
 ANI.push((t,dt)=>{if(!FEST.on)return;FEST.crowd.forEach(n=>{n.w-=dt;const dx=n.tx-n.x,dz=n.tz-n.z,d=Math.hypot(dx,dz);if(n.w<=0&&d<.4){n.tx=rnd(-15,15);n.tz=rnd(70,87);n.w=rnd(1,5);if(Math.random()<.2&&near(n.x,n.z,24))bubble(n.g,pick(['わーい','はなび まだかな','たこやき たべよ','ゆかた にあう?']))}else if(d>.4){const s=1.6*dt;n.x+=dx/d*s;n.z+=dz/d*s;n.g.rotation.y=Math.atan2(dx,dz)}n.g.position.set(n.x,Math.abs(Math.sin(t/200+n.x))*.04,n.z)})})}
function festBurst(){const p=FEST.fw.find(b=>!b.on);if(!p)return;p.on=1;p.t=0;const x=rnd(-14,14),z=rnd(70,84),y=rnd(18,26),c=pick(['#ff5a8a','#ffe45a','#5af0ff','#9a7aff','#7aff9a']);p.cx=x;p.cy=y;p.cz=z;p.ms.forEach(m=>{if(m.material&&m.material.color&&m.material.color.set)m.material.color.set(c);m.visible=true})}
function festFwBuild(){for(let b=0;b<4;b++){const g=G(0,0,0,FEST.g),ms=[];for(let i=0;i<26;i++){try{ms.push(S(.28,'#fff',0,-99,0,g,{emissive:'#ffffff',emissiveIntensity:1,transparent:true,opacity:1}))}catch(e){}}ms.forEach(m=>m.visible=false);FEST.fw.push({g,ms,on:0,t:0,cx:0,cy:0,cz:0})}}
ANI.push((t,dt)=>{if(!FEST.g||!TW.on)return;FEST.k=(FEST.k||0)-dt;
 if(FEST.k<=0){FEST.k=1;let on=0;try{const h=gHour();on=seasonIdx()==1&&h>=15&&h<23&&!(M&&M.kind=='room')&&!TW.in}catch(e){}if(on!=FEST.on){FEST.on=on;FEST.g.visible=!!on;if(on)tick('🏮 なつまつりが はじまりました!(ひろばの南の 屋台)')}}
 if(!FEST.on){return}
 const h=gHour();if(h>=20&&h<22.5){FEST.ft-=dt;if(FEST.ft<=0){FEST.ft=rnd(1.2,3);festBurst()}}
 FEST.fw.forEach(b=>{if(!b.on)return;b.t+=dt;const k=b.t/2.2;if(k>=1){b.on=0;b.ms.forEach(m=>m.visible=false);return}
  b.ms.forEach((m,i)=>{const a=i/b.ms.length*6.283,r=k*9,ph=i%2?.6:1;m.position.set(b.cx+Math.cos(a)*r*ph,b.cy+Math.sin(a)*r*ph-k*k*6,b.cz+Math.sin(a*3)*2*k);if(m.material)m.material.opacity=Math.max(0,1-k)})})});

/* ================= スマホコントローラー(ホスト側) =================
   スマホで pad.html を開き、6桁コードでつなぐ。左スティックで歩く、右のボタンで「のる/はいる」、
   メニューで上・右のボタン、ワープ(どこへ行く)、くるま(どれに乗る) を使える。 */
const PD={code:'',on:0,last:'',hb:0,t:0,joy:0};
function padBtns(){const out=[],seen=new Set();let bs=[];try{bs=[...TW.ui.querySelectorAll('button')]}catch(e){}
 const skip=[UI.pn,TW.pn,TW.mn,UI.ab].filter(Boolean);
 bs.forEach(b=>{if(b===PD.btn||!b.offsetParent||skip.some(p=>p.contains(b)))return;const t=(b.textContent||'').trim();if(!t||seen.has(t))return;seen.add(t);out.push([t,b])});return out}
function padData(){const go=UI.ab&&UI.ab.style.display!='none'&&UI.go&&UI.go.style.display!='none'?UI.go.textContent:'';
 return{t:'pad_ui',go,stop:UI.stop&&UI.stop.style.display!='none'?UI.stop.textContent:'',btns:padBtns().map(a=>a[0]).filter(x=>!/📱/.test(x)),places:PLACES.map(p=>p[0]),cars:(ST.cars||[]).map(id=>{const c=ST.cat&&ST.cat.cars&&ST.cat.cars[id];return c?[id,c.icon+' '+c.name]:null}).filter(Boolean),inroom:!!(M&&M.kind=='room'),o:TW.o}}
function padIn(m){PD.t=performance.now();
 if(m.k=='joy'){TW.joy=[Math.max(-1,Math.min(1,+m.x||0)),Math.max(-1,Math.min(1,+m.y||0))];PD.joy=(TW.joy[0]||TW.joy[1])?1:0}
 else if(m.k=='cam'){TW.cy+=Math.max(-3,Math.min(3,+m.d||0))*.12}
 else if(m.k=='go'){if(UI.go&&UI.go.style.display!='none')UI.go.click()}
 else if(m.k=='stop'){if(UI.stop&&UI.stop.style.display!='none')UI.stop.click()}
 else if(m.k=='btn'){const b=padBtns().filter(a=>!/📱/.test(a[0]))[+m.i];if(b)b[1].click()}
 else if(m.k=='warp'){const p=PLACES[+m.i];if(p){endMode(true);TW.x=p[1];TW.z=p[2];TW.ax=TW.x;TW.az=TW.z;TW.in=null;closePanel()}}
 else if(m.k=='car'){if((ST.cars||[]).includes(m.id)){closePanel();driveStart(m.id)}}}
function padMsg(m){if(m.t=='pad_code'){PD.code=m.code;padPanel()}else if(m.t=='pad_state'){PD.on=m.on;if(!m.on){TW.joy=[0,0];PD.joy=0}tick(m.on?'📱 スマホがつながりました':'📱 スマホが切れました');PD.last='';if(PD.pn)padPanel()}else if(m.t=='pad_in')padIn(m)}
function padPanel(){panel('📱 スマホ コントローラー',pn=>{
 pn.append(el('div','font-size:14px;line-height:1.6;margin-bottom:6px','スマホで、このゲームのアドレスの後ろに <b>/pad.html</b> をつけて開き、下のコードを入れます。<br><small style="color:#9fd">同じネット(Wi-Fi)でも、インターネット越しでもOK。Bluetoothそのものではなく、サーバー経由でつながります</small>'));
 pn.append(el('div','font-size:42px;font-weight:900;letter-spacing:6px;text-align:center;margin:8px 0;color:#ffe98a',PD.code||'…'));
 pn.append(el('div','text-align:center;font-size:15px',PD.on?'✅ スマホ つながっています':'⏳ スマホを まっています'));
 const b=el('div','display:flex;gap:6px;justify-content:center;margin-top:8px');b.append(btn('🔄 新しいコード',()=>{send({t:'pad_host'})},'s'),btn('切断',()=>{send({t:'pad_off'});PD.code='';PD.on=0;closePanel()},'g'));pn.append(b);PD.pn=1},{k:'pad'})}
function padUI(){PD.btn=btn('📱 スマホ操作',()=>{if(PD.code)padPanel();else send({t:'pad_host'})},'s');UI.col.append(PD.btn)}
ANI.push((t,dt)=>{if(!TW.on||!PD.code)return;PD.hb-=dt;if(PD.hb<=0){PD.hb=.4;const d=padData(),j=JSON.stringify(d);if(PD.on&&(j!=PD.last||(PD.k=(PD.k||0)+1)%12==0)){PD.last=j;send(d)}}
 if(PD.joy&&performance.now()-PD.t>900){TW.joy=[0,0];PD.joy=0}});

/* ================= 占いや / スクールバス / パソコン(はいしん) / めんチューブ ================= */
/* ---------- 占いや ---------- */
const URA={x:-34,z:40};
function uraOut(){const cx=URA.x,cz=URA.z,g=G(cx,0,cz);flat(14,12,'#c9b8e0',cx,cz+1,.045);
 K(7,5,'#6a3a9a',0,2.5+2.5,0,g,8);C(6.4,6.4,4.2,'#8a56c0',0,2.1,0,g,8);B(2.6,3.2,.2,'#2a1040',0,1.6,5.5,g);
 for(let i=0;i<8;i++)S(.2,'#ffe45a',Math.cos(i*.785)*3.2,4.3,Math.sin(i*.785)*3.2,g,{emissive:'#ffd23f',emissiveIntensity:.9});
 const e=esp('🔮');e.position.set(0,3.2,5.8);e.scale.set(2,2,1);g.add(e);const sg=lbl('🔮 占いや メンダ',300,56,30,'#4a1f78f2','#ffe98a');add(sg,0,7.4,0,g);sg.scale.multiplyScalar(1.1);
 act(cx,cz+7,3.2,'🔮 占いやに入る',()=>enterRoom('ura',[cx,cz+8]))}
function buildUra(){const Y=1600,rm='ura',g=roomShell(Y,14,12,4.2,'#2a1840','#4a2a70','#1b0f2a'),R={g,y:Y,b:[-6.2,6.2,-5.2,5.2],spawn:[0,4],walls:[],h:4};
 for(let i=0;i<30;i++)S(.06,'#fff',rnd(-6,6),rnd(3,4.1),rnd(-5.5,-4),g,{emissive:'#fff',emissiveIntensity:1});
 B(4,.9,1.8,'#5a2f8a',0,.45,-1.5,g);B(4.2,.1,2,'#c9a0ff',0,.95,-1.5,g);S(.5,'#8ae8ff',0,1.5,-1.5,g,{emissive:'#5ac8ff',emissiveIntensity:.9,transparent:true,opacity:.8});R.walls.push([-2.2,2.2,-2.5,-.5]);
 const f=seated(g,'うらないし',3,0,0,-3,0);
 [[-4,3],[4,3],[-4,-3.5],[4,-3.5]].forEach(([x,z])=>{C(.1,.1,2,'#555',x,1,z,g,6);S(.4,'#ffd89a',x,2.2,z,g,{emissive:'#ffc060',emissiveIntensity:1})});
 const pl=new TH.PointLight('#c8a0ff',.8,20);pl.position.set(0,3.2,0);g.add(pl);
 exitSign(g,R,rm,0,5.1,0,'でぐち');
 IA.push({x:0,z:-.4,r:3.2,text:'🔮 きょうの うらない',fn:()=>fortune(),show:inRoom(rm)});
 let bt=3;ANI.push((t,dt)=>{if(inRoom(rm)()){bt-=dt;if(bt<0){bt=rnd(7,13);bubble(f,pick(['みえます…みえます…','きょうの うんせいは…','こちらへ どうぞ🔮']))}}});
 return R}
RBUILD.ura=buildUra;RMSG.ura='🔮 占いやへ ようこそ';PLACES.push(['🔮 うらないや',-34,46]);
function fortune(){const d=new Date(Date.now()+9*36e5),key=d.getUTCFullYear()*400+d.getUTCMonth()*32+d.getUTCDate();let h=key;for(const c of String(me.id))h=(h*31+c.charCodeAt(0))>>>0;const r=n=>{h=(h*1103515245+12345)>>>0;return h%n};
 const L=[['だいきち','✨',3],['きち','😊',4],['ちゅうきち','🙂',3],['しょうきち','😌',2],['すえきち','🤔',1]],lv=[0,1,1,2,2,3,3,4][r(8)];
 const it=['メンダコの ぬいぐるみ','あたたかい のみもの','ふるい ともだち','あかい くつ','ひかる ほし','おいしい ケーキ','ふしぎな いし','やさしい ことば'],co=[['あか','#e8302c'],['あお','#2d8fe0'],['みどり','#3a8f4a'],['きいろ','#ffd23f'],['むらさき','#8e5be0'],['ピンク','#ff7fa8']],wd=['いつもより すこし ゆっくり','おもいきって はなしかけてみて','まよったら みぎへ','おやつを ひとつ ふやすと ◎','あたらしい ばしょへ いくと いいことが','だれかに ありがとうを'];
 const c=co[r(6)],i=it[r(8)],w=wd[r(6)];panel('🔮 きょうの うらない',pn=>{pn.append(el('div','text-align:center;font-size:44px;font-weight:900;margin:4px 0;color:#ffe98a',L[lv][1]+' '+L[lv][0]));
  pn.append(el('div','font-size:16px;line-height:1.9;text-align:center','⭐ うんせい: '+'★'.repeat(5-lv)+'☆'.repeat(lv)+'<br>🎨 ラッキーカラー: <b style="color:'+c[1]+'">'+c[0]+'</b><br>🎁 ラッキーアイテム: <b>'+i+'</b><br>💬 '+w));
  pn.append(el('div','font-size:12px;color:#9fd;text-align:center;margin-top:8px','うらないは 1日1回 かわります(その日は おなじ けっか)'))})}
/* ---------- スクールバス ---------- */
const BUS=[['🏫 がっこう',-42,30],['⛲ ひろば',-8,52],['🏬 モール',30,66],['🚉 えき',-54,52]];
let SBUS=null;
function busBuild(){BUS.forEach(([n,x,z],k)=>{const g=G(x,0,z);B(3.4,.2,1.6,'#c9c9d0',0,3,0,g);[-1.5,1.5].forEach(dx=>C(.07,.07,3,'#667',dx,1.5,-.6,g,6));B(3.4,2.4,.08,'#bfe9ff',0,1.8,-.75,g,{transparent:true,opacity:.4});B(2.4,.12,.5,'#a06a35',0,.6,-.4,g);
  C(.06,.06,3.4,'#889',2.2,1.7,.4,g,6);const sg=lbl('🚌 バスてい',130,40,22,'#f2b705','#222');add(sg,2.2,3.6,.4,g);
  if(k==0){const b=SBUS=G(5,0,.8,g);B(7,2.6,2.6,'#ffc800',0,1.8,0,b);B(7.02,.25,2.62,'#222',0,1.1,0,b);for(let i=0;i<5;i++)B(.9,.8,2.64,'#bfe9ff',-2.6+i*1.3,2.3,0,b);[-2.4,2.4].forEach(wx=>[-1.3,1.3].forEach(wz=>C(.55,.55,.4,'#222',wx,.55,wz,b,12).rotation.x=PI/2));const t=lbl('スクールバス',160,36,20,'#ffc800','#222');add(t,0,3.5,0,b);t.scale.multiplyScalar(.8)}
  IA.push({x:x,z:z+2,r:3,text:'🚌 バスに のる(いきさきを えらぶ)',fn:()=>busRide(k),show:()=>!(M&&M.kind=='room')&&!TW.in})})}
function busRide(from){panel('🚌 スクールバス どこへ いく?',pn=>{BUS.forEach(([n,x,z],k)=>{if(k==from)return;pn.append(btn(n+' バスてい',()=>{closePanel();busGo(k)},'s','display:block;width:100%;margin:5px 0;font-size:16px'))})})}
function busGo(k){const [n,x,z]=BUS[k],o=el('div','position:fixed;inset:0;z-index:30;background:#000;display:flex;align-items:center;justify-content:center;font-size:30px;color:#fff;opacity:0;transition:opacity .5s','<div>🚌💨 '+esc(n)+' へ いどうちゅう…</div>');document.body.append(o);requestAnimationFrame(()=>o.style.opacity=1);
 for(let i=0;i<8;i++)setTimeout(()=>tone(200+i*20,.2,.05),i*300);
 setTimeout(()=>{endMode(true);TW.x=x;TW.z=z+3;TW.ax=TW.x;TW.az=TW.z;TW.in=null;o.style.opacity=0;setTimeout(()=>o.remove(),600);tick('🚌 '+n+' バスていに つきました')},2600)}
/* ---------- めんチューブ ---------- */
const MCH=[
 {id:'mk',n:'めんきん',al:'めんきん ヒカ ひかきん mendako',c:'#ff9a3a',a:'hat',sub:'1,000,000',d:'ぶんぶん メンダコ! まいにち チャレンジ',v:['メンダコの うちゅうさんぽ に いってみた','なつまつりの よる を まるごと たいけん','でんしゃの たびを やってみた']},
 {id:'mi',n:'めいきん',al:'めいきん めいきんちゃん りょうり',c:'#ff7fa8',a:'ribbon',sub:'820,000',d:'めいきんの ほんわか チャンネル',v:['うみの おんがくかい を きいてみた','クリスマスの よるに ほっこり','ゆきの まちを さんぽ']},
 {id:'md',n:'めんだこしゃちょう',al:'めんだこしゃちょう しゃちょう 社長 しゃちよ',c:'#4a6fd0',a:'tie',sub:'650,000',d:'しゃちょうが なんでも やってみる',v:['でんしゃで しゅっちょう してみた','うちゅうに いってみた','まちの ふしぎを しらべた']},
 {id:'mz',n:'めんだこーず',al:'めんだこーず フィッシャーズ みんな',c:'#3ab08a',a:'group',sub:'1,200,000',d:'なかよし 5にんの あそびチャンネル',v:['5にんで なつまつり あそび','うみで おんがくかい!','みんなで ゆきあそび']},
 {id:'mn',n:'めんだこニュース',al:'ニュース news ほうそう',c:'#7a8ca0',a:'glasses',sub:'310,000',d:'きょうの まちの できごと',v:['でんしゃの ようす きょうの まち','ほしぞら ニュース']},
 {id:'mg',n:'ちんあなご さんぽ',al:'ちんあなご さんぽ ほのぼの',c:'#d9b27a',a:'none',sub:'240,000',d:'のんびり うみの さんぽ',v:['うみの なかを さんぽ','よるの うみ ライブ']}];
const FIDS=['sp','fw','mu','tr','sn'];
function mtIcon(ch,sz){const cv=document.createElement('canvas');cv.width=cv.height=sz;const c=cv.getContext('2d'),s=sz/64;c.scale(s,s);c.fillStyle=ch.c;c.beginPath();c.arc(32,32,32,0,6.3);c.fill();
 const body=(x,y,k,col)=>{c.save();c.translate(x,y);c.scale(k,k);c.fillStyle=col||'#ffc2d1';c.beginPath();c.ellipse(0,2,20,17,0,0,6.3);c.fill();c.beginPath();c.ellipse(-18,-8,7,10,-.4,0,6.3);c.ellipse(18,-8,7,10,.4,0,6.3);c.fill();c.fillStyle='#222';c.beginPath();c.arc(-7,2,2.6,0,6.3);c.arc(7,2,2.6,0,6.3);c.fill();c.fillStyle='#e8588a';c.beginPath();c.arc(0,9,2.4,0,3.14);c.fill();c.restore()};
 if(ch.a=='group'){[[18,40,.42,'#ffc2d1'],[46,40,.42,'#bfe0ff'],[32,34,.46,'#ffe9a0'],[22,24,.36,'#c8f0c0'],[43,24,.36,'#e0c8ff']].forEach(a=>body(...a))}else{body(32,36,1.15);
  if(ch.a=='hat'){c.fillStyle='#222';c.fillRect(14,12,36,5);c.fillRect(20,2,24,12)}if(ch.a=='ribbon'){c.fillStyle='#e8302c';c.beginPath();c.moveTo(32,18);c.lineTo(18,10);c.lineTo(18,26);c.fill();c.beginPath();c.moveTo(32,18);c.lineTo(46,10);c.lineTo(46,26);c.fill()}
  if(ch.a=='tie'){c.fillStyle='#c8324a';c.beginPath();c.moveTo(28,52);c.lineTo(36,52);c.lineTo(38,64);c.lineTo(32,60);c.lineTo(26,64);c.fill()}if(ch.a=='glasses'){c.strokeStyle='#222';c.lineWidth=2;c.beginPath();c.arc(25,38,6,0,6.3);c.arc(39,38,6,0,6.3);c.stroke()}}
 return cv}
function mtArch(){try{return JSON.parse(localStorage.mt_arch||'[]')}catch(e){return[]}}
function mtOwnIcon(){try{return localStorage.mt_icon||''}catch(e){return''}}
function mtImg(src,sz){const i=el('img','width:'+sz+'px;height:'+sz+'px;border-radius:50%;object-fit:cover;vertical-align:middle');i.src=src;return i}
const MT={ov:null,body:null,me:{},au:null,music:1,view:'home',q:'',slot:null,wv:null,rp:0};
function mtOpen(q){if(typeof me==='undefined'||!me){try{tick('ログインしてから ひらいてね')}catch(e){}return}
 if(!MT.ov){const o=MT.ov=el('div','position:fixed;inset:0;z-index:40;background:linear-gradient(#143a66,#0b2038);color:#fff;display:none;flex-direction:column;font-family:system-ui,sans-serif');
  const hd=el('div','display:flex;align-items:center;gap:8px;padding:8px 12px;background:#0006;flex-wrap:wrap');hd.append(el('div','font-size:20px;font-weight:900;flex:1','📺 めんチューブ'),btn('🏠 ホーム',()=>mtPanel(''),'s'),btn('⭐ ほぞん',()=>mtSaved(),'s'),btn('👤 じぶん',()=>mtSelf(),'s'),btn('🎵 きょく',()=>plOpen(),'s'),MT.mb=btn('🎵 ON',()=>mtMusic(),'g'),btn('✕',()=>mtClose(),'g'));
  const bd=MT.body=el('div','flex:1;overflow:auto;padding:10px 12px;max-width:760px;width:100%;margin:0 auto;box-sizing:border-box');o.append(hd,bd);document.body.append(o)}
 MT.ov.style.display='flex';send({t:'mt_me'});mtPlay();mtPanel(q||'')}
function mtClose(){if(MT.ov)MT.ov.style.display='none';if(MT.au)MT.au.pause();MT.rp=0;clearInterval(MT.rt)}
function mtPlay(){try{if(!MT.au){MT.au=new Audio('mt_theme.mp3');MT.au.loop=true;MT.au.volume=.5}if(MT.music)MT.au.play().catch(()=>{})}catch(e){}}
function mtMusic(){MT.music^=1;MT.mb.textContent=MT.music?'🎵 ON':'🎵 OFF';if(MT.au){MT.music?MT.au.play().catch(()=>{}):MT.au.pause()}}
function mtP(title,fn){if(!MT.ov||MT.ov.style.display=='none')mtOpen();const b=MT.body;b.innerHTML='';clearInterval(MT.rt);MT.slot=null;MT.wv=null;b.append(el('div','font-size:17px;font-weight:700;margin:2px 0 8px',esc(title)));fn(b);b.scrollTop=0}
function mtInput(ph,onEnter,val){const i=el('input','flex:1;min-width:0;font-size:16px;padding:8px;border-radius:20px;border:2px solid #4a8fe0;background:#fff;color:#222');i.placeholder=ph;if(val)i.value=val;['keydown','keyup','keypress'].forEach(e=>i.addEventListener(e,ev=>{ev.stopPropagation();if(e=='keydown'&&ev.key=='Enter')onEnter(i.value)}));return i}
function mtVrow(v){const r=el('div','display:flex;gap:10px;align-items:center;padding:8px;border-radius:12px;background:#ffffff1c;margin:6px 0;cursor:pointer');r.append(v.icon?mtImg(v.icon,52):mtImg(mtIcon({c:'#4a8fe0',a:'none'},96).toDataURL(),52),el('div','flex:1;text-align:left;min-width:0','<b>'+esc(v.title)+'</b><br><small style="color:#9fd">'+esc(v.name)+' <span style="opacity:.7">#'+esc(v.uid)+'</span> ・ 👀'+v.views+' 👍'+v.likes+' 💬'+v.cm+' ・ '+new Date(v.t).toLocaleDateString()+'</small>'));r.onclick=()=>{MT.wv=v.vid;mtP('▶ どうが',b=>b.append(el('div','','よみこみ中…')));send({t:'mt_get',vid:v.vid})};return r}
function mtPanel(q){MT.q=q=q||'';MT.view='home';mtP('みんなの どうが',pn=>{
 const top=el('div','display:flex;gap:6px;margin-bottom:8px'),inp=mtInput('🔎 けんさく(タイトル/なまえ/UID/めんきん など)',v=>mtPanel(v),q);top.append(inp,btn('けんさく',()=>mtPanel(inp.value),'r'));pn.append(top);
 const w=q.trim().toLowerCase();pn.append(el('div','font-weight:700;margin:6px 0','🌐 ユーザーの どうが'));const sl=MT.slot=el('div','',' よみこみ中…');pn.append(sl);send({t:'mt_list',q:w});
 pn.append(el('div','font-weight:700;margin:12px 0 4px','🐙 おすすめ チャンネル'));let n=0;
 MCH.filter(c=>!w||(c.n+' '+c.al+' '+c.d+' '+c.v.join(' ')).toLowerCase().includes(w)).forEach(c=>{n++;const r=el('div','display:flex;gap:10px;align-items:center;padding:6px;border-radius:12px;background:#ffffff1c;margin:5px 0;cursor:pointer');r.append(mtImg(mtIcon(c,96).toDataURL(),52),el('div','flex:1;text-align:left','<b>'+esc(c.n)+'</b> ✔<br><small style="color:#9fd">とうろく '+c.sub+'にん ・ '+esc(c.d)+'</small>'));r.onclick=()=>mtChan(c);pn.append(r)});
 if(!n)pn.append(el('div','color:#cde','おすすめチャンネルに 「'+esc(q)+'」は ありません'))})}
function mtChan(c){mtP('📺 '+c.n,pn=>{const h=el('div','display:flex;gap:10px;align-items:center;margin-bottom:8px');h.append(mtImg(mtIcon(c,96).toDataURL(),64),el('div','','<b style="font-size:18px">'+esc(c.n)+'</b> ✔<br><small>とうろく '+c.sub+'にん</small>'));pn.append(h);
  c.v.forEach((t,i)=>{const f=FIDS[(c.id.charCodeAt(0)+i)%5],r=el('div','display:flex;gap:8px;align-items:center;padding:6px;background:#ffffff1c;border-radius:12px;margin:5px 0;cursor:pointer');const th=document.createElement('canvas');th.width=128;th.height=72;th.style.cssText='width:96px;border-radius:6px';try{filmFrame(th.getContext('2d'),f,1.5+i,10+i*3,.3,1)}catch(e){}
   r.append(th,el('div','flex:1;text-align:left;font-size:14px',esc(t)+'<br><small style="color:#9fd">'+(((c.id.charCodeAt(1)*37+i*911)%90)+3)+'まん かいさいせい</small>'));r.onclick=()=>mtWatch(c,t,f);pn.append(r)});
  pn.append(btn('◀ もどる',()=>mtPanel(MT.q),'g','margin-top:8px'))})}
const MTCM=['かわいい〜','おもしろい!','メンダコ すき❤','これ すごい','また みにきます','さいこう','わらった🤣','ほっこり…','ねむくなる','もういっかい みる'];
function mtWatch(c,t,f){mtP('▶ '+t,pn=>{const cv=el('canvas','width:100%;border-radius:10px;background:#000');cv.width=640;cv.height=360;pn.append(cv);const cx=cv.getContext('2d');let t0=performance.now();const lp=()=>{if(!cv.isConnected)return;const T=((performance.now()-t0)/1000)%40;try{filmFrame(cx,f,(performance.now()-t0)/1000,T,(T%8)/8,Math.min(4,T/8|0))}catch(e){}requestAnimationFrame(lp)};lp();
  pn.append(el('div','text-align:left;margin:6px 0','<b>'+esc(t)+'</b><br><small style="color:#9fd">'+esc(c.n)+' ・ AIが かいた たんぺんアニメ</small>'));
  const cm=el('div','text-align:left;font-size:13px;max-height:110px;overflow:auto;background:#0004;border-radius:8px;padding:6px');for(let i=0;i<6;i++)cm.append(el('div','','💬 '+esc(pick(MTNAME))+': '+esc(pick(MTCM))));pn.append(cm);
  pn.append(btn('◀ もどる',()=>mtChan(c),'g','margin-top:8px'))})}
function mtSecs(s){s=Math.max(0,s|0);return (s/60|0)+':'+('0'+s%60).slice(-2)}
function mtWatchU(d){MT.wv=d.vid;mtP('▶ '+d.title,pn=>{
 const hd=el('div','display:flex;gap:12px;align-items:center;background:#ffffff1c;border-radius:14px;padding:10px');hd.append(d.icon?mtImg(d.icon,72):mtImg(mtIcon({c:'#4a8fe0',a:'none'},96).toDataURL(),72),el('div','flex:1;text-align:left','<b style="font-size:18px">'+esc(d.title)+'</b><br><small style="color:#9fd">'+esc(d.name)+' <span style="opacity:.7">#'+esc(d.uid)+'</span><br>👀 '+d.views+'かい ・ さいだい '+d.peak+'にん ・ '+mtSecs(d.dur)+' ・ 👍 '+d.likes+'</small>'));pn.append(hd);
 const rp=el('div','background:#000a;border-radius:12px;padding:8px;margin:8px 0;min-height:130px;max-height:34vh;overflow:auto;text-align:left;font-size:14px;display:flex;flex-direction:column;gap:3px');rp.append(el('div','color:#ffe98a','▶ はいしんの コメントを さいせい(アーカイブ)'));pn.append(rp);
 const lg=d.log||[],t0=Date.now();let k=0;MT.rt=setInterval(()=>{if(!rp.isConnected){clearInterval(MT.rt);return}const el_=(Date.now()-t0)/1000*4;while(k<lg.length&&lg[k][2]<=el_){rp.append(el('div','','<b style="color:#9fd">'+esc(lg[k][0])+'</b> '+esc(lg[k][1])));rp.scrollTop=rp.scrollHeight;k++}if(k>=lg.length){clearInterval(MT.rt);rp.append(el('div','color:#9fd','— おわり —'))}},400);
 const bs=el('div','display:flex;gap:8px;flex-wrap:wrap;margin:6px 0');bs.append(btn(d.liked?'👍 いいね済み':'👍 いいね',()=>send({t:'mt_like',vid:d.vid}),'s'),btn(d.saved?'⭐ ほぞん済み(はずす)':'⭐ ほぞん',()=>send({t:'mt_save',vid:d.vid}),'s'));if(d.mine)bs.append(btn('🗑 じぶんの どうがを けす',()=>{if(confirm('けしますか?'))send({t:'mt_del',vid:d.vid})},'g'));pn.append(bs);
 pn.append(el('div','font-weight:700;margin:8px 0 4px','💬 コメント('+d.cm+')'));const cb=el('div','display:flex;gap:6px');const ci=mtInput('コメントを かく(100じまで)',v=>go(v));const go=v=>{if(v.trim()){send({t:'mt_cm',vid:d.vid,text:v});ci.value='';setTimeout(()=>send({t:'mt_get',vid:d.vid}),500)}};cb.append(ci,btn('➤',()=>go(ci.value),'r'));pn.append(cb);
 (d.cmts||[]).slice().reverse().forEach(c=>pn.append(el('div','text-align:left;background:#ffffff14;border-radius:10px;padding:6px 8px;margin:4px 0;font-size:14px','<b>'+esc(c.name)+'</b> <small style="opacity:.6">#'+esc(c.uid)+'</small><br>'+esc(c.text))));
 pn.append(btn('◀ もどる',()=>mtPanel(MT.q),'g','margin-top:8px'))})}
function mtSaved(){MT.view='saved';mtP('⭐ ほぞんした どうが',pn=>{MT.slot=el('div','','よみこみ中…');pn.append(MT.slot);send({t:'mt_list',saved:1})})}
function mtSelf(){MT.view='self';mtP('👤 じぶんの ちゃんねる',pn=>{const m=MT.me||{};
 pn.append(el('div','background:#ffffff1c;border-radius:14px;padding:10px;text-align:left;line-height:1.8','🆔 あなたの UID: <b style="font-size:20px;letter-spacing:2px;color:#ffe98a">'+esc(m.uid||'…')+'</b><br><small style="color:#9fd">とうろくすると じどうで わりふられます(かわりません)</small>'));
 const r=el('div','display:flex;gap:6px;margin:8px 0');const inp=mtInput('めんチューブの なまえ(16じまで)',v=>send({t:'mt_name',name:v}),m.name||'');r.append(inp,btn('なまえを かえる',()=>send({t:'mt_name',name:inp.value}),'r'));pn.append(el('div','font-size:13px;color:#9fd','めんチューブで みんなに みえる なまえ'),r);
 pn.append(el('div','font-weight:700;margin:10px 0 4px','📤 こうかい している どうが'));MT.slot=el('div','',' よみこみ中…');pn.append(MT.slot);send({t:'mt_list',mine:1});
 const a=mtArch();pn.append(el('div','font-weight:700;margin:12px 0 4px','💾 このたんまつの はいしん きろく(こうかい できる)'));if(!a.length)pn.append(el('div','color:#cde','まだ ありません。パソコンの「はいしんボタン」で はいしんしよう'));
 a.slice().reverse().forEach((x,ri)=>{const idx=a.length-1-ri,row_=el('div','display:flex;gap:8px;align-items:center;padding:6px;background:#ffffff1c;border-radius:10px;margin:5px 0;text-align:left');row_.append(x.icon?mtImg(x.icon,44):el('span','font-size:30px','🐙'),el('div','flex:1;min-width:0','<b>'+esc(x.title)+'</b><br><small style="color:#9fd">'+new Date(x.t).toLocaleString()+' ・ 👀'+x.peak+' ・ 💬'+x.cm+'</small>'),btn('📤 こうかい',()=>mtPublish(x),'s'));pn.append(row_)})})}
function mtPublish(x){send({t:'mt_pub',title:x.title,icon:(x.icon&&x.icon.length<15000)?x.icon:'',peak:x.peak,dur:x.dur||0,log:x.log||[]})}
function mtMsg(m){if(m.t=='mt_me'){MT.me=m;if(m.ok)tick(m.ok);if(MT.view=='self'&&MT.ov&&MT.ov.style.display!='none')mtSelf()}
 else if(m.t=='mt_list'){if(MT.slot&&MT.slot.isConnected){MT.slot.innerHTML='';if(!m.l.length)MT.slot.append(el('div','color:#cde;margin:6px 0',m.saved?'ほぞんした どうがは まだ ありません':m.mine?'まだ こうかいしていません':'みつかりませんでした(はいしんを こうかいすると ここに のります)'));m.l.forEach(v=>MT.slot.append(mtVrow(v)))}}
 else if(m.t=='mt_get'){if(MT.wv==m.vid&&MT.ov&&MT.ov.style.display!='none')mtWatchU(m)}
 else if(m.t=='mt_pubok'){tick('📤 めんチューブに こうかいしました!');if(MT.ov&&MT.ov.style.display!='none')mtSelf()}
 else if(m.t=='mt_gone'){tick('🗑 けしました');mtPanel('')}}
window.MT_OPEN=mtOpen;

/* ---------- パソコン / はいしん ---------- */
const MTNAME=['メンダコファン','うみのこ','ぷくぷく','たこやきすき','ゆうやけ','ほしぞら','もぐもぐ','ちんあなご','しんかい1号','ふわふわ','ぽんぽこ','なみのり','ねこまる','おさかなの子'];
const LV={log:[],on:0,title:'',icon:'',t0:0,peak:0,cm:0,vw:0,q:[],tm:0,f:null,hud:null};
function openPC(){panel('💻 パソコン',pn=>{pn.append(el('div','text-align:center;font-size:15px;margin-bottom:8px',LV.on?'📡 はいしん中です!':'なにを する?'));
 pn.append(btn(LV.on?'📡 はいしんを みる(しゅうりょう)':'📡 はいしんボタン',()=>LV.on?liveEnd():liveSetup(),'r','display:block;width:100%;margin:6px 0;font-size:18px;padding:12px'),btn('📺 めんチューブを みる',()=>mtOpen(),'s','display:block;width:100%;margin:6px 0;font-size:18px;padding:12px'))})}
function liveSetup(){let title='',icon=mtOwnIcon();panel('📡 はいしんの じゅんび',pn=>{
 const ti=el('input','width:100%;font-size:17px;padding:8px;border-radius:10px;box-sizing:border-box;margin:4px 0');ti.placeholder='タイトルを いれてね(例: マイクラ やるよ)';ti.maxLength=30;ti.value=title;ti.oninput=()=>title=ti.value;['keydown','keyup','keypress'].forEach(e=>ti.addEventListener(e,ev=>ev.stopPropagation()));pn.append(el('div','font-size:13px;color:#9fd','タイトル(じぶんで にゅうりょく)'),ti);
 const pv=el('div','margin:6px 0;text-align:center');const draw=()=>{pv.innerHTML='';pv.append(icon?mtImg(icon,72):el('span','font-size:44px','🐙'))};draw();
 const fi=el('input','font-size:13px;max-width:100%');fi.type='file';fi.accept='image/*';fi.onchange=()=>{const f=fi.files&&fi.files[0];if(!f)return;const fr=new FileReader();fr.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=c.height=96;const x=c.getContext('2d'),s=Math.min(im.width,im.height);x.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,96,96);icon=c.toDataURL('image/jpeg',.8);try{localStorage.mt_icon=icon}catch(e){}draw()};im.src=fr.result};fr.readAsDataURL(f)};
 pn.append(el('div','font-size:13px;color:#9fd','アイコン(じぶんで とった しゃしんでも OK)'),pv,fi);
 pn.append(btn('▶ はいしんスタート',()=>{if(!title.trim())return tick('タイトルを いれてね');closePanel();liveStart(title.trim(),icon)},'r','display:block;width:100%;margin-top:10px;font-size:19px;padding:12px'))})}
function liveStart(title,icon){LV.on=1;LV.title=title;LV.icon=icon;LV.t0=Date.now();LV.peak=1;LV.cm=0;LV.vw=2;LV.q=[];LV.log=[];LV.tm=1;
 const h=LV.hud=el('div','position:absolute;right:6px;top:6px;width:min(260px,44vw);z-index:7;pointer-events:none;display:flex;flex-direction:column;gap:4px');
 const hd=el('div','background:#c8324af0;border-radius:12px;padding:6px 8px;display:flex;gap:8px;align-items:center;pointer-events:auto');hd.append(icon?mtImg(icon,34):el('span','font-size:26px','🐙'),el('div','flex:1;min-width:0;font-size:13px;line-height:1.3','<b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(title)+'</b><span id="lvv">🔴 LIVE 👀 2</span>'),btn('⏹',()=>liveEnd(),'g','padding:4px 8px;font-size:15px'));
 const cl=LV.cl=el('div','background:#000a;border-radius:12px;padding:6px 8px;height:38vh;overflow:hidden;font-size:13px;display:flex;flex-direction:column;justify-content:flex-end;gap:3px');
 const fb=LV.fb=el('div','position:absolute;right:0;bottom:0;pointer-events:none');
 const bar=el('div','pointer-events:auto;display:flex;gap:4px');const ti=el('input','flex:1;min-width:0;font-size:15px;padding:6px;border-radius:10px');ti.placeholder='はなす(みんなに きこえるよ)';['keydown','keyup','keypress'].forEach(e=>ti.addEventListener(e,ev=>{ev.stopPropagation();if(e=='keydown'&&ev.key=='Enter')sp()}));const sp=()=>{const v=ti.value.trim();if(v){ti.value='';liveSay(v)}};bar.append(ti,btn('➤',sp,'r','padding:4px 10px'));
 h.append(hd,cl,bar);TW.ui.append(h,fb);liveCm('🎉','はいしんが はじまりました!',1);tick('📡 はいしんスタート!みぎよこの コメントらんで はなしてね');
 setTimeout(()=>liveCm(pick(MTNAME),'はじまった〜!'),1500)}
function liveCm(n,t,sys){if(!LV.cl)return;LV.cm++;if(LV.log.length<80&&!sys)LV.log.push([String(n).slice(0,12),String(t).slice(0,60),Math.round((Date.now()-LV.t0)/1000*4/4*1)]);const d=el('div','line-height:1.35;word-break:break-all;'+(sys?'color:#ffe98a':''),sys?esc(t):'<b style="color:#9fd">'+esc(n)+'</b> '+esc(t));LV.cl.append(d);while(LV.cl.children.length>14)LV.cl.firstChild.remove()}
function liveFloat(e){if(!LV.fb)return;const d=el('div','position:absolute;right:'+(4+Math.random()*50)+'px;bottom:0;font-size:26px;transition:all 2s ease-out;opacity:1',e);LV.fb.append(d);requestAnimationFrame(()=>{d.style.transform='translateY(-'+(120+Math.random()*90)+'px)';d.style.opacity=0});setTimeout(()=>d.remove(),2100)}
function liveReact(text){const T=text.replace(/[!！。、\s]+$/g,''),R=[];let m,top=null;
 if(m=T.match(/(.{1,14}?)(を|で|に)?(するよ|やるよ|やります|します|やる|する|あそぶ|遊ぶ|あそびます|はじめる|やっていく)/))top=m[1].replace(/^(今日は|きょうは|今日|きょう|これから|さっそく|じゃあ|では)/,'').replace(/[をでにはが]$/,'');
 if(top&&top.length>=1){R.push(top+'って なに?','どういう ゲーム?','おもしろいの?','わたしも '+top+' やりたい!','はじめてでも できる?','いつから やってるの?','コツとか ある?')}
 else if(/食べ|たべ|のむ|飲/.test(T)){R.push('おいしい?','どこで かったの?','ひとくち ちょうだい!','なんて いう たべもの?')}
 else if(/行く|いく|行った|いった|おでかけ/.test(T)){R.push('どこに いくの?','なにを するの?','だれと いくの?','おみやげ たのむ〜')}
 else if(/買った|かった|ゲット|もらった/.test(T)){R.push('いくらだった?','みせて みせて!','どこで かったの?','いいなー!')}
 else if(/作る|つくる|つくった|描く|かく/.test(T)){R.push('どうやって つくるの?','じかん かかった?','すごーい!','つくりかた おしえて!')}
 else{R.push(T.slice(0,10)+'って どういうこと?','もっと おしえて!','なるほど〜','それ きになる!','えっ すごい!','わかる〜')}
 const n=1+(Math.random()<.6)+(Math.random()<.3);for(let i=0;i<n;i++)setTimeout(()=>{if(!LV.on)return;liveCm(pick(MTNAME),pick(R))},800+i*1100+Math.random()*900);
 setTimeout(()=>{if(!LV.on)return;liveFloat(pick(['👏','❤️','😆','✨','🎉']));LV.vw+=1+(Math.random()*3|0)},1000);
 if(Math.random()<.18)setTimeout(()=>{if(LV.on){liveCm('🎁',pick(MTNAME)+' さんが おひねりを なげました!',1);liveFloat('🎁');tone(880,.1,.07)}},2600)}
function liveSay(t){liveCm('じぶん',t);bubble(TW.av,t.slice(0,20));liveReact(t)}
function liveEnd(){if(!LV.on)return;LV.on=0;try{const a=mtArch();a.push({title:LV.title,icon:LV.icon,t:LV.t0,peak:LV.peak,cm:LV.cm,dur:Math.round((Date.now()-LV.t0)/1000),log:LV.log.slice()});localStorage.mt_arch=JSON.stringify(a.slice(-30))}catch(e){}
 if(LV.hud)LV.hud.remove();if(LV.fb)LV.fb.remove();LV.hud=LV.cl=LV.fb=null;panel('📡 はいしん しゅうりょう',pn=>{pn.append(el('div','text-align:center;font-size:17px;line-height:1.9','おつかれさま!<br>さいだい 👀 <b>'+LV.peak+'</b>にん ・ コメント <b>'+LV.cm+'</b>こ<br><small style="color:#9fd">めんチューブの「じぶん」に のこりました</small>'));const lastA=mtArch().slice(-1)[0];if(lastA)pn.append(btn('📤 めんチューブに こうかいする',()=>{mtPublish(lastA);closePanel()},'r','display:block;width:100%;margin-top:10px;font-size:17px;padding:10px'),btn('📺 めんチューブを ひらく',()=>{closePanel();mtOpen()},'s','display:block;width:100%;margin-top:6px'))})}
ANI.push((t,dt)=>{if(!LV.on||!LV.hud)return;LV.tm-=dt;if(LV.tm<=0){LV.tm=rnd(2.5,6);const r=Math.random();if(r<.5)liveCm(pick(MTNAME),pick(MTCM.concat(['こんにちは〜','はじめまして!','おなか すいた','きいてるよ〜','おもしろい!'])));else if(r<.7)liveFloat(pick(['👏','❤️','😆','✨']));else if(r<.78)liveCm('➕',pick(MTNAME)+' さんが フォローしました',1);LV.vw=Math.max(1,LV.vw+(Math.random()<.65?1:-1)*(1+(Math.random()*2|0)));LV.peak=Math.max(LV.peak,LV.vw);const e=document.getElementById('lvv');if(e)e.textContent='🔴 LIVE 👀 '+LV.vw}});
function mtUI(){UI.col.append(btn('📺 めんチューブ',()=>mtOpen(),'s'))}

/* ================= プレイリスト(メンダコアドベンチャーのきょく+ジャケット) ================= */
const PLF=[];let PLD=null;
const PL={au:null,i:0,shuf:false,loop:1,ov:null,list:null,now:null,img:null,ttl:null,bt:null,bar:null};
function plLoad(cb){if(PLD){cb();return}
 fetch('playlist.json',{cache:'no-cache'}).then(r=>r.json()).then(d=>{PLD=d;cb()}).catch(()=>{PLD=[];cb()})}
function plSet(i,play){if(!PLD||!PLD.length)return;PL.i=(i+PLD.length)%PLD.length;const t=PLD[PL.i];
 if(!PL.au){PL.au=new Audio();PL.au.volume=.6;PL.au.addEventListener('ended',()=>plNext(1,true));PL.au.addEventListener('timeupdate',plProg);PL.au.addEventListener('play',plBtn);PL.au.addEventListener('pause',plBtn)}
 PL.au.src=t.file;
 try{if(typeof MT!=='undefined'&&MT.au)MT.au.pause()}catch(e){}
 if(play)PL.au.play().catch(()=>{});
 plShow();
 try{if('mediaSession' in navigator&&window.MediaMetadata){navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:'メンダコアドベンチャー',album:'メンダコアドベンチャー まちの おんがく',artwork:[{src:t.cover,sizes:'512x512',type:'image/jpeg'}]});
  navigator.mediaSession.setActionHandler('nexttrack',()=>plNext(1,true));navigator.mediaSession.setActionHandler('previoustrack',()=>plNext(-1,true));
  navigator.mediaSession.setActionHandler('play',()=>PL.au.play());navigator.mediaSession.setActionHandler('pause',()=>PL.au.pause())}}catch(e){}}
function plNext(d,auto){if(!PLD||!PLD.length)return;let n;
 if(PL.shuf&&PLD.length>1){do{n=Math.floor(Math.random()*PLD.length)}while(n===PL.i)}
 else{n=PL.i+d;if(auto&&d>0&&n>=PLD.length&&!PL.loop){plBtn();return}}
 plSet(n,true)}
function plToggle(){if(!PL.au||!PL.au.src){plSet(PL.i,true);return}PL.au.paused?PL.au.play().catch(()=>{}):PL.au.pause()}
function plBtn(){if(PL.bt)PL.bt.textContent=(PL.au&&!PL.au.paused)?'⏸':'▶'}
function plProg(){if(PL.bar&&PL.au&&PL.au.duration)PL.bar.style.width=(PL.au.currentTime/PL.au.duration*100)+'%'}
function plShow(){if(!PL.ov)return;const t=PLD[PL.i];if(!t)return;PL.img.src=t.cover;PL.ttl.textContent=t.title;
 [...PL.list.children].forEach((c,k)=>{c.style.background=k===PL.i?'#ffffff30':'#ffffff10'});plBtn()}
function plClose(){if(PL.ov){PL.ov.remove();PL.ov=null}}
function plOpen(){if(PL.ov)return;plLoad(()=>{
 const ov=el('div','position:fixed;inset:0;z-index:100000;background:linear-gradient(160deg,#10304f,#1d5a78 55%,#2a8d94);color:#fff;display:flex;flex-direction:column;font-family:sans-serif;overflow:hidden;pointer-events:auto');PL.ov=ov;
 const hd=el('div','display:flex;align-items:center;gap:8px;padding:8px 12px;background:#0006');
 hd.append(el('div','font-size:20px;font-weight:900;flex:1','🎵 メンダコア プレイリスト'),btn('✕',()=>plClose(),'g'));
 const top=el('div','display:flex;gap:14px;padding:12px;align-items:center;flex-wrap:wrap;justify-content:center');
 PL.img=el('img','width:min(42vw,200px);height:min(42vw,200px);border-radius:14px;box-shadow:0 6px 20px #0008;object-fit:cover;background:#0004');PL.img.alt='';
 const info=el('div','flex:1;min-width:200px;max-width:360px');PL.ttl=el('div','font-size:18px;font-weight:900;margin-bottom:6px','');
 const pb=el('div','height:6px;border-radius:3px;background:#ffffff30;margin:8px 0;overflow:hidden');PL.bar=el('div','height:100%;width:0;background:#ffd86b');pb.append(PL.bar);
 const ctl=el('div','display:flex;gap:6px;flex-wrap:wrap');
 PL.bt=btn('▶',()=>plToggle(),'s');
 const sh=btn('🔀 シャッフル OFF',()=>{PL.shuf=!PL.shuf;sh.textContent='🔀 シャッフル '+(PL.shuf?'ON':'OFF')},'g');
 const lp=btn('🔁 ループ ON',()=>{PL.loop^=1;lp.textContent='🔁 ループ '+(PL.loop?'ON':'OFF')},'g');
 ctl.append(btn('⏮',()=>plNext(-1,false),'s'),PL.bt,btn('⏭',()=>plNext(1,false),'s'),sh,lp);
 info.append(PL.ttl,pb,ctl);top.append(PL.img,info);
 PL.list=el('div','flex:1;overflow:auto;padding:8px 12px;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px;align-content:start');
 (PLD||[]).forEach((t,k)=>{const r=el('div','display:flex;gap:8px;align-items:center;padding:6px;border-radius:10px;cursor:pointer;background:#ffffff10');
  const im=el('img','width:44px;height:44px;border-radius:8px;object-fit:cover');im.src=t.cover;im.loading='lazy';im.alt='';
  r.append(im,el('div','font-size:14px;font-weight:700;flex:1',(k+1)+'. '+t.title));r.onclick=()=>plSet(k,true);PL.list.append(r)});
 if(!PLD||!PLD.length)PL.list.append(el('div','padding:20px','きょくリストが よみこめませんでした(playlist.json を おいてね)'));
 ov.append(hd,top,PL.list);document.body.append(ov);plSet(PL.i,false)})}
function plUI(){UI.col.append(btn('🎵 プレイリスト',()=>plOpen(),'s'))}

/* ================= スクールバス: うんてんできるバス + 5分ごとに メンダコを のせた バスが がっこうに くる ================= */
const SBP=300000;                 // 5分(ミリびょう)。みんなの 時計(Date.now)で そろうので、だれが見ても おなじバス
const SBL={z:27.6,x0:-10,x1:-42,x2:-90,gate:[-40,14.5]};
const SB={g:null,pas:null,last:-1,said:-1};
function sbPhase(){const n=Date.now();return {t:(n%SBP)/1000,k:Math.floor(n/SBP),next:SBP-(n%SBP)}}
function sbMen(){const g=new TH.Group();S(.42,'#ffb3c7',0,.5,0,g);S(.2,'#ffb3c7',-.3,.95,0,g);S(.2,'#ffb3c7',.3,.95,0,g);S(.06,'#222',-.15,.62,.36,g);S(.06,'#222',.15,.62,.36,g);S(.04,'#d83a7a',0,.46,.4,g);return g}
function sbBuild(){
 const bus=mkCar('schoolbus');bus.visible=false;W.add(bus);SB.g=bus;
 const p=sbMen();p.position.set(0,1.45,.4);bus.add(p);SB.pas=p;
 // バスのりば(ここに バスが とまる)
 const sg=lbl('🚌 スクールバス  5ふんごとに くるよ',260,40,20,'#f2b705','#222');add(sg,SBL.x1-5,3.4,SBL.z+2);
 IA.push({x:SBL.x1-5,z:SBL.z+2.4,r:4.5,text:'🕐 つぎの バスは いつ?',fn:()=>{const p=sbPhase(),now=p.t<54;tick(now?'🚌 いま バスが がっこうに きているよ!':'🚌 つぎの バスは あと '+Math.floor(p.next/60000)+'ふん '+Math.floor(p.next/1000)%60+'びょう')},show:()=>!(M&&M.kind=='room')&&!TW.in});
 // うんてんできる バス(バスてい のよこに とまっている)
 IA.push({x:-37,z:31,r:3.8,text:'🚌 スクールバスを うんてんする',fn:()=>driveStart('schoolbus'),show:()=>!(M&&M.kind=='room')&&!TW.in&&!(M&&M.kind=='drive')});
 ANI.push((t,dt)=>{try{sbFrame(dt)}catch(e){}})}
let SBW=null,SBWk=-1;
function sbFrame(dt){
 // うんてんちゅうは、とまっている バスを かくす
 if(SBUS)SBUS.visible=!(M&&M.kind=='drive'&&M.id=='schoolbus');
 const P=sbPhase(),t=P.t,b=SB.g;if(!b)return;
 const E=x=>1-Math.pow(1-x,3),Ei=x=>x*x*x;
 if(t>=54){b.visible=false;if(SBW){SBW.visible=false}return}
 b.visible=true;b.position.z=SBL.z;b.rotation.y=-Math.PI/2;
 if(t<14)b.position.x=SBL.x0+(SBL.x1-SBL.x0)*E(t/14);
 else if(t<40)b.position.x=SBL.x1;
 else b.position.x=SBL.x1+(SBL.x2-SBL.x1)*Ei((t-40)/14);
 if(t>=14&&SB.said!=P.k){SB.said=P.k;if(Math.hypot(TW.x-SBL.x1,TW.z-SBL.z)<45)tick('🚌 スクールバスが がっこうに ついたよ! メンダコが おりてくる')}
 // メンダコが おりて がっこうへ あるく
 if(!SBW){SBW=sbMen();SBW.scale.setScalar(1.15);W.add(SBW)}
 if(t<17){SB.pas.visible=true;SBW.visible=false}
 else if(t<31){SB.pas.visible=false;SBW.visible=true;const k=(t-17)/14,x0=SBL.x1,z0=SBL.z-2.2,[gx,gz]=SBL.gate;
  SBW.position.set(x0+(gx-x0)*k,Math.abs(Math.sin(t*7))*.12,z0+(gz-z0)*k);SBW.rotation.y=Math.atan2(gx-x0,gz-z0)}
 else{SB.pas.visible=false;SBW.visible=false}}

/* ================= 温泉(♨) と 公園の むしとり(🥅) ================= */
const ONS={x:26,z:-22};
const BATH={on:0,t:0,n:0,last:0};
let STEAM=null;
function steamTex(){if(STEAM)return STEAM;const cv=document.createElement('canvas');cv.width=cv.height=64;const c=cv.getContext('2d');if(c&&c.createRadialGradient){const g=c.createRadialGradient(32,32,2,32,32,30);g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,64,64)}STEAM=new TH.CanvasTexture(cv);return STEAM}
function onsBuild(){
 const {x,z}=ONS;
 flat(25,21,'#a9824f',x,z,.05);
 fence(x-12.5,x+12.5,z-10.5,z+10.5,[['x',x-3,x+3,z+10.5]],'#7a5a30');
 // 入口の のれん と ちょうちん
 [-3.4,3.4].forEach(s=>{C(.18,.18,4.2,'#6a4a28',x+s,2.1,z+10.5,W,8)});B(7.4,.35,.4,'#6a4a28',x,4.3,z+10.5);
 const nr=lbl('♨ ゆ',150,52,32,'#c8324af2','#fff');add(nr,x,3.2,z+10.6);
 const sg=lbl('♨ おんせん ほっこりの ゆ',360,60,30,'#10243acc','#ffe9b0');add(sg,x,7.4,z+10.5);sg.scale.multiplyScalar(1.4);
 // うしろの ゆや(たてもの)
 B(11,4.6,5.6,'#c9a06a',x,2.3,z-8,W);B(12.4,.5,6.8,'#4a3a3a',x,4.9,z-8);B(9,.4,5,'#4a3a3a',x,5.4,z-8);
 B(3,3,.3,'#e8c88a',x-3,1.5,z-5.1);B(3,3,.3,'#e8c88a',x+3,1.5,z-5.1);
 const nl=lbl('♨ ゆ',100,40,26,'#2a5aa0f2','#fff');add(nl,x-3,3.3,z-4.9);const nl2=lbl('♨ ゆ',100,40,26,'#c8324af2','#fff');add(nl2,x+3,3.3,z-4.9);
 solidBox(x,z-8,5.8,3.2);
 // おふろ(大)と ぬるゆ(小)
 const pools=[[x-4,z+0,5.2,'#8fe6dc'],[x+7,z+1.5,3.2,'#ffe2a0']];
 pools.forEach(([px,pz,r,c],k)=>{const w=new TH.Mesh(new TH.CylinderGeometry(r,r,.6,32),mat(c,{emissive:c,emissiveIntensity:.18,roughness:.15,transparent:true,opacity:.88}));add(w,px,.3,pz);
  for(let i=0;i<18+k*-6;i++){const a=i/(18-k*6)*PI*2,rr=r+.25+Math.random()*.3,s=S(.55+Math.random()*.35,['#8c8f96','#7a7d86','#a0a3aa'][i%3],px+Math.cos(a)*rr,.3,pz+Math.sin(a)*rr);s.scale.y=.7}
  const ia={x:px,z:pz,r:r+.8,text:k?'♨ ぬるゆに はいる':'♨ おふろに はいる',fn:()=>bathIn(px,pz),show:()=>!M&&!TW.in};IA.push(ia)});
 // ゆず(ぷかぷか)
 const yz=[0,1,2,3].map(i=>{const s=esp('🍋');s.scale.set(.8,.8,1);W.add(s);return s});
 // 石どうろう(よるに あかり)
 const lm=new TH.MeshStandardMaterial({color:'#ffe9a0',emissive:'#ffcf5a',emissiveIntensity:.2});const lamps=[];
 [[x-11,z+8],[x+11,z+8],[x-11,z-3],[x+11,z-3]].forEach(([lx,lz])=>{C(.35,.5,1.4,'#8c8f96',lx,.7,lz,W,8);const b=new TH.Mesh(gb(.9,.9,.9),lm);add(b,lx,1.9,lz);B(1.3,.25,1.3,'#6c6f76',lx,2.5,lz)});
 // たけ と もみじ
 [[x-14,z-6],[x-14,z+4],[x+14,z-6],[x+14,z+4],[x-13,z-10],[x+13,z-10]].forEach(([tx,tz],i)=>{if(i<4){for(let k=0;k<3;k++){const h=4+Math.random()*2;C(.12,.12,h,'#5aa04a',tx+(k-1)*.45,h/2,tz+Math.random()*.4,W,6)}}else{C(.3,.4,3,'#6a4a28',tx,1.5,tz,W,8);S(2.2,'#d4552a',tx,4.2,tz);S(1.6,'#e8803a',tx+1,4.8,tz+.5)}});
 // ベンチ・おけ
 B(3,.3,.9,'#8a6a3a',x-9,.7,z+7.5);[-1.2,1.2].forEach(s=>B(.2,.6,.8,'#6a4a28',x-9+s,.3,z+7.5));
 for(let i=0;i<3;i++)C(.45,.35,.4,'#c9a06a',x-9+i*1.3-1.3,.25,z+4.8,W,10);
 // ばいてん(コーヒー牛乳など)
 {const sx=x+9.5,sz=z+6.5,s=G(sx,0,sz);s.rotation.y=-PI/2;B(4.4,1.1,1.4,'#a9825a',0,.55,0,s);B(4.8,.2,1.8,'#7a5a30',0,1.15,0,s);const aw=G(0,3.3,1.2,s);aw.rotation.x=.45;for(let k=0;k<6;k++)B(.8,.1,2,k%2?'#fff':'#2a7fb8',-2+k*.8,0,0,aw);
  [-2,2].forEach(q=>C(.1,.1,3.4,'#6a4a28',q,1.7,1.2,s,6));const lb=lbl('🥛 おんせんの ばいてん',250,48,24,'#2a7fb8f2','#fff');add(lb,0,4.1,1.8,s);
  const v=fakeAv('おかみさん',77);v.position.set(0,0,-.3);s.add(v);let bt=rnd(2,8);ANI.push((t,dt)=>{bt-=dt;if(bt<0){bt=rnd(9,18);if(near(sx,sz,22))bubble(v,pick(['いらっしゃい♨','おふろあがりに 牛乳どう?','ゆっくり つかってね','ぽかぽか するよ〜']))}});
  IA.push({x:sx-Math.sin(PI/2)*0-3,z:sz,r:2.9,text:'🥛 おんせんの ばいてん',fn:()=>openShop('ons'),show:()=>!M&&!TW.in});solidBox(sx,sz,.9,2.4)}
 // ゆげ
 const st=[];for(let i=0;i<22;i++){const m=new TH.SpriteMaterial({map:steamTex(),transparent:true,opacity:0,depthWrite:false});const s=new TH.Sprite(m);W.add(s);st.push({s,m,a:Math.random(),p:pools[i%2],ox:rnd(-1,1),oz:rnd(-1,1)})}
 ANI.push((t,dt)=>{
  st.forEach(o=>{o.a=(o.a+dt*.12)%1;const k=o.a,[px,pz,r]=o.p;o.s.position.set(px+o.ox*r*.8+Math.sin(t/1400+k*6)*.4,.8+k*4.2,pz+o.oz*r*.8);const sc=1.6+k*3.2;o.s.scale.set(sc,sc,1);o.m.opacity=Math.sin(k*PI)*.34});
  yz.forEach((s,i)=>{const p=pools[i%2],a=t/3500*(i%2?-1:1)+i*1.7,rr=p[2]*.55;s.position.set(p[0]+Math.cos(a)*rr,.75+Math.sin(t/500+i)*.04,p[1]+Math.sin(a)*rr)});
  let n=0;try{n=nightK(gHour())}catch(e){}lm.emissiveIntensity=.2+n*2.2;
  // おふろに はいっているあいだ
  if(BATH.on){if(!(M&&M.kind=='sit'&&M.b&&M.b.bath)){onsOut()}else{BATH.t+=dt;if(BATH.t>=BATH.n*8+8){BATH.n++;tick(BATH.t>=25?'♨ ぽかぽか… 元気が もどってきたよ':'♨ ぽかぽか… もうすこし つかろう')}}}
 })}
function bathIn(px,pz){if(!ready())return;if(M)endMode(true);const b={bx:px+rnd(-.8,.8),bz:pz+rnd(-.8,.8),yaw:0,bath:1};M={kind:'sit',t:0,b};b.sit=1;TW.x=b.bx;TW.z=b.bz;TW.ax=TW.x;TW.az=TW.z;TW.pose={k:2,x:b.bx,z:b.bz,r:b.yaw};BATH.on=1;BATH.t=0;BATH.n=0;send({t:'tp_onsen',a:'in'});tick('♨ おふろに はいりました(25びょう つかると 元気が まんたん。うごくと でます)')}
function onsOut(){if(!BATH.on)return;BATH.on=0;send({t:'tp_onsen',a:'out'})}
function onsMsg(m){if(m.a!='out')return;if(m.ok){tick('♨ いいゆだった! 💗 元気が まんたんに なったよ');tone(660,.2,.06)}else if(m.el>0)tick('♨ もうすこし つかると 元気が もどるよ(25びょう〜)')}

/* ---------- 公園の むしとり ---------- */
const PKB={x0:-82,x1:-23,z0:-86,z1:-44},BUGZ={list:[],spT:1,near:null,cd:0,pend:null,greet:0,ic:{},ia:{x:0,z:0,r:3.8,text:'🥅 むしあみで つかまえる',fn:()=>bugCatch(),show:()=>BUGZ.near!=null&&!M&&!TW.in}};
function inPark(x,z,m){m=m||0;return x>PKB.x0-m&&x<PKB.x1+m&&z>PKB.z0-m&&z<PKB.z1+m}
function bugDraw(kind){const cv=document.createElement('canvas');cv.width=cv.height=64;const c=cv.getContext('2d');if(!c||!c.beginPath)return cv;
 const el_=(x,y,rx,ry,col,rot)=>{c.beginPath();c.ellipse(x,y,rx,ry,rot||0,0,PI*2);c.fillStyle=col;c.fill()};
 if(kind=='dragonfly'){c.strokeStyle='#d8402a';c.lineWidth=4;c.beginPath();c.moveTo(8,34);c.lineTo(52,34);c.stroke();el_(54,34,6,5,'#c82a1a');[[-.35,24],[.35,24],[-.35,40],[.35,40]].forEach(([r,x],i)=>el_(x+10,i<2?24:40,14,4,'rgba(200,230,255,.8)',r*(i<2?1:-1)));}
 else if(kind=='cicada'){el_(32,34,16,10,'#5a3a22');el_(50,34,7,6,'#4a2a18');el_(24,22,16,6,'rgba(210,235,255,.85)',-.5);el_(24,46,16,6,'rgba(210,235,255,.85)',.5);el_(52,32,2,2,'#e22')}
 else if(kind=='firefly'){const g=c.createRadialGradient(22,34,2,22,34,26);g.addColorStop(0,'rgba(220,255,120,1)');g.addColorStop(1,'rgba(220,255,120,0)');c.fillStyle=g;c.fillRect(0,0,64,64);el_(40,34,13,6,'#2a2a2a');el_(24,34,8,6,'#e8ff6a');el_(30,22,10,4,'rgba(255,255,255,.5)',-.5)}
 else{el_(32,34,18,16,'#ffffff');el_(32,34,12,10,'#dff3ff');el_(20,24,10,4,'rgba(255,255,255,.9)',-.6);el_(44,24,10,4,'rgba(255,255,255,.9)',.6);el_(26,32,2,2,'#357');el_(38,32,2,2,'#357')}
 return cv}
function bugMat(b){if(BUGZ.ic[b.id])return BUGZ.ic[b.id];let m;if(b.dr){m=new TH.SpriteMaterial({map:new TH.CanvasTexture(bugDraw(b.dr)),transparent:true,depthWrite:false})}BUGZ.ic[b.id]=m||null;return m}
function bugSprite(b){const m=bugMat(b);let s;if(m){s=new TH.Sprite(m);s.scale.set(.85,.85,1)}else{s=esp(b.icon);s.scale.set(.8,.8,1)}return s}
function bugIconEl(b){if(b.dr){try{const i=el('img','width:30px;height:30px;vertical-align:middle');i.src=bugDraw(b.dr).toDataURL();return i}catch(e){}}return el('span','font-size:26px;vertical-align:middle',b.icon||'🐛')}
const bugKind=b=>b.dr=='firefly'?'glow':(b.id=='b_ari'||b.id=='b_kata'||b.id=='b_kumo'||b.id=='b_kab'||b.id=='b_kuw'||b.id=='b_koga')?'crawl':(b.id=='b_hat'||b.id=='b_kir'||b.id=='b_kor'||b.id=='b_suz')?'hop':'fly';
function bugsNow(){if(!ST.cat||!ST.cat.bugs)return[];let se=0,h=12;try{se=seasonIdx();h=gHour()}catch(e){}const night=h>=20||h<4.5,day=h>=5&&h<19;
 return ST.cat.bugs.filter(b=>b.se.includes(String(se))&&(b.wh=='a'||(b.wh=='d'&&day)||(b.wh=='n'&&night)))}
function bugPick(L){let t=0;L.forEach(b=>t+=b.w);let r=Math.random()*t;for(const b of L){r-=b.w;if(r<=0)return b}return L[0]}
function bugSpawn(L){const b=bugPick(L);for(let k=0;k<8;k++){const a=Math.random()*PI*2,d=rnd(5,20),x=TW.x+Math.cos(a)*d,z=TW.z+Math.sin(a)*d;
  if(!inPark(x,z,-2)||Math.hypot(x+68,z+74)<8.5)continue;
  const s=bugSprite(b);W.add(s);const o={b,s,x,z,y:0,h:Math.random()*PI*2,k:bugKind(b),t:Math.random()*9,life:rnd(30,60),st:0,u:0};BUGZ.list.push(o);return}}
function bugDel(o){W.remove(o.s);const i=BUGZ.list.indexOf(o);if(i>=0)BUGZ.list.splice(i,1)}
function bugFrame(t,dt){
 const inP=!TW.in&&!(M&&M.kind=='room')&&ST.ready&&inPark(TW.x,TW.z,5);
 if(!inP){if(BUGZ.list.length){BUGZ.list.slice().forEach(bugDel)}BUGZ.near=null;BUGZ.greet=0;return}
 if(!BUGZ.greet){BUGZ.greet=1;if(bugsNow().length)tick('🥅 こうえんに 虫が いるよ! ちかづくと 「むしあみ」ボタンが でます(📖むしずかん)')}
 BUGZ.cd=Math.max(0,BUGZ.cd-dt);BUGZ.spT-=dt;const L=bugsNow();
 if(L.length&&BUGZ.spT<=0&&BUGZ.list.length<9){BUGZ.spT=rnd(1.2,3);bugSpawn(L)}
 let best=null,bd=1e9;
 BUGZ.list.slice().forEach(o=>{o.t+=dt;o.life-=dt;
  if(o.st==1){o.u+=dt;o.y+=dt*3;o.s.material&&0;if(o.u>.5)return bugDel(o);o.s.position.set(o.x,o.y+.6,o.z);return}
  if(o.st==2){o.u+=dt;o.x+=Math.cos(o.h)*dt*7;o.z+=Math.sin(o.h)*dt*7;o.y+=dt*4;if(o.u>1.2)return bugDel(o);o.s.position.set(o.x,o.y+.9,o.z);return}
  if(!L.some(b=>b.id==o.b.id)||o.life<0||Math.hypot(o.x-TW.x,o.z-TW.z)>38||!inPark(o.x,o.z,-1))return bugDel(o);
  if(Math.random()<dt*.6)o.h+=rnd(-1.2,1.2);
  let sp=o.k=='fly'?1.5:o.k=='glow'?.7:o.k=='hop'?0:.5,y=.3;
  if(o.k=='fly'){y=1.2+Math.sin(o.t*2.2)*.35}else if(o.k=='glow'){y=1.1+Math.sin(o.t*1.3)*.4}
  else if(o.k=='hop'){const ph=(o.t%1.6)/1.6;if(ph<.35){sp=2.6;y=.3+Math.sin(ph/.35*PI)*.9}else sp=0}
  const nx=o.x+Math.cos(o.h)*sp*dt,nz=o.z+Math.sin(o.h)*sp*dt;if(inPark(nx,nz,-1)&&Math.hypot(nx+68,nz+74)>7.4){o.x=nx;o.z=nz}else o.h+=PI*.7;
  o.y=y;o.s.position.set(o.x,y,o.z);
  if(o.k=='glow'&&o.s.material)o.s.material.opacity=.55+.45*Math.sin(o.t*3);
  const d=Math.hypot(o.x-TW.x,o.z-TW.z);if(d<bd){bd=d;best=o}});
 BUGZ.near=(best&&bd<3.8)?best:null;
 if(BUGZ.near){BUGZ.ia.x=BUGZ.near.x;BUGZ.ia.z=BUGZ.near.z;BUGZ.ia.text='🥅 '+BUGZ.near.b.name+'を つかまえる'}}
function bugCatch(){const o=BUGZ.near;if(!o||BUGZ.cd>0||!ready())return;BUGZ.cd=1;o.st=3;BUGZ.pend=o;tone(520,.08,.05);send({t:'tp_bug',id:o.b.id});
 const fx=esp('✨');fx.scale.set(1.3,1.3,1);W.add(fx);fx.position.set(o.x,o.y+.5,o.z);let k=0;ANI.push(function f(t,dt){k+=dt;fx.position.y+=dt*1.2;if(k>.6){W.remove(fx);const i=ANI.indexOf(f);if(i>=0)ANI.splice(i,1)}})}
function bugMsg(m){const o=BUGZ.pend,b=(ST.cat&&ST.cat.bugs||[]).find(x=>x.id==m.id);BUGZ.pend=null;if(!b)return;
 if(m.ok){if(o)bugDel(o);tone(880,.12,.07);tick('🥅 '+b.name+' を つかまえた!'+(m.first?' (はじめて! ★+'+(m.bonus||0)+')':'')+(m.all?' 🎉 むしずかん コンプリート!':''))}
 else{tick('💨 '+b.name+'に にげられた…');if(o){o.st=2;o.u=0;o.h=Math.atan2(o.z-TW.z,o.x-TW.x)}}}
function bugBook(){if(!ready())return;const L=(ST.cat&&ST.cat.bugs)||[],stock=ST.bug||{},seen=ST.bz||[];let tot=0,cnt=0;L.forEach(b=>{const c=stock[b.id]||0;tot+=c*b.price;cnt+=c});
 const SN=['🌸','☀','🍂','❄'];
 panel('📖 むしずかん',pn=>{pn.append(el('div','',star()));pn.append(el('div','font-size:13px;margin-bottom:6px','見つけた '+seen.length+' / '+L.length+'しゅるい ・ こうえんで 🥅 で つかまえよう(きせつ・じかんで でる虫が かわるよ)'));
  if(cnt)pn.append(btn('ぜんぶ うる(虫 '+cnt+'ひき ★'+tot+')',()=>send({t:'tp_bugsell',id:'all'}),'s','margin-bottom:8px'));
  L.forEach(b=>{const know=seen.includes(b.id),c=stock[b.id]||0,r=el('div','display:flex;align-items:center;gap:8px;padding:5px 2px;border-bottom:1px solid #ffffff22');
   const ic=know?bugIconEl(b):el('span','font-size:26px;width:30px;text-align:center;opacity:.5','❓');r.append(ic);
   const tx=el('div','flex:1;font-size:14px',know?'<b>'+b.name+'</b> ・ ★'+b.price+'<br><span style="font-size:12px;opacity:.8">'+[...b.se].map(i=>SN[+i]).join('')+' '+(b.wh=='n'?'🌙よる':b.wh=='d'?'☀ひる':'いつでも')+(b.w<2?' ・ ✨レア':'')+'</span>':'？？？ <span style="font-size:12px;opacity:.7">(どこかに いるよ)</span>');r.append(tx);
   if(know)r.append(el('span','font-size:14px;min-width:34px','×'+c),c?btn('うる',()=>send({t:'tp_bugsell',id:b.id}),'s','min-width:48px;padding:4px 8px'):el('span','min-width:48px'));pn.append(r)});
  pn.append(btn('とじる',closePanel,'g','margin-top:8px'))},{k:'bugs'})}
function bugUI(){UI.col.append(btn('📖 むしずかん',()=>bugBook(),'s'))}
function onsBuildAll(){onsBuild();const sg=lbl('🥅 むしとり OK! むしあみボタンで つかまえよう',320,48,22,'#2f8f4af2','#fff');add(sg,-52,3.6,-44.6);ANI.push((t,dt)=>{try{bugFrame(t,dt)}catch(e){}})}

const TP_VERSION='update35';
/* ---------- サーバーとのやりとり ---------- */
function tsend(m){if(Math.abs(ST.gen-lastGen)>=1){lastGen=ST.gen;send({t:'tp_gen',v:Math.round(ST.gen)})}send(m)}
function tpMsg(m){
 if(m.t=='tp_me'){['inv','cars','car','fur','cl','fk','sch','tk','bk','er','bug','bz'].forEach(k=>{if(m[k]!=null)ST[k]=m[k]});if(m.cat)ST.cat=m.cat;if(m.now)DAYX.off=m.now-Date.now();ST.gen=m.gen;lastGen=m.gen;ST.ready=1;
  if(ST.held&&!(ST.inv[ST.held]>0))ST.held='';rerender()}
 else if(m.t=='tp_msg'){tick(m.m);if(m.ok){tone(880,.1,.06)}}
 else if(m.t=='tp_test')quiz(m);
 else if(m.t=='tp_res')quizRes(m);
 else if(m.t=='tp_po')poMsg(m);
 else if(m.t.startsWith('mt_'))mtMsg(m);
 else if(m.t=='pad_code'||m.t=='pad_state'||m.t=='pad_in')padMsg(m);
 else if(m.t=='tp_wk')wkMsg(m);
 else if(m.t=='tp_bug_r')bugMsg(m);
 else if(m.t=='tp_on')onsMsg(m);
 else if(m.t=='tp_er')erMsg(m);
 else extMsg(m)}
/* ---------- addon.js から呼ばれる入り口 ---------- */
let F=null,built=0,posT=0;
const BERR=[];
function sf(n,f){try{f()}catch(e){BERR.push(n+': '+e.message);console.error('town_plus',n,e)}}
function build(){if(built)return;built=1;
 [['ground',()=>ground()],['plaza',()=>plaza(0,58)],['tower',()=>tower(TOWER.x,TOWER.z)],['street',()=>street()],['amusement',()=>amusement()],['park',()=>parkArea()],['school',()=>school()],['setupExtra',()=>setupExtra()],['npc',()=>npcInit()],['extraBuild',()=>extraBuild()],['jan',()=>janOut()],['cafe',()=>sbxOut()],['poles',()=>polesBuild()],['festival',()=>{festBuild();festFwBuild()}],['ura',()=>uraOut()],['bus',()=>busBuild()],['sbus',()=>sbBuild()],['ons',()=>onsBuildAll()],['crowd',()=>crowdInit()],['work',()=>workBuild()]].forEach(([n,f])=>sf(n,f));
 TW.sc.add(W);if(BERR.length)setTimeout(()=>tick('⚠ 一部の読みこみに失敗: '+BERR.join(' / ')),1500)}
function reset(){endMode(true);if(me)send({t:'tp_me'});closePanel();TW.yo=0;TW.cd=0;QZ=null}
window.TWX={ntOff:false,spawn(){if(ARR.on){ARR.on=0;return[-62,72.5]}return[0,36]},
 init(f){F=f;const IE=[];[['nt',()=>ntLoad()],['build',()=>build()],['ui',()=>initUI(f)],['clock',()=>clockUI()],['season',()=>seasonBuild()],['work',()=>workUI()],['place',()=>tp15Init()],['pad',()=>padUI()],['mt',()=>mtUI()],['pl',()=>plUI()],['bug',()=>bugUI()]].forEach(([n,g])=>{try{g()}catch(e){IE.push(n+': '+e.message);console.error('town_plus init',n,e)}});if(IE.length)tick('町の拡張の読みこみに失敗しました: '+IE.join(' / '));else tick('🧩 町の拡張 '+TP_VERSION+' を読みこみました')
  const _on=on;on=m=>{if(m&&typeof m.t=='string'&&(m.t.startsWith('tp_')||m.t.startsWith('pad_')||m.t.startsWith('mt_')))return tpMsg(m);if(m&&extMsg(m))return;return _on(m)};
  addEventListener('keydown',e=>{if(!TW.on)return;if(e.key=='Escape'&&(M||UI.pn.style.display!='none')){if(UI.pn.style.display!='none')closePanel();else endMode(false)}if((e.key=='e'||e.key=='E'||e.key=='Enter')&&curIA&&UI.pn.style.display=='none'&&!/INPUT|TEXTAREA/.test((document.activeElement||{}).tagName||''))curIA.fn()})},
 pre,input,fix:(nx,nz,ox,oz,r)=>M&&M.kind=='drive'?[nx,nz]:fixAll(nx,nz,ox,oz,r),
 post(t,dt){try{post(t,dt)}catch(e){if(!TWX.err){TWX.err=1;console.error(e)}}},
 ex(){return{y:+(TW.yo||0).toFixed(2),v:M&&M.kind=='drive'?M.id:'',h:ST.held||'',f:[ST.fk.head||'',ST.fk.face||'',ST.fk.body||'']}},
 mkFur,furAct,cam,conv,reset,leave:reset,dbg:{ST,TW,bugFrame,bugsNow,bugCatch,bugMsg,bugBook,BUGZ,onsBuild,bathIn,onsOut,onsMsg,BATH,kcMake,dress,KC,PLACES,ferrisT:()=>0,sbFrame,sbPhase,SB,SBL,driveStart,CARSTY,mtOpen,mtWatchU,mtSelf,mtSaved,mtMsg,MT,fortune,busRide,busGo,mtPanel,mtChan,mtWatch,MCH,openPC,liveSetup,liveStart,liveSay,liveEnd,LV,mtIcon,liveReact,padIn,padData,padMsg,PD,seasonIdx,gHour,playFilm,FILMS,posterEdit,posterView,placePanel,PO,FEST,obRefresh,poMsg,OBG,wkMsg,erMsg,openErrand,workStart,wkPick,WK,musStep,musTick,MUS,SS,rideTrain,IA,ST,get M(){return M},driveStart,towerRide,enterRoom,lesson,openSchool,openGame,openCinema,boardMenu,trainPhase,STN,GM,extMsg},
 enter(){musEnter();UI.col.style.display=TW.on?'flex':'none';if(!ST.ready)send({t:'tp_me'})}};

})();
