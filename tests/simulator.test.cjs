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
    getBoundingClientRect(){return {width:1100,height:570};}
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
  el('#road-canvas').getContext=()=>context;
  el('#road-simulator').querySelectorAll=()=>groups;
  const document={hidden:false,listeners:{},querySelector:el,createElement:()=>({getContext:()=>context}),addEventListener(type,callback){this.listeners[type]=callback;}};
  const media={matches:reduced,addEventListener(type,callback){this.callback=callback;}};
  let visibleCallback;
  const frames=new Map();let nextFrame=0;
  runInNewContext(source,{document,matchMedia:()=>media,devicePixelRatio:1,requestAnimationFrame(callback){frames.set(++nextFrame,callback);return nextFrame;},cancelAnimationFrame(id){frames.delete(id);},ResizeObserver:class{observe(){}},IntersectionObserver:class{constructor(callback){visibleCallback=callback;}observe(){}}});
  return {el,groups,media,document,frames,get drawCalls(){return drawCalls;},visible(value){visibleCallback([{isIntersecting:value}]);},step(time){const scheduled=[...frames.values()];frames.clear();scheduled.forEach(callback=>callback(time));}};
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

test('reach, high beam, weather, temperature and lights update the same scene',()=>{
  const s=setup();s.el('#led-reach').value='160';s.el('#led-reach').emit('input');
  assert.equal(s.el('#led-distance').textContent,'160');
  s.groups[1].emit('click',{target:s.groups[1].buttons[1]});assert.equal(s.el('#led-distance').textContent,'216');assert.equal(s.el('#halogen-distance').textContent,'47');
  s.groups[2].emit('click',{target:s.groups[2].buttons[1]});s.groups[0].emit('click',{target:s.groups[0].buttons[0]});
  assert.equal(s.el('#scene-state').textContent,'Farol alto · 4300K · Chuva');
  s.el('#lights-toggle').emit('click');assert.equal(s.el('#led-distance').textContent,'0');assert.equal(s.el('#halogen-distance').textContent,'0');
  s.el('#lights-toggle').emit('click');assert.equal(s.el('#led-distance').textContent,'216');
});

test('comparison supports either full scene and exposes the split to assistive technology',()=>{
  const s=setup();for(const value of ['0','100']){s.el('#compare-range').value=value;s.el('#compare-range').emit('input');assert.equal(s.el('#comparison').style['--split'],`${value}%`);assert.match(s.el('#compare-range').attrs['aria-valuetext'],new RegExp(`^${value}% de iluminação halógena`));}
});
