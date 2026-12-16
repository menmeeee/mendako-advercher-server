/* メンダコアドベンチャー 拡張アドオン: 動画背景/30曲BGM/録画+ライブラリ/ライブ修復/画面キャリブレーション/3Dタウン/高品質3Dメンダコ */
(()=>{'use strict';
const MENDAKO_ADDON='update35',MENDAKO_HTML=(document.querySelector('meta[name=mendako-version]')||{}).content||'?';
const mk=(t,c,h)=>{const e=document.createElement(t);if(c)e.style.cssText=c;if(h!=null)e.innerHTML=h;return e};
const bt_=(t,f,cl)=>{const b=mk('button','min-width:90px;padding:6px 12px;font-size:15px',t);if(cl)b.className=cl;b.onclick=f;return b};
const st=mk('style');st.textContent=`:root{--it:0px;--ir:0px;--ib:0px;--il:0px}
.ui{z-index:2}.ui,#hud{top:var(--it)!important;right:var(--ir)!important;bottom:var(--ib)!important;left:var(--il)!important}
#tc{top:auto!important;left:var(--il)!important;right:var(--ir)!important;bottom:calc(var(--ib) + max(12px,env(safe-area-inset-bottom)))!important;padding:0 max(10px,env(safe-area-inset-left)) 0 max(10px,env(safe-area-inset-right))}
#tc .b{height:min(34vh,150px)!important}
#js{left:calc(var(--il) + 24px)!important;bottom:calc(var(--ib) + 24px + env(safe-area-inset-bottom))!important}#hj{right:calc(var(--ir) + 28px)!important;bottom:calc(var(--ib) + 36px + env(safe-area-inset-bottom))!important}
.gpf{outline:4px solid #fd3!important;outline-offset:2px}\n/* 画面より項目が多いとき、上下が切れずにスクロールできるようにする */\n.ui{overflow-y:auto;justify-content:flex-start!important}.ui>:first-child{margin-top:auto}.ui>:last-child{margin-bottom:auto}
@supports(height:100dvh){body{height:100dvh}#g{width:min(calc(100vw - var(--il) - var(--ir)),calc((100dvh - var(--it) - var(--ib))*16/9))!important}}
#g{left:calc(50% + (var(--il) - var(--ir))/2)!important;top:calc(50% + (var(--it) - var(--ib))/2)!important;width:min(calc(100vw - var(--il) - var(--ir)),calc((100vh - var(--it) - var(--ib))*16/9))!important}
/* レイヤー: 0=背景(海動画/海アニメ/壁紙のどれか1つ) 1=ゲーム・3D 2=メニュー(.ui) 3以上=町・ボタン */\n#vbg,#vbc,#wpc{position:fixed;inset:0;width:100%;height:100%;object-fit:cover;z-index:0;display:none;pointer-events:none}#g{z-index:1}
.tb{position:fixed;z-index:6;display:none}.tb button{min-width:0;padding:6px 12px;font-size:15px;margin:2px}`;document.head.append(st);

/* ---------- 画面キャリブレーション ---------- */
const CK='mcal',ap=()=>{let c={};try{c=JSON.parse(localStorage[CK]||'{}')}catch(e){}const r=document.documentElement.style;const z=Math.max(50,Math.min(100,+localStorage.msz||100)),mx=innerWidth*(100-z)/200,my=innerHeight*(100-z)/200;['t','r','b','l'].forEach(k=>r.setProperty('--i'+k,(c[k]||0)+(k=='t'||k=='b'?my:mx)+'px'))};ap();addEventListener('resize',ap);
function calStart(){const sides=[['t','上'],['r','右'],['b','下'],['l','左']],res={};let k=0,d=0;
 const ov=mk('div','position:fixed;inset:0;z-index:99;background:#000d;color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;font-size:15px;touch-action:none'),
 tx=mk('div','max-width:60vw;pointer-events:none'),sp=mk('div','position:fixed;background:#ff0;box-shadow:0 0 12px #ff0;z-index:100');ov.append(tx);document.body.append(ov,sp);
 const x=bt_('やめる',()=>{ov.remove();sp.remove()},'g');x.style.cssText+=';position:fixed;left:50%;top:70%;transform:translateX(-50%)';ov.append(x);
 const pl=()=>{const s=sides[k][0],h=s=='t'||s=='b',n=Math.round(d);sp.style.cssText='position:fixed;background:#ff0;box-shadow:0 0 12px #ff0;z-index:100;'+(h?'left:20%;right:20%;height:14px;':'top:20%;bottom:20%;width:14px;')+({t:'top',r:'right',b:'bottom',l:'left'})[s]+':'+n+'px';
  tx.innerHTML='【'+sides[k][1]+'の端】'+(k+1)+'/4<br>黄色い帯をタップ。押せないときは帯の近くをタップ→帯が1pxずつ内側へ寄ります(いま '+n+'px)'};
 const ds=e=>{const s=sides[k][0];return s=='t'?e.clientY:s=='b'?innerHeight-e.clientY:s=='l'?e.clientX:innerWidth-e.clientX};
 ov.onpointerdown=e=>{const dist=ds(e);if(e.target==x)return;
  if(dist<=d+16&&dist>=d-2&&(()=>{const r=sp.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom})()){res[sides[k][0]]=Math.ceil(d)+1;k++;d=0;if(k>3){localStorage[CK]=JSON.stringify(res);ap();ov.remove();sp.remove();tick('画面を調整しました');return}}
  else d=Math.max(d+1,Math.min(dist-6,d+6));pl()};
 pl()}
const calRow=mk('div','display:flex;gap:8px;flex-wrap:wrap;justify-content:center');calRow.append(bt_('📐 画面調整',calStart,'s'),bt_('調整リセット',()=>{delete localStorage[CK];ap();tick('リセットしました')},'g'));$('set').append(calRow);
/* ---------- 設定: 画面の大きさ / 操作ボタン / コントローラー ---------- */
const szRow=mk('div','display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center;font-size:15px');
const szIn=mk('input','width:min(240px,60vw);padding:0;border:0');szIn.type='range';szIn.min=50;szIn.max=100;szIn.step=5;szIn.value=+localStorage.msz||100;
const szLb=mk('span','min-width:3.2em',szIn.value+'%');szIn.oninput=()=>{localStorage.msz=szIn.value;szLb.textContent=szIn.value+'%';ap()};
szRow.append(mk('span','','🖥 画面の大きさ'),szIn,szLb,bt_('100%に戻す',()=>{delete localStorage.msz;szIn.value=100;szLb.textContent='100%';ap()},'g'));
const TM=['auto','on','off'],TN={auto:'自動(タッチ端末だけ)',on:'いつも表示',off:'表示しない'};
const tmB=bt_('',()=>{localStorage.mtc=TM[(TM.indexOf(localStorage.mtc||'auto')+1)%3];tmB.textContent='📱 操作ボタン: '+TN[localStorage.mtc];tcUpd()},'s');tmB.textContent='📱 操作ボタン: '+TN[localStorage.mtc||'auto'];
const gpL=mk('div','font-size:14px;color:#9fd','🎮 コントローラー: 未接続(Bluetoothでつないでボタンを1つ押す)');
const stRow=mk('div','display:flex;gap:8px;flex-wrap:wrap;justify-content:center');stRow.append(tmB);
$('set').append(szRow,stRow,gpL);

/* ---------- 動画背景 ---------- */
const vb=mk('video');vb.id='vbg';vb.muted=vb.loop=vb.playsInline=vb.autoplay=true;const vc=mk('canvas');vc.id='vbc';vc.width=320;vc.height=180;const wp=mk('canvas');wp.id='wpc';wp.width=640;wp.height=360;document.body.prepend(wp,vc,vb);const wx=wp.getContext('2d');
let sOn=0;/* sOn=海(動画/アニメ)を出す。壁紙を選んでいるときは0 */
let vOK=0,vOn=0,vI=-1;const vx=vc.getContext('2d'),VS=['video/bg1.mp4','video/bg2.mp4','video/bg3.mp4'];
vb.onerror=()=>{vOK=0;vb.style.display='none';vc.style.display=sOn?'block':'none'};vb.onplaying=()=>{vOK=1;vc.style.display='none';vb.style.display=sOn?'block':'none'};
const bub=Array.from({length:26},(_,i)=>({x:Math.random()*320,y:Math.random()*180,r:2+Math.random()*5,s:.2+Math.random()*.6}));
(function wl(){requestAnimationFrame(wl);if(wp.style.display=='block'&&me&&me.bg>=0)drawBG(wx,me.bg)})();
(function va(t){requestAnimationFrame(va);if(!sOn||vOK)return;const g=vx.createLinearGradient(0,0,0,180);g.addColorStop(0,`hsl(${195+20*Math.sin(t/7000)},75%,32%)`);g.addColorStop(1,`hsl(${225+15*Math.cos(t/9000)},85%,9%)`);vx.fillStyle=g;vx.fillRect(0,0,320,180);
 vx.fillStyle='#fff1';for(let i=0;i<5;i++){const a=Math.sin(t/3000+i)*30+i*70;vx.beginPath();vx.moveTo(a,0);vx.lineTo(a+30,0);vx.lineTo(a-40,180);vx.lineTo(a-80,180);vx.fill()}
 vx.strokeStyle='#cef8';bub.forEach(b=>{b.y-=b.s;if(b.y<-8){b.y=188;b.x=Math.random()*320}vx.beginPath();vx.arc(b.x+Math.sin(t/500+b.r)*4,b.y,b.r,0,7);vx.stroke()});
 vx.font='34px serif';vx.fillText('🐙',(t/40)%400-40,90+Math.sin(t/900)*25);vx.font='20px serif';vx.fillText('🐟',320-(t/25)%400,130)})(0);
let vK=null;
function vbUpd(id){vOn=id!=''&&id!=null;const rv=localStorage.mbgv||'',wpOn=vOn&&!rv&&me&&me.bg>=0;sOn=vOn&&!wpOn?1:0;$('g').style.visibility=vOn?'hidden':'';wp.style.display=wpOn?'block':'none';
 if(!sOn){vb.pause();vb.style.display=vc.style.display='none';return}const i=id=='login'||id=='menu'?0:id=='strm'||id=='lib'||id=='watch'?1:2,k=rv||i;
 if(k!==vK){vK=k;vOK=0;vb.src=rv||VS[i];vb.play().catch(()=>{})}else if(vb.paused)vb.play().catch(()=>{});vb.style.display=vOK?'block':'none';vc.style.display=vOK?'none':'block'}
const _sh=show;show=id=>{_sh(id);vbUpd(id)};vbUpd(scr);

/* ---------- BGM 30曲 ---------- */
const BT='はじまりの海,さんご礁,深海散歩,夜光クラゲ,潮騒ワルツ,真珠のゆりかご,月夜の入江,氷の海,火山島,空飛ぶメンダコ,星屑ダンス,お菓子の街,ネオン港,古代遺跡,森の泉,砂漠のオアシス,雷雲トラベル,虹のかなた,宇宙遊泳,ひみつ基地,お祭り広場,ゆうやけ帰り道,雨の水族館,たぬきの縁側,ロボット工場,おもちゃ箱,ふしぎの図書館,カーニバル,夢のなか,エンディング'.split(','),
BN=BT.map((_,i)=>'bgm'+String(i+1).padStart(2,'0')+'.mp3'),PA=new Audio();let PT=0,PLn=-1;
const bu=mk('div','','<h2>🎵 BGM(全30曲)</h2><div style="font-size:13px">★250でメニューBGMに設定(一度買った曲は何度でも切替OK)。mp3が無い曲は自動生成の電子音で試聴します</div><div id="bgl" style="max-height:52vh;overflow:auto;display:flex;flex-direction:column;gap:4px;align-items:center"></div><div class="row" id="bgr"></div>');bu.id='bgmui';bu.className='ui ov';document.body.append(bu);
function stopP(){PA.pause();clearTimeout(PT);PLn=-1}
function playN(n,pl){stopP();clearInterval(bt);stopTrack();mcur=-1;PLn=pl?n:-1;au();const nx=()=>{if(PLn==n&&pl)playN((n+1)%30,1)};PA.onended=nx;PA.onerror=()=>{chip(20+n);if(pl)PT=setTimeout(nx,40000)};PA.src=BN[n];PA.volume=.9;PA.play().catch(()=>PA.onerror());tick('♪ '+(n+1)+'. '+BT[n])}
function bgmDraw(){const L=$('bgl');L.innerHTML='';BT.forEach((t,i)=>{const own=(me.mbo||[]).includes(i+1),cur=me.mbgm==i+1,d=mk('div','display:flex;gap:6px;width:min(560px,94vw);align-items:center;background:#fff1;border-radius:10px;padding:3px 8px','<span style="flex:1;text-align:left">'+(i+1)+'. '+t+'</span>');
 const a=bt_('▶ 試聴',()=>playN(i,0),'s'),b=bt_(cur?'使用中':own?'切替':'★250',()=>{if(!cur)send({t:'bgmbuy',n:i+1})});a.style.minWidth=b.style.minWidth='76px';d.append(a,b);L.append(d)})}
$('bgr').append(bt_('▶ プレイリスト',()=>playN(0,1)),bt_('⏹ 停止',()=>{stopP();clearInterval(bt)},'g'),bt_('デフォルトに戻す',()=>send({t:'bgmbuy',n:0}),'g'),bt_('戻る',()=>{stopP();mcur=-1;show('menu');bgm(0)},'g'));
/* ---------- ライブ映像の修復(WebRTCが通らない時はサーバー中継) ---------- */
const _sO=sOffer;sOffer=id=>{if(sp[id]){try{sp[id].pc.close()}catch(e){}delete sp[id]}_sO(id)};
const wv=$('wvid');wv.muted=true;wv.onplaying=()=>{$('wimg').style.display='none';wv.style.display='block'};
setInterval(()=>{if(!ls||!me)return;const l=LIVEL.find(x=>x.id==me.id);if(!l||!l.viewers)return;try{const c=mk('canvas');c.width=320;c.height=180;c.getContext('2d').drawImage($('g'),0,0,320,180);send({t:'lframe',img:c.toDataURL('image/jpeg',.5)})}catch(e){}},500);
/* ---------- 録画 + メンダーライブラリ ---------- */
let RC=null,RT=null,pm=0;const rb=mk('button','position:fixed;left:6px;top:78px;z-index:8;min-width:0;width:44px;height:44px;padding:0;border-radius:50%;font-size:20px;display:none','⏺');document.body.append(rb);
rb.onclick=async()=>{if(RC){RC.stop();return}const ti=prompt('録画のタイトル(30文字まで)','メンダコ冒険');if(!ti)return;au();
 const cv=TW.on?TW.cv:vis=='hub'?$('h3'):$('g');if(!cv.captureStream)return tick('この端末は録画に未対応です');const tr=cv.captureStream(30).getTracks();
 try{const m=await navigator.mediaDevices.getUserMedia({audio:true});tr.push(...m.getAudioTracks())}catch(e){tick('マイクなしで録画します(httpsが必要)')}
 try{if(AC&&MG){const ds=AC.createMediaStreamDestination();MG.connect(ds);tr.push(...ds.stream.getAudioTracks())}}catch(e){}
 const ch=[],o=MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')?{mimeType:'video/webm;codecs=vp8,opus'}:{},r=RC=new MediaRecorder(new MediaStream(tr),o);
 r.ondataavailable=e=>e.data.size&&ch.push(e.data);
 r.onstop=()=>{RC=null;rb.textContent='⏺';rb.style.background='';tr.forEach(t=>t.stop());const bl=new Blob(ch,{type:'video/webm'});tick('サーバーへ送信中…');RT=tok=>fetch(location.origin+'/rec_up?tok='+tok+'&title='+encodeURIComponent(ti),{method:'POST',body:bl}).then(x=>tick(x.ok?'🎬 録画をメンダーライブラリに保存しました':'送信に失敗しました')).catch(()=>tick('送信に失敗しました'));send({t:'rtok'})};
 r.start(1000);rb.textContent='⏹';rb.style.background='#e22';tick('🔴 録画開始: '+ti)};
const lb=mk('div','','<h2>📚 メンダーライブラリ</h2><video id="lv" controls playsinline style="width:min(640px,94vw);aspect-ratio:16/9;background:#000;border-radius:10px"></video><div id="ll" class="cards" style="max-height:30vh;overflow:auto"></div>');lb.id='lib';lb.className='ui ov';document.body.append(lb);
const lv=$('lv'),mu=v=>{if(v){pm=mute;mute=1;if(MG)MG.gain.value=0;stopP()}else{mute=pm;if(MG)MG.gain.value=mute?0:1}};
lb.append(bt_('戻る',()=>{lv.pause();mu(0);show('menu')},'g'));lv.onplay=()=>{if(!mute)mu(1)};
function drawLib(L){const e=$('ll');e.innerHTML=L.length?'':'まだ録画がありません';L.forEach(r=>{const d=mk('div','background:#fff2;border-radius:10px;padding:8px 12px;margin:3px;cursor:pointer','<b>'+esc(r.ti)+'</b><br><small>'+esc(r.u)+' ・ '+new Date(r.ts*1000).toLocaleString('ja-JP')+'</small>');d.onclick=()=>{if(LP){LP=0;localStorage.mbgv='/rec/'+r.f;vK=null;tick('背景にしました');show('menu');return}mu(1);lv.src='/rec/'+r.f;lv.play().catch(()=>{})};e.append(d)})}
let LP=0;
setInterval(()=>{rb.style.display=me?'block':'none'},1000);
/* ---------- メニュー追加 ---------- */
const mr=mk('div');mr.className='row';mr.append(bt_('🏙 3Dタウン',()=>twOpen()),bt_('🎵 BGM',()=>{bgmDraw();show('bgmui')},'s'),bt_('📚 メンダーライブラリ',()=>{show('lib');send({t:'rlist'});lv.removeAttribute('src');mu(1)},'s'));$('menu').append(mr);
/* ---------- 高品質3Dメンダコ ---------- */
mkAv=function(u,id){const g=new THREE.Group(),C=new THREE.Color(colOf(u)),ac=acOf(u),W=new THREE.Color('#fff'),M=(c,o)=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.45,metalness:.05},o||{})),A=(o,x,y,z)=>{o.position.set(x,y,z);g.add(o);return o},dk=C.clone().multiplyScalar(.7),lt=C.clone().lerp(W,.4);
 const bo=A(new THREE.Mesh(new THREE.SphereGeometry(.52,32,24,0,6.2832,0,1.75),M(C,{side:2})),0,.34,0);bo.scale.y=1.08;
 const sg=new THREE.CylinderGeometry(.52,.7,.3,32,1,true),P=sg.attributes.position;for(let i=0;i<P.count;i++)if(P.getY(i)<0){const k=1+.12*Math.sin(Math.atan2(P.getZ(i),P.getX(i))*8);P.setX(i,P.getX(i)*k);P.setZ(i,P.getZ(i)*k)}
 g.userData.sk=A(new THREE.Mesh(sg,M(dk,{side:2})),0,.2,0);
 for(let i=0;i<8;i++){const a=i/8*6.2832,s=Math.sin(a),c=Math.cos(a),r=A(new THREE.Mesh(new THREE.CylinderGeometry(.04,.085,.3,8),M(dk)),s*.62,.07,c*.62);r.rotation.set(-c*.5,0,s*.5);A(new THREE.Mesh(new THREE.SphereGeometry(.05,8,6),M(lt)),s*.74,-.06,c*.74)}
 [-1,1].forEach(s=>{const e=A(new THREE.Mesh(new THREE.SphereGeometry(.17,12,8),M(C)),s*.44,.8,0);e.scale.set(.6,1,.4);const n=A(new THREE.Mesh(new THREE.SphereGeometry(.11,10,8),M('#ffb0c0')),s*.44,.8,.04);n.scale.set(.45,.9,.3);
  A(new THREE.Mesh(new THREE.SphereGeometry(.085,16,12),M('#111',{roughness:.1})),s*.19,.52,.42);A(new THREE.Mesh(new THREE.SphereGeometry(.026,8,6),M('#fff',{emissive:'#fff'})),s*.17,.55,.49);
  const ch=A(new THREE.Mesh(new THREE.CircleGeometry(.07,12),M('#ff8fa8',{side:2})),s*.32,.4,.4);ch.rotation.y=s*.8});
 const mo=A(new THREE.Mesh(new THREE.TorusGeometry(.035,.01,6,12,3.14),M('#611')),0,.4,.5);mo.rotation.z=3.14;
 if(ac==1)[-1,1].forEach(s=>{const c=A(new THREE.Mesh(new THREE.ConeGeometry(.1,.22,8),M('#f36')),s*.14,.98,0);c.rotation.z=-s*1.57});
 else if(ac==2)A(new THREE.Mesh(new THREE.ConeGeometry(.2,.3,5),M('#fd3')),0,1.05,0);
 else if(ac==3)[-1,1].forEach(s=>A(new THREE.Mesh(new THREE.TorusGeometry(.1,.015,6,12),M('#222')),s*.19,.52,.5));
 else if(ac==4)[-1,1].forEach(s=>A(new THREE.Mesh(new THREE.ConeGeometry(.07,.25,6),M('#e22')),s*.25,1,0));
 else if(ac==5)A(new THREE.Mesh(new THREE.OctahedronGeometry(.13),M('#fd3')),0,1.1,0);
 if(u.pimg){g.children.forEach(o=>o.visible=false);A(new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.TextureLoader().load(u.pimg),transparent:true})),0,.55,0).scale.set(1.1,1.1,1)}
 (u.deco||[]).forEach(q=>{const s=espN(q[0]);s.position.set(q[1]*.45,.45-q[2]*.35,.45);s.scale.set(.3,.3,1);g.add(s)});
 const n=A(tspr([(u.icon||'')+' '+id],256,64,32),0,1.45,0);n.userData.nt=1;n.visible=!(window.TWX&&TWX.ntOff);n.scale.set(2,.5,1);return g};

