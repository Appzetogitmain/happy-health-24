import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');

test('landing website supports iOS & Android and contains zero portal routes or buttons', () => {
  const home = fs.readFileSync(path.join(ROOT, 'pages', 'HomePage.tsx'), 'utf8');
  const store = fs.readFileSync(path.join(ROOT, 'landing', 'components', 'StoreBadges.tsx'), 'utf8');
  const faq = fs.readFileSync(path.join(ROOT, 'landing', 'components', 'FaqSection.tsx'), 'utf8');
  const team = fs.readFileSync(path.join(ROOT, 'landing', 'components', 'TeamNoteSection.tsx'), 'utf8');
  const app = fs.readFileSync(path.join(ROOT, 'App.tsx'), 'utf8');

  // iOS and Android badges and mobile sections present
  assert.match(home, /platform="ios"/);
  assert.match(home, /platform="android"/);
  assert.match(home, /<TeamNoteSection\s*\/>/);
  assert.match(home, /<FaqSection/);
  assert.ok(team.includes('Globalize Healthcare Private Limited'));
  assert.ok(faq.includes('SIMPLE_FAQS'));

  // Portal pages and portal links removed from App and landing site
  assert.equal(fs.existsSync(path.join(ROOT, 'pages', 'PortalPage.tsx')), false);
  assert.equal(fs.existsSync(path.join(ROOT, 'components', 'Layout.tsx')), false);
  for (const portalRoute of ['"/user"', '"/partner"', '"/rider"', '"/admin"', 'Portal']) {
    assert.equal(home.includes(portalRoute), false, `HomePage must not include ${portalRoute}`);
    assert.equal(store.includes(portalRoute), false, `StoreBadges must not include ${portalRoute}`);
  }
  assert.equal(app.includes('PortalPage'), false);
  assert.equal(app.includes('path="user"'), false);
  assert.equal(app.includes('path="partner"'), false);
  assert.equal(app.includes('path="rider"'), false);

  // Core FAQ anchor targets exist
  for (const id of ['getting-started', 'booking-care', 'family-nri', 'safety-privacy']) {
    assert.ok(faq.includes(`id: '${id}'`), `Missing FAQ topic ${id}`);
  }
});
