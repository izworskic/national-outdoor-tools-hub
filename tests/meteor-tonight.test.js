'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const html=require('node:fs').readFileSync('public/national-tools/meteor-shower/index.html','utf8');
const {gradeHour}=require('../api/meteor-viewing.js')._test;
const pick=require('node:vm').runInNewContext('('+html.match(/function tonightHour[^]*?\n\}/)[0]+')');
const now=Date.parse('2026-12-22T03:30Z');
const hour=(n,score,sky='dark')=>({time:new Date(now+(n-.5)*3600000).toISOString(),score,sky,cloud:15,radiantAlt:40});
test('keep this night separate from a better following night, including the partial current hour',()=>{
 const rows=[hour(-1,100),hour(0,55),hour(1,40),hour(2,null,'bright'),hour(18,90)];
 assert.equal(pick(rows,now),rows[1]);
 assert.equal(pick(rows,now+3600000),rows[2]);
 assert.equal(pick(rows,now+7200000),rows[4]);
 assert.equal(pick([hour(0,null),hour(1,null,'twilight'),hour(22,99)],now),null);
});
test('an hour after midnight can win even when more than 18 hours away',()=>{
 assert.equal(pick([hour(0,null,'bright'),hour(16,30),hour(21,48)],now).score,48);
 assert.equal(pick([{...hour(1,78),cloud:null},{...hour(2,67),radiantAlt:-1}],now),null);
 assert.equal(pick([hour(1,0)],now).score,0);
 assert.equal(gradeHour(now,10,43.59,-83.89).showerName,'Ursids');
});
test('the search answer is evergreen and includes both direction and timing',()=>{
 assert.match(html,/<title>Meteor Shower Tonight: When and Where to Look \| Chris Izworski<\/title>/);
 assert.match(html,/<meta name="description" content="Is there a meteor shower tonight\?[^"]*where to look/);
 assert.match(html,/Which direction should I face\?/);
 assert.match(html,/rel="canonical" href="https:\/\/chrisizworski.com\/national-tools\/meteor-shower\/"/);
});
test('The Bay City return link uses only the place name and the shared region ID',()=>{
 const code=html.slice(html.indexOf('const miRegions='),html.indexOf('function render(data)')) +
   html.slice(html.indexOf('const mi=Object.entries(miRegions)'),html.indexOf('const snapshot=seq,validFor'));
 const link={};
 require('node:vm').runInNewContext(code,{state:{lat:43.59,lon:-83.89},$:()=>link});
 assert.equal(link.textContent,'Compare the sky near Bay City in Michigan After Dark →');
 assert.equal(link.href,'/michigan-dark-sky-field-guide/?region=bay-city&target=meteors');
});
test('End the last hour at astronomical dawn and skip an unusably short remainder',()=>{
 const start=Date.parse('2026-12-16T11:00Z');
 const last=gradeHour(start,15,43.59,-83.89);
 assert.ok(last.darkUntil>start+10*60000&&last.darkUntil<start+40*60000);
 assert.equal(pick([last],start),last);
 assert.equal(pick([last],last.darkUntil-120000),null);
 assert.equal(pick([last],last.darkUntil+60000),null);
});
test('an expired dawn fragment cannot strand the next evening',()=>{
 const dawn={...hour(0,95),darkUntil:now-60000};
 const evening=hour(18,60);
 assert.equal(pick([dawn,hour(1,null,'twilight'),evening],now),evening);
 assert.equal(pick([{...dawn,darkUntil:now+3*60000}],now),null);
});
test('summer dusk starts with the first dark minute and respects the weather boundary',()=>{
 const {forecastWindows,solarMoon}=require('../api/meteor-viewing.js')._test;
 const t=Date.parse('2027-06-21T22:00Z'),lat=46.55,lon=-87.4;
 const series=forecastWindows([{start:t,end:t+72*3600000,cloud:5}],lat,lon,t);
 const dusk=series.hours.find(h=>h.sky==='dark'),start=Date.parse(dusk.time);
 assert.ok(start%3600000>0);
 assert.ok(solarMoon(start,lat,lon).sunAlt<=-18&&solarMoon(start-60000,lat,lon).sunAlt>-18);
 assert.equal(dusk.darkUntil,Math.ceil(start/3600000)*3600000);
 for(const cloud of [null,100,200,-1]){
  assert.equal(forecastWindows([{start:t,end:t+72*3600000,cloud}],lat,lon,t).best,null);
 }
});