/* ---------- 3Dタウン ---------- */
const SH=`ベッド|寝る|b2,.4,3,0,.3,0,0;b2,.5,.6,0,.7,-1.2,2;b2,1,.2,0,.7,-1.5,1
ソファ|座る|b2.4,.5,1,0,.25,0,0;b2.4,.8,.3,0,.7,-.45,1;b.3,.6,1,-1.1,.5,0,1;b.3,.6,1,1.1,.5,0,1
いす|座る|b.7,.1,.7,0,.5,0,0;b.7,.8,.1,0,.95,-.3,1;b.6,.5,.08,0,.25,.28,1;b.6,.5,.08,0,.25,-.28,1
テーブル|おく|b1.6,.1,1,0,.8,0,0;b1.5,.8,.08,0,.4,.4,1;b1.5,.8,.08,0,.4,-.4,1
デスク|はたらく|b1.8,.1,.8,0,.8,0,0;b.1,.8,.8,-.85,.4,0,1;b.1,.8,.8,.85,.4,0,1
本だな|よむ|b1.4,2,.4,0,1,0,1;b1.2,.05,.42,0,.5,0,2;b1.2,.05,.42,0,1,0,2;b1.2,.05,.42,0,1.5,0,2
ランプ|つける|c.08,1.4,0,0,.7,0,1;s.3,0,0,0,1.5,0,5
テレビ|見る|b1.6,.9,.1,0,1.2,0,1;b1.4,.75,.02,0,1.2,.06,3;b1.2,.5,.5,0,.25,0,0
れいぞうこ|あける|b.9,2,.8,0,1,0,2;b.9,.04,.82,0,1.2,0,1
たんす|あける|b1.2,1.2,.6,0,.6,0,0;b1.1,.03,.62,0,.4,0,1;b1.1,.03,.62,0,.8,0,1
ベンチ|座る|b2,.1,.6,0,.5,0,0;b.1,.5,.6,-.9,.25,0,1;b.1,.5,.6,.9,.25,0,1
スツール|座る|c.35,.1,0,0,.5,0,0;c.06,.5,0,0,.25,0,1
かびん|水やり|c.2,.4,0,0,.2,0,1;s.4,0,0,0,.7,0,4
カーペット|ふむ|b2.5,.03,2,0,.02,0,0
ピアノ|ひく|b1.6,.8,.7,0,.4,0,1;b1.8,.1,.8,0,.85,0,0;b1.6,.7,.1,0,1.3,-.3,1
かけどけい|見る|b.6,.6,.08,0,1.6,0,1;b.4,.4,.02,0,1.6,.05,2
はこ|あける|b.7,.5,.7,0,.25,0,0;b.72,.1,.72,0,.55,0,1
バスタブ|はいる|b2,.6,1,0,.3,0,2;b1.8,.05,.8,0,.62,0,3
ミラー|見る|b1,1.6,.05,0,1.3,0,3;b1.1,1.7,.04,0,1.3,-.02,1
ストーブ|あたたまる|b.8,1,.6,0,.5,0,1;b.5,.4,.02,0,.5,.31,5
ぬいぐるみ|だっこ|s.35,0,0,0,.35,0,2;s.25,0,0,0,.85,0,2
たな|おく|b1.6,.1,.4,0,1.2,0,0;b.1,1.2,.4,-.7,.6,0,1;b.1,1.2,.4,.7,.6,0,1
サボテン|さわる|c.15,1,0,0,.5,0,4;c.07,.4,0,.2,.6,0,4;c.2,.2,0,0,.1,0,1
おふとん|寝る|b1.6,.15,2.6,0,.08,0,2;b.7,.12,.5,0,.2,-1,3
ハンモック|寝る|b2,.1,.8,0,.6,0,3;b.08,1.2,.08,-1.05,.6,0,1;b.08,1.2,.08,1.05,.6,0,1
たいこ|たたく|c.5,.6,0,0,.3,0,0;c.5,.02,0,0,.62,0,2
ゴミばこ|すてる|c.25,.6,0,0,.3,0,1
すいそう|見る|b1.4,.8,.6,0,.8,0,3;b1.5,.4,.7,0,.2,0,1
ぼうえんきょう|のぞく|b.15,.15,1.2,0,1.2,0,1;b.6,1,.05,0,.5,0,1
ツリー|かざる|c.1,.4,0,0,.2,0,1;k.6,1.4,0,0,1.1,0,4`.split('\n').map(l=>{const[a,b,c]=l.split('|');return[a,b,c.split(';').map(p=>[p[0]].concat(p.slice(1).split(',').map(Number)))]}),
VN='木,白,黒,赤,青,緑,桃,金,紫,空'.split(','),VC='#a0713a,#f4f4f4,#333,#d33,#38d,#3a5,#f7a,#e8b923,#84c,#7cf'.split(',');
const TW={o:null,vt:null,vm:0,zm:0,ax:0,az:0,oth:{},mb:0,on:0,keys:{},joy:[0,0],cy:0,pt:.35,fp:0,x:0,z:36,in:null,fl:[],sel:-1,ed:0,pose:null,pl:[]};window.TW=TW;
const tt=()=>TW.o&&TW.o!=me.id?TW.vt:me.town;
const fN=id=>VN[id/30|0]+'の'+SH[id%30][0];
function mkF(id){if(id>=300&&window.TWX)return TWX.mkFur(id);const S=SH[id%30],C=new THREE.Color(VC[id/30|0]),cs=[C,C.clone().multiplyScalar(.55),C.clone().lerp(new THREE.Color('#fff'),.6),new THREE.Color('#8cf'),new THREE.Color('#3a5'),new THREE.Color('#f72')],g=new THREE.Group();
 S[2].forEach(q=>{const[k,w,h,d,x,y,z,ci]=q,ge=k=='b'?new THREE.BoxGeometry(w,h,d):k=='c'?new THREE.CylinderGeometry(w,w,h,16):k=='s'?new THREE.SphereGeometry(w,12,8):new THREE.ConeGeometry(w,h,12),
  m=new THREE.Mesh(ge,new THREE.MeshStandardMaterial({color:cs[ci],roughness:.6,emissive:ci==3||ci==5?cs[ci]:0,emissiveIntensity:ci==5?.9:ci==3?.3:0}));m.position.set(x,y,z);m.userData.ci=ci;g.add(m)});g.userData.id=id;return g}
