'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {night,currentEvening,moonBreak,weekend,cloudWindow} = require('../public/assets/midwest-night.js');
const {solarMoon,forecastWindows} = require('../api/meteor-viewing.js')._test;
const html = fs.readFileSync('public/national-tools/dark-sky/midwest/index.html','utf8');
const sites = JSON.parse(html.match(/id="darkSkyPayload">([\s\S]*?)<\/script>/)[1]).places;
const site = slug => sites.find(p=>p.slug===slug);
const park = site('headlands');
const minute=60000, hour=60*minute;
const now=Date.parse('2026-12-15T23:00Z');
const stamp = ms => new Date(ms).toISOString();

test('the planner covers the actual Midwest catalog and supplies dates and links without scripting',()=>{
  assert.equal(sites.length,16);
  assert.deepEqual([...html.matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]).filter(x=>site(x)).sort(),
    sites.map(x=>x.slug).sort());
  assert.equal([...html.matchAll(/data-plan="/g)].length,6);
  assert.match(html,/June 21 and December 21, 2027/);
  assert.match(html,/aa\.usno\.navy\.mil/);
  for(const src of ['sky-geometry.js','midwest-night.js']){
    assert.ok(html.indexOf(src)>0 && html.indexOf(src)<html.indexOf('great-lakes-dark-sky.js'));
    assert.equal(fs.readFileSync('public/national-tools/dark-sky/assets/'+src,'utf8'),
      fs.readFileSync((src==='sky-geometry.js'?'lib/':'public/assets/')+src,'utf8'));
  }
});

test('all 16 park nights respect astronomical twilight and seasonal ordering',()=>{
  for(const p of sites){
    const summer=night(p,'2027-06-21'), winter=night(p,'2027-12-21');
    assert.ok(winter.end-winter.start>summer.end-summer.start,p.slug);
    for(const {start,end} of [winter,summer]){
      const dark = t => solarMoon(t,p.lat,p.lon).sunAlt<=-18;
      assert.ok(!dark(start-minute) && dark(start) && dark(end) && !dark(end+minute),p.slug);
    }
  }
  assert.equal(night(park,'2027-02-29'),null);
  assert.equal(night(park,'2027-01-01T02:12Z'),null);
  assert.ok(night(park,'2028-02-29'));
  assert.equal(night(site('voyageurs'),'2027-06-21').end-night(site('voyageurs'),'2027-06-21').start,25*minute);
});

test('the observing evening survives local midnight, including twilight after midnight and both clock changes',()=>{
  assert.equal(currentEvening(park,Date.parse('2027-06-22T04:03Z')),'2027-06-21');
  assert.equal(currentEvening(park,Date.parse('2027-06-22T07:40Z')),'2027-06-22');
  assert.equal(currentEvening(site('beverly'),Date.parse('2026-12-16T06:10Z')),'2026-12-15');
  for(const [d,a,b] of [
    ['2027-03-13','2027-03-14T01:22Z','2027-03-14T10:15Z'],
    ['2027-11-06','2027-11-07T00:02Z','2027-11-07T10:45Z']
  ]){
    const span=night(park,d);
    assert.equal(span.start,Date.parse(a));
    assert.equal(span.end,Date.parse(b));
    assert.equal(currentEvening(park,span.end-minute),d);
  }
});

test('weekend finder requires two hours of remaining darkness and excludes known closure dates',()=>{
  for(const p of sites){
    const date=weekend(p,'2026-12-15',now);
    assert.ok(date>='2026-12-15' && date<'2027-01-12',p.slug);
    assert.ok([5,6].includes(new Date(date).getUTCDay()));
    const span=night(p,date), gap=moonBreak(p,span,now);
    assert.ok(gap.start>=span.start && gap.end<=span.end && gap.end-gap.start>=2*hour);
    for(let t=gap.start;t<=gap.end;t+=10*minute) assert.ok(solarMoon(t,p.lat,p.lon).moonAlt<=-5);
    assert.equal(moonBreak(p,span,span.end-25*minute),null);
  }
  assert.equal(weekend(site('keweenaw'),'2027-04-01',Date.parse('2027-04-01T18:00Z')),null);
  assert.equal(weekend(site('keweenaw'),'2027-11-15',Date.parse('2027-11-15T18:00Z')),null);
});

const span=night(park,'2026-12-15');
function packet(cloud=16){
  const location={lat:+park.lat.toFixed(2),lon:+park.lon.toFixed(2)};
  const forecast=forecastWindows([{start:now,end:now+72*hour,cloud}],location.lat,location.lon,now);
  return {location,status:'ok',generatedAt:stamp(now),forecast:{...forecast,updated:stamp(now-hour)}};
}
test('hourly cloud selection consumes the real meteor response shape and only ranks reported darkness',()=>{
  const data=packet(100);
  assert.equal(cloudWindow(park,span,data,now).cloud,100);
  const rows=data.forecast.hours.filter(h=>h.sky==='dark');
  rows[2].cloud=15;
  rows[3].cloud=null;
  rows.at(-1).cloud=0;
  const best=cloudWindow(park,span,data,now);
  assert.deepEqual(best,{cloud:15,start:Date.parse(rows[2].time),end:rows[2].darkUntil});
  assert.equal(cloudWindow(park,night(park,'2027-01-10'),data,now),null);
  data.forecast.hours=[rows[2]];
  data.generatedAt=stamp(best.end-15*minute);
  assert.equal(cloudWindow(park,span,data,best.end-15*minute).start,best.end-15*minute);
  assert.equal(cloudWindow(park,span,data,best.end-14*minute),null);
});

test('stale, missing, malformed and wrong-park forecasts never imply clear skies',()=>{
  for(const data of [null,packet(null),packet(101),packet(-1),packet('0'),
    {...packet(),location:site('voyageurs')},{...packet(),status:'unavailable'},
    {...packet(),generatedAt:stamp(now-31*minute)},{...packet(),generatedAt:stamp(now+3*minute)},
    {...packet(),forecast:{...packet().forecast,updated:stamp(now-19*hour)}}]){
    assert.equal(cloudWindow(park,span,data,now),null);
  }
});
