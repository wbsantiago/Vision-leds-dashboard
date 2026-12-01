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

  const W = 1100, H = 570, horizon = 184, loopLength = 260;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const state = {split:50, reach:95, temperature:6000, beam:'low', weather:'dry', moving:!reducedMotion.matches, lights:true};
  const comparison = document.querySelector('#comparison');
  const compareRange = document.querySelector('#compare-range');
  const reachRange = document.querySelector('#led-reach');
  const motionButton = document.querySelector('#motion-toggle');
  const lightsButton = document.querySelector('#lights-toggle');
  let travel = 0, rainTime = 0, previousTime = 0, frame = 0, visible = false;
  let scaleX = 1, scaleY = 1, offsetX = 0, lastDrawTime = 0;

  const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
  const mix = (a, b, t) => a.map((n, i) => Math.round(n + (b[i] - n) * clamp(t)));
  const rgb = color => `rgb(${color.join(',')})`;
  const seed = n => {const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x);};
  const wrap = n => ((n % loopLength) + loopLength) % loopLength;
  const stars = Array.from({length:85}, (_,i) => ({x:seed(i + 1) * W,y:seed(i + 101) * 150,r:.35 + seed(i + 202) * .8}));
  const textureCanvas=document.createElement('canvas');textureCanvas.width=128;textureCanvas.height=128;
  const textureContext=textureCanvas.getContext('2d');
  for(let i=0;i<1500;i++) {
    const shade=Math.round(80+seed(i+14)*145);
    textureContext.fillStyle=`rgba(${shade},${shade},${shade},${.08+seed(i+4)*.2})`;
    textureContext.fillRect(seed(i+1)*128,seed(i+2)*128,seed(i+3)*1.8+.3,seed(i+7)*.7+.3);
  }
  const asphaltTexture=ctx.createPattern(textureCanvas,'repeat');
  const scenery = [];
  for (let i = 0; i < 44; i++) scenery.push({type:'tree',worldZ:i * 6 + 3,x:(i % 2 ? 1 : -1) * (6.3 + seed(i + 20) * 13),size:4 + seed(i + 90) * 5.5,id:i});
  for (let i = 0; i < 22; i++) {
    scenery.push({type:'post',worldZ:i * 12,x:-4.45});
    scenery.push({type:'post',worldZ:i * 12,x:4.45});
  }
  scenery.push({type:'sign',worldZ:96,x:-5.3});
  scenery.push({type:'person',worldZ:67,x:4.8});
  scenery.push({type:'sign',worldZ:210,x:5.5});
  scenery.push({type:'person',worldZ:184,x:-4.9});

  function project(x, z, height = 0) {
    const perspective = 850 / (z + 12);
    const curve = Math.sin((z + travel) * .012) * .62 - Math.sin(travel * .012) * .62;
    return {x:W * .5 + (x + curve) * perspective,y:horizon + (4.7 - height) * perspective,s:perspective};
  }

  function beamReach(kind) {
    if (!state.lights) return 0;
    const range = kind === 'halogen' ? 35 : state.reach;
    return range * (state.beam === 'high' ? 1.35 : 1);
  }

  function lightAt(z, x, kind) {
    const reach = beamReach(kind);
    if (!reach) return 0;
    const falloff = 1 - clamp((z - reach * .5) / (reach * .62));
    const spread = 5 + z * (state.beam === 'high' ? .075 : .10);
    const lateral = 1 - clamp((Math.abs(x) - spread * .6) / (spread * .7));
    return Math.pow(falloff, .7) * lateral * (state.weather === 'rain' ? .76 : 1);
  }

  function lightColor(kind) {
    if (kind === 'halogen') return [228,181,103];
    if (state.temperature === 4300) return [244,225,184];
    if (state.temperature === 6500) return [182,216,255];
    return [215,233,250];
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
    sky.addColorStop(0,'#030812'); sky.addColorStop(.75,'#0c182b'); sky.addColorStop(1,'#24384c');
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
    for(let layer=0;layer<3;layer++) {
      ctx.beginPath();ctx.moveTo(0,H);
      for(let x=0;x<=W+20;x+=20) {
        const y=horizon-30+layer*17+Math.sin(x*.009+layer*2)*15+Math.sin(x*.023+layer)*7;
        ctx.lineTo(x,y);
      }
      ctx.lineTo(W,H);ctx.closePath();ctx.fillStyle=['#122237','#0d1b29','#08131d'][layer];ctx.fill();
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
    for(let z=210;z>=0;z-=2) {
      const far=z+2, illumination=lightAt(z,0,kind);
      const ground=surfaceGradient(z,-28,28,[7,13,15],mix([39,45,36],light,.08),kind,.85);
      roadQuad(-80,80,z,far,ground);
      const grain=(Math.floor((z+travel)/2)%2)*2;
      const asphalt=surfaceGradient(z,-3.9,3.9,[13+grain,18+grain,23+grain],mix([65,75,82],light,.17),kind);
      roadQuad(-3.9,3.9,z,far,asphalt);
      const shoulder=rgb(mix([20,25,28],mix([98,100,93],light,.23),illumination*.7));
      roadQuad(-4.13,-3.9,z,far,shoulder);roadQuad(3.9,4.13,z,far,shoulder);
      const edge=rgb(mix([26,32,37],light,illumination*.85));
      roadQuad(-3.75,-3.68,z,far,edge);roadQuad(3.68,3.75,z,far,edge);
      if(wrap(z+travel)%11<5.4) {
        const center=rgb(mix([29,31,32],kind==='halogen'?[225,197,128]:[225,225,194],illumination));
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
    const roadPoints=[project(-3.9,0),project(3.9,0),project(3.9,212),project(-3.9,212)];
    roadPoints.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.clip();
    ctx.globalAlpha=state.lights ? .23 : .04;ctx.globalCompositeOperation='soft-light';
    ctx.translate(0,(travel*13)%128);ctx.fillStyle=asphaltTexture;ctx.fillRect(0,-128,W,H+128);ctx.restore();
    if(state.lights) {
      // Soft paired pools of light connect the beam to the front of the vehicle.
      ctx.save();ctx.globalCompositeOperation='screen';
      const tint=lightColor(kind);
      for(const x of [W*.33,W*.67]) {
        const glow=ctx.createRadialGradient(x,H*.92,0,x,H*.92,260);
        glow.addColorStop(0,`rgba(${tint.join(',')},.12)`);glow.addColorStop(1,`rgba(${tint.join(',')},0)`);
        ctx.fillStyle=glow;ctx.fillRect(0,horizon,W,H-horizon);
      }
      ctx.restore();
    }
    // Distance marks are fixed to the viewer, useful while tuning the illustrative reach.
    for(const z of [20,40,80]) {
      const p=project(4.28,z);const lit=lightAt(z,4.28,kind);
      ctx.strokeStyle=`rgba(178,205,229,${.09+lit*.3})`;ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+12,p.y);ctx.stroke();
      ctx.fillStyle=`rgba(192,214,237,${.14+lit*.65})`;ctx.font='11px Arial';ctx.textAlign='left';
      ctx.fillText(`${z} m`,p.x+16,p.y+4);
    }
  }

  function drawTree(object,z,kind) {
    const p=project(object.x,z),height=object.size*p.s;
    if(p.x<-200||p.x>W+200)return;
    const lit=lightAt(z,object.x,kind);
    ctx.fillStyle=rgb(mix([6,12,16],[53,57,40],lit*.65));
    ctx.fillRect(p.x-p.s*.12,p.y-height*.65,p.s*.24,height*.65);
    const color=rgb(mix([5,15,19],mix([41,58,42],lightColor(kind),.08),lit*.8));
    for(let i=0;i<3;i++) {
      const top=p.y-height+i*height*.20,base=top+height*.57,half=height*(.24+i*.025);
      polygon([{x:p.x,y:top},{x:p.x-half,y:base},{x:p.x+half,y:base}],color);
    }
  }

  function drawPost(object,z,kind) {
    const p=project(object.x,z),lit=lightAt(z,object.x,kind);
    ctx.fillStyle=rgb(mix([17,25,31],lightColor(kind),lit*.65));
    ctx.fillRect(p.x-p.s*.045,p.y-p.s*.75,p.s*.09,p.s*.75);
    ctx.fillStyle=rgb(mix([46,41,31],[255,214,142],lit));
    ctx.fillRect(p.x-p.s*.055,p.y-p.s*.69,p.s*.11,p.s*.16);
  }

  function label(text,p,lit,align='left') {
    if(lit<.18||p.y>H-80||p.y<210||zTooSmall(p.s))return;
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
    label(`Placa · ${Math.round(z)} m`,{x:p.x+s*1.25,y:signY+s*.6,s},lit,object.x<0?'right':'left');
  }

  function drawPerson(object,z,kind) {
    const p=project(object.x,z),s=p.s,lit=lightAt(z,object.x,kind);
    ctx.strokeStyle=rgb(mix([7,14,21],[168,188,207],lit));ctx.lineWidth=Math.max(1,s*.12);ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(p.x,p.y-s*1.25);ctx.lineTo(p.x,p.y-s*.65);ctx.moveTo(p.x,p.y-s*.66);ctx.lineTo(p.x-s*.19,p.y);ctx.moveTo(p.x,p.y-s*.66);ctx.lineTo(p.x+s*.19,p.y);ctx.moveTo(p.x-s*.28,p.y-s*.81);ctx.lineTo(p.x,p.y-s*1.15);ctx.lineTo(p.x+s*.28,p.y-s*.81);ctx.stroke();
    ctx.fillStyle=rgb(mix([9,17,24],[199,181,164],lit));ctx.beginPath();ctx.arc(p.x,p.y-s*1.52,s*.17,0,Math.PI*2);ctx.fill();
    ctx.lineCap='butt';
    label(`Pedestre · ${Math.round(z)} m`,{x:p.x+(object.x<0?-s*.5:s*.5),y:p.y-s*1.65,s},lit,object.x<0?'right':'left');
  }

  function drawCar(kind) {
    const z=56+Math.sin(travel*.008)*8,p=project(-1.8,z),s=p.s,lit=lightAt(z,-1.8,kind);
    polygon([{x:p.x-s*.9,y:p.y},{x:p.x-s*.86,y:p.y-s*.7},{x:p.x-s*.55,y:p.y-s*1.3},{x:p.x+s*.55,y:p.y-s*1.3},{x:p.x+s*.86,y:p.y-s*.7},{x:p.x+s*.9,y:p.y}],rgb(mix([7,13,20],[96,115,135],lit*.7)));
    ctx.fillStyle='#0a1420';ctx.fillRect(p.x-s*.55,p.y-s*1.16,s*1.1,s*.45);
    for(const side of [-1,1]) {
      const x=p.x+side*s*.66;
      const glow=ctx.createRadialGradient(x,p.y-s*.45,0,x,p.y-s*.45,s*.6);
      glow.addColorStop(0,'#f0343766');glow.addColorStop(1,'#f0343700');ctx.fillStyle=glow;ctx.fillRect(x-s,p.y-s*1.4,s*2,s*2);
      ctx.fillStyle='#fb5853';ctx.fillRect(x-s*.14,p.y-s*.52,s*.28,s*.12);
    }
    ctx.fillStyle=rgb(mix([27,35,40],[201,210,206],lit));ctx.fillRect(p.x-s*.21,p.y-s*.26,s*.42,s*.12);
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
    const items=scenery.map(object=>({object,z:wrap(object.worldZ-travel)})).filter(item=>item.z>2&&item.z<210).sort((a,b)=>b.z-a.z);
    let carDrawn=false;
    for(const {object,z} of items) {
      if(!carDrawn&&z<56){drawCar(kind);carDrawn=true;}
      if(object.type==='tree')drawTree(object,z,kind);
      else if(object.type==='post')drawPost(object,z,kind);
      else if(object.type==='sign')drawSign(object,z,kind);
      else drawPerson(object,z,kind);
    }
    if(!carDrawn)drawCar(kind);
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
    ctx.save();ctx.beginPath();ctx.rect(0,0,split,H);ctx.clip();drawScene('halogen');ctx.restore();
    ctx.save();ctx.beginPath();ctx.rect(split,0,W-split,H);ctx.clip();drawScene('led');ctx.restore();
  }

  function resize() {
    const bounds=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,1.75);
    canvas.width=Math.max(1,Math.round(bounds.width*ratio));canvas.height=Math.max(1,Math.round(bounds.height*ratio));
    scaleX=scaleY=Math.max(canvas.width/W,canvas.height/H);
    offsetX=(canvas.width-W*scaleX)/2;
    render();
  }

  function updateControls() {
    document.querySelector('#halogen-distance').textContent=String(Math.round(beamReach('halogen')));
    document.querySelector('#led-distance').textContent=String(Math.round(beamReach('led')));
    document.querySelector('#reach-output').textContent=`${state.reach} m`;
    reachRange.setAttribute('aria-valuetext',`${state.reach} metros de alcance ilustrativo no farol baixo`);
    motionButton.setAttribute('aria-pressed',String(state.moving));
    document.querySelector('#motion-label').textContent=state.moving?'Pausar trajeto':'Iniciar trajeto';
    document.querySelector('#motion-icon').textContent=state.moving?'Ⅱ':'▷';
    lightsButton.setAttribute('aria-pressed',String(state.lights));
    document.querySelector('#lights-label').textContent=state.lights?'Faróis acesos':'Faróis apagados';
    document.querySelector('#scene-state').textContent=state.lights?`Farol ${state.beam==='low'?'baixo':'alto'} · ${state.temperature}K · ${state.weather==='dry'?'Pista seca':'Chuva'}`:'Faróis apagados';
    comparison.style.setProperty('--split',`${state.split}%`);
    compareRange.setAttribute('aria-valuetext',`${state.split}% de iluminação halógena e ${100-state.split}% de LED`);
  }

  function schedule() {
    if(!frame&&visible&&!document.hidden&&state.moving)frame=requestAnimationFrame(tick);
  }
  function tick(time) {
    frame=0;
    if(!visible||document.hidden||!state.moving){previousTime=0;return;}
    const elapsed=previousTime?Math.min((time-previousTime)/1000,.05):0;
    previousTime=time;travel=wrap(travel+elapsed*7);rainTime=(rainTime+elapsed)%120;
    // Limit rendering to 30 fps; motion is still based on elapsed time.
    if(time-lastDrawTime>=32){render();lastDrawTime=time;}
    schedule();
  }
  function stopFrame() {
    cancelAnimationFrame(frame);frame=0;previousTime=0;
  }
  function changed(){updateControls();render();schedule();}

  compareRange.addEventListener('input',()=>{state.split=Number(compareRange.value);changed();});
  reachRange.addEventListener('input',()=>{state.reach=Number(reachRange.value);changed();});
  simulator.querySelectorAll('.segment-control').forEach(group=>{
    group.addEventListener('click',event=>{
      const button=event.target.closest('button');if(!button)return;
      const setting=group.dataset.setting;
      state[setting]=setting==='temperature'?Number(button.dataset.value):button.dataset.value;
      group.querySelectorAll('button').forEach(option=>option.setAttribute('aria-pressed',String(option===button)));
      changed();
    });
  });
  motionButton.addEventListener('click',()=>{state.moving=!state.moving;stopFrame();changed();});
  lightsButton.addEventListener('click',()=>{state.lights=!state.lights;changed();});
  reducedMotion.addEventListener('change',event=>{if(event.matches){state.moving=false;stopFrame();changed();}});
  document.addEventListener('visibilitychange',()=>{stopFrame();schedule();});
  new ResizeObserver(resize).observe(comparison);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)schedule();else stopFrame();},{threshold:.05}).observe(comparison);
  updateControls();resize();
})();