function twInit(){if(TW.r)return;const cv=TW.cv=mk('canvas','position:fixed;inset:0;width:100vw;height:100vh;z-index:3;display:none;touch-action:none');document.body.append(cv);
 const r=TW.r=new THREE.WebGLRenderer({canvas:cv,antialias:true,preserveDrawingBuffer:true}),sc=TW.sc=new THREE.Scene(),cm=TW.cm=new THREE.PerspectiveCamera(65,1,.1,900);r.setPixelRatio(Math.min(devicePixelRatio,2));
 const sg=new THREE.SphereGeometry(600,24,16),P=sg.attributes.position,cl=[],top=new THREE.Color('#2f7fe0'),hz=new THREE.Color('#c8ecff');for(let i=0;i<P.count;i++){const c=hz.clone().lerp(top,Math.pow(Math.max(0,P.getY(i)/600),.6));cl.push(c.r,c.g,c.b)}
 sg.setAttribute('color',new THREE.Float32BufferAttribute(cl,3));TW.sky=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({vertexColors:true,side:1,fog:false}));sc.add(TW.sky);
 const sun=new THREE.Mesh(new THREE.SphereGeometry(18,16,12),new THREE.MeshBasicMaterial({color:'#fff3a0'}));sun.position.set(250,330,-300);sc.add(sun);TW.sun=sun;
 TW.cl=[];for(let i=0;i<16;i++){const c=new THREE.Group();for(let j=0;j<4;j++){const s=new THREE.Mesh(new THREE.SphereGeometry(8+Math.random()*7,10,8),new THREE.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.9}));s.position.set(j*10-15,Math.random()*4,Math.random()*6);s.scale.y=.6;c.add(s)}c.position.set(Math.random()*500-250,70+Math.random()*90,Math.random()*500-250);sc.add(c);TW.cl.push(c)}
 TW.hl=new THREE.HemisphereLight('#fff','#6a8',.85);sc.add(TW.hl);const dl=TW.dl=new THREE.DirectionalLight('#fff',.7);dl.position.set(40,80,-30);sc.add(dl);
 const gr=new THREE.Mesh(new THREE.PlaneGeometry(400,400),new THREE.MeshStandardMaterial({color:'#6bbf5a'}));TW.gr=gr;gr.rotation.x=-1.5708;sc.add(gr);
 [-16,0,16].forEach(v=>{[[64,4,0,v],[4,64,v,0]].forEach(q=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(q[0],q[1]),new THREE.MeshStandardMaterial({color:'#777'}));m.rotation.x=-1.5708;m.position.set(q[2],.02,q[3]);sc.add(m)})});
 for(let i=0;i<150;i++){const x=(Math.random()-.5)*360,z=(Math.random()-.5)*360;if(Math.abs(x)<100&&Math.abs(z)<100)continue;const t=new THREE.Group(),a=new THREE.Mesh(new THREE.CylinderGeometry(.3,.4,2,6),new THREE.MeshStandardMaterial({color:'#7a5230'})),b=new THREE.Mesh(new THREE.ConeGeometry(1.6,4,8),(TW.tm1||(TW.tm1=new THREE.MeshStandardMaterial({color:'#2f8f4a'}))));a.position.y=1;b.position.y=4;t.add(a,b);t.position.set(x,0,z);sc.add(t)}
 TW.pg=new THREE.Group();TW.rg=new THREE.Group();TW.fg=new THREE.Group();sc.add(TW.pg,TW.rg,TW.fg);TW.rg.position.y=TW.fg.position.y=100;
 TW.ring=new THREE.Mesh(new THREE.TorusGeometry(.8,.05,6,24),new THREE.MeshBasicMaterial({color:'#ff0'}));TW.ring.rotation.x=1.5708;TW.ring.visible=false;TW.fg.add(TW.ring);
 TW.rl=new THREE.PointLight('#fff',.9,30);TW.rl.position.y=102.8;sc.add(TW.rl);
 /* UI */
 const ui=TW.ui=mk('div','position:fixed;inset:0;z-index:5;display:none;pointer-events:none');
 const top_=mk('div','position:absolute;left:6px;top:6px;pointer-events:auto;max-width:66vw');top_.append(bt_('◀ もどる',twBack,'g'),bt_('👁 視点',()=>{TW.fp^=1;TW.vm=0},'s'),bt_('🏗 近くの区画',()=>twMenu(twNear()),'s'),bt_('🛰 俯瞰',()=>{TW.vm^=1;TW.fp=0;TW.cy=0;TW.ax=TW.x;TW.az=TW.z;TW.zm=0},'s'),bt_('＋',()=>twZoom(.8),'s'),bt_('－',()=>twZoom(1.25),'s'),bt_('🗺 MYマップ',mapToggle,'s'),bt_('👥 招待',twInvite,'s'));
 TW.inf=mk('div','position:absolute;right:8px;top:8px;background:#0008;border-radius:10px;padding:4px 10px;font-size:14px');
 TW.rb=mk('div','position:absolute;right:6px;top:44px;pointer-events:auto;display:none;text-align:right');TW.rb.append(bt_('⬆ 上の階',()=>twFl(1),'s'),bt_('⬇ 下の階',()=>twFl(-1),'s'));
 const sel1=TW.s1=mk('select','width:130px;font-size:14px;padding:4px');SH.forEach((s,i)=>sel1.add(new Option(s[0],i)));const sel2=TW.s2=mk('select','width:80px;font-size:14px;padding:4px');VN.forEach((s,i)=>sel2.add(new Option(s,i)));
 const pn=TW.pn=mk('div','position:absolute;left:50%;transform:translateX(-50%);bottom:8px;pointer-events:auto;display:none;background:#0009;border-radius:12px;padding:6px;text-align:center;max-width:60vw');
 pn.append(sel1,sel2,bt_('置く',twPut),bt_('⟲',()=>{if(TW.sel>=0){TW.fl[TW.sel][3]+=.7854;twF(1)}},'s'),bt_('🗑',()=>{if(TW.sel>=0){TW.fl.splice(TW.sel,1);TW.sel=-1;twF(1)}},'g'),(TW.eb=bt_('✏ 配置',()=>{TW.ed^=1;TW.eb.textContent=TW.ed?'🎮 あそぶ':'✏ 配置';if(!TW.ed){TW.sel=-1;twF()}},'s')));
 TW.mn=mk('div','position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:auto;display:none;background:#10243aee;border:3px solid var(--red);border-radius:14px;padding:12px;text-align:center');
 const jy=TW.jy=mk('div','position:absolute;left:18px;bottom:20px;width:130px;height:130px;border-radius:50%;background:#fff2;border:2px solid #fff5;touch-action:none;pointer-events:auto','<div style="position:absolute;left:45px;top:45px;width:40px;height:40px;border-radius:50%;background:#fff7" id="twk"></div>');
 const jm=e=>{const b=jy.getBoundingClientRect(),dx=(e.clientX-b.left-65)/50,dy=(e.clientY-b.top-65)/50,l=Math.hypot(dx,dy)||1,k=Math.min(1,l)/l;TW.joy=[dx*k,dy*k];$('twk').style.transform=`translate(${dx*k*40}px,${dy*k*40}px)`};
 jy.onpointerdown=e=>{jy.setPointerCapture(e.pointerId);jm(e)};jy.onpointermove=e=>{if(e.buttons||e.pressure)jm(e)};jy.onpointerup=jy.onpointercancel=()=>{TW.joy=[0,0];$('twk').style.transform=''};
 const mm=TW.mm=mk('canvas','position:absolute;right:8px;top:86px;background:#0007;border:2px solid #fff6;border-radius:10px;pointer-events:auto');mm.width=mm.height=150;
 mm.onpointerdown=e=>{if(TW.in)return;const b=mm.getBoundingClientRect(),wx=(e.clientX-b.left)/b.width*76-38,wz=(e.clientY-b.top)/b.height*76-38;TW.pl.forEach((p,i)=>{if(Math.abs(wx-p.x)<6&&Math.abs(wz-p.z)<6){TW.x=p.x;TW.z=p.z+6.5;TW.ax=TW.x;TW.az=TW.z;if(TW.mb)mapToggle();twMenu(i)}})};
 ui.append(top_,TW.inf,TW.rb,mm,pn,TW.mn,jy);document.body.append(ui);
 /* カメラ操作・タップ */
 let dn=null;const rc=new THREE.Raycaster(),V=new THREE.Vector2(),ry=(e,o)=>{V.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);rc.setFromCamera(V,cm);return rc.intersectObjects(o,true)[0]},anc=(o,k)=>{while(o&&o.userData[k]==null)o=o.parent;return o};
 const flo=e=>{V.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);rc.setFromCamera(V,cm);const p=new THREE.Vector3();return rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-100),p)};
 cv.onpointerdown=e=>{dn={x:e.clientX,y:e.clientY,m:0,d:-1};if(TW.in&&TW.ed){const h=ry(e,TW.fg.children),f=h&&anc(h.object,'i');if(f){TW.sel=f.userData.i;dn.d=f.userData.i;twF()}}};
 cv.onpointermove=e=>{if(!dn||!(e.buttons||e.pressure))return;const dx=e.clientX-dn.x,dy=e.clientY-dn.y;dn.m+=Math.abs(dx)+Math.abs(dy);dn.x=e.clientX;dn.y=e.clientY;
  if(dn.d>=0){const p=flo(e);if(p){const q=TW.fl[dn.d];q[1]=Math.max(-4.6,Math.min(4.6,Math.round(p.x*4)/4));q[2]=Math.max(-4.6,Math.min(4.6,Math.round(p.z*4)/4));twF()}}else if(TW.vm&&!TW.fp){if(!TW.in){const k=(TW.zm||80)/700;TW.ax-=dx*k;TW.az-=dy*k}}else{TW.cy-=dx*.006;TW.pt=Math.max(-1.5,Math.min(1.5,TW.pt+dy*.006))}};cv.onwheel=e=>{if(TW.vm)twZoom(e.deltaY>0?1.15:.87)};
 cv.onpointerup=e=>{if(!dn)return;const m=dn.m,d=dn.d;dn=null;if(d>=0){twSave();return}if(m>8)return;
  if(TW.in){if(!TW.ed){const h=ry(e,TW.fg.children),f=h&&anc(h.object,'i');if(f)twAct(f)}}else{const h=ry(e,TW.pg.children),f=h&&anc(h.object,'pl');if(f)twMenu(f.userData.pl)}};
 addEventListener('keydown',e=>{TW.keys[e.key.toLowerCase()]=1});addEventListener('keyup',e=>{TW.keys[e.key.toLowerCase()]=0});
 addEventListener('resize',()=>{if(TW.on){r.setSize(innerWidth,innerHeight);cm.aspect=innerWidth/innerHeight;cm.updateProjectionMatrix()}});window.TWX&&TWX.init({twF,twSave,twMenu,twEnter})}
function twNear(){let b=0,bd=1e9;TW.pl.forEach((p,i)=>{const d=Math.hypot(p.x-TW.x,p.z-TW.z);if(d<bd){bd=d;b=i}});return b}
function twBuild(){const T=tt()||{p:[]};TW.pg.clear();TW.pl=[];for(let i=0;i<16;i++){const x=(i%4-1.5)*16,z=(Math.floor(i/4)-1.5)*16,e=T.p&&T.p[i],g=new THREE.Group();g.userData.pl=i;TW.pl.push({x,z,e});
  const pad=new THREE.Mesh(new THREE.BoxGeometry(12,.1,12),new THREE.MeshStandardMaterial({color:'#d6ecb8'}));pad.position.y=.05;g.add(pad);
  const col=new THREE.Color().setHSL((i*.13)%1,.5,.75),MS=(c,o)=>new THREE.MeshStandardMaterial(Object.assign({color:c},o||{})),add=(m,x,y,z)=>{m.position.set(x,y,z);g.add(m);return m};
  if(!e){const s=tspr(['空き地 '+(i+1)],256,64,32);s.scale.set(5,1.25,1);add(s,0,2.2,0)}
  else if(e[0]=='h'){add(new THREE.Mesh(new THREE.BoxGeometry(6,3,6),MS(col)),0,1.6,0);const rf=add(new THREE.Mesh(new THREE.ConeGeometry(5,2.2,4),MS('#c33')),0,4.2,0);rf.rotation.y=.7854;add(new THREE.Mesh(new THREE.BoxGeometry(1,2,.1),MS('#6b4a2b')),0,1.1,3.05);[-2,2].forEach(s=>add(new THREE.Mesh(new THREE.BoxGeometry(1,1,.1),MS('#9df',{emissive:'#9df',emissiveIntensity:.3})),s,2,3.05))}
  else if(e[0]=='c'){const GR='#1c9a4a';add(new THREE.Mesh(new THREE.BoxGeometry(7,3.6,6),MS('#f5f7fa')),0,1.8,0);add(new THREE.Mesh(new THREE.BoxGeometry(7.3,.55,6.3),MS(GR)),0,3.3,0);add(new THREE.Mesh(new THREE.BoxGeometry(7.3,.28,6.3),MS('#2d6fe0')),0,2.85,0);add(new THREE.Mesh(new THREE.BoxGeometry(7.5,.3,6.5),MS('#888')),0,3.75,0);
   add(new THREE.Mesh(new THREE.BoxGeometry(4.6,1.8,.1),MS('#bfe9ff',{emissive:'#bfe9ff',emissiveIntensity:.4})),-.9,1.5,3.05);add(new THREE.Mesh(new THREE.BoxGeometry(1.2,2.1,.1),MS('#6b4a2b')),2.3,1.05,3.05);const sg=tspr(['🏪 コンビニ'],256,64,32);sg.scale.set(5,1.25,1);add(sg,0,5,0)}
  else{const n=e[1],h=n*3;add(new THREE.Mesh(new THREE.BoxGeometry(7,h,7),MS(new THREE.Color('#8aa0b8').lerp(col,.3))),0,h/2,0);add(new THREE.Mesh(new THREE.BoxGeometry(7.4,.4,7.4),MS('#556')),0,h+.2,0);add(new THREE.Mesh(new THREE.BoxGeometry(1.2,2,.1),MS('#6b4a2b')),0,1,3.55);
   for(let f=0;f<n;f++)[-2,0,2].forEach(s=>{if(f||s)add(new THREE.Mesh(new THREE.BoxGeometry(1,1,.1),MS('#ffe9a0',{emissive:'#ffe9a0',emissiveIntensity:.5})),s,f*3+1.8,3.55)});
   const s=tspr(['🏢 '+n+'階'],256,64,32);s.scale.set(5,1.25,1);add(s,0,h+1.8,0)}
  g.position.set(x,0,z);TW.pg.add(g)}}
function twMenu(i){const m=TW.mn,p=TW.pl[i],e=p.e,own=TW.o==me.id;m.innerHTML='<b>区画 '+(i+1)+'</b> <span style="font-size:13px">'+(own?'(★'+me.stars+')':'('+TW.o+'さんの町)')+'</span><br>';m.style.display='block';
 const B=(t,f,c)=>{const b=bt_(t,()=>{m.style.display='none';f&&f()},c);b.style.display='block';b.style.margin='6px auto';m.append(b)};
 if(!e){if(own){B('🏪 コンビニを建てる ★80',()=>send({t:'tbuild',p:i,k:'c'}));B('🏠 家を建てる ★50',()=>send({t:'tbuild',p:i,k:'h'}));B('🏢 ビルを建てる ★100',()=>send({t:'tbuild',p:i,k:'b'}))}else m.append('空き地です')}
 else{B(e[0]=='c'?'🏪 コンビニに入る':'🚪 中に入る',()=>e[0]=='c'?(window.TWX&&TWX.conv(i)):twEnter(i,1));if(own&&e[0]=='b'&&e[1]<20)B('➕ 1階 増築 ★'+(40+10*e[1])+' (いま'+e[1]+'階)',()=>send({t:'tbuild',p:i,k:'up'}))}B('とじる',0,'g')}
