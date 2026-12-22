import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

for (const path of ['', 'review/', ...['amplaza','reallive','whatever','sixhour'].map(p=>'review/'+p+'/')]) {
  const html=readFileSync(path+'index.html','utf8');
  assert.equal(html.match(/<script [^>]*adsbygoogle\.js[^>]*data-overlays="collapsed-bottom"/g)?.length,1,path);
  assert.equal(html.match(/data-ad-slot=/g)?.length,3);
  assert.match(html, /<body class="google-anno-skip">/);
  assert.equal(html.match(/data-full-width-responsive="false"/g)?.length,3);
  assert.equal(html.match(/data-ad-format="horizontal"/g)?.length,2);
  assert.match(html,/reading-space\.css\?v=6/);
  assert.match(html,/reading-space\.js\?v=6/);
  assert.match(html, /<div id="tvut-reader"[^>]*>[\s\S]*<main[\s\S]*<\/footer><\/div>/);
  assert.match(html,/reading-space\.js/);
}

assert.match(readFileSync('assets/reading-space.css','utf8'), /max-block-size: var\(--reader-height\)/);
assert.match(readFileSync('assets/reading-space.css','utf8'), /:has\(> ins\.adsbygoogle\[data-ad-status="unfilled"\]\)\s*\{\s*display: none;/);
const cards = [...readFileSync('index.html','utf8').matchAll(/<nav class="broadcast-card"[^>]*>([\s\S]*?)<\/nav>/g)];
assert.equal(cards.length,4);
for (const [,card] of cards) {
  const summary = card.match(/<a class="broadcast-summary" [^>]*data-today-link[^>]*>([\s\S]*?)<\/a>/)[1];
  assert.match(summary, /<h3 [^>]+>.+<\/h3>[\s\S]*data-program-today=/);
  assert.equal(card.match(/<a /g).length,3);
  assert.doesNotMatch(card,/adsbygoogle/);
}
const script=readFileSync('assets/reading-space.js','utf8');
let tick, resize, change, limit;
const anchor={nodeType:1,isConnected:true,matches:()=>true,
  getBoundingClientRect:()=>({width:320,height:90,top:710,bottom:800,right:320,left:0})};
const pane={scrollTop:0,offsetTop:0,style:{
  setProperty:(_,s)=>{ limit=s; },removeProperty:()=>{limit=null;}
},classList:{add(){},remove(){}},setAttribute(){},removeAttribute(){}};
const vars=new Map();
const mobile={matches:false,addEventListener(){}};
const document={
  elementsFromPoint:()=>[],getElementById:()=>pane,documentElement:{clientHeight:800,style:{
    setProperty:(k,v)=>vars.set(k,v),removeProperty:k=>vars.delete(k)
  }},addEventListener(){},
  body:{nodeType:1,matches:()=>false,querySelectorAll:()=>[anchor]}
};
const window={scrollY:480,scrollTo(_,y){this.scrollY=y;},addEventListener(){},ResizeObserver:true,matchMedia:()=>mobile};
let position='static';
runInNewContext(script,{document,window,innerWidth:320,
  getComputedStyle:item=>({position:item===anchor||item.parentElement?position:(item.querySelector?"static":"fixed"),paddingBottom:"115px"}),
  requestAnimationFrame:fn=>{tick=fn;return 1;},
  ResizeObserver:class {constructor(fn){resize=fn} observe(){} unobserve(){}},
  MutationObserver:class {constructor(fn){change=fn} observe(){}}
});
tick();
assert.equal(limit,undefined);
position='fixed';
change([]);tick();
assert.equal(limit,'682px');
pane.querySelector=selector=>selector==='.article-ad'?{}:null;
change([]);tick();
assert.equal(limit,null);
assert.equal(vars.get('--tvut-bottom-clearance'),'118px');
delete pane.querySelector;
const extraAd={offsetHeight:280,querySelector:()=>true};
document.body.children=[pane,extraAd];
change([]);tick();
assert.equal(limit,null);
extraAd.offsetHeight=0;
change([]);tick();
assert.equal(limit,'682px');
mobile.matches=true;
resize();tick();
assert.equal(limit,null);
assert.equal(window.scrollY,480);
assert.equal(vars.get('--tvut-bottom-clearance'),'118px');
assert.equal(vars.get('--tvut-existing-inset'),'115px');
window.scrollY=760;
position='static';
change([]);tick();
assert.equal(window.scrollY,760);
assert.equal(vars.size,0);
mobile.matches=false;
position='fixed';
window.scrollY=480;
resize();tick();
assert.equal(pane.scrollTop,480);
pane.scrollTop=925;
anchor.getBoundingClientRect=()=>({width:320,height:60,top:740,bottom:800,right:320,left:0});
resize();tick();
assert.equal(limit,'712px');
assert.equal(pane.scrollTop,925);
anchor.isConnected=false;
change([]);tick();
assert.equal(limit,null);
assert.equal(window.scrollY,925);
const nested={parentElement:{}, getBoundingClientRect:()=>({width:320,height:90,top:710,bottom:800,left:0,right:320})};
position='relative';
document.elementsFromPoint=()=>[nested];
change([]);tick();
assert.equal(limit,'682px');
console.log('하단 앵커 표시, 높이 변경, 사라짐과 읽기 위치 복원 검사 통과');
