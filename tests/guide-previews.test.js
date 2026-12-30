const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('National guide previews match across services and keep their canonical routes', () => {
  for (const route of ['', 'night-sky/', 'meteor-shower/', 'garden/', 'water/', 'fall/']) {
    const html = fs.readFileSync('public/national-tools/'+route+'index.html','utf8');
    assert.ok(html.includes('rel="canonical" href="https://chrisizworski.com/national-tools/'+route+'"'));
    for (const suffix of ['image', 'image:alt']) {
      const value = key => Array.from(html.matchAll(new RegExp('(?:property|name)="'+key+':'+suffix+'" content="([^"]+)"','g')),m=>m[1]);
      assert.equal(value('og').length,1,route);
      assert.deepEqual(value('og'),value('twitter'),route);
    }
    assert.equal(html.split('href="https://chrisizworski.com/tools/feed.xml"').length,2);
    if (route==='meteor-shower/') {
      assert.match(html,/NASA \/ Bill Ingalls/);
      assert.equal(html.split('href="\/meteor-shower\/planner\/"').length,2);
    }
  }
});