function twEnter(p,fl){window.TWX&&TWX.reset();TW.zm=0;TW.in={p,fl};TW.x=0;TW.z=3.2;TW.cy=0;TW.pose=null;twRoom()}
function twRoom(){const{p,fl}=TW.in,e=TW.pl[p].e,col=new THREE.Color().setHSL((p*.13+fl*.07)%1,.35,.82),G=TW.rg;G.clear();const MS=c=>new THREE.MeshStandardMaterial({color:c,side:2}),add=(m,x,y,z)=>{m.position.set(x,y,z);G.add(m);return m};
 add(new THREE.Mesh(new THREE.BoxGeometry(10,.2,10),MS('#c9a06c')),0,-.1,0);[[10,3.2,.2,0,1.6,-5],[10,3.2,.2,0,1.6,5],[.2,3.2,10,-5,1.6,0],[.2,3.2,10,5,1.6,0]].forEach(q=>add(new THREE.Mesh(new THREE.BoxGeometry(q[0],q[1],q[2]),MS(col)),q[3],q[4],q[5]));
 add(new THREE.Mesh(new THREE.BoxGeometry(2.4,1.4,.05),new THREE.MeshStandardMaterial({color:'#9df',emissive:'#9df',emissiveIntensity:.6})),0,1.8,-4.85);add(new THREE.Mesh(new THREE.BoxGeometry(1.2,2.2,.05),MS('#6b4a2b')),3.2,1.1,4.85);
 TW.fl=((tt()&&tt().f||{})[p+':'+fl]||[]).map(a=>a.slice());TW.sel=-1;TW.ed=0;TW.eb.textContent='✏ 配置';twF();TW.rb.style.display=e&&e[0]=='b'?'block':'none';TW.pn.style.display=TW.o==me.id?'block':'none';tick('🏠 区画'+(p+1)+' '+fl+'階')}
function twFl(d){const e=TW.pl[TW.in.p].e,n=Math.max(1,Math.min(e[1],TW.in.fl+d));if(n!=TW.in.fl){TW.in.fl=n;TW.pose=null;twRoom()}}
function twF(sv){TW.fg.children.filter(c=>c!=TW.ring).forEach(c=>TW.fg.remove(c));TW.fl.forEach((q,i)=>{const f=mkF(q[0]);f.userData.i=i;f.position.set(q[1],0,q[2]);f.rotation.y=q[3];TW.fg.add(f)});if(sv)twSave()}
let sT=0;function twSave(){clearTimeout(sT);sT=setTimeout(()=>{if(!TW.in||TW.o!=me.id)return;const k=TW.in.p+':'+TW.in.fl;me.town=me.town||{p:[],f:{}};me.town.f=me.town.f||{};me.town.f[k]=TW.fl.map(a=>a.slice());send({t:'tfur',key:k,l:TW.fl})},500)}
function twPut(){if(!TW.in||TW.o!=me.id)return;if(TW.fl.length>=80)return tick('置けるのは80個までです');const id=TW.s2.value*30+ +TW.s1.value,a=TW.cy;TW.fl.push([id,Math.max(-4.4,Math.min(4.4,Math.round((TW.x-Math.sin(a)*2)*4)/4)),Math.max(-4.4,Math.min(4.4,Math.round((TW.z-Math.cos(a)*2)*4)/4)),0]);TW.sel=TW.fl.length-1;TW.ed=1;TW.eb.textContent='🎮 あそぶ';twF(1);tick(fN(id)+' を置きました(ドラッグで移動)')}
function twAct(f){const q=TW.fl[f.userData.i];if(q[0]>=300){window.TWX&&TWX.furAct(q,f);return}const S=SH[q[0]%30],v=S[1],av=TW.av;if(v=='寝る'||v=='座る'||v=='はいる'){TW.pose={k:v=='寝る'?1:2,x:q[1],z:q[2],r:q[3]};TW.x=q[1];TW.z=q[2];tick(v=='寝る'?'😴 ぐっすり…(動くと起きます)':'🪑 すわった!(動くと立ちます)')}
 else{if(v=='つける')f.traverse(o=>{if(o.material&&o.userData.ci==5)o.material.emissiveIntensity=o.material.emissiveIntensity>1?.9:2.2});showBB(av,v+'!');if(AC)tn(330+(q[0]%30)*25,.25,'sine',.08)}}
function twOpen(){if(!window.THREE)return tick('three.jsを読み込めません');if(!me)return;au();twInit();TW.on=1;TW.in=null;TW.x=0;TW.z=36;TW.o=me.id;TW.vt=null;TW.vm=0;TW.zm=0;othClr();send({t:'tenter',o:me.id});TW.cy=0;TW.pt=.35;vis='town';show('');$('hud').style.display='none';
 if(TW.av)TW.sc.remove(TW.av);TW.av=mkAv(me,me.id);TW.av.scale.setScalar(1.3);TW.sc.add(TW.av);twBuild();TW.rg.clear();TW.fg.children.filter(c=>c!=TW.ring).forEach(c=>TW.fg.remove(c));TW.rb.style.display=TW.pn.style.display='none';
 TW.r.setSize(innerWidth,innerHeight);TW.cm.aspect=innerWidth/innerHeight;TW.cm.updateProjectionMatrix();TW.cv.style.display='block';TW.ui.style.display='block';vbUpd('');requestAnimationFrame(twFrame);tick('🏙 MY町: 家やビルは★で建てられます。ドラッグで見回し(空も見えます)')}
function twBack(){window.TWX&&TWX.leave();if(TW.in){TW.x=TW.pl[TW.in.p].x;TW.z=TW.pl[TW.in.p].z+6;TW.in=null;TW.pose=null;TW.zm=0;TW.rb.style.display=TW.pn.style.display='none';return}
 if(TW.o!=me.id){send({t:'tenter',o:me.id});return}
 send({t:'tleave'});othClr();TW.on=0;TW.cv.style.display=TW.ui.style.display='none';vis='menu';show('menu');bgm(0)}
function twZoom(k){const lo=TW.in?8:20,hi=TW.in?22:140;TW.zm=Math.max(lo,Math.min(hi,(TW.zm||(TW.in?13:80))*k))}
function mapToggle(){TW.mb^=1;const n=TW.mb?Math.min(innerWidth,innerHeight)*.8|0:150,m=TW.mm;m.width=m.height=n;m.style.top=TW.mb?'10%':'86px';m.style.right=TW.mb?'10%':'8px'}
function twInvite(){if(TW.o!=me.id)return tick('招待できるのは自分の町だけです');const g=(me.town&&me.town.g)||[],v=prompt('町に招待する人のID\n(招待中: '+(g.join(', ')||'なし')+')\n取り消すときは先頭に - (例 -taro)','');if(!v)return;const rm=v[0]=='-';send({t:'tinv',to:(rm?v.slice(1):v).trim(),rm:rm?1:0})}
function twMap(){const c=TW.mm,x=c.getContext('2d'),S=c.width,dot=(X,Y,col,r)=>{x.fillStyle=col;x.beginPath();x.arc(X,Y,r,0,7);x.fill();x.strokeStyle='#000';x.stroke()};x.clearRect(0,0,S,S);const my=TW.in?TW.in.p+':'+TW.in.fl:'';
 if(!TW.in){const k=S/76,X=v=>(v+38)*k;x.fillStyle='#7cc46a';x.fillRect(0,0,S,S);x.fillStyle='#889';[-16,0,16].forEach(v=>{x.fillRect(X(v)-2*k,0,4*k,S);x.fillRect(0,X(v)-2*k,S,4*k)});x.textAlign='center';x.font=Math.max(10,k*5)+'px sans-serif';
  TW.pl.forEach((p,i)=>{const e=p.e;x.fillStyle=!e?'#d6ecb8':e[0]=='h'?'#f88':'#89b';x.fillRect(X(p.x)-5.5*k,X(p.z)-5.5*k,11*k,11*k);x.fillStyle='#000';x.fillText(e?(e[0]=='h'?'🏠':e[1]+'F'):i+1,X(p.x),X(p.z)+k*1.5)});
  for(const q in TW.oth){const o=TW.oth[q];if(!o.in)dot(X(o.cx),X(o.cz),'#fff',3+k/2)}dot(X(TW.x),X(TW.z),'#ff0',3+k/1.5)}
 else{const k=S/12,X=v=>(v+6)*k;x.fillStyle='#c9a06c';x.fillRect(X(-5),X(-5),10*k,10*k);TW.fl.forEach(q=>{x.fillStyle=VC[q[0]/30|0];x.fillRect(X(q[1])-.4*k,X(q[2])-.4*k,.8*k,.8*k)});
  for(const q in TW.oth){const o=TW.oth[q];if(o.in&&o.in[0]+':'+o.in[1]==my)dot(X(o.cx),X(o.cz),'#fff',4)}dot(X(TW.x),X(TW.z),'#ff0',5)}}
function othClr(){for(const k in TW.oth)TW.sc&&TW.sc.remove(TW.oth[k].av);TW.oth={}}
function othAdd(u){if(!TW.sc||u.id==me.id||TW.oth[u.id])return;const av=mkAv(u,u.id);av.scale.setScalar(1.3);TW.sc.add(av);TW.oth[u.id]={av,x:0,z:36,cx:0,cz:36,r:0,in:null}}
function othFrame(t,dt){const my=TW.in?TW.in.p+':'+TW.in.fl:'';for(const k in TW.oth){const o=TW.oth[k],id=o.in?o.in[0]+':'+o.in[1]:'',mv=Math.hypot(o.x-o.cx,o.z-o.cz)>.05;o.cx+=(o.x-o.cx)*.25;o.cz+=(o.z-o.cz)*.25;o.av.visible=id==my;o.av.position.set(o.cx,(o.in?100:0)+(mv?Math.abs(Math.sin(t/90))*.1:0),o.cz);o.av.rotation.y=o.r}
 TW.ps=(TW.ps||0)+dt;if(TW.ps>.2){TW.ps=0;send({t:'tpos',x:+TW.x.toFixed(2),z:+TW.z.toFixed(2),r:+TW.av.rotation.y.toFixed(2),in:TW.in?[TW.in.p,TW.in.fl]:null,...(window.TWX?TWX.ex():{})})}if((TW.mf=(TW.mf||0)+1)%6==0)twMap()}
let tl=0;function twFrame(t){if(!TW.on)return;requestAnimationFrame(twFrame);const dt=Math.min((t-tl)/1000,.1);tl=t;const K=TW.keys,av=TW.av;window.TWX&&TWX.pre(dt);const oy=(TW.in?100:0)+(TW.yo||0);
 let mx=(K.d||K.arrowright?1:0)-(K.a||K.arrowleft?1:0)+TW.joy[0],mz=(K.w||K.arrowup?1:0)-(K.s||K.arrowdown?1:0)-TW.joy[1];if(window.TWX&&TWX.input(mx,mz,dt)){mx=mz=0}const l=Math.hypot(mx,mz);
 if(l>.1){TW.pose=null;const k=Math.min(1,l)*6*dt/l,s=Math.sin(TW.cy),c=Math.cos(TW.cy),dx=(mx*c-mz*s)*k,dz=(-mx*s-mz*c)*k;let nx=TW.x+dx,nz=TW.z+dz;
  if(TW.in){nx=Math.max(-4.6,Math.min(4.6,nx));nz=Math.max(-4.6,Math.min(4.6,nz))}else{nx=Math.max(-90,Math.min(90,nx));nz=Math.max(-90,Math.min(90,nz));TW.pl.forEach(p=>{if(p.e&&Math.abs(nx-p.x)<4.2&&Math.abs(nz-p.z)<4.2){nx=TW.x;nz=TW.z}});if(window.TWX){const q=TWX.fix(nx,nz,TW.x,TW.z,.6);nx=q[0];nz=q[1]}}
  TW.x=nx;TW.z=nz;av.rotation.y=Math.atan2(dx,dz)}
 const ps=TW.pose;av.rotation.x=0;let y=oy;if(l>.1)y+=Math.abs(Math.sin(t/90))*.1;
 if(ps){av.position.set(ps.x,oy+(ps.k==1?.75:.3),ps.z);av.rotation.set(ps.k==1?-1.5708:0,ps.r,0);av.userData.sk.scale.x=1}else{av.position.set(TW.x,y,TW.z);av.userData.sk.scale.x=1+Math.sin(t/160)*.04}
 const cm=TW.cm,d=TW.in?3.6:(TW.cd||7.5),cp=Math.cos(TW.pt),px=TW.x,pz=TW.z,py=oy+1.2;
 if(TW.fp){cm.position.set(px,py+.3,pz);cm.lookAt(px-Math.sin(TW.cy)*cp*5,py+.3-Math.sin(TW.pt)*5,pz-Math.cos(TW.cy)*cp*5);av.visible=false}
 else if(TW.vm){av.visible=true;const H=TW.zm||(TW.in?13:80),ox=TW.in?0:TW.ax,oz=TW.in?0:TW.az;cm.position.set(ox,oy+H,oz+H*.22);cm.lookAt(ox,oy,oz)}
 else{av.visible=true;let cx=px+Math.sin(TW.cy)*cp*d,cz=pz+Math.cos(TW.cy)*cp*d,cy=Math.max(oy+.4,py+Math.sin(TW.pt)*d);if(TW.in){cx=Math.max(-4.8,Math.min(4.8,cx));cz=Math.max(-4.8,Math.min(4.8,cz));cy=Math.min(cy,oy+3)}if(window.TWX){const q=TWX.cam(cx,cy,cz);cx=q[0];cy=q[1];cz=q[2]}cm.position.set(cx,cy,cz);cm.lookAt(px,py+Math.max(0,-TW.pt)*d*1.3,pz)}
 TW.ring.visible=TW.sel>=0&&TW.ed;if(TW.ring.visible){const q=TW.fl[TW.sel];TW.ring.position.set(q[1],.1,q[2])}
 TW.rl.position.set(0,102.8,0);TW.rl.intensity=TW.in?.9:0;TW.cl.forEach(c=>{c.position.x+=dt*2;if(c.position.x>260)c.position.x=-260});
 othFrame(t,dt);window.TWX&&TWX.post(t,dt);TW.inf.textContent='★'+me.stars+(TW.in?' ・'+TW.in.fl+'階':' ・')+(TW.o==me.id?'MY町':TW.o+'さんの町')+' 👥'+(Object.keys(TW.oth).length+1);TW.r.render(TW.sc,cm)}

