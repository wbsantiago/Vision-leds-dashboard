(() => {
  'use strict';
  const simulator = document.querySelector('#road-simulator');
  const canvas = document.querySelector('#road-canvas');
  if (!simulator || !canvas) return;
  const ctx = canvas.getContext('2d', {alpha:false});
  if (!ctx) {
    document.querySelector('#scene-state').textContent = 'Seu navegador não oferece suporte à simulação.';
    return;
  }

  const W = 1100, H = 600, horizon = 178, loopLength = 300;
  const drivingSpeed = 11.5;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const state = {split:50, view:'split', beam:'low', weather:'dry', moving:!reducedMotion.matches, lights:true};
  const comparison = document.querySelector('#comparison');
  const compareRange = document.querySelector('#compare-range');
  const viewButtons = simulator.querySelectorAll('.view-controls button');
  const motionButton = document.querySelector('#motion-toggle');
  const lightsButton = document.querySelector('#lights-toggle');
  let travel = 0, rainTime = 0, previousTime = 0, frame = 0, visible = false;
  let scaleX = 1, scaleY = 1, offsetX = 0, lastDrawTime = 0;
  let targetSplit=50,transitioning=false;
  let transitionFrom=50,transitionStarted=null;

  const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
  const mix = (a, b, t) => a.map((n, i) => Math.round(n + (b[i] - n) * clamp(t)));
  const rgb = color => `rgb(${color.join(',')})`;
  const seed = n => {const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x);};
  const wrap = n => ((n % loopLength) + loopLength) % loopLength;
  const stars = Array.from({length:38}, (_,i) => ({x:seed(i + 1) * W,y:seed(i + 101) * 140,r:.25 + seed(i + 202) * .55}));
  const textureCanvas=document.createElement('canvas');textureCanvas.width=128;textureCanvas.height=128;
  const textureContext=textureCanvas.getContext('2d');
  for(let i=0;i<1500;i++) {
    const shade=Math.round(80+seed(i+14)*145);
    textureContext.fillStyle=`rgba(${shade},${shade},${shade},${.08+seed(i+4)*.2})`;
    textureContext.fillRect(seed(i+1)*128,seed(i+2)*128,seed(i+3)*1.8+.3,seed(i+7)*.7+.3);
  }
  const asphaltTexture=ctx.createPattern(textureCanvas,'repeat');
  const scenery = [];
  for (let i = 0; i < 62; i++) scenery.push({type:'tree',worldZ:i * 4.8 + 3,x:(i % 2 ? 1 : -1) * (6.3 + seed(i + 20) * 16),size:4 + seed(i + 90) * 4.5,id:i});
  for (let i = 0; i < 22; i++) {
    scenery.push({type:'post',worldZ:i * 12,x:-4.45});
    scenery.push({type:'post',worldZ:i * 12,x:4.45});
  }
  scenery.push({type:'sign',worldZ:80,x:5.2});
  scenery.push({type:'person',worldZ:46,x:4.7});
  scenery.push({type:'sign',worldZ:230,x:-5.5});
  scenery.push({type:'person',worldZ:196,x:4.6});
  for(let i=0;i<18;i++) scenery.push({type:'rail',worldZ:i*17,x:-4.65});

  function roadCurve(z) {
    // Subtract the local tangent so the camera follows its lane through each bend.
    const phase=travel*.018+.6,ahead=z*.018;
    return (Math.sin(phase+ahead)-Math.sin(phase)-Math.cos(phase)*ahead)*8.5;
  }

  function project(x, z, height = 0) {
    const perspective = 1000 / (z + 5);
    const curve = roadCurve(z);
    // The camera stays in the right-hand lane; both lighting passes share it.
    return {x:W * .5 + (x - 1.65 + curve) * perspective,y:horizon + (2.1 - height) * perspective,s:perspective};
  }

  function lightAt(z, x, kind) {
    if (!state.lights) return 0;
    // Illustrative beam profiles: these are art direction, not product measurements.
    // Neither the world units nor these falloffs express an actual reach in metres.
    const depth=z/105,high=state.beam==='high',led=kind==='led';
    const focus=high?(led?.96:.68):(led?.68:.44);
    const attenuation=1/(1+Math.pow(depth/focus,2.8));
    const farFade=1-clamp((depth-(high?1.18:.78))/(led?.85:.58));
    const localX=x-1.65+roadCurve(z);
    const spread=(led?3.0:2.6)+z*(high?.055:led?.072:.060);
    const lobe=offset=>Math.exp(-Math.pow((localX-offset)/spread,4));
    const lateral=Math.min(1,(lobe(-.62)+lobe(.62))*.56);
    const contrast=led?1.1:.67;
    return clamp(attenuation*farFade*lateral*contrast*(state.weather==='rain'?.8:1));
  }

  function lightColor(kind) {
    if (kind === 'halogen') return [236,197,134];
    // Illustrative cool white, referenced to the seller's H7 6000 K listing.
    return [228,237,246];
  }

  function polygon(points, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    points.forEach((p,i) => i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y));
    ctx.closePath(); ctx.fill();
  }

  function roadQuad(x1, x2, near, far, color) {
    polygon([project(x1,near),project(x2,near),project(x2,far),project(x1,far)],color);
  }

  function surfaceGradient(z,left,right,base,litColor,kind,strength=1) {
    const start=project(left,z),end=project(right,z);
    const gradient=ctx.createLinearGradient(start.x,0,end.x,0);
    for(let i=0;i<=10;i++) {
      const x=left+(right-left)*i/10;
      gradient.addColorStop(i/10,rgb(mix(base,litColor,lightAt(z,x,kind)*strength)));
    }
    return gradient;
  }

  function drawSky() {
    const sky = ctx.createLinearGradient(0,0,0,horizon + 65);
    sky.addColorStop(0,'#040912'); sky.addColorStop(.75,'#0d1928'); sky.addColorStop(1,'#263847');
    ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    ctx.fillStyle=state.weather==='rain' ? '#4c5969' : '#8799b3';
    for (const star of stars) {
      ctx.beginPath();ctx.arc(star.x,star.y,star.r,0,Math.PI*2);ctx.fill();
    }
    const moonGlow=ctx.createRadialGradient(836,70,4,836,70,70);
    moonGlow.addColorStop(0,'#dce9f52b');moonGlow.addColorStop(1,'#9cb9de00');
    ctx.fillStyle=moonGlow;ctx.fillRect(760,0,160,150);
    ctx.fillStyle=state.weather==='rain'?'#8493a4':'#c6d4e4';
    ctx.beginPath();ctx.arc(836,70,13,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#111e30';ctx.beginPath();ctx.arc(843,65,12,0,Math.PI*2);ctx.fill();
    for(let layer=0;layer<4;layer++) {
      ctx.beginPath();ctx.moveTo(0,H);
      for(let x=0;x<=W+20;x+=20) {
        const y=horizon-30+layer*17+Math.sin(x*.009+layer*2)*15+Math.sin(x*.023+layer)*7;
        ctx.lineTo(x,y);
      }
      ctx.lineTo(W,H);ctx.closePath();ctx.fillStyle=['#152330','#111f29','#0c1920','#09151a'][layer];ctx.fill();
    }
    if(state.weather==='rain') {
      const cloud=ctx.createLinearGradient(0,0,0,horizon);
      cloud.addColorStop(0,'#17212ee8');cloud.addColorStop(1,'#101c2d22');
      ctx.fillStyle=cloud;ctx.fillRect(0,0,W,horizon);
    }
  }

  function drawRoad(kind) {
    const light=lightColor(kind);
    ctx.fillStyle='#080e13';ctx.fillRect(0,horizon,W,H-horizon);
    // Project world-space strips far to near so roadside geometry advances naturally.
    let previousStrip=212;
    for(let z=210;z>=0;z-=z<20?.35:z<70?1:2) {
      const far=previousStrip, illumination=lightAt(z,1.65,kind);
      previousStrip=z;
      const ground=surfaceGradient(z,-28,28,[7,13,15],mix([39,45,36],light,.08),kind,.85);
      roadQuad(-80,80,z,far,ground);
      const grain=seed(Math.floor((z+travel)*11))*.55;
      const asphalt=surfaceGradient(z,-3.9,3.9,[12+grain,16+grain,20+grain],mix([69,74,77],light,.22),kind);
      roadQuad(-3.9,3.9,z,far,asphalt);
      const shoulder=rgb(mix([20,25,28],mix([98,100,93],light,.23),illumination*.7));
      roadQuad(-4.13,-3.9,z,far,shoulder);roadQuad(3.9,4.13,z,far,shoulder);
      const edge=rgb(mix([26,32,37],light,illumination*.85));
      roadQuad(-3.75,-3.68,z,far,edge);roadQuad(3.68,3.75,z,far,edge);
      if(wrap(z+travel)%12<4.2) {
        const center=rgb(mix([29,31,32],[219,203,150],illumination));
        roadQuad(-.055,.055,z,far,center);
      }
      if(state.weather==='rain'&&illumination>.05) {
        ctx.globalAlpha=illumination*.14;
        const shimmer=rgb(mix(light,[204,222,243],.5));
        for(let side=-1;side<=1;side+=2) roadQuad(side*1.35-.14,side*1.35+.14,z,far,shimmer);
        ctx.globalAlpha=1;
      }
    }
    ctx.save();
    ctx.beginPath();
    const roadPoints=[];
    for(let z=0;z<=212;z+=4)roadPoints.push(project(-3.9,z));
    for(let z=212;z>=0;z-=4)roadPoints.push(project(3.9,z));
    roadPoints.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.clip();
    ctx.globalAlpha=state.lights ? .38 : .05;ctx.globalCompositeOperation='soft-light';
    ctx.translate(0,(travel*13)%128);ctx.fillStyle=asphaltTexture;ctx.fillRect(0,-128,W,H+128);ctx.restore();
    if(state.lights) {
      // Soft paired pools of light connect the beam to the front of the vehicle.
      ctx.save();ctx.globalCompositeOperation='screen';
      const tint=lightColor(kind);
      for(const x of [W*.33,W*.67]) {
        const glow=ctx.createRadialGradient(x,H*.92,0,x,H*.92,260);
        glow.addColorStop(0,`rgba(${tint.join(',')},.065)`);glow.addColorStop(1,`rgba(${tint.join(',')},0)`);
        ctx.fillStyle=glow;ctx.fillRect(0,horizon,W,H-horizon);
      }
      ctx.restore();
    }
    // Fine seams follow the road projection instead of moving as a flat screen texture.
    for(let i=0;i<28;i++) {
      const z=wrap(i*10.7-travel),x=-3.1+seed(i+510)*6.2;
      if(z<2||z>140)continue;
      const p=project(x,z),q=project(x+.08,z+2.2);
      ctx.strokeStyle=`rgba(3,8,11,${lightAt(z,x,kind)*.22})`;ctx.lineWidth=Math.max(.3,p.s*.012);
      ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();
    }
  }

  function drawTree(object,z,kind) {
    const p=project(object.x,z),height=object.size*p.s;
    if(p.x<-height||p.x>W+height)return;
    const lit=lightAt(z,object.x,kind);
    const trunk=rgb(mix([7,13,16],[67,60,43],lit*.75));
    ctx.strokeStyle=trunk;ctx.lineWidth=Math.max(1,p.s*.18);ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+p.s*.08,p.y-height*.77);ctx.stroke();
    for(let i=0;i<3;i++) {
      const dir=i%2?1:-1,y=p.y-height*(.35+i*.16);
      ctx.lineWidth=Math.max(.5,p.s*.07);ctx.beginPath();ctx.moveTo(p.x,y+height*.1);ctx.lineTo(p.x+dir*height*.19,y-height*.13);ctx.stroke();
    }
    for(let i=0;i<9;i++) {
      const x=p.x+(seed(object.id*13+i+110)-.5)*height*.65;
      const y=p.y-height*(.58+seed(object.id*17+i+310)*.32);
      const radius=height*(.13+seed(object.id*7+i+80)*.12);
      ctx.fillStyle=rgb(mix([5+i%3,13+i%4,16+i%3],mix([37+i%3*3,55+i%4*3,39],lightColor(kind),.07),lit*.75));
      ctx.beginPath();ctx.ellipse(x,y,radius*1.2,radius,seed(i+object.id)*.5,0,Math.PI*2);ctx.fill();
    }
    ctx.lineCap='butt';
  }

  function drawRail(object,z,kind) {
    const a=project(object.x,z,.72),b=project(object.x,z+17,.72),foot=project(object.x,z);
    const lit=lightAt(z,object.x,kind);
    ctx.strokeStyle=rgb(mix([14,23,29],[134,147,153],lit*.7));
    ctx.lineWidth=Math.max(1,a.s*.055);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    ctx.strokeStyle=rgb(mix([11,19,25],[89,105,113],lit*.65));ctx.lineWidth=Math.max(.7,a.s*.035);
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(foot.x,foot.y);ctx.stroke();
  }

  function drawPost(object,z,kind) {
    const p=project(object.x,z),lit=lightAt(z,object.x,kind);
    ctx.fillStyle=rgb(mix([17,25,31],lightColor(kind),lit*.65));
    ctx.fillRect(p.x-p.s*.045,p.y-p.s*.75,p.s*.09,p.s*.75);
    ctx.fillStyle=rgb(mix([46,41,31],[255,214,142],lit));
    ctx.fillRect(p.x-p.s*.055,p.y-p.s*.69,p.s*.11,p.s*.16);
  }

  function label(text,p,lit,align='left') {
    if(lit<.18||p.y>H-80||p.y<170||zTooSmall(p.s))return;
    ctx.save();ctx.globalAlpha=clamp(lit*1.5);ctx.font='12px Arial';ctx.textAlign=align;
    const width=ctx.measureText(text).width+16,x=align==='right'?p.x-width:p.x;
    ctx.fillStyle='#07101de6';ctx.fillRect(x,p.y-23,width,23);
    ctx.strokeStyle='#c6e6ff44';ctx.strokeRect(x,p.y-23,width,23);
    ctx.fillStyle='#e3edf8';ctx.fillText(text,align==='right'?p.x-8:p.x+8,p.y-7);ctx.restore();
  }
  function zTooSmall(scale){return scale>45;}

  function drawSign(object,z,kind) {
    const p=project(object.x,z),lit=lightAt(z,object.x,kind),s=p.s;
    ctx.fillStyle=rgb(mix([14,23,30],[153,163,167],lit));ctx.fillRect(p.x-s*.035,p.y-s*2.5,s*.07,s*2.5);
    const signY=p.y-s*2.8;
    ctx.fillStyle=rgb(mix([7,19,24],[29,98,74],lit));ctx.fillRect(p.x-s*1.0,signY,s*2.0,s*.95);
    ctx.strokeStyle=rgb(mix([19,37,42],[216,237,217],lit));ctx.lineWidth=Math.max(1,s*.025);ctx.strokeRect(p.x-s,signY,s*2,s*.95);
    if(lit>.12) {
      ctx.strokeStyle=rgb(mix([37,55,57],[233,244,223],lit));ctx.lineWidth=Math.max(1,s*.07);
      ctx.beginPath();ctx.moveTo(p.x-s*.67,signY+s*.28);ctx.lineTo(p.x+s*.65,signY+s*.28);ctx.moveTo(p.x-s*.67,signY+s*.56);ctx.lineTo(p.x+s*.30,signY+s*.56);ctx.stroke();
    }
    label('Placa no acostamento',{x:p.x+s*1.25,y:signY+s*.6,s},lit,object.x<0?'right':'left');
  }

  function drawPerson(object,z,kind) {
    const p=project(object.x,z),s=p.s,lit=lightAt(z,object.x,kind);
    ctx.fillStyle='#00000030';ctx.beginPath();ctx.ellipse(p.x+s*.1,p.y,s*.5,s*.065,0,0,Math.PI*2);ctx.fill();
    const pants=rgb(mix([7,13,20],[64,78,94],lit));
    polygon([{x:p.x-s*.16,y:p.y-s*.85},{x:p.x+s*.13,y:p.y-s*.85},{x:p.x+s*.24,y:p.y},{x:p.x+s*.05,y:p.y},{x:p.x-s*.02,y:p.y-s*.51},{x:p.x-s*.1,y:p.y},{x:p.x-s*.27,y:p.y}],pants);
    const jacket=rgb(mix([9,17,22],[136,146,143],lit*.85));
    polygon([{x:p.x-s*.12,y:p.y-s*1.45},{x:p.x+s*.14,y:p.y-s*1.45},{x:p.x+s*.28,y:p.y-s*1.31},{x:p.x+s*.38,y:p.y-s*.89},{x:p.x+s*.26,y:p.y-s*.83},{x:p.x+s*.16,y:p.y-s*1.16},{x:p.x+s*.17,y:p.y-s*.78},{x:p.x-s*.18,y:p.y-s*.78},{x:p.x-s*.16,y:p.y-s*1.16},{x:p.x-s*.28,y:p.y-s*.87},{x:p.x-s*.4,y:p.y-s*.93},{x:p.x-s*.27,y:p.y-s*1.32}],jacket);
    ctx.fillStyle=rgb(mix([10,17,21],[174,153,131],lit*.75));ctx.beginPath();ctx.ellipse(p.x,p.y-s*1.63,s*.105,s*.15,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=rgb(mix([4,11,17],[50,51,47],lit));ctx.beginPath();ctx.ellipse(p.x,p.y-s*1.73,s*.12,s*.07,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle=rgb(mix([9,17,22],[184,190,171],lit*.8));ctx.lineWidth=Math.max(.4,s*.02);ctx.beginPath();ctx.moveTo(p.x,p.y-s*1.38);ctx.lineTo(p.x,p.y-s*.87);ctx.stroke();
    label('Pedestre no acostamento',{x:p.x+s*.5,y:p.y-s*1.8,s},lit,'left');
  }

  function drawCar(z,kind) {
    const p=project(1.65,z),s=p.s,lit=lightAt(z,1.65,kind);
    ctx.fillStyle='#0008';ctx.beginPath();ctx.ellipse(p.x,p.y+s*.03,s*1.07,s*.1,0,0,Math.PI*2);ctx.fill();
    for(const side of [-1,1]){ctx.fillStyle='#03070b';ctx.fillRect(p.x+side*s*.82-s*.09,p.y-s*.4,s*.18,s*.42);}
    const body=ctx.createLinearGradient(p.x-s,p.y,p.x+s,p.y);
    body.addColorStop(0,rgb(mix([9,16,22],[88,106,119],lit*.65)));body.addColorStop(.42,rgb(mix([14,21,28],[125,140,152],lit*.65)));body.addColorStop(1,rgb(mix([7,13,20],[68,86,101],lit*.65)));
    ctx.beginPath();ctx.moveTo(p.x-s*.87,p.y-s*.1);ctx.lineTo(p.x-s*.93,p.y-s*.62);ctx.quadraticCurveTo(p.x-s*.89,p.y-s*.83,p.x-s*.72,p.y-s*.88);ctx.lineTo(p.x-s*.55,p.y-s*1.25);ctx.quadraticCurveTo(p.x,p.y-s*1.38,p.x+s*.55,p.y-s*1.25);ctx.lineTo(p.x+s*.72,p.y-s*.88);ctx.quadraticCurveTo(p.x+s*.9,p.y-s*.83,p.x+s*.93,p.y-s*.62);ctx.lineTo(p.x+s*.87,p.y-s*.1);ctx.closePath();ctx.fillStyle=body;ctx.fill();
    polygon([{x:p.x-s*.51,y:p.y-s*1.17},{x:p.x+s*.51,y:p.y-s*1.17},{x:p.x+s*.64,y:p.y-s*.87},{x:p.x-s*.64,y:p.y-s*.87}],'#07111a');
    ctx.strokeStyle='#d7e5f022';ctx.lineWidth=Math.max(.5,s*.025);ctx.beginPath();ctx.moveTo(p.x-s*.71,p.y-s*.75);ctx.quadraticCurveTo(p.x,p.y-s*.7,p.x+s*.71,p.y-s*.75);ctx.stroke();
    for(const side of [-1,1]) {
      const x=p.x+side*s*.66;
      const glow=ctx.createRadialGradient(x,p.y-s*.45,0,x,p.y-s*.45,s*.6);
      glow.addColorStop(0,'#f0343766');glow.addColorStop(1,'#f0343700');ctx.fillStyle=glow;ctx.fillRect(x-s,p.y-s*1.4,s*2,s*2);
      ctx.fillStyle='#e0443e';ctx.fillRect(x-s*.17,p.y-s*.57,s*.34,s*.095);ctx.fillStyle='#fa8b78';ctx.fillRect(x-s*.16,p.y-s*.56,s*.31,s*.023);
    }
    ctx.fillStyle=rgb(mix([27,35,40],[201,210,206],lit));ctx.fillRect(p.x-s*.20,p.y-s*.40,s*.40,s*.14);
    ctx.strokeStyle='#07121d';ctx.lineWidth=Math.max(.5,s*.035);ctx.beginPath();ctx.moveTo(p.x-s*.75,p.y-s*.21);ctx.lineTo(p.x+s*.75,p.y-s*.21);ctx.stroke();
  }

  function drawOncomingCar(z,kind) {
    const p=project(-1.85,z),s=p.s,lit=lightAt(z,-1.85,kind);
    if(p.x+s*1.3<0||p.x-s*1.3>W)return;
    ctx.fillStyle='#0009';ctx.beginPath();ctx.ellipse(p.x,p.y+s*.02,s*1.08,s*.12,0,0,Math.PI*2);ctx.fill();
    for(const side of [-1,1]) {
      ctx.fillStyle='#030609';ctx.fillRect(p.x+side*s*.82-s*.10,p.y-s*.40,s*.20,s*.43);
    }
    const body=ctx.createLinearGradient(p.x-s,p.y-s*1.3,p.x+s,p.y);
    body.addColorStop(0,rgb(mix([23,32,43],[124,140,158],lit*.75)));
    body.addColorStop(.5,rgb(mix([39,49,61],[174,188,198],lit*.75)));
    body.addColorStop(1,rgb(mix([13,22,32],[77,95,112],lit*.7)));
    polygon([{x:p.x-s*.92,y:p.y-s*.12},{x:p.x-s*.98,y:p.y-s*.65},{x:p.x-s*.73,y:p.y-s*.91},{x:p.x-s*.53,y:p.y-s*1.30},{x:p.x+s*.53,y:p.y-s*1.30},{x:p.x+s*.73,y:p.y-s*.91},{x:p.x+s*.98,y:p.y-s*.65},{x:p.x+s*.92,y:p.y-s*.12}],body);
    polygon([{x:p.x-s*.49,y:p.y-s*1.23},{x:p.x+s*.49,y:p.y-s*1.23},{x:p.x+s*.65,y:p.y-s*.89},{x:p.x-s*.65,y:p.y-s*.89}],'#08121f');
    ctx.strokeStyle='#b6d3e13b';ctx.lineWidth=Math.max(.5,s*.025);
    ctx.beginPath();ctx.moveTo(p.x-s*.68,p.y-s*.81);ctx.quadraticCurveTo(p.x,p.y-s*.70,p.x+s*.68,p.y-s*.81);ctx.stroke();
    ctx.fillStyle='#06101a';ctx.fillRect(p.x-s*.40,p.y-s*.46,s*.80,s*.18);
    ctx.strokeStyle='#8299aa66';ctx.lineWidth=Math.max(.5,s*.02);
    for(let i=0;i<3;i++){const y=p.y-s*(.43-i*.05);ctx.beginPath();ctx.moveTo(p.x-s*.34,y);ctx.lineTo(p.x+s*.34,y);ctx.stroke();}
    // Its own headlights stay identical in both views, including when ours are off.
    for(const side of [-1,1]) {
      const x=p.x+side*s*.69,y=p.y-s*.57;
      const glow=ctx.createRadialGradient(x,y,0,x,y,s*.80);
      glow.addColorStop(0,'#eff6ffb8');glow.addColorStop(.16,'#e1efff54');glow.addColorStop(1,'#dceaff00');
      ctx.fillStyle=glow;ctx.fillRect(x-s,y-s,s*2,s*2);
      ctx.fillStyle='#f5f8ff';ctx.fillRect(x-s*.19,y-s*.055,s*.38,s*.11);
      ctx.fillStyle='#c2dcf4';ctx.fillRect(x-s*.16,y+s*.055,s*.32,s*.025);
    }
    ctx.fillStyle='#c1ccd2';ctx.fillRect(p.x-s*.20,p.y-s*.24,s*.40,s*.11);
  }

  function drawRain(kind) {
    if(state.weather!=='rain')return;
    const lit=state.lights?1:.3;ctx.lineWidth=.8;
    for(let i=0;i<115;i++) {
      const speed=.35+seed(i+80)*.7;
      const y=(seed(i+230)*H+rainTime*speed*340)%(H+50)-25;
      const x=(seed(i+44)*W-rainTime*speed*65+W*100)%W;
      ctx.strokeStyle=`rgba(174,206,238,${(.05+seed(i+140)*.22)*lit})`;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-6*speed,y+21*speed);ctx.stroke();
    }
    const fog=ctx.createLinearGradient(0,horizon-30,0,H);
    fog.addColorStop(0,'#8497ad1c');fog.addColorStop(.5,'#5b7a9712');fog.addColorStop(1,'#273c5200');
    ctx.fillStyle=fog;ctx.fillRect(0,horizon-30,W,H-horizon+30);
  }

  function drawScene(kind) {
    drawSky();drawRoad(kind);
    const items=scenery.map(object=>({object,z:wrap(object.worldZ-travel)}));
    items.push({object:{type:'lead-car'},z:68+Math.sin(travel*.008)*5});
    for(const offset of [135,285])items.push({object:{type:'oncoming-car'},z:wrap(offset-travel*1.85)});
    const visibleItems=items.filter(item=>item.z>1.5&&item.z<210).sort((a,b)=>b.z-a.z);
    for(const {object,z} of visibleItems) {
      if(object.type==='tree')drawTree(object,z,kind);
      else if(object.type==='post')drawPost(object,z,kind);
      else if(object.type==='sign')drawSign(object,z,kind);
      else if(object.type==='rail')drawRail(object,z,kind);
      else if(object.type==='lead-car')drawCar(z,kind);
      else if(object.type==='oncoming-car')drawOncomingCar(z,kind);
      else drawPerson(object,z,kind);
    }
    drawRain(kind);
    const vignette=ctx.createRadialGradient(W*.5,H*.55,100,W*.5,H*.55,W*.65);
    vignette.addColorStop(0,'#00000000');vignette.addColorStop(1,'#00040b99');ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
    // A visible bonnet grounds the camera in the same car on both sides.
    const hood=ctx.createLinearGradient(0,H-55,0,H);hood.addColorStop(0,'#1b2738');hood.addColorStop(.3,'#0c1522');hood.addColorStop(1,'#040911');
    ctx.beginPath();ctx.moveTo(0,H);ctx.lineTo(0,H-17);ctx.bezierCurveTo(W*.2,H-68,W*.8,H-68,W,H-17);ctx.lineTo(W,H);ctx.closePath();ctx.fillStyle=hood;ctx.fill();
    ctx.beginPath();ctx.moveTo(0,H-17);ctx.bezierCurveTo(W*.2,H-68,W*.8,H-68,W,H-17);ctx.strokeStyle='#7d9ab333';ctx.lineWidth=1;ctx.stroke();
  }

  function render() {
    ctx.setTransform(scaleX,0,0,scaleY,offsetX,0);
    const split=-offsetX/scaleX+(canvas.width/scaleX)*state.split/100;
    if(state.split>0){ctx.save();ctx.beginPath();ctx.rect(0,0,split,H);ctx.clip();drawScene('halogen');ctx.restore();}
    if(state.split<100){ctx.save();ctx.beginPath();ctx.rect(split,0,W-split,H);ctx.clip();drawScene('led');ctx.restore();}
    comparison.style.setProperty('--split',`${state.split}%`);
  }

  function resize() {
    const bounds=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,1.75);
    canvas.width=Math.max(1,Math.round(bounds.width*ratio));canvas.height=Math.max(1,Math.round(bounds.height*ratio));
    scaleX=scaleY=Math.max(canvas.width/W,canvas.height/H);
    offsetX=(canvas.width-W*scaleX)/2;
    render();
  }

  function updateControls() {
    motionButton.setAttribute('aria-pressed',String(state.moving));
    document.querySelector('#motion-label').textContent=state.moving?'Pausar trajeto':'Iniciar trajeto';
    document.querySelector('#motion-icon').textContent=state.moving?'Ⅱ':'▷';
    lightsButton.setAttribute('aria-pressed',String(state.lights));
    document.querySelector('#lights-label').textContent=state.lights?'Faróis acesos':'Faróis apagados';
    document.querySelector('#scene-state').textContent=state.lights?`Farol ${state.beam==='low'?'baixo':'alto'} · ${state.weather==='dry'?'Pista seca':'Chuva'}`:'Faróis apagados';
    comparison.setAttribute('data-view',state.view);
    compareRange.disabled=state.view!=='split';
    viewButtons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.view===state.view)));
    document.querySelector('#comparison-hint').textContent=state.view==='split'?'Arraste a divisão para comparar':state.view==='led'?'Vision LED · visão completa':'Farol comum · visão completa';
    comparison.style.setProperty('--split',`${state.split}%`);
    compareRange.setAttribute('aria-valuetext',`${Math.round(targetSplit)}% de iluminação halógena e ${Math.round(100-targetSplit)}% de LED`);
  }

  function schedule() {
    if(!frame&&visible&&!document.hidden&&(state.moving||transitioning))frame=requestAnimationFrame(tick);
  }
  function tick(time) {
    frame=0;
    if(!visible||document.hidden||(!state.moving&&!transitioning)){previousTime=0;return;}
    const elapsed=previousTime?Math.min((time-previousTime)/1000,.05):0;
    previousTime=time;
    if(state.moving){travel+=elapsed*drivingSpeed;rainTime=(rainTime+elapsed)%120;}
    if(transitioning){
      if(transitionStarted===null)transitionStarted=time;
      const progress=clamp((time-transitionStarted)/450);
      state.split=transitionFrom+(targetSplit-transitionFrom)*(1-Math.pow(1-progress,3));
      if(progress===1){state.split=targetSplit;transitioning=false;}
    }
    // Limit rendering to 30 fps; motion is still based on elapsed time.
    if(time-lastDrawTime>=32){render();lastDrawTime=time;}
    schedule();
  }
  function stopFrame() {
    cancelAnimationFrame(frame);frame=0;previousTime=0;
  }
  function changed(){updateControls();render();schedule();}

  compareRange.addEventListener('input',()=>{targetSplit=state.split=clamp(Number(compareRange.value),0,100);state.view='split';transitioning=false;changed();});
  viewButtons.forEach(button=>button.addEventListener('click',()=>{
    state.view=button.dataset.view;
    targetSplit=state.view==='halogen'?100:state.view==='led'?0:50;
    compareRange.value=String(targetSplit);
    if(reducedMotion.matches||!visible){state.split=targetSplit;transitioning=false;}
    else {transitioning=Math.abs(targetSplit-state.split)>.08;transitionFrom=state.split;transitionStarted=null;}
    changed();
  }));
  simulator.querySelectorAll('.segment-control').forEach(group=>{
    group.addEventListener('click',event=>{
      const button=event.target.closest('button');if(!button)return;
      const setting=group.dataset.setting;
      state[setting]=button.dataset.value;
      group.querySelectorAll('button').forEach(option=>option.setAttribute('aria-pressed',String(option===button)));
      changed();
    });
  });
  motionButton.addEventListener('click',()=>{state.moving=!state.moving;stopFrame();changed();});
  lightsButton.addEventListener('click',()=>{state.lights=!state.lights;changed();});
  reducedMotion.addEventListener('change',event=>{if(event.matches){state.moving=false;state.split=targetSplit;transitioning=false;stopFrame();changed();}});
  document.addEventListener('visibilitychange',()=>{stopFrame();schedule();});
  new ResizeObserver(resize).observe(comparison);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)schedule();else stopFrame();},{threshold:.05}).observe(comparison);
  updateControls();resize();
})();
