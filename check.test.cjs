'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const scripts = [...html.matchAll(/<script id="(logic|ui)">([\s\S]*?)<\/script>/g)];
function app(){
  const els = {};
  function build(tag){
    return {tag,children:[],value:'',textContent:'',hidden:false,
      append(...children){this.children.push(...children)},
      replaceChildren(...children){this.children=children},
      addEventListener(name,handler){this['on'+name]=handler},
      click(){this.clicked=true;return this.onclick?.()},
      select(){this.selected=true},
      focus(){this.focused=true}};
  }
  for(const m of html.matchAll(/<([a-z0-9]+)\s[^>]*?\bid="([^"]+)"([^>]*)>/gi)){
    const element=els[m[2]]=build(m[1]);
    element.hidden=/\bhidden\b/.test(m[3]);
  }
  els.prompt.value=html.match(/<textarea id="prompt"[^>]*>([^<]+)<\/textarea>/)[1];
  const ctx=vm.createContext({document:{createElement:build,getElementById:id=>els[id]},navigator:{}});
  for(const m of scripts) vm.runInContext(m[2],ctx);
  const analyze=items=>JSON.parse(JSON.stringify(ctx.analyze(JSON.stringify(items))));
  return {ctx,els,analyze};
}
test('standalone HTML uses no fetch, remote dependencies, persistence or HTML injection sinks',()=>{
  assert.equal(scripts.length,2);
  assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(html,/<(?:iframe|form|link|img)\b|<script[^>]*src=|innerHTML|insertAdjacentHTML|localStorage|indexedDB|XMLHttpRequest|fetch\s*\(|WebSocket|eval\s*\(/i);
  assert.match(html,/https:\/\/prolevelmax\.com\/data\/reddit\/subreddit-feed/);
});
test('numeric zero is strict and an object and array give equal results',()=>{
  const {analyze}=app();
  const rows=[0,3,'0',undefined,null,-1,false,0.2,{},[],Number.MAX_SAFE_INTEGER+1].map((commentCount,i)=>({id:'p'+i,commentCount}));
  const data=analyze(rows);
  assert.deepEqual(data,analyze({items:rows}));
  assert.deepEqual(data.groups.map(g=>g.length),[1,1,9]);
});
test('merges by post ID or HTTPS thread URL and resolves conflicts conservatively',()=>{
  const {analyze}=app();
  const a=[{id:'t3_ABC',commentCount:0},{url:'https://www.reddit.com/r/n8n/comments/abc/post/?utm=test',commentCount:3},{id:'abc',commentCount:1},{id:'def',commentCount:0},{id:'def'}];
  for(const rows of [a,[...a].reverse()]){
    const x=analyze(rows);
    assert.equal(x.duplicates,3);
    assert.deepEqual(x.groups.map(g=>g.length),[0,1,1]);
    assert.equal(x.groups[1][0].href,'https://www.reddit.com/comments/abc/');
    assert.equal(x.groups[1][0].max,3);
  }
});
test('untrusted and mismatched URLs never become links',()=>{
  const {analyze}=app();
  const bad=['javascript:alert(1)','data:text/html,x','//reddit.com/comments/xyz','https://reddit.com.evil.com/comments/xyz','https://reddit.com@evil.net/comments/xyz','https://evil.com/comments/xyz','https://reddit.com/comments/%00','https://reddit.com/comments/wrong/','https://www.reddit.com\\@attacker.invalid/comments/xyz'];
  for(const url of bad) assert.equal(analyze([{url,id:'xyz',commentCount:0}]).groups[0][0].href,'');
  assert.equal(analyze([{url:'https://old.reddit.com/r/n8n/comments/x2y/foo/#fn',commentCount:0}]).groups[0][0].href,'https://www.reddit.com/comments/x2y/');
});
test('HTML and control characters in titles cannot add interactive markup',()=>{
  const {els}=app();
  const title='<img src=x onerror=alert(1)>';
  els.source.value=JSON.stringify([{title,commentCount:0,url:'https://www.reddit.com/comments/abc/'}]);
  els.check.click();
  const anchor=els.groups.children[0].children[1].children[0].children[0];
  assert.equal(anchor.tag,'a');
  assert.equal(anchor.textContent,title);
  assert.equal(anchor.rel,'noopener noreferrer');
  assert.equal(anchor.children.length,0);
});
test('invalid inputs fail clearly and skipped rows are counted',()=>{
  const {analyze,ctx}=app();
  for(const raw of ['', 'no','null','{}','{"items":1}','[]'+' '.repeat(5000000)]) assert.throws(()=>ctx.analyze(raw));
  assert.throws(()=>analyze(new Array(10001).fill({})));
  const x=analyze([null,{},[],false,{title:'Hello'},{title:'Hello'}]);
  assert.equal(x.skipped,4);assert.equal(x.total,2);
  assert.equal(analyze([]).total,0);
});
test('fictional example, check, edit, malformed input and clear',()=>{
  const {els}=app();
  els.demo.click();els.check.click();
  assert.equal(els.example.hidden,false);
  assert.match(els.status.textContent,/Fictional example.*2 with zero comments out of 4/);
  assert.match(els.summary.textContent,/1 duplicate merged/);
  assert.equal(els.groups.children.length,3);
  els.source.oninput();
  assert.equal(els.results.hidden,true);assert.equal(els.example.hidden,true);
  els.source.value='{';els.check.click();
  assert.match(els.status.textContent,/Invalid JSON/);
  els.clear.click();assert.equal(els.source.value,'');assert.equal(els.status.textContent,'');
});
test('import checks file size, reads locally, handles errors and ignores stale reads',async()=>{
  const {els}=app();
  const file=els.file;
  const load=f=>file.onchange({target:{files:[f]}});
  els.choose.click();assert.equal(file.clicked,true);
  await load({size:5000001});assert.match(els.status.textContent,/5 MB/);
  await load({size:5,text:async()=>{throw Error('bad file')}});
  assert.match(els.status.textContent,/Could not read/);
  await load({size:20,text:async()=>'{"items":[]}'});
  assert.equal(els.results.hidden,false);assert.match(els.summary.textContent,/0 unique/);
  const reading=load({size:20,text:async()=>'{"items":[]}'});
  els.demo.click();await reading;
  assert.match(els.summary.textContent,/4 unique/);
});
test('prompt requires approval and only the prompt reaches the clipboard',async()=>{
  const {ctx,els}=app();let captured;
  els.source.value='private input';
  ctx.navigator.clipboard={writeText:async s=>{captured=s}};
  await els.copy.click();
  assert.match(captured,/maximum USD charge and stop/);assert.match(captured,/run once/);
  assert.doesNotMatch(captured,/private input/);
  delete ctx.navigator.clipboard;await els.copy.click();assert.equal(els.prompt.selected,true);
});