/* ---------- 受信フック ---------- */
const tD=m=>{if(!TW.on)return;window.TWX&&TWX.reset();TW.o=m.o;TW.vt=m.o==me.id?null:m.town;othClr();TW.in=null;TW.pose=null;TW.zm=0;TW.vm=0;{const sp=window.TWX&&TWX.spawn?TWX.spawn():[0,36];TW.x=sp[0];TW.z=sp[1];TW.ax=TW.x;TW.az=TW.z}TW.rb.style.display=TW.pn.style.display=TW.mn.style.display='none';twBuild();for(const k in m.us)othAdd(m.us[k]);tick(m.o==me.id?'🏙 自分の町':'🏙 '+m.o+' さんの町へようこそ')},
tIL=m=>{const mn=TW.mn;mn.innerHTML='<b>招待された町</b><br>';mn.style.display='block';const B=(t,f,c)=>{const b=bt_(t,()=>{mn.style.display='none';f&&f()},c);b.style.display='block';b.style.margin='6px auto';mn.append(b)};if(!m.l.length)mn.append('招待はまだありません');m.l.forEach(o=>B(o+' さんの町へ',()=>send({t:'tenter',o})));B('🏠 自分の町へ',()=>send({t:'tenter',o:me.id}),'s');B('とじる',0,'g')};
const XM={tdata:tD,tinvl:tIL,tmsg:m=>tick(m.m),tinvite:m=>tick('💌 '+m.from+' さんから町に招待されました!3Dタウンの駅から電車で行けます'),
 tjoin:m=>{if(TW.on){othAdd(m.u);tick('👋 '+m.u.id+' さんが来ました')}},tbye:m=>{const o=TW.oth[m.id];if(o){TW.sc.remove(o.av);delete TW.oth[m.id]}},
 tpos:m=>{const o=TW.oth[m.id];if(o){o.x=m.x;o.z=m.z;o.r=m.r;o.in=m.in;o.y=m.y||0;o.v=m.v||'';o.h=m.h||'';o.f=m.f||[]}},ttown:m=>{if(TW.on&&m.o==TW.o&&m.o!=me.id){TW.vt=m.town;const k=TW.in;twBuild();if(k)twRoom()}},rtok:m=>RT&&RT(m.tok),rlist:m=>drawLib(m.l),sframe:m=>{if(m.id!=watching)return;if(wv.videoWidth>0){$('wimg').style.display='none';return}wv.style.display='none';const i=$('wimg');i.style.display='block';i.src=m.img}};
const _on=on;on=m=>{if(XM[m.t])return XM[m.t](m);_on(m);if(me){const w=me.mbgm?BN[me.mbgm-1]:'mendako_menu.mp3';if(TRK[0]!=w){TRK[0]=w;delete mbuf[0];if(scr=='menu'||scr=='bgmui'){mcur=-1;bgm(0)}}
  if(m.t=='user'){if(!m.up&&!m.saved&&!m.bought)setTimeout(()=>send({t:'ver',html:MENDAKO_HTML,addon:MENDAKO_ADDON}),400);if(JC&&!m.up&&!m.saved&&!m.bought){const c=JC;JC='';setTimeout(()=>send({t:'join',room:c}),300)}vbUpd(scr);if(TW.on&&TW.cv)twBuild();if(scr=='bgmui')bgmDraw()}}};

/* ---------- 背景: メンダーライブラリの動画 / 操作ボタン表示 ---------- */
{const wb=$('wgb');wb.before(bt_('🎬 メンダーライブラリの動画を背景にする',()=>{LP=1;show('lib');send({t:'rlist'});lv.removeAttribute('src');tick('背景にする動画をタップしてください')},'s'),
 bt_('動画の背景をやめる(壁紙/海にもどす)',()=>{delete localStorage.mbgv;vK=null;vbUpd(scr);tick('動画の背景をやめました')},'g'))}
function tcUpd(){const m=localStorage.mtc||'auto',touch='ontouchstart' in window||navigator.maxTouchPoints>0;$('tc').style.display=(m=='on'||(m=='auto'&&touch&&!GP))?'flex':'none'}
setInterval(tcUpd,500);

/* ---------- コントローラー(Bluetooth / USB。Gamepad API) ---------- */
/* 左スティック/十字=移動・メニュー選択  A/B/X/Y/LB/RB/LT/RT=ジャンプ(メニューではA=決定 B=戻る)  Start=中断  右スティック=カメラ */
let GP=0,gpTxt='';const gpS={},gpP={};let navSel=null,navT=0,navD='',navAct=0,navRoot=null;
addEventListener('gamepadconnected',e=>tick('🎮 コントローラー接続: '+e.gamepad.id.slice(0,32)));
addEventListener('gamepaddisconnected',()=>tick('🎮 コントローラーが切れました'));
document.addEventListener('pointerdown',()=>{navAct=0;if(navSel){navSel.classList.remove('gpf');navSel=null}},true);
const gpPad=()=>{const l=navigator.getGamepads?navigator.getGamepads():[];for(const p of l)if(p&&p.connected)return p;return null};
const gpSet=(o,k,v,f)=>{if(o[k]!==v){o[k]=v;f(v)}};
function navUi(d,sA,sB,now,pd){
 if($('nwf').style.display=='flex'){if(sB)$('nwfx').click();return}
 const root=($('pzm').style.display=='flex'?$('pzm'):null)||($('nw').style.display=='flex'?$('nw'):null)||[...document.querySelectorAll('.ui')].find(e=>e.style.display=='flex');
 if(!root)return;
 const bs=[...root.querySelectorAll('button,select,input[type=range]')].filter(b=>b.getClientRects().length&&!b.disabled);if(!bs.length)return;
 if(root!==navRoot){navRoot=root;if(navSel)navSel.classList.remove('gpf');navSel=null}
 let i=bs.indexOf(navSel);const any=d||sA||sB;if(any)navAct=1;if(!navAct)return;
 if(i<0){i=0;navSel=bs[0]}
 if(d){const rg=navSel&&navSel.type=='range';
  if(rg&&(d=='l'||d=='r')){if(d!=navD||now-navT>90){navT=now;navD=d;navSel.value=+navSel.value+(d=='r'?5:-5);navSel.dispatchEvent(new Event('input'))}}
  else if(d!=navD||now-navT>(navD==d?140:420)){navT=now;const first=d!=navD;navD=d;i=(i+(d=='u'||d=='l'?-1:1)+bs.length)%bs.length;if(navSel)navSel.classList.remove('gpf');navSel=bs[i];rumble(pd,'nav')}}
 else navD='';
 navSel.classList.add('gpf');navSel.scrollIntoView({block:'nearest'});
 if(sA&&navSel.type!='range'){rumble(pd,'ok');if(navSel.tagName=='SELECT')navSel.focus();else navSel.click()}
 if(sB){const g=root.id=='pzm'?$('pz1'):[...root.querySelectorAll('button.g')].pop()||bs.find(b=>/戻る|OK|とじる/.test(b.textContent));if(g)g.click()}}
/* ---------- 振動(バイブレーション) ---------- */
/* ChromeやEdgeなど、ブラウザがコントローラーの振動に対応している場合に使えます */
const vbCfg=()=>({on:localStorage.mvib!='0',nav:localStorage.mvn!='0',fail:localStorage.mvf!='0',k:(+(localStorage.mvs||80))/100});
function rumble(p,kind){const c=vbCfg();if(!c.on||!p)return;if(kind=='nav'&&!c.nav)return;if(kind=='fail'&&!c.fail)return;
 const [d,s,w]={nav:[45,.35,.1],ok:[80,.55,.25],fail:[380,1,.7],goal:[260,.6,.9],test:[500,1,.8]}[kind]||[80,.5,.5];
 try{if(p.vibrationActuator&&p.vibrationActuator.playEffect)p.vibrationActuator.playEffect('dual-rumble',{startDelay:0,duration:d,weakMagnitude:Math.min(1,w*c.k),strongMagnitude:Math.min(1,s*c.k)});
  else if(p.hapticActuators&&p.hapticActuators[0]&&p.hapticActuators[0].pulse)p.hapticActuators[0].pulse(Math.min(1,s*c.k),d)}catch(e){}}
/* ---------- ボタン役割(コントローラーごと) ---------- */
const PDEF={jump:[0,1,2,3,4,5,6,7],left:[14],right:[15],up:[12],down:[13],ok:[0],back:[1],pause:[9,8]};
const PACT=['jump','left','right','pause','ok','back','up','down'];
const PNM={jump:'ジャンプ',left:'左へ移動',right:'右へ移動',pause:'中断(ポーズ)',ok:'決定(メニュー)',back:'戻る(メニュー)',up:'メニュー ↑',down:'メニュー ↓'};
const isPS=id=>/054c|sony|dualshock|dualsense|playstation|wireless controller|ps3|ps4|ps5/i.test(id);
const BNX=['A','B','X','Y','LB','RB','LT','RT','Back','Start','L3','R3','↑','↓','←','→','Home'],BNP=['✕','○','□','△','L1','R1','L2','R2','SELECT','START','L3','R3','↑','↓','←','→','PS'];
const bName=(id,i)=>(isPS(id)?BNP:BNX)[i]||('ボタン'+i);
const gpList=()=>[...(navigator.getGamepads?navigator.getGamepads():[])].filter(p=>p&&p.connected);
const padKey=p=>{let n=0;for(const q of gpList()){if(q.index==p.index)break;if(q.id==p.id)n++}return p.id+'|'+n};
const pmAll=()=>{try{return JSON.parse(localStorage.mpadmap||'{}')}catch(e){return{}}};
const padMap=p=>Object.assign({},PDEF,(pmAll()[padKey(p)]||{}).m||{});
const padStick=p=>(pmAll()[padKey(p)]||{}).stick!==0;
function pmSet(p,fn){const all=pmAll(),k=padKey(p),o=all[k]||{};fn(o);all[k]=o;localStorage.mpadmap=JSON.stringify(all)}
function padIn(p){const M=padMap(p),B=i=>!!(p.buttons[i]&&p.buttons[i].pressed),any=a=>M[a].some(B),dz=v=>Math.abs(v)<.25?0:v,sk=padStick(p),lx=sk?dz(p.axes[0]||0):0,ly=sk?dz(p.axes[1]||0):0;
 return{l:any('left')||lx<-.45,r:any('right')||lx>.45,u:any('up')||ly<-.5,d:any('down')||ly>.5,j:any('jump'),ok:any('ok'),back:any('back'),pause:any('pause'),lx,ly,rx:dz(p.axes[2]||0),ry:dz(p.axes[3]||0)}}
let gpT=0,gpPrevB={},gpDead=0,gpG=null,gpDone=0;const CAPS={map:null,slot:-1};
function gpLoop(t){requestAnimationFrame(gpLoop);const dt=Math.min((t-gpT)/1000,.05);gpT=t;const pads=gpList(),p=pads[0]||null;GP=p?1:0;
 const txt=p?'🎮 コントローラー: 接続中('+p.id.slice(0,30)+')'+(pads.length>1?' ほか'+(pads.length-1)+'台':''):'🎮 コントローラー: 未接続(Bluetoothでつないで、ボタンを1つ押す)';if(txt!==gpTxt){gpTxt=txt;gpL.textContent=txt}
 const rise=[];for(const q of pads){const pr=gpPrevB[q.index]||[];q.buttons.forEach((b,i)=>{if(b.pressed&&!pr[i])rise.push({p:q,i})});gpPrevB[q.index]=q.buttons.map(b=>b.pressed)}
 if(CAPS.map||CAPS.slot>=0){const r=rise[0];if(r)capHit(r);return}
 if(!p)return;
 const I=padIn(p),edge=(k,v)=>{const w=gpP[k];gpP[k]=v;return v&&!w},sA=edge('A',I.ok),sB=edge('B',I.back),sS=edge('S',I.pause),now=performance.now();
 const lmPlay=LM.run&&scr=='lmg'&&!LM.paused;
 const menu=!lmPlay&&(PM||vis=='menu'||$('nw').style.display=='flex'||$('nwf').style.display=='flex');
 if(sS&&vis=='game'&&G){PM?pzClose():pzOpen()}
 if(menu){navUi(I.u?'u':I.d?'d':I.l?'l':I.r?'r':'',sA,sB,now,p)}
 const game=vis=='game'&&G&&!PM,hub=vis=='hub'&&!menu,town=vis=='town';
 if(vis=='game'&&G){if(gpG!==G){gpG=G;gpDead=G.dead|0;gpDone=0}else{if((G.dead|0)>gpDead)rumble(p,'fail');gpDead=G.dead|0;if(G.done&&!gpDone){gpDone=1;rumble(p,'goal')}}}
 gpSet(gpS,'l',game&&I.l,v=>keys.l=v?1:0);gpSet(gpS,'r',game&&I.r,v=>keys.r=v?1:0);gpSet(gpS,'j',game&&I.j,v=>keys.j=v?1:0);
 gpSet(gpS,'hf',hub&&I.u,v=>hk.f=v?1:0);gpSet(gpS,'hb',hub&&I.d,v=>hk.b=v?1:0);gpSet(gpS,'hl',hub&&I.l,v=>hk.l=v?1:0);gpSet(gpS,'hr',hub&&I.r,v=>hk.r=v?1:0);
 if(hub){const m=Math.hypot(I.lx,I.ly)>0;if(m||gpS.hs){stk.x=I.lx;stk.y=-I.ly;gpS.hs=m}if(sA)jt=1;if(I.rx)cy+=I.rx*dt*2.5}
 if(town){const m=I.lx||I.ly;if(m||gpS.ts){TW.joy=[I.lx,I.ly];gpS.ts=!!m}if(I.rx)TW.cy+=I.rx*dt*2.5}}
requestAnimationFrame(gpLoop);

/* ---------- Discord連携 / 招待 / フレンド ---------- */
const q_=new URLSearchParams(location.search);let JC=(q_.get('join')||'').replace(/\D/g,'').slice(0,6);
if(q_.get('dl')){const tok=q_.get('dl');history.replaceState(null,'',location.pathname);conn(()=>send({t:'dlogin',tok}))}
else if(JC)history.replaceState(null,'',location.pathname);
/* Discord/Google: 押したら必ず反応を出す(サーバーが古い/未設定のときも理由を表示) */
function oaGo(t){au();tick('接続しています…');$('lm').textContent='接続しています…';
 conn(()=>{let T=0;const f=e=>{let m={};try{m=JSON.parse(e.data)}catch(_){}if(m.t=='durl'||m.t=='err'){clearTimeout(T);ws.removeEventListener('message',f)}};ws.addEventListener('message',f);
  T=setTimeout(()=>{ws.removeEventListener('message',f);const s='応答がありません。サーバー(server.py)を最新版に入れ替えて再起動してあるか確認してください';tick(s);$('lm').textContent=s},6000);
  send({t,origin:location.origin,intent:regMode?'reg':'login',type:+$('lt').value,icon:$('lc').value})})}
