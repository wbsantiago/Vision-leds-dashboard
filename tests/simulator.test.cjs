const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const source=readFileSync(require('node:path').join(__dirname,'../dist/road-simulator.js'),'utf8');

function setup(reduced=false){
  class Element{
    constructor(){this.listeners={};this.attrs={};this.dataset={};this.style={setProperty:(k,v)=>{this.style[k]=v;}};this.value='';}
    addEventListener(type,callback){this.listeners[type]=callback;}
    setAttribute(k,v){this.attrs[k]=v;}
    emit(type,event={}){this.listeners[type]?.(event);}
    closest(){return this;}
    getBoundingClientRect(){return {width:1100,height:600};}
  }
  let drawCalls=0;
  const context=new Proxy({}, {get(target,key){if(key==='createLinearGradient'||key==='createRadialGradient')return ()=>({addColorStop(){}});if(key==='createPattern')return ()=>({});if(key==='measureText')return text=>({width:text.length*7});return target[key]??(()=>{drawCalls++;});}});
  const elements=new Map();
  function el(selector){if(!elements.has(selector))elements.set(selector,new Element());return elements.get(selector);}
  const groups=['temperature','beam','weather'].map((setting,i)=>{
    const group=new Element();group.dataset.setting=setting;
    group.buttons=[['4300','6000','6500'],['low','high'],['dry','rain']][i].map(value=>{const button=new Element();button.dataset.value=value;return button;});
    group.querySelectorAll=()=>group.buttons;return group;
  });
  const views=['split','halogen','led'].map(view=>{const button=new Element();button.dataset.view=view;return button;});
  el('#road-canvas').getContext=()=>context;
  el('#road-simulator').querySelectorAll=selector=>selector==='.view-controls button'?views:groups;
  const document={hidden:false,listeners:{},querySelector:el,createElement:()=>({getContext:()=>context}),addEventListener(type,callback){this.listeners[type]=callback;}};
  const media={matches:reduced,addEventListener(type,callback){this.callback=callback;}};
  let visibleCallback;
  const frames=new Map();let nextFrame=0;
  runInNewContext(source,{document,matchMedia:()=>media,devicePixelRatio:1,requestAnimationFrame(callback){frames.set(++nextFrame,callback);return nextFrame;},cancelAnimationFrame(id){frames.delete(id);},ResizeObserver:class{observe(){}},IntersectionObserver:class{constructor(callback){visibleCallback=callback;}observe(){}}});
  return {el,groups,views,media,document,frames,get drawCalls(){return drawCalls;},visible(value){visibleCallback([{isIntersecting:value}]);},step(time){const scheduled=[...frames.values()];frames.clear();scheduled.forEach(callback=>callback(time));}};
}

test('movement pauses, resumes, and stops offscreen or in a hidden tab',()=>{
  const s=setup();assert.equal(s.frames.size,0);s.visible(true);assert.equal(s.frames.size,1);
  s.step(1000);s.step(1040);assert.equal(s.frames.size,1);
  s.el('#motion-toggle').emit('click');assert.equal(s.frames.size,0);assert.equal(s.el('#motion-toggle').attrs['aria-pressed'],'false');
  const draws=s.drawCalls;s.step(1100);assert.equal(s.drawCalls,draws);
  s.el('#motion-toggle').emit('click');assert.equal(s.frames.size,1);
  s.document.hidden=true;s.document.listeners.visibilitychange();assert.equal(s.frames.size,0);
  s.document.hidden=false;s.document.listeners.visibilitychange();assert.equal(s.frames.size,1);
  s.visible(false);assert.equal(s.frames.size,0);
});

test('reduced motion starts paused and still permits manual playback',()=>{
  const s=setup(true);s.visible(true);assert.equal(s.frames.size,0);assert.equal(s.el('#motion-label').textContent,'Iniciar trajeto');
  s.el('#motion-toggle').emit('click');assert.equal(s.frames.size,1);
  s.media.callback({matches:true});assert.equal(s.frames.size,0);
});

test('weather, beam and light controls remain available without a distance setting',()=>{
  const s=setup();
  s.groups[1].emit('click',{target:s.groups[1].buttons[1]});
  s.groups[2].emit('click',{target:s.groups[2].buttons[1]});s.groups[0].emit('click',{target:s.groups[0].buttons[0]});
  assert.equal(s.el('#scene-state').textContent,'Farol alto · Chuva');
  assert.equal(s.groups[0].buttons[0].attrs['aria-pressed'],'true');
  s.el('#lights-toggle').emit('click');assert.equal(s.el('#scene-state').textContent,'Faróis apagados');
  s.el('#lights-toggle').emit('click');assert.equal(s.el('#lights-toggle').attrs['aria-pressed'],'true');
});

test('full-scene buttons select the right light and restore the interactive divider',()=>{
  const s=setup(true);
  for(const [button,value] of [[s.views[1],100],[s.views[2],0],[s.views[0],50]]){
    button.emit('click');assert.equal(s.el('#comparison').style['--split'],`${value}%`);
    assert.equal(button.attrs['aria-pressed'],'true');
    assert.equal(s.el('#compare-range').disabled,button.dataset.view!=='split');
    assert.equal(s.el('#comparison').attrs['data-view'],button.dataset.view);
  }
});

test('changing the light while paused animates the divider and then stops rendering',()=>{
  const s=setup();s.visible(true);s.el('#motion-toggle').emit('click');s.views[2].emit('click');
  assert.equal(s.frames.size,1);assert.equal(s.el('#comparison').style['--split'],'50%');
  for(let t=1000;t<=2000;t+=40)s.step(t);
  assert.equal(s.el('#comparison').style['--split'],'0%');assert.equal(s.frames.size,0);
  assert.equal(s.el('#motion-toggle').attrs['aria-pressed'],'false');
});

test('the customer sees no adjustable or unsupported numeric reach claim',()=>{
  const html=readFileSync(require('node:path').join(__dirname,'../dist/index.html'),'utf8');
  const section=html.split('id="diferenca"')[1].split('id="kits"')[0];
  assert.doesNotMatch(section,/led-reach|reach-output|halogen-distance|led-distance|\b(?:35|95|160)\s*(?:m|metros)\b/);
  assert.equal((section.match(/type="range"/g)||[]).length,1,'only the before/after divider remains');
  assert.match(section,/Representação ilustrativa/);
});

test('comparison supports either full scene and exposes the split to assistive technology',()=>{
  const s=setup();for(const value of ['0','100']){s.el('#compare-range').value=value;s.el('#compare-range').emit('input');assert.equal(s.el('#comparison').style['--split'],`${value}%`);assert.match(s.el('#compare-range').attrs['aria-valuetext'],new RegExp(`^${value}% de iluminação halógena`));}
});
