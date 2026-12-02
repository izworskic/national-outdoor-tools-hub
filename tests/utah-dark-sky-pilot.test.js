const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {current,rowAt}=require('../public/assets/utah-dark-sky-pilot.js');
test('Utah compares only current identity-matched unique dark hours',()=>{
 const now=Date.parse('2026-12-02T03:15:00Z'),p={lat:37.64,lon:-112.17};
 const at='2026-12-02T03:00:00Z',packet={status:'ok',generatedAt:'2026-12-02T03:10:00Z',location:p,forecast:{updated:'2026-12-01T19:00:00Z',timeZone:'America/Denver',hours:[{time:at,cloud:0,sky:'dark'}]}};
 assert.equal(current(packet,p,now),true);assert.equal(rowAt(packet,Date.parse(at),now).cloud,0);
 assert.equal(current({...packet,location:{lat:'37.64',lon:-112.17}},p,now),false);assert.equal(current({...packet,generatedAt:'2026-12-02T02:00:00Z'},p,now),false);
 assert.equal(current({...packet,forecast:{...packet.forecast,updated:'2026-12-01T01:00:00Z'}},p,now),false);
 packet.forecast.hours[0].cloud=null;assert.equal(rowAt(packet,Date.parse(at),now),null);
 packet.forecast.hours[0].cloud=0;packet.forecast.hours.push({...packet.forecast.hours[0]});assert.equal(rowAt(packet,Date.parse(at),now),null);
});
test('Utah pilot has one canonical, all three official destinations, and no changes to Great Lakes state payload',()=>{
 const h=fs.readFileSync('public/national-tools/dark-sky/utah/index.html','utf8'),root=fs.readFileSync('public/national-tools/dark-sky/index.html','utf8'),xml=fs.readFileSync('public/national-tools/dark-sky/sitemap.xml','utf8');
 assert.match(h,/<link rel="canonical" href="https:\/\/chrisizworski\.com\/national-tools\/dark-sky\/utah\/"/);
 for(const id of ['arches','bryce','capitol-reef'])assert.ok(h.includes('id="'+id+'"'));
 assert.ok(root.includes('href="/national-tools/dark-sky/utah/"'));assert.equal((xml.match(/<loc>https:\/\/chrisizworski\.com\/national-tools\/dark-sky\/utah\/<\/loc>/g)||[]).length,1);
 assert.doesNotMatch(root,/"state":"UT"/);
});

test('Utah planner keeps forecast and trip guidance in one contiguous compact panel',()=>{
 const h=fs.readFileSync('public/national-tools/dark-sky/utah/index.html','utf8');
 const main=h.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
 assert.ok(main);
 assert.equal((main.match(/<section\b/g)||[]).length,1);
 assert.match(main,/<section class="panel utah-planner" id="utah-planner"/);
 for(const id of ['utah-load','utah-hour','utah-status','utah-results','utah-forecast','utah-destination-guide','utah-night-planning'])assert.ok(main.includes('id="'+id+'"'),id);
 assert.equal((main.match(/<li class="utah-destination"/g)||[]).length,3);
 assert.ok(main.indexOf('id="utah-load"')<main.indexOf('id="utah-destination-guide"'));
 assert.match(h,/@media\(max-width:720px\)/);
 assert.doesNotMatch(h,/adsbygoogle\s*\.\s*push|google-auto-placed|data-ad-slot/);
});