$('bdc').onclick=()=>oaGo('dstart');$('bgg').onclick=()=>oaGo('gstart');
setInterval(()=>{if(scr=='login'){$('bdc').textContent=regMode?'Discordで登録':'Discordでログイン';$('bgg').textContent=regMode?'Googleで登録':'Googleでログイン';if($('bfg'))$('bfg').textContent=regMode?'FGIDで登録':'FGIDでログイン'}},300);
let DI={invite:'',ok:0,linked:'',gok:0,glinked:'',fg:'',fgok:0},FR={f:[],inn:[],out:[]},invBack='menu';
const copyT=t=>{try{navigator.clipboard.writeText(t).then(()=>tick('コピーしました'),()=>0)}catch(e){const x=mk('textarea');x.value=t;document.body.append(x);x.select();try{document.execCommand('copy');tick('コピーしました')}catch(_){}x.remove()}};
const scrMk=(id,h)=>{const e=mk('div','',h);e.id=id;e.className='ui ov';document.body.append(e);return e};
/* 招待画面 */
const inv=scrMk('inv','<h2>📨 招待・連携</h2><div style="font-size:22px;font-weight:900">🐙 一緒にやりませんか?</div><div id="invs" style="font-size:14px;color:#9fd"></div><div id="invb" class="row" style="flex-direction:column;align-items:center"></div><div id="invl" style="display:none;background:#fff1;border-radius:12px;padding:10px 14px;max-width:92vw;word-break:break-all"></div>');
function invDraw(){const b=$('invb');b.innerHTML='';
 $('invs').innerHTML='Discord: '+(DI.linked?'✅ 連携済み('+esc(DI.linked)+')':'未連携')+'<br>Google: '+(DI.glinked?'✅ 連携済み('+esc(DI.glinked)+')':'未連携')+'<br>FGID: '+(DI.fg?'✅ 連携済み('+esc(DI.fg)+')':'未連携');
 if(DI.invite)b.append(bt_('💬 Discord公式サーバーに参加',()=>window.open(DI.invite,'_blank','noopener')));else b.append(mk('div','font-size:13px;color:#fb9','Discord公式サーバーはまだ設定されていません'));
 b.append(bt_((DI.linked?'🔗 Discordで連携し直す':'🔗 Discordで連携')+(DI.ok?'':'(未設定)'),()=>oaGo('dstart'),'s'),
  bt_((DI.glinked?'🔗 Googleで連携し直す':'🔗 Googleで連携')+(DI.gok?'':'(未設定)'),()=>oaGo('gstart'),'s'),
  bt_((DI.fg?'🔗 FGIDで連携し直す':'🔗 FGIDで連携(いまのアカウントと)')+(DI.fgok?'':'(停止中)'),fgLink,'s'));
 if(DI.fg)b.append(bt_('FGIDとの連携を解除',()=>{if(confirm('FGIDとの連携を解除しますか?(ID/パスワードでのログインはそのまま使えます)'))send({t:'fgunlink'})},'g'));
 b.append(bt_(room&&room.state=='lobby'?'🎮 この部屋の招待リンクを出す':'🎮 みんなでスタートの部屋を作る',()=>{if(room&&room.state=='lobby')invLink();else send({t:'create'})},'s'));
 if(room&&room.state=='lobby')b.append(bt_('📣 Discordに「一緒にやろう」を投稿',()=>send({t:'dpost'}),'s'));
 b.append(bt_('📟 Cardputerのコード',()=>send({t:'cpcode'}),'s'),bt_('👥 フレンド',()=>frOpen(),'s'),bt_('戻る',()=>show(invBack),'g'));
 if(room&&room.state=='lobby')invLink();else $('invl').style.display='none'}
function invLink(){const l=location.origin+'/?join='+room.code,e=$('invl');e.style.display='block';e.innerHTML='ルームコード <b style="font-size:24px">'+room.code+'</b><br><small>'+esc(l)+'</small><br>';e.append(bt_('リンクをコピー',()=>copyT('一緒にやりませんか? メンダコアドベンチャー ルーム '+room.code+' '+l)))}
function fgLink(){if(!window.FGLOGIN){tick('FGIDログインはこのページでは使えません');return}
 try{localStorage.removeItem('fglogin_token')}catch(e){}
 let want=1;FGLOGIN.init({clientId:'mendako',onLogin:()=>{if(!want)return;want=0;const t=FGLOGIN.getToken();FGLOGIN.logout();send({t:'fglink',tok:t})}});FGLOGIN.login()}
function invOpen(){invBack=scr=='inv'?invBack:scr;send({t:'dinfo'});invDraw();show('inv')}
/* フレンド画面 */
const frs=scrMk('frs','<h2>👥 フレンド</h2><div class="row"><input id="fai" placeholder="フレンドのID" maxlength="16" style="width:min(220px,60vw)"></div><div id="fin" style="width:min(560px,94vw)"></div><div id="fll" style="display:flex;flex-direction:column;gap:6px;max-height:44vh;overflow:auto;width:min(560px,94vw);text-align:left"></div>');
$('fai').parentNode.append(bt_('申請',()=>{const v=$('fai').value.trim();if(v){send({t:'fadd',to:v});$('fai').value=''}},'s'));
frs.append(bt_('戻る',()=>show(invBack=='frs'?'menu':invBack),'g'));
const WH={menu:'メニュー',hub:'3Dルーム',lobby:'みんなでスタート待機中',play:'ゲーム中',town:'3Dタウン'};
function frOpen(){if(scr!='frs'&&scr!='inv')invBack=scr;else if(scr=='inv')invBack='inv';send({t:'fl'});frDraw();show('frs')}
function fJoin(k,rc,tw){if(!me)return;
 if(k=='hub'){if(!window.THREE)return tick('3D表示ライブラリを読み込めません');au();hubReq=1;send({t:'hjoin',room:rc})}
 else if(k=='lobby')send({t:'join',room:rc});
 else if(k=='town'){if(!window.THREE)return tick('3D表示ライブラリを読み込めません');twOpen();tick('🚉 ともだちの町へは、町の駅から電車で行けます(招待ずみ)')}
 else tick('いまは入れません')}
function frDraw(){const L=$('fll'),I=$('fin');L.innerHTML=FR.f.length?'':'<div style="text-align:center;color:#cde">まだフレンドがいません。IDを入れて申請しましょう</div>';I.innerHTML='';
 FR.inn.forEach(p=>{const d=mk('div','display:flex;gap:6px;align-items:center;justify-content:center;margin:4px','📩 '+esc(p.icon+' '+p.id)+' さんから申請');d.append(bt_('承認',()=>send({t:'fac',to:p.id})),bt_('断る',()=>send({t:'fno',to:p.id}),'g'));I.append(d)});
 FR.f.slice().sort((a,b)=>b.on-a.on).forEach(f=>{const can=f.on&&(f.where=='hub'||f.where=='lobby'||(f.where=='town'&&f.town));
  const d=mk('div','display:flex;gap:6px;align-items:center;background:#fff1;border-radius:10px;padding:6px 10px','<span style="flex:1">'+(f.on?'🟢':'⚫')+' '+esc(f.icon+' '+f.id)+'<br><small style="color:#9fd">'+(f.on?(WH[f.where]||'オンライン'):'オフライン')+'</small></span>');
  const j=bt_(can?'参加':f.where=='play'?'ゲーム中':'参加',()=>fJoin(f.where,f.room,f.town),'s');j.disabled=!can;j.style.minWidth='64px';
  const iv=bt_('招待',()=>send({t:'finv',to:f.id,k:room&&(room.state=='hub'||room.state=='lobby')?'room':'town'}));iv.disabled=!f.on;iv.style.minWidth='64px';
  const x=bt_('✕',()=>{if(confirm(f.id+' をフレンドから外しますか?'))send({t:'fdel',to:f.id})},'g');x.style.minWidth='40px';d.append(j,iv,x);L.append(d)})}
setInterval(()=>{if(scr=='frs')send({t:'fl'})},6000);
/* 招待が届いたとき */
function finvShow(m){const nm={hub:'3Dルーム',lobby:'みんなでスタート',town:'3Dタウン'}[m.k]||'',b=mk('div','position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:60;background:#10243a;border:3px solid #5865f2;border-radius:16px;padding:10px 14px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center;max-width:94vw;font-size:15px','💌 <b>'+esc(m.from)+'</b> さんが '+nm+' に招待しています');
 const x=()=>b.remove();b.append(bt_('参加する',()=>{x();fJoin(m.k,m.room,m.o)}),bt_('✕',x,'g'));document.body.append(b);setTimeout(x,30000)}
/* 画面の「プレイ中」をサーバーへ(管理ツールの状態表示用) */
let pLast=-1;setInterval(()=>{if(!me)return;const v=vis=='game'&&G&&!G.done?1:0;if(v!==pLast){pLast=v;send({t:'pst',v})}},1000);
/* メニューにボタン */
{const r2=mk('div');r2.className='row';r2.append(bt_('📨 招待・連携',invOpen,'s'),bt_('👥 フレンド',frOpen,'s'),bt_('📺 めんチューブ',()=>{if(window.MT_OPEN)MT_OPEN();else alert('めんチューブを よみこみ中です。すこし まってね')},'s'));$('menu').append(r2);
 const lb_=bt_('📨 招待',invOpen,'s');$('lobby').append(lb_)}
Object.assign(XM,{fgres:m=>{tick(m.m);send({t:'dinfo'})},durl:m=>{location.href=m.url},dinfo:m=>{DI=m;if(scr=='inv')invDraw()},
 dres:m=>{const P=m.p=='gg'?'Google':'Discord',t={new:'✨ '+P+'で新規登録しました!(ID: '+m.id+')',exists:'このアカウントはすでに登録済みなので、ログインしました(ID: '+m.id+')',link:'🔗 '+P+'と連携しました',login:'✅ '+P+'でログインしました(ID: '+m.id+')'}[m.r]||'ログインしました';
  const b=mk('div','position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:60;background:#10243a;border:3px solid '+(m.r=='new'?'#fd3':'#5c8')+';border-radius:16px;padding:12px 18px;font-size:16px;font-weight:900;max-width:92vw;text-align:center',esc(t));document.body.append(b);setTimeout(()=>b.remove(),6000)},
 wadmin:m=>{const u=location.origin+m.url;if(!window.open(u,'_blank')){const b=mk('div','position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:60;background:#10243a;border:3px solid #fd3;border-radius:16px;padding:12px 18px;font-weight:900;text-align:center','🛠 WEB管理画面<br>');const a=mk('a','color:#9fe3ff;font-size:18px','開く');a.href=u;a.target='_blank';b.append(a,bt_('とじる',()=>b.remove(),'g'));document.body.append(b);setTimeout(()=>b.remove(),60000)}},
 cpcode:m=>{const b=mk('div','position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:60;background:#10243a;border:3px solid #fd3;border-radius:16px;padding:12px 18px;font-size:16px;font-weight:900;max-width:92vw;text-align:center','📟 Cardputerのコード<br><span style="font-size:34px;letter-spacing:4px;color:#fd3">'+esc(m.code)+'</span><br><small>5分間・1回だけ使えます。Cardputerの「あそぶ > アカウント > コードでログイン」に入れてください</small>');b.append(bt_('とじる',()=>b.remove(),'g'));document.body.append(b);setTimeout(()=>b.remove(),60000)},
 fl:m=>{FR=m;if(scr=='frs')frDraw()},fmsg:m=>{tick(m.m);if(m.refresh&&scr=='frs')send({t:'fl'})},finv:finvShow,sysmsg:m=>tick('📢 '+m.m)});

/* ---------- デバッグ表示(管理ツールの「この中でゲームを開く」や ?debug=1 で出る) ---------- */
if(q_.get('debug')){const d=mk('div','position:fixed;left:4px;bottom:4px;z-index:200;background:#000c;color:#9f9;font:11px/1.4 monospace;padding:4px 8px;border-radius:6px;pointer-events:none;max-width:70vw;white-space:pre-wrap');document.body.append(d);
 const er=[];addEventListener('error',e=>er.push((e.message||'error')+' @'+(e.lineno||'')));addEventListener('unhandledrejection',e=>er.push('promise: '+(e.reason&&e.reason.message||e.reason)));
 let f=0,fps=0,t0=performance.now();(function c(t){requestAnimationFrame(c);f++;if(t-t0>=1000){fps=f;f=0;t0=t}})(0);
 setInterval(()=>{d.textContent='DEBUG fps '+fps+'  ws '+(ws?['接続中','OK','閉じ中','切断'][ws.readyState]:'なし')+'  user '+(me?me.id:'-')+'  scr '+scr+' vis '+vis+'  pad '+(GP?'on':'off')+(er.length?'\n⚠ '+er.slice(-4).join('\n⚠ '):'')},500)}

/* ---------- Xデバッグ(管理者がプレイ画面を確認しているときだけ、画面と状態をサーバーへ送る) ---------- */
const XERR=[];addEventListener('error',e=>XERR.push(((e.message||'error')+' @'+(e.lineno||'')).slice(0,120)));addEventListener('unhandledrejection',e=>XERR.push('promise: '+String(e.reason&&e.reason.message||e.reason).slice(0,100)));
let xdOn=0,xfps=0;{let f=0,t0=performance.now();(function c(t){requestAnimationFrame(c);f++;if(t-t0>=1000){xfps=f;f=0;t0=t}})(0)}
const xdB=mk('div','position:fixed;right:6px;top:6px;z-index:150;background:#c8324acc;color:#fff;font-size:12px;font-weight:900;padding:3px 10px;border-radius:12px;display:none;pointer-events:none','👁 管理者が画面を確認中(Xデバッグ)');document.body.append(xdB);
const xdC=mk('canvas');xdC.width=400;xdC.height=225;const xdX=xdC.getContext('2d');
XM.xd=m=>{xdOn=!!m.on;xdB.style.display=xdOn?'block':'none'};
setInterval(()=>{if(!xdOn||!me||!ws||ws.readyState!=1)return;
 const g=vis=='game'&&G?G:null,info={fps:xfps,scr:scr,vis:vis,ws:ws.readyState,pad:!!GP,w:innerWidth,h:innerHeight,ua:navigator.userAgent.slice(0,120),err:XERR.slice(-5)};
 if(g){info.st=g.S?g.S.i:-1;info.tm=+(g.tm||0).toFixed(1);info.x=Math.round(g.p.x);info.y=Math.round(g.p.y);info.dead=g.dead|0;info.multi=!!multi;info.pause=!!PM}
 let img='';if(g){try{xdX.drawImage($('g'),0,0,400,225);img=xdC.toDataURL('image/png')}catch(e){info.err=info.err.concat(['capture: '+e.message])}}
 send({t:'xframe',img,info})},330);

