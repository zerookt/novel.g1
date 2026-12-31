#!/usr/bin/env node
/* =====================================================================
 * tools/patch-room.mjs — 把 3D 房間接進遊戲
 * ---------------------------------------------------------------------
 * 讀：assets/home/room-interactive.html（組員做的原始 3D 房間，不會被修改）
 * 寫：assets/home/room-game.html（遊戲用的版本）
 *
 * 只做最小的修改：
 *   1. 茶几上多一個「卡片」圓點（空白集章卡）
 *   2. 點圓點時通知遊戲（postMessage），讓遊戲顯示集章卡、決定能不能出門
 *   3. 拿到卡片之後，點「門」就會出門（前往場景 1）；拿到之前維持原本的台詞
 *   4. 固定中文、隱藏語言切換
 *
 * 原始房間有更新時，重新執行：node tools/patch-room.mjs
 * ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'assets/home/room-interactive.html');
const OUT = path.join(ROOT, 'assets/home/room-game.html');

// 🔧 卡片圓點的位置（房間座標 [x, y, 高度]）與點下去時轉頭的角度
const CARD_POS = '[1.34,.84,.46]';   // 茶几上那個深色扁平的東西

let s = fs.readFileSync(SRC, 'utf8');

function patch(name, find, replace) {
  const n = s.split(find).length - 1;
  if (n !== 1) throw new Error(`修改「${name}」失敗：找到 ${n} 處（應該剛好 1 處）。原始房間可能改過了，請檢查 tools/patch-room.mjs。`);
  s = s.replace(find, () => replace);
  console.log('  ✓ ' + name);
}

// 中文轉成 \uXXXX，跟原始檔的寫法一致
const U = (str) => str.replace(/[^\x00-\x7f]/g, (ch) => '\\u' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0'));

// ✏️ 新增圓點的台詞（沒有配音，只顯示字幕）。格式：[英文, 中文]
const NEW_LINES = {
  plate: ['The round screen on the wall is always on, as if someone could look through it at any moment.',
          '牆上那面圓形的螢幕一直亮著，好像隨時會有人從裡面看過來。'],
  buttons: ['A row of buttons by the bed. Food, music, a bath... I never have to get up for anything.',
            '床邊一整排按鈕。食物、音樂、洗澡……什麼都不用起身去拿。'],
};

// 1. 新增圓點：卡片（劇情）＋圓形螢幕、按鈕面板（未來感）
patch('新增圓點',
  '["bed",[0,1.2,.6],null]]',
  `["bed",[0,1.2,.6],null],["card",${CARD_POS},[-64,-20]],["plate",[2.5,3.1,1.65],[-43,6]],["buttons",[2.5,.95,1.02],[-77,-3]]]`);
patch('新圓點的中文名稱',
  'bed:"\\u5E8A",',
  'bed:"\\u5E8A",' + U('card:"卡片",plate:"圓形螢幕",buttons:"按鈕面板",'));
patch('新圓點的英文名稱',
  'bed:"Bed",',
  'bed:"Bed",card:"Card",plate:"Round screen",buttons:"Buttons",');
patch('新圓點的台詞',
  '"lines":{',
  '"lines":{' + Object.entries(NEW_LINES).map(([k, v]) => `"${k}":${U(JSON.stringify(v))}`).join(',') + ',');
patch('沒有配音的字幕顯示久一點',
  'let r=2.6;Qt&&dr[i]',
  'let r=Math.max(2.6,t[1].length*.2);Qt&&dr[i]');

/* ---------------------------------------------------------------
 * 1.5 未來感（參考 E. M. Forster〈The Machine Stops〉）
 *   - 窗戶變成「模擬外景」螢幕：沒有真的窗外，只有機器播放的影像
 *   - 天花板邊緣「沒有光源的柔光」、牆頂一圈導光條、床頭一道光
 *   - 右牆的「圓形螢幕」（round plate，用來跟遠方的人通話）
 *   - 床邊的「按鈕面板」：食物、音樂、洗澡……一切都按按鈕
 *   - 門邊的門禁面板
 *   - 背景一直有機器的低鳴（the hum）
 * 這些都畫在最後的畫面處理（shader）裡，所以躺著（全景圖）和走動（3D）時都看得到，
 * 也會一起套用房間原本的鏡頭變形、調色、底片顆粒和眼皮。
 * --------------------------------------------------------------- */
