'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const { places } = require('../data/great-lakes-dark-sky.json');
const folder = 'public/national-tools/dark-sky/';
const meteor = fs.readFileSync('public/national-tools/meteor-shower/index.html', 'utf8');
const catalog = JSON.parse(meteor.match(/const SKY_PLACES=(\[.*?\]);/)[1]);

test('all four meteor links carry the destination the meteor planner knows', () => {
  for (const park of places) {
    const page = fs.readFileSync(folder + park.slug + '/index.html', 'utf8');
    const hrefs = [...page.matchAll(/href="(\/national-tools\/meteor-shower\/[^"]*)"/g)].map(m => m[1]);
    assert.equal(hrefs.length, 4, park.slug);
    const [match, ...rest] = catalog.filter(row => row.name === park.name);
    assert.ok(match && !rest.length, 'Unique name for ' + park.slug);
    for (const key of ['id', 'lat', 'lon', 'state']) assert.equal(match[key], park[key], park.slug);
    for (const href of hrefs) assert.equal(href, '/national-tools/meteor-shower/?q=' + encodeURIComponent(park.name));
  }
  for (const guide of ['index.html', 'midwest/index.html', 'michigan/index.html']) {
    assert.doesNotMatch(fs.readFileSync(folder + guide, 'utf8'), /href="\/national-tools\/meteor-shower\/\?q=/);
  }
});

function capture(here = null) {
  const origin = 'https://chrisizworski.com', events = [];
  let listener;
  const document = {
    getElementById: id => id === 'darkSkyPayload' ? {textContent: JSON.stringify({places, place: here})} : null,
    querySelectorAll: () => [],
    addEventListener: (name, callback) => { if (name === 'click') listener = callback; }
  };
  const window = {gtag: (...args) => events.push(args)};
  vm.runInNewContext(fs.readFileSync(folder + 'assets/great-lakes-dark-sky.js','utf8'), {
    document, window, location: {origin}, URL
  });
  return {events, window, click: href => listener({target: {closest: () => ({href})}})};
}

test('guide and park opens are exclusive, bounded and never include the query string', () => {
  const {events, click} = capture();
  const base = '/national-tools/dark-sky/';
  for (const slug of ['midwest','michigan','minnesota','wisconsin','indiana','illinois','ohio','utah']) {
    click(base + slug + '/?q=ignore');
    assert.equal(events.pop()[1], 'dark_sky_guide_open');
  }
  for (const park of places) {
    click(base + park.slug + '/#forecast');
    const [method, name, params] = events.pop();
    assert.equal(method, 'event');
    assert.equal(name, 'dark_sky_park_open');
    assert.deepEqual({...params}, {page_type:'atlas',site_slug:park.slug});
  }
  for (const other of ['https://example.org' + base + 'headlands/', base + 'unlisted/', base, base + 'midwest/map/']) click(other);
  assert.equal(events.length, 0);
});

test('a meteor handoff reports only the current public park and works without analytics', () => {
  const park = places.find(p => p.slug === 'headlands');
  const {events, click, window} = capture(park);
  const link = '/national-tools/meteor-shower/?q=' + encodeURIComponent(park.name);
  click('/national-tools/meteor-shower/?q=private');
  click(link);
  assert.equal(events.length, 1);
  assert.equal(events[0][1], 'dark_sky_meteor_open');
  assert.deepEqual({...events[0][2]}, {page_type:'park',site_slug:'headlands'});
  delete window.gtag;
  click(link);
  window.gtag = () => {throw Error('blocked');};
  assert.doesNotThrow(() => click(link));
});