/* ---------- 設定: バイブレーション / コントローラー設定 ---------- */
{const tg=(key,label)=>{const b=bt_('',()=>{localStorage[key]=localStorage[key]=='0'?'1':'0';u()},'s');const u=()=>b.textContent=label+': '+(localStorage[key]=='0'?'OFF':'ON');u();return b};
 const vs=mk('input','width:min(200px,50vw);padding:0;border:0');vs.type='range';vs.min=20;vs.max=100;vs.step=10;vs.value=localStorage.mvs||80;vs.oninput=()=>{localStorage.mvs=vs.value;vl.textContent=vs.value+'%'};const vl=mk('span','min-width:3em',vs.value+'%');
 const r1=mk('div','display:flex;gap:8px;flex-wrap:wrap;justify-content:center');r1.append(tg('mvib','📳 バイブレーション'),tg('mvf','失敗したとき'),tg('mvn','メニューで選ぶとき'));
 const r2=mk('div','display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap;font-size:15px');r2.append(mk('span','','振動の強さ'),vs,vl,bt_('振動テスト',()=>{const p=gpList()[0];if(!p)return tick('コントローラーがつながっていません');if(!p.vibrationActuator&&!(p.hapticActuators&&p.hapticActuators[0]))tick('このコントローラー/ブラウザは振動に対応していません');rumble(p,'test')},'s'),bt_('🎮 コントローラー設定',()=>cfgOpen(),'s'));
 $('set').append(r1,r2);
 const wb=bt_('🛠 WEB管理画面(テストユーザー)',()=>send({t:'webadmin'}),'s');wb.style.display='none';$('set').append(wb);setInterval(()=>{wb.style.display=me&&me.tester?'':'none'},700)}
/* ---------- コントローラー設定(1台ずつボタンの役割を変える) ---------- */
const cfgS=scrMk('cfg','<h2>🎮 コントローラー設定</h2><div style="font-size:13px;color:#9fd;max-width:92vw">変更を押してから、割り当てたいボタンを押します(ジャンプなどは＋で複数も可)。同じ機種が2台あるときは、つないだ順に別々に覚えます。</div><div id="cfgl" style="display:flex;flex-direction:column;gap:10px;max-height:60vh;overflow:auto;width:min(640px,94vw);text-align:left"></div>');
cfgS.append(bt_('戻る',()=>{CAPS.map=null;show('set')},'g'));
let cfgBack='set';
function cfgOpen(){cfgBack=scr=='lms'?'lms':'set';cfgDraw();show('cfg')}
cfgS.lastChild.onclick=()=>{CAPS.map=null;show(cfgBack)};
function cfgDraw(){const L=$('cfgl');L.innerHTML='';const ps=gpList();if(!ps.length){L.innerHTML='<div style="text-align:center;color:#cde;padding:20px">コントローラーがつながっていません。つないでボタンを1つ押してください。</div>';return}
 ps.forEach(p=>{const k=padKey(p),M=padMap(p),card=mk('div','background:#fff1;border-radius:12px;padding:8px 12px');
  card.append(mk('div','font-weight:900','🎮 '+esc(p.id.slice(0,44))));const live=mk('div','font-size:13px;color:#fd8;min-height:1.3em','押しているボタン: -');live.className='cfgp';live.dataset.i=p.index;card.append(live);
  PACT.forEach(ac=>{const row=mk('div','display:flex;gap:6px;align-items:center;margin:3px 0'),cap=CAPS.map&&CAPS.map.key==k&&CAPS.map.act==ac;
   row.append(mk('span','flex:1',PNM[ac]),mk('span','color:#9fe3ff;min-width:7em;text-align:right',cap?'ボタンを押して…':M[ac].map(i=>bName(p.id,i)).join(' / ')));
   row.append(bt_('変更',()=>{CAPS.map={key:k,act:ac,add:0,id:p.id};cfgDraw()},'s'),bt_('＋',()=>{CAPS.map={key:k,act:ac,add:1,id:p.id};cfgDraw()},'s'));row.lastChild.style.minWidth=row.lastChild.previousSibling.style.minWidth='44px';card.append(row)});
  const sr=mk('div','display:flex;gap:8px;flex-wrap:wrap;margin-top:6px');sr.append(bt_('スティックで移動: '+(padStick(p)?'ON':'OFF'),()=>{pmSet(p,o=>o.stick=padStick(p)?0:1);cfgDraw()},'s'),bt_('初期設定に戻す',()=>{pmSet(p,o=>{delete o.m;delete o.stick});cfgDraw()},'g'),bt_('📳 振動テスト',()=>rumble(p,'test'),'s'));card.append(sr);L.append(card)})}
function capHit(r){const{p,i}=r;if(CAPS.map){const c=CAPS.map;if(padKey(p)!=c.key)return;pmSet(p,o=>{const m=o.m||(o.m={});const cur=(m[c.act]||PDEF[c.act]).slice();m[c.act]=c.add?(cur.includes(i)?cur:cur.concat(i)):[i]});CAPS.map=null;rumble(p,'ok');tick(PNM[c.act]+' = '+bName(p.id,i));cfgDraw();return}
 if(CAPS.slot>=0){const s=LM.slots[CAPS.slot];LM.slots.forEach(x=>{if(x.pad==p.index)x.pad=-1});s.pad=p.index;s.kb=0;CAPS.slot=-1;rumble(p,'ok');lmDraw()}}
setInterval(()=>{if(scr!='cfg')return;document.querySelectorAll('.cfgp').forEach(e=>{const p=gpList().find(q=>q.index==+e.dataset.i);if(!p)return;const on=p.buttons.map((b,i)=>b.pressed?bName(p.id,i):'').filter(Boolean);e.textContent='押しているボタン: '+(on.join(' ')||'-')})},120);
setInterval(()=>{if(scr=='cfg'&&!CAPS.map&&document.activeElement===document.body){const n=gpList().length;if(n!=cfgN){cfgN=n;cfgDraw()}}},800);let cfgN=-1;

/* ---------- 1台でみんなで(最大4人・画面4分割・ログインすれば成績はそのユーザーに保存) ---------- */
const LM={slots:[],act:[],run:0,paused:0,over:0,stage:0};window.MENDAKO_LM=LM;
function lmReset(){LM.slots=[0,1,2,3].map(i=>({i,pad:-1,kb:0,user:null,ws:null,lo:0,idv:'',pwv:''}));LM.slots[0].user=me;LM.slots[0].kb=1}
const lmNm=s=>s.user?s.user.id:'ゲスト'+(s.i+1);
const lms=scrMk('lms','<h2>🎮 1台でみんなで</h2><div style="font-size:13px;color:#9fd;max-width:92vw">最大4人・画面が4分割されます。各自のコントローラーを割り当てて、ログインするとタイムと★がそのユーザーに保存されます(ゲストは保存されません)。</div><div id="lmc4" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;width:min(720px,96vw);text-align:left"></div><div class="row">ステージ <select id="lmst"></select></div><div class="m" id="lmm"></div>');
lms.append(bt_('スタート',()=>lmStart()),bt_('🎮 コントローラー設定',()=>cfgOpen(),'s'),bt_('戻る',()=>lmLeave(),'g'));
const lmMsg=t=>{$('lmm').textContent=t;tick(t)};
function lmOpen(){if(!me)return;if(!LM.slots.length||LM.slots[0].user!==me)lmReset();const sel=$('lmst'),top=Math.max(0,Math.min(119,+localStorage.st||0)),cur=+sel.value;sel.innerHTML='';for(let i=0;i<=top;i++){const o=document.createElement('option');o.value=i;o.textContent=lab(i);sel.append(o)}sel.value=isNaN(cur)||cur>top?top:cur;lmDraw();show('lms')}
function lmDraw(){const g=$('lmc4');g.innerHTML='';LM.slots.forEach(s=>{const c=mk('div','background:#fff1;border-radius:12px;padding:8px 10px;display:flex;flex-direction:column;gap:5px');
  const inp=s.kb?'⌨ キーボード/タッチ':s.pad>=0?'🎮 '+esc((gpList().find(p=>p.index==s.pad)||{id:'コントローラー'+s.pad}).id.slice(0,26)):'入力: 未設定';
  c.append(mk('div','font-weight:900','P'+(s.i+1)+'  '+(s.user?'✅ '+esc(s.user.icon||'')+' '+esc(s.user.id):'ゲスト')),mk('div','font-size:13px;color:#9fe3ff',inp+(CAPS.slot==s.i?'  → ボタンを押して…':'')));
  const r=mk('div','display:flex;gap:6px;flex-wrap:wrap');r.append(bt_('🎮 割り当て',()=>{CAPS.slot=s.i;lmDraw();lmMsg('P'+(s.i+1)+' のコントローラーのボタンを押してください')},'s'));
  if(s.i==0)r.append(bt_('⌨ キーボード',()=>{s.kb=1;s.pad=-1;lmDraw()},'s'));
  if(s.i>0&&!s.user)r.append(bt_('🔑 ログイン',()=>{s.lo=!s.lo;lmDraw()},'s'));
  if(s.i>0)r.append(bt_('外す',()=>{if(s.ws)try{s.ws.close()}catch(e){}s.ws=null;s.user=null;s.pad=-1;s.kb=0;s.lo=0;lmDraw()},'g'));
  c.append(r);
  if(s.lo&&!s.user){const f=mk('div','display:flex;gap:5px;flex-wrap:wrap');const a=mk('input','width:42%;min-width:90px');a.placeholder='ID';a.value=s.idv;a.oninput=()=>s.idv=a.value;const b=mk('input','width:42%;min-width:90px');b.type='password';b.placeholder='パスワード';b.value=s.pwv;b.oninput=()=>s.pwv=b.value;f.append(a,b,bt_('OK',()=>lmLogin(s,s.idv,s.pwv)));c.append(f)}
  g.append(c)})}
function lmLogin(s,id,pw){id=(id||'').trim();if(!id||!pw)return lmMsg('IDとパスワードを入れてください');
 if((me&&me.id==id)||LM.slots.some(x=>x!==s&&x.user&&x.user.id==id))return lmMsg('そのユーザーはすでに参加しています');
 const web=location.protocol.startsWith('http'),sec=location.protocol=='https:',h=web?location.host:(localStorage.sv||'')+':8765';let w;
 try{w=new WebSocket(web?(sec?'wss://':'ws://')+h+'/ws':'ws://'+h)}catch(e){return lmMsg('サーバーに接続できません')}
 w.onopen=()=>w.send(JSON.stringify({t:'login',id,pw}));
 w.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(_){return}
  if(m.t=='user'&&m.u&&m.u.id==id&&!s.user){s.user=m.u;s.ws=w;s.lo=0;s.pwv='';lmMsg(id+' でログインしました(成績が保存されます)');lmDraw()}
  else if(m.t=='err'&&!s.user){lmMsg(m.m||'ログインできません');try{w.close()}catch(_){}}};
 w.onerror=()=>{if(!s.user)lmMsg('サーバーに接続できません')};w.onclose=()=>{if(s.ws===w){s.ws=null;s.user=null;lmDraw()}}}
function lmLeave(){LM.run=0;LM.paused=0;CAPS.slot=-1;LM.slots.forEach(s=>{if(s.i>0&&s.ws){try{s.ws.close()}catch(e){}s.ws=null}});LM.slots=[];bgm(0);show('rooms')}
$('rooms').insertBefore(bt_('🎮 1台でみんなで(分割画面)',()=>lmOpen(),'s'),$('rb'));
/* ゲーム画面 */
const lmG=scrMk('lmg','<canvas id="lmc" width="1280" height="720"></canvas><button id="lmx" class="g" style="position:absolute;left:8px;top:8px;min-width:0;padding:4px 12px;font-size:14px;z-index:3">⏸ 中断</button><div id="lmp" style="display:none;position:absolute;inset:0;z-index:4;background:#000b;flex-direction:column;align-items:center;justify-content:center;gap:10px"></div>');
lmG.style.cssText='background:#000!important;padding:0!important';const lmC=$('lmc');lmC.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain';const lmX=lmC.getContext('2d');
const lmOff=[0,1,2,3].map(()=>{const c=document.createElement('canvas');c.width=640;c.height=360;return c});
const lmPad=s=>s.pad>=0?(navigator.getGamepads()[s.pad]||null):null;
const lmRum=(s,k)=>{const p=lmPad(s);if(p&&p.connected)rumble(p,k)};
function lmStart(){const act=LM.slots.filter(s=>s.kb||s.pad>=0);if(act.length<2)return lmMsg('2人以上、入力(コントローラー)を割り当ててください');CAPS.slot=-1;
 LM.stage=+$('lmst').value;LM.act=act;const now=performance.now();
 act.forEach(s=>{const g=mkS(gen(LM.stage));g.col=colOf(s.user||{type:s.i%5});g.ac=s.user?acOf(s.user):0;g.dc=s.user&&s.user.deco;g.im=s.user?imgOf(s.user):null;g.snd=0;g.go=now+3000;s.g=g;s.keys={l:0,r:0,j:0};s.done=0;s.tm=0;s.dead=0;s.rank=0;s.dnf=0});
 LM.run=1;LM.paused=0;LM.over=0;LM.fin=0;LM.firstAt=0;LM.pAt=0;$('lmp').style.display='none';show('lmg');bgm(LM.act[0].g.S.wd+1)}
function lmPause(on){if(!LM.run||LM.over||LM.paused==on)return;const now=performance.now(),p=$('lmp');
 if(on){LM.paused=1;LM.pAt=now;p.innerHTML='<h2>⏸ 中断中</h2>';p.append(bt_('▶ 再開',()=>lmPause(0)),bt_('🔄 はじめからやり直す',()=>{lmPause(0);lmStart()},'s'),bt_('🚪 やめる(成績は保存されません)',()=>lmQuit(),'g'));p.style.display='flex'}
 else{const d=now-LM.pAt;LM.act.forEach(s=>s.g.go+=d);if(LM.firstAt)LM.firstAt+=d;LM.paused=0;p.style.display='none'}}
