const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

for (const flavor of ['Chromium', 'Firefox']) {
  const read = file => fs.readFileSync(path.join(__dirname, '..', 'extensions', flavor, file), 'utf8');
  const manifest = JSON.parse(read('manifest.json'));
  const directory = 'file:///C:/Test/Downloads/';
  const sample = (suffix = '') => directory + 'Example' + encodeURIComponent(suffix) + '.pdf';
  const settings = { path: 'D:/Saved/Reference.pdf', folder: 'C:/Test/Downloads', target: 'Example.pdf', scope: 'downloads' };

  function fixture({ access = true, valid = true } = {}) {
    const event = { addListener() {} };
    const records = {}, tabs = {}, moves = [];
    const api = {
      extension: { isAllowedFileSchemeAccess: flavor === 'Firefox' ? async () => access : cb => cb(access) },
      storage: {
        local: { get: async () => ({ ...settings }) },
        session: {
          get: async key => ({ [key]: records[key] }),
          set: async obj => Object.assign(records, obj),
          remove: async key => delete records[key]
        }
      },
      runtime: { onInstalled: event },
      action: { setBadgeText() {}, setTitle() {} },
      tabs: {
        onUpdated: event, onRemoved: event,
        get: async id => tabs[id],
        update: async (id, tab) => { moves.push(tab.url); tabs[id] = tab; }
      }
    };
    const context = vm.createContext({
      [flavor === 'Firefox' ? 'browser' : 'chrome']: api, URL, TextDecoder,
      importScripts() {}, fetch: async () => new Response(valid ? '%PDF-1.4' : 'invalid')
    });
    vm.runInContext(read('core.js') + '\n' + read('background.js') + '\nglobalThis.config=defaults;', context);
    return { context, records, tabs, moves };
  }

  test(flavor + ' starts unconfigured and requests only local access', () => {
    const { context } = fixture();
    assert.equal(manifest.name, 'WallpapersX');
    assert.deepEqual(manifest.permissions, ['storage']);
    assert.deepEqual(manifest.host_permissions, ['file:///*']);
    assert.equal(manifest.content_scripts, undefined);
    assert.equal(context.config.path, '');
    assert.equal(context.config.folder, '');
    assert.equal(context.shouldSwitch(sample(), { ...settings, path: '' }), false);
    for (const icon of Object.values(manifest.icons)) assert.ok(read(icon).length);
    for (const file of ['popup.html', 'options.html']) {
      for (const [, id] of read('popup.js').matchAll(/el\('([^']+)'\)/g)) {
        assert.ok(read(file).includes('id="' + id + '"'), id);
      }
    }
    new vm.Script(read('popup.js'));
  });

  test(flavor + ' matches only exact names and numbered copies', () => {
    const { context: c } = fixture();
    for (const suffix of ['', ' (1)', '(25)', ' (100001)', ' (999999999999999999)']) {
      assert.equal(c.shouldSwitch(sample(suffix), settings), true);
    }
    for (const suffix of [' (x)', ' copy', '-2', ' (3) copy', ' (1.2)', ' (2) (1)']) {
      assert.equal(c.shouldSwitch(sample(suffix), settings), false);
    }
    assert.ok(c.matches('A+B [1] (2).PDF', 'a+b [1].pdf'));
    assert.ok(c.shouldSwitch(directory + 'sub/EXAMPLE.PDF#page=2', settings));
    assert.ok(c.shouldSwitch('file:///E:/Example.pdf', { ...settings, scope: 'local' }));
    for (const url of ['file:///C:/Test/Downloads2/Example.pdf', 'https://example.org/Example.pdf',
      'file:///E:/Example.pdf', sample() + '.exe', directory + 'other.pdf', directory + 's%2FExample.pdf']) {
      assert.equal(c.shouldSwitch(url, settings), false);
    }
    assert.equal(c.shouldSwitch(sample() + '#page=2', { ...settings, path: 'c:/test/downloads/example.pdf' }), false);
  });

  test(flavor + ' keeps originals separate and bypasses switching once', async () => {
    const { context: c, records, tabs, moves } = fixture();
    const destination = c.fileURL(settings.path);
    for (const id of [1, 2]) tabs[id] = { url: sample(' (' + id + ')') };
    await Promise.all([1, 2].map(id => c.handle(id, tabs[id].url)));
    for (const id of [1, 2]) {
      assert.equal(tabs[id].url, destination);
      await c.handle(id, destination);
      assert.equal(records['switch-' + id].source, sample(' (' + id + ')'));
    }
    await c.openOriginal(1, records['switch-1'].source);
    await c.handle(1, tabs[1].url);
    assert.equal(tabs[1].url, sample(' (1)'));
    assert.equal(moves.length, 3);
    await c.handle(1, tabs[1].url);
    assert.equal(tabs[1].url, destination);
  });

  test(flavor + ' leaves the original alone on access errors and stale navigation', async () => {
    for (const options of [{ access: false }, { valid: false }, { stale: true }]) {
      const { context, tabs, moves } = fixture(options);
      tabs[1] = { url: options.stale ? 'about:blank' : sample() };
      await context.handle(1, sample());
      assert.equal(moves.length, 0);
    }
  });
}