const TEX = `function __tex(k){let c=document.createElement("canvas"),x;
if(k==="plate"){c.width=c.height=512;x=c.getContext("2d");
 let g=x.createRadialGradient(256,220,10,256,256,250);g.addColorStop(0,"#dbe9ec");g.addColorStop(.45,"#7d959c");g.addColorStop(1,"#0b1214");
 x.beginPath();x.arc(256,256,248,0,7);x.fillStyle=g;x.fill();
 x.save();x.beginPath();x.arc(256,256,240,0,7);x.clip();x.filter="blur(12px)";x.fillStyle="rgba(34,42,46,.7)";
 x.beginPath();x.ellipse(256,215,60,76,0,0,7);x.fill();x.beginPath();x.ellipse(256,440,150,115,0,0,7);x.fill();x.restore();x.filter="none";
 x.lineWidth=9;x.strokeStyle="#c6d4d8";x.beginPath();x.arc(256,256,243,0,7);x.stroke();
 x.fillStyle="rgba(255,255,255,.85)";x.font="600 28px sans-serif";x.textAlign="center";x.fillText("${U('等待連線…')}",256,470);}
else if(k==="panel"){c.width=512;c.height=320;x=c.getContext("2d");
 x.fillStyle="#131718";x.beginPath();x.roundRect(6,6,500,308,26);x.fill();x.strokeStyle="#3b4447";x.lineWidth=4;x.stroke();
 x.textAlign="center";x.fillStyle="#7f8c90";x.font="500 19px sans-serif";x.fillText("${U('需要什麼，按下按鈕就好')}",256,42);
 ${JSON.stringify(['食物', '音樂', '洗澡', '講座', '窗景', '睡眠', '醫療', '呼叫'].map(U)).replace(/\\\\/g, '\\')}.forEach((t,i)=>{let cx=76+i%4*120,cy=i<4?112:228;
  let g=x.createRadialGradient(cx,cy,2,cx,cy,38);g.addColorStop(0,"rgba(200,236,244,.95)");g.addColorStop(.45,"rgba(120,190,210,.35)");g.addColorStop(1,"rgba(120,190,210,0)");
  x.fillStyle=g;x.fillRect(cx-40,cy-40,80,80);x.beginPath();x.arc(cx,cy,16,0,7);x.strokeStyle="#d3ecf2";x.lineWidth=3;x.stroke();
  x.fillStyle="#cdd6d8";x.font="500 24px sans-serif";x.fillText(t,cx,cy+50);});}
else{c.width=1024;c.height=854;x=c.getContext("2d");let sd=7,R=()=>(sd=sd*16807%2147483647)/2147483647;
 let g=x.createLinearGradient(0,0,0,854);g.addColorStop(0,"#8a979c");g.addColorStop(.55,"#b8c0c2");g.addColorStop(1,"#d2d6d4");x.fillStyle=g;x.fillRect(0,0,1024,854);
 let s=x.createRadialGradient(700,210,0,700,210,320);s.addColorStop(0,"rgba(255,250,238,.6)");s.addColorStop(1,"rgba(255,250,238,0)");x.fillStyle=s;x.fillRect(0,0,1024,854);
 x.filter="blur(30px)";x.fillStyle="rgba(232,236,236,.45)";for(let i=0;i<10;i++){x.beginPath();x.ellipse(R()*1024,60+R()*200,120+R()*120,26+R()*20,0,0,7);x.fill();}
 let tw=(base,n,col,blur,minH,maxH,win)=>{x.filter="blur("+blur+"px)";for(let i=0;i<n;i++){let w=34+R()*60,X=R()*1060-30,h=minH+R()*(maxH-minH),y=base-h;x.fillStyle=col;x.fillRect(X,y,w,h+200);
   if(R()<.6){let w2=w*(.45+R()*.3);x.fillRect(X+(w-w2)/2,y-h*.18,w2,h*.18+2);if(R()<.6)x.fillRect(X+w/2-1,y-h*.18-30-R()*40,2,40+R()*40);}
   if(win){x.save();x.fillStyle="rgba(235,242,242,.07)";for(let yy=y+6;yy<base+100;yy+=9)x.fillRect(X+3,yy,w-6,2);x.fillStyle="rgba(255,214,160,.55)";for(let k=0;k<6;k++)if(R()<.5)x.fillRect(X+4+R()*(w-10),y+R()*h,3,3);x.restore();}}};
 tw(640,26,"rgba(150,160,164,.55)",3,110,300,0);
 let hz=x.createLinearGradient(0,380,0,700);hz.addColorStop(0,"rgba(214,220,220,0)");hz.addColorStop(1,"rgba(214,220,220,.6)");x.filter="none";x.fillStyle=hz;x.fillRect(0,380,1024,320);
 tw(730,13,"rgba(98,108,112,.88)",1.2,160,420,1);
 x.filter="blur(1px)";x.fillStyle="rgba(90,100,104,.85)";x.fillRect(180,430,330,10);x.fillRect(600,520,260,8);
 x.fillStyle="rgba(40,46,48,.7)";for(let i=0;i<22;i++){x.fillRect(R()*1024,250+(i%3)*34+R()*6,6,2);}
 let hz2=x.createLinearGradient(0,600,0,854);hz2.addColorStop(0,"rgba(200,206,206,0)");hz2.addColorStop(1,"rgba(196,202,202,.85)");x.filter="none";x.fillStyle=hz2;x.fillRect(0,600,1024,254);
 x.fillStyle="rgba(255,255,255,.72)";x.font="600 22px sans-serif";x.fillText("EXTERIOR FEED \\u00B7 ${U('模擬影像')}",30,48);x.font="500 20px sans-serif";x.fillText("\\u25CF LIVE 06:59",30,80);}
let t=new Js(c);t.needsUpdate=!0;return t}`;
patch('未來感：畫布貼圖', 'var ee=1,ki=!1,', TEX + 'var ee=1,ki=!1,');
patch('未來感：shader 參數',
  'px:{value:new Nt(1,1)}}',
  'px:{value:new Nt(1,1)},tPlate:{value:__tex("plate")},tPanel:{value:__tex("panel")},tFeed:{value:__tex("feed")},cpos:{value:new B(0,.4,1.06)}}');