function lmQuit(){LM.run=0;LM.paused=0;$('lmp').style.display='none';bgm(0);lmOpen()}
$('lmx').onclick=()=>lmPause(1);
addEventListener('keydown',e=>{if(scr=='lmg'&&(e.code=='Escape'||e.code=='KeyP'))lmPause(LM.paused?0:1)});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&scr=='lmg')lmPause(1)});
function lmEnd(){LM.over=1;const L=LM.act.slice().sort((a,b)=>(a.done?a.rank:99)-(b.done?b.rank:99)),p=$('lmp');
 const saved=[];L.forEach(s=>{if(!s.done){s.dnf=1;return}
  const w=s.i==0?null:s.ws,snd=m=>{if(s.i==0)send(m);else if(w&&w.readyState==1)w.send(JSON.stringify(m));else return 0;return 1};
  if(s.user&&snd({t:'score',stage:LM.stage,time:s.tm})){s.saved=1;if(s.g.cn)snd({t:'stars',n:s.g.cn});if(s.i==0&&(+localStorage.st||0)<=LM.stage&&LM.stage<119)localStorage.st=LM.stage+1}else s.saved=0});
 p.innerHTML='<h2>🏁 けっか '+lab(LM.stage)+'</h2>';
 L.forEach(s=>p.append(mk('div','font-size:18px;min-width:min(420px,86vw);text-align:left','<b>'+(s.done?s.rank+'位':'ゴールならず')+'</b>  P'+(s.i+1)+' '+esc(lmNm(s))+(s.done?' — '+s.tm.toFixed(2)+'秒':'')+(s.g.cn?'  ★'+s.g.cn:'')+'<br><small style="color:'+(s.saved?'#8f8':'#fb9')+'">'+(s.done?(s.saved?'💾 '+esc(s.user.id)+' の成績に保存しました':'ゲストのため保存されません(ログインすると保存されます)'):'')+'</small>')));
 p.append(bt_('🔄 もう一度',()=>{lmStart()}),bt_('参加者をかえる',()=>lmQuit(),'s'),bt_('🚪 メニューへ',()=>{lmLeave();show('menu')},'g'));p.style.display='flex'}
function lmFrame(){requestAnimationFrame(lmFrame);rb.style.visibility=LM.run&&scr=='lmg'?'hidden':'';if(!LM.run||scr!='lmg')return;const now=performance.now(),pads=navigator.getGamepads?navigator.getGamepads():[];
 LM.act.forEach(s=>{if(s.kb){s.keys={l:keys.l,r:keys.r,j:keys.j}}else{const p=pads[s.pad];if(p&&p.connected){const x=padIn(p);s.keys={l:x.l,r:x.r,j:x.j};const e=!!x.pause;if(e&&!s.pp&&!LM.over)lmPause(LM.paused?0:1);s.pp=e;s.lost=0}else{s.keys={l:0,r:0,j:0};s.lost=1}}});
 if(!LM.paused&&!LM.over){LM.act.forEach(s=>{const g=s.g;if(now<g.go||g.done)return;step(g,s.keys);g.tm=(now-g.go)/1000;
   if(g.dead>s.dead){s.dead=g.dead;lmRum(s,'fail')}
   if(g.done){s.done=1;s.tm=g.tm;s.rank=++LM.fin;if(LM.fin==1)LM.firstAt=now;sfx('g');lmRum(s,'goal')}else fxSp(g)});
  if(LM.act.every(s=>s.done)||(LM.firstAt&&now-LM.firstAt>45000))lmEnd()}
 const c=lmX;c.fillStyle='#06121f';c.fillRect(0,0,1280,720);
 for(let q=0;q<4;q++){const s=LM.act[q],qx=(q%2)*640,qy=(q>>1)*360;
  if(!s){c.fillStyle='#0b2236';c.fillRect(qx,qy,640,360);c.fillStyle='#567';c.font='22px sans-serif';c.textAlign='center';c.fillText('(あき)',qx+320,qy+185);continue}
  const g=s.g,o=lmOff[q].getContext('2d'),cam=Math.max(0,Math.min(g.S.len-W,g.p.x-240));
  const gh=LM.act.filter(x=>x!==s).map(x=>({x:x.g.p.x,y:x.g.p.y,f:x.g.p.f,n:lmNm(x),col:x.g.col,ac:x.g.ac,dc:x.g.dc,im:x.g.im}));
  drawW(o,g,cam,1,gh,0);
  o.fillStyle='#000a';o.fillRect(0,0,W,26);o.fillStyle='#fff';o.font='bold 15px sans-serif';o.textAlign='left';o.fillText('P'+(s.i+1)+' '+lmNm(s)+(s.user?'':'(ゲスト)'),q%2?8:92,18);
  o.textAlign='right';o.fillText('★'+(g.cn||0)+'   '+(g.done?s.tm:Math.max(0,(LM.paused?LM.pAt:now)-g.go)/1000).toFixed(1)+'秒',W-8,18);
  if(now<g.go&&!LM.paused){o.fillStyle='#fff';o.font='bold 64px sans-serif';o.textAlign='center';o.fillText(Math.ceil((g.go-now)/1000),W/2,H/2+20)}
  if(g.done){o.fillStyle='#000a';o.fillRect(0,H/2-44,W,88);o.fillStyle='#ffd84a';o.font='bold 34px sans-serif';o.textAlign='center';o.fillText('🏁 '+s.rank+'位  '+s.tm.toFixed(2)+'秒',W/2,H/2+12)}
  if(s.lost){o.fillStyle='#e5383bcc';o.fillRect(0,H-30,W,30);o.fillStyle='#fff';o.font='bold 15px sans-serif';o.textAlign='center';o.fillText('🎮 コントローラーがつながっていません',W/2,H-10)}
  c.drawImage(lmOff[q],qx,qy)}
 c.strokeStyle='#ffffff55';c.lineWidth=4;c.beginPath();c.moveTo(640,0);c.lineTo(640,720);c.moveTo(0,360);c.lineTo(1280,360);c.stroke()}
requestAnimationFrame(lmFrame);
})();

/* ご意見箱 */
let FB=[];const fbs=scrMk('fbs','<h2>📮 ご意見箱</h2><div style="font-size:13px;color:#9fd">ご意見・ご要望・不具合を管理者に送れます(500字まで)。返信はここに届きます</div><textarea id="fbt" maxlength="500" rows="4" placeholder="ここに書いてください" style="width:min(520px,92vw);font-size:16px;border-radius:10px;padding:8px"></textarea><div id="fbb" class="row"></div><div id="fbl" style="display:flex;flex-direction:column;gap:8px;width:min(560px,94vw);max-height:42vh;overflow:auto"></div>');
let fbBack='menu';
function fbBadge(){const n=FB.filter(f=>f.ur).length;if(window.fbBtn)fbBtn.textContent='📮 ご意見箱'+(n?' 🔴'+n:'')}
function fbDraw(){const L=$('fbl');L.innerHTML=FB.length?'':'<div style="text-align:center;color:#cde">まだ送ったご意見はありません</div>';
 FB.forEach(f=>{const d=mk('div','background:#fff1;border-radius:10px;padding:8px 10px;font-size:14px;text-align:left');
  d.innerHTML='<small style="color:#9fd">'+new Date(f.n).toLocaleString()+'</small><div style="white-space:pre-wrap">'+esc(f.text)+'</div>'+(f.rep.length?f.rep.map(r=>'<div style="margin-top:6px;background:#2a5;border-radius:8px;padding:6px 8px;white-space:pre-wrap"><small>🐙 管理者より '+new Date(r.t*1000).toLocaleString()+'</small><br>'+esc(r.text)+'</div>').join(''):'<small style="color:#fc9">返信待ち</small>');L.append(d)});fbBadge()}
$('fbb').append(bt_('送る',()=>{const v=$('fbt').value.trim();if(v.length<2)return tick('ご意見を書いてください');send({t:'fb_send',text:v});$('fbt').value=''},'s'),bt_('戻る',()=>show(fbBack),'g'));
function fbOpen(){fbBack=scr=='fbs'?fbBack:scr;send({t:'fb_list',read:1});fbDraw();show('fbs')}
Object.assign(XM,{fbl:m=>{FB=m.l||[];if(scr=='fbs'){fbDraw()}else fbBadge()},fbnew:m=>{tick(m.m);send({t:'fb_list',read:scr=='fbs'?1:0})}});
window.fbBtn=bt_('📮 ご意見箱',fbOpen,'s');$('menu').append(fbBtn);
{let asked=0;setInterval(()=>{if(me&&(!asked||scr=='menu')){asked=1;send({t:'fb_list'})}},60000);setTimeout(()=>{if(me)send({t:'fb_list'})},4000)}

/* ---------- サーバーえらび(メンメン / たぬたぬ / SKP): 通信の はやさを見て えらべる ---------- */
(()=>{
const KEY='mendako_srv',ORI=location.origin;
const lsg=k=>{try{return localStorage.getItem(k)}catch(e){return null}},lss=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const norm=u=>(u||'').trim().replace(/\/+$/,'');
let conf=null,rows=[],busy=0,fromRedirect=0;
// 「ほかのサーバーから来た」印(?srvr=1)は、自動の行き来(ぐるぐる)を防ぐため、読んだら消す
try{const u=new URL(location.href);if(u.searchParams.get('srvr')){fromRedirect=1;u.searchParams.delete('srvr');history.replaceState(0,'',u.pathname+u.search+u.hash)}}catch(e){}
// 通信ポート(予備の接続用): サーバーが いま使っている番号を おぼえる
try{fetch('/app/ping',{cache:'no-store'}).then(r=>r.json()).then(j=>{if(j&&j.ports&&j.ports.ws){window.MENDAKO_WSP=j.ports.ws;lss('wsp',j.ports.ws)}}).catch(()=>{})}catch(e){}

const box=document.createElement('div');box.id='srvpick';
box.style.cssText='margin:8px 0;padding:8px 10px;border-radius:12px;background:rgba(0,0,0,.4);font-size:14px;text-align:center;display:none;color:#fff';
const baseOf=e=>norm(e.url)||ORI;
async function ping1(b){
 const t0=performance.now(),c=new AbortController(),to=setTimeout(()=>c.abort(),4000);
 try{const r=await fetch(b+'/app/ping?_='+Date.now(),{cache:'no-store',signal:c.signal,mode:'cors'});const j=await r.json();
  return j&&j.ok==1?{ok:true,ms:Math.max(1,Math.round(performance.now()-t0)),online:j.online|0}:{ok:false,ms:-1}}
 catch(e){return{ok:false,ms:-1}}finally{clearTimeout(to)}}
async function measure(b){const a=await ping1(b);if(!a.ok)return a;const c=await ping1(b);return c.ok&&c.ms<a.ms?c:a}   // 2回はかって、はやいほう(最初は接続の準備ぶんが入るため)
const quality=ms=>ms<0?['🔴','つながらない']:ms<120?['🟢','はやい']:ms<350?['🟡','ふつう']:['🟠','おそい'];
const okRows=()=>rows.filter(r=>r.res&&r.res.ok);
const bestRow=()=>{const o=okRows();return o.length?o.reduce((a,b)=>a.res.ms<=b.res.ms?a:b):null};

function draw(){
 box.innerHTML='';
 const t=document.createElement('div');t.textContent='🌐 サーバーを えらぶ(通信の はやさ)';t.style.fontWeight='bold';box.append(t);
 const row=document.createElement('div');row.style.cssText='display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:6px';
 const best=bestRow();
 rows.forEach(r=>{
  const b=document.createElement('button'),q=r.res?quality(r.res.ok?r.res.ms:-1):['⏳','はかり中'];
  const ms=r.res&&r.res.ok?r.res.ms+'ms ・'+r.res.online+'人':q[1];
  b.innerHTML=r.name+'<br><small>'+q[0]+' '+ms+(r.cur?' ・いま':'')+(best===r&&okRows().length>1?' ★おすすめ':'')+'</small>';
  b.style.cssText='min-width:100px;padding:6px 8px;line-height:1.35'+(r.cur?';outline:3px solid #fd3':'')+(r.res&&!r.res.ok?';opacity:.55':'');
  b.onclick=()=>choose(r);row.append(b)});
 box.append(row);
 const bar=document.createElement('div');bar.style.cssText='margin-top:6px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap;align-items:center';
 if(best&&okRows().length>1&&!best.cur){const a=document.createElement('button');a.textContent='⚡ いちばん はやい所へ(おまかせ)';a.className='s';a.onclick=()=>choose(best);bar.append(a)}
 const r2=document.createElement('button');r2.textContent='🔄 はかりなおす';r2.className='s';r2.onclick=run;bar.append(r2);
 const lab=document.createElement('label');lab.style.cssText='font-size:12px;display:flex;align-items:center;gap:4px';
 const cb=document.createElement('input');cb.type='checkbox';cb.checked=lsg(KEY+'_auto')=='1';cb.onchange=()=>lss(KEY+'_auto',cb.checked?'1':'0');
 lab.append(cb,'ひらいたとき おまかせで えらぶ');bar.append(lab);box.append(bar);
}
function go(r){
 const u=new URL(baseOf(r)+location.pathname+location.search);u.searchParams.set('srvr','1');   // ほかのサーバーへ(ログインは そこで)
 location.href=u.href}
function choose(r){
 if(!(r.res&&r.res.ok))return alert(r.name+' には いま つながりません');
 lss(KEY,r.id);if(r.cur)return draw();go(r)}
function autoPick(){      // 「おまかせ」: ひらいたとき1回だけ。ほかより はっきり はやい所が あれば そこへ
 if(lsg(KEY+'_auto')!='1'||fromRedirect)return;
 try{if(sessionStorage.getItem(KEY+'_done'))return;sessionStorage.setItem(KEY+'_done','1')}catch(e){return}
 const best=bestRow(),cur=rows.find(r=>r.cur);
 if(best&&!best.cur&&(!cur||!cur.res||!cur.res.ok||best.res.ms+80<cur.res.ms))go(best)}
async function run(){
 if(busy)return;busy=1;rows.forEach(r=>r.res=null);draw();
 await Promise.all(rows.map(async r=>{r.res=await measure(baseOf(r));draw()}));
 busy=0;autoPick()}
window.__srvPick={norm,quality,run,rows:()=>rows};

async function init(){
 let c;try{c=await (await fetch('/servers.json',{cache:'no-store'})).json()}catch(e){return}
 if(!c||!Array.isArray(c.servers))return;conf=c;
 let sameOrigin=u=>{try{return new URL(u).origin===ORI}catch(e){return false}};
 // url が空の「自分以外」は、まだ設定されていないので出さない
 rows=c.servers.filter(e=>e&&e.id&&(norm(e.url)||e.id===c.self)).map(e=>({id:e.id,name:String(e.name||e.id).slice(0,12),url:e.url||'',cur:e.id===c.self||(norm(e.url)&&sameOrigin(norm(e.url)))}));
 if(rows.length<2)return;                 // えらぶ相手が いなければ 出さない
 const lg=document.getElementById('login'),li=document.getElementById('li');if(!lg)return;
 lg.insertBefore(box,li||lg.children[1]||null);box.style.display='';
 run()}
if(document.readyState=='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
