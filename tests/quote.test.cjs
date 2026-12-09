const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const {join}=require('node:path');

function setup(){
  const elements=new Map(),opened=[],observers=[];
  class Element{
    constructor(){this.listeners={};this.attrs={};this.dataset={};this.hidden=true;this.value='';this.classList={remove(){},toggle(){}};}
    addEventListener(name,handler){this.listeners[name]=handler;}
    emit(name,event={preventDefault(){}}){this.listeners[name]?.(event);}
    setAttribute(name,value){this.attrs[name]=value;}
    getAttribute(name){return this.attrs[name];}
    removeAttribute(name){delete this.attrs[name];}
    querySelectorAll(){return [];}
    focus(){this.focused=true;}
    scrollIntoView(){this.scrolled=true;}
  }
  const el=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
  const kit=new Element();kit.dataset.kit='Super LED Farol';
  const data={veiculo:'',interesse:'Preciso de orientação'};
  runInNewContext(readFileSync(join(__dirname,'../dist/app.js'),'utf8'),{
    document:{querySelector:el,querySelectorAll:s=>s==='.kit-select'?[kit]:[],addEventListener(){}},
    FormData:class{get(key){return data[key]??null;}},
    window:{open(...args){opened.push(args);return null;}},
    matchMedia:()=>({matches:true}),
    IntersectionObserver:class{constructor(callback){this.callback=callback;observers.push(this);}observe(){}},
  });
  return {el,kit,data,opened,observers};
}

test('empty or whitespace vehicle shows inline error and focuses the field without opening WhatsApp',()=>{
  const s=setup();s.data.veiculo='   ';s.el('#quote-form').emit('submit');
  assert.equal(s.opened.length,0);assert.equal(s.el('#veiculo-error').hidden,false);
  assert.equal(s.el('#veiculo').attrs['aria-invalid'],'true');assert.equal(s.el('#veiculo').focused,true);
  s.el('#quote-form').emit('input');assert.equal(s.el('#veiculo-error').hidden,true);
  assert.equal(s.el('#veiculo').attrs['aria-invalid'],undefined);
});

test('one vehicle field opens the correct WhatsApp draft and supplies a popup fallback',()=>{
  const s=setup();s.data.veiculo='  Citroën C3 2020 & família  ';s.el('#quote-form').emit('submit');
  assert.equal(s.opened.length,1);
  const url=new URL(s.opened[0][0]),message=url.searchParams.get('text');
  assert.equal(url.origin,'https://wa.me');assert.equal(url.pathname,'/5543994364617');
  assert.match(message,/Meu carro: Citroën C3 2020 & família\./);
  assert.match(message,/\n\nMeu carro:/);assert.match(message,/Quero orientação sobre instalação ou envio/);
  assert.doesNotMatch(message,/null|undefined/);
  assert.equal(s.opened[0][2],'noopener,noreferrer');
  assert.equal(s.el('#quote-whatsapp').href,url.href);assert.equal(s.el('#quote-result').hidden,false);
  s.el('#quote-form').emit('change');assert.equal(s.el('#quote-result').hidden,true);
});

test('kit selection opens optional details and preserves selection in the WhatsApp message',()=>{
  const s=setup();s.kit.emit('click');assert.equal(s.el('#interesse').value,'Super LED Farol');
  assert.equal(s.el('.quote-options').open,true);assert.equal(s.el('#veiculo').focused,true);
  s.data.veiculo='Gol';s.data.interesse=s.el('#interesse').value;s.data.atendimento='Envio para minha cidade';
  s.el('#quote-form').emit('submit');const message=new URL(s.opened[0][0]).searchParams.get('text');
  assert.match(message,/Super LED Farol/);assert.match(message,/Envio para minha cidade/);
});

test('fixed contact shortcut hides while either form or simulator is visible',()=>{
  const s=setup(),observer=s.observers[0],form=s.el('#quote-form'),scene=s.el('#road-simulator');
  observer.callback([{target:form,isIntersecting:true}]);assert.equal(s.el('.floating-whatsapp').hidden,true);
  observer.callback([{target:scene,isIntersecting:true},{target:form,isIntersecting:false}]);
  assert.equal(s.el('.floating-whatsapp').hidden,true);
  observer.callback([{target:scene,isIntersecting:false}]);assert.equal(s.el('.floating-whatsapp').hidden,false);
});