patch('未來感：shader 宣告',
  'uniform mat3 rot;uniform vec2 px;',
  'uniform mat3 rot;uniform vec2 px;uniform sampler2D tPlate,tPanel,tFeed;uniform vec3 cpos;');

// 🔧 窗戶的玻璃範圍與窗框位置（房間座標）
const WIN = { y0: 1.40, y1: 2.80, z0: 0.99, z1: 2.16, mullionY: 2.10, transomZ: 1.80, depth: -1.93,
  // 躺著的全景圖跟 3D 模型有一點偏差，用這兩個數字校正窗戶左右的位置
  panoA: 1.30, panoB: -0.72 };
const DECO = `
vec4 smp(sampler2D t,vec2 u){vec4 c=texture2D(t,u);return vec4(dec(c.rgb),c.a);}
vec3 deco(vec3 c,vec3 o,vec3 d){
 vec3 lo=vec3(-1.75,0.,0.),hi=vec3(2.55,4.45,2.65);
 vec3 bx=mix(lo,hi,step(0.,d));vec3 T=(bx-o)/(sign(d)*max(abs(d),vec3(1e-4)));
 float t=min(min(T.x,T.y),T.z);vec3 h=o+d*t;vec3 cool=vec3(.72,.9,1.);
 if(T.z<=t+1e-4){if(d.z>0.){float e=min(min(h.x-lo.x,hi.x-h.x),min(h.y,hi.y-h.y));c+=cool*.28*exp(-e*6.);}return c;}
 float dz=abs(h.z-2.53);c+=cool*(smoothstep(.014,.004,dz)*1.5+exp(-dz*10.)*.07);
 if(T.x<=t+1e-4){
  if(d.x>0.){
   vec2 q=vec2(-(h.y-3.1),h.z-1.65);if(length(q)<.35){vec4 s=smp(tPlate,q/.70+.5);c=mix(c,s.rgb*(1.05+.12*sin(time*1.7)),s.a);}
   vec2 r=vec2(-(h.y-.95),h.z-1.02);if(abs(r.x)<.19&&abs(r.y)<.115){vec4 s=smp(tPanel,vec2(r.x/.38+.5,r.y/.23+.5));c=mix(c,s.rgb*1.1,s.a);}
  }else{
   vec2 w=h.yz;
   if(mode<1.5){w=(o+d*((${WIN.depth}-o.x)/d.x)).yz;w.x=${WIN.panoA}*w.x+${WIN.panoB};}
   else if(w.x>1.352&&w.x<2.848&&w.y>.95&&w.y<2.2)w=(o+d*((${WIN.depth}-o.x)/d.x)).yz;else w=vec2(-9.);
   if(w.x>${WIN.y0}&&w.x<${WIN.y1}&&w.y>${WIN.z0}&&w.y<${WIN.z1}&&abs(w.x-${WIN.mullionY})>.028&&abs(w.y-${WIN.transomZ})>.022){
    vec2 u=vec2((w.x-${WIN.y0})/${(WIN.y1 - WIN.y0).toFixed(3)},(w.y-${WIN.z0})/${(WIN.z1 - WIN.z0).toFixed(3)});vec3 f=smp(tFeed,u).rgb;
    f*=.93+.07*sin(u.y*520.+time*5.);f*=.97+.03*sin(time*13.);c=f*1.2;}
  }
 }else if(d.y<0.){
  float lz=abs(h.z-1.30);c+=cool*(smoothstep(.009,.003,lz)*1.3+exp(-lz*16.)*.09)*smoothstep(.76,.70,abs(h.x));
 }else{
  vec2 p2=vec2(h.x-2.33,h.z-1.18);
  if(abs(p2.x)<.055&&abs(p2.y)<.09){c=vec3(.012,.014,.016);c+=vec3(.25,1.3,.7)*smoothstep(.014,.008,length(p2-vec2(0.,.045)));c+=cool*.3*smoothstep(.012,.0,abs(p2.y+.03))*step(abs(p2.x),.035);}
 }
 return c;}
`;
patch('未來感：shader 函式', 'vec3 dec(vec3 c){return pow(c,vec3(2.2));}', 'vec3 dec(vec3 c){return pow(c,vec3(2.2));}' + DECO);
patch('未來感：畫上新元素',
  'c/=w;c=c/max(1.-c,.08);',
  'c/=w;c=c/max(1.-c,.08);c=deco(c,cpos,normalize(rot*vec3(s.x*tf*asp,s.y*tf,-1.)));');
