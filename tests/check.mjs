// Run with Node.js 20+. Exercise the inline script against a minimal DOM.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const packageInfo = JSON.parse(read('.agents/plugins/marketplace.json')).plugins[0];
const dir = packageInfo.source.path + '/';
const portable = JSON.parse(read(dir + 'plugin.json'));
const codex = JSON.parse(read(dir + '.codex-plugin/plugin.json'));
assert.equal(portable.name, packageInfo.name);
assert.equal(codex.version, portable.version);
assert.deepEqual(portable.extensions['com.openai'].interface, codex.interface);
assert.match(read(dir + 'skills/my-voice/SKILL.md'), /^---\r?\nname: my-voice\r?\n/);
const html = read('MY-VOICE.html');
assert.ok(html.includes("default-src 'none'"));
assert.doesNotMatch(html, /https?:|fetch\(|localStorage|XMLHttpRequest/);
assert.ok(html.includes('· '+portable.version));
assert.ok(read(dir+'skills/my-voice/SKILL.md').includes('# MY VOICE · '+portable.version));
const skill = read(dir+'skills/my-voice/SKILL.md');
for(const rule of ['## Живой профиль', 'Фиксированный', 'С подтверждением', 'Автоматический', 'Покажи наблюдения', 'Отмени последнюю правку профиля', 'Верни профиль vN']) assert.ok(skill.includes(rule),rule);
assert.match(html, /value="ask" selected/);
const navigator = {};
class Element {
  children = [];
  value = '';
  replaceChildren(...elements) { this.children = elements; }
  append(...elements) { this.children.push(...elements); }
  setAttribute(name, val) { this[name] = val; }
  focus() {}
  select() { this.selected = true; }
  click() { if (!this.disabled && !this.hidden) return this.onclick?.(); }
}
const el = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element()]));
let saved;
const document = {
  getElementById: id => el[id], createElement: () => new Element(),
  querySelectorAll: selector => { assert.equal(selector,'.pick'); return el.choices.children; }
};
const URLmock = {createObjectURL(blob) { saved = blob; }, revokeObjectURL() {}};
runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], {
  document, Blob, URL:URLmock, navigator, confirm:()=>true, setTimeout:f=>f()
});
assert.ok(el.back.disabled && el.next.disabled);
el.context.value = 'Рабочие сообщения';
el.context.onchange();
for (let n=0;n<4;n++) {
  assert.equal(el.choices.children.length,3);
  el.choices.children[n%3].click();
  if(n===2) el.own.oninput({target:{value:'Свой <img> текст'}});
  el.next.click();
}
assert.match(el.card.value,/Свой <img> текст/);
assert.match(el.card.value,/Рабочие сообщения/);
el.back.click();
el.choices.children[2].click();
el.next.click();
assert.match(el.card.value,/самоирония/);
el.card.value += '\nПравка';
await el.copy.click();
assert.ok(el.card.selected);
el.save.click();
assert.equal(await saved.text(),el.card.value);
const card = el.card.value;
await el.install.click();
assert.ok(el.manual.selected && !el.manual.hidden);
const request=el.manual.value;
assert.ok(request.endsWith(card));
assert.match(request,/дождись моего согласия/);
assert.match(request,/Напиши как я/);
assert.equal(el.card.value,card);
let clipboard;
navigator.clipboard={writeText: async value=>{clipboard=value}};
await el.install.click();
assert.equal(clipboard,request);
assert.match(request,/режим — «С подтверждением»/);
for (const [mode,title] of [['fixed','Фиксированный'],['auto','Автоматический']]) {
 el.mode.value=mode;
 el.mode.onchange();
 assert.ok(el.hint.textContent);
 await el.install.click();
 assert.ok(clipboard.includes('режим — «'+title+'»'));
 assert.match(clipboard,/отдельного явного согласия/);
 assert.ok(clipboard.endsWith(card));
 assert.equal(el.card.value,card);
}
assert.ok(el.manual.hidden && !el.manual.value);
await el.copy.click();
assert.equal(clipboard,card);
el.card.value='  ';
await el.install.click();
assert.equal(clipboard,card);
assert.match(el.alerts.textContent,/заполните/);
el.card.value=card;
delete navigator.clipboard;
await el.install.click();
assert.match(el.manual.value,/режим — «Автоматический»/);
el.mode.value='fixed';el.mode.onchange();
assert.ok(el.manual.hidden && !el.manual.value);
el.reset.click();
assert.equal(el.mode.value,'ask');
assert.ok(el.manual.hidden && !el.manual.value);
assert.ok(el.next.disabled && !el.card.value && el.result.hidden);
console.log('OK: three profile modes, safe defaults, plugin manifests, selections, custom text, revision, install request, clipboard, fallback, export and reset.');