patch('未來感：傳入鏡頭位置',
  'ln.position.copy(zn),',
  'ln.position.copy(zn),de.cpos.value.copy(zn),');
patch('未來感：機器的低鳴',
  'n.connect(s).connect(r).connect(Qt.destination),n.start();',
  'n.connect(s).connect(r).connect(Qt.destination),n.start();' +
  '{let o1=Qt.createOscillator(),o2=Qt.createOscillator(),hg=Qt.createGain();o1.frequency.value=55;o2.type="triangle";o2.frequency.value=110.4;hg.gain.value=.02;o1.connect(hg);o2.connect(hg);hg.connect(Qt.destination);o1.start();o2.start();}');

// 2 & 3. 點圓點時通知遊戲；拿到卡片後門可以打開
patch('圓點互動接上遊戲',
  'function sc(i,t){Vn||(bu[i]=1,',
  'function sc(i,t){if(Vn)return;try{parent!==window&&parent.postMessage({room:"spot",k:i},"*")}catch{}' +
  'if(i==="card")return;if(i==="door"&&window.__roomExit){parent.postMessage({room:"exit"},"*");return}' +
  'Vn||(bu[i]=1,');
patch('接收遊戲的訊息',
  'function x0(i,t){',
  'addEventListener("message",m=>{let d=m.data||{};' +
  'if(d.room==="cardTaken"){window.__roomExit=!0;let c=ic.find(e=>e.k==="card");c&&(c.b.remove(),ic.splice(ic.indexOf(c),1))}' +
  'if(d.room==="say"&&un.lines[d.k])So(d.k)});' +
  'function x0(i,t){');
patch('醒來時通知遊戲',
  'Vn=!1,So("wake")',
  'Vn=!1,parent!==window&&parent.postMessage({room:"awake"},"*"),So("wake")');

// 4. 固定中文、隱藏語言切換
patch('固定中文',
  'try{Gn=localStorage.getItem("room-lang")||"zh"}catch{}',
  '');
patch('隱藏語言切換',
  '.hide{display:none!important}',
  '.hide{display:none!important}#lang{display:none!important}');

fs.writeFileSync(OUT, s);
console.log(`✔ 已輸出 ${path.relative(ROOT, OUT)}（${(Buffer.byteLength(s) / 1048576).toFixed(1)} MB）`);
