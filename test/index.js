'use strict';

const test = require('tape');
const json2toml = require('../');

test('empty', (t) => {
  t.plan(1);
  t.equal(json2toml({}), '');
});

test('types', (t) => {
  const TESTS = [
    [{ simple: true }, 'simple = true\n'],
    [{ float: -13.24 }, 'float = -13.24\n'],
    [{ int: 1234 }, 'int = 1234\n'],
    [{ true: true }, 'true = true\n'],
    [{ false: false }, 'false = false\n'],
    [{ array: [1, 2, 3] }, 'array = [1,2,3]\n'],
    [
      {
        array: [
          [1, 2],
          ['weird', 'one'],
        ],
      },
      'array = [[1,2],["weird","one"]]\n',
    ],
    [
      {
        datetime: new Date(Date.UTC(1986, 7, 28, 15, 15)),
      },
      'datetime = 1986-08-28T15:15:00Z\n',
    ],
  ];

  t.plan(TESTS.length);

  for (const value of TESTS) {
    t.equal(json2toml(value[0]), value[1]);
  }
});

test('dates are written in UTC', (t) => {
  const { TZ } = process.env;
  t.teardown(() => {
    if (TZ === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = TZ;
    }
  });

  // The last two are around the start of daylight saving time in Chicago.
  const DATES = [
    '2024-01-01T00:00:00Z',
    '2024-07-01T12:34:56Z',
    '2024-03-10T02:30:00Z',
    '2024-03-10T08:30:00Z',
  ];
  const ZONES = ['UTC', 'Asia/Shanghai', 'America/Chicago'];

  t.plan(DATES.length * ZONES.length);

  for (const zone of ZONES) {
    process.env.TZ = zone;
    for (const date of DATES) {
      t.equal(json2toml({ date: new Date(date) }), `date = ${date}\n`, zone);
    }
  }
});

test('nested', (t) => {
  t.plan(3);

  const hash = { nested: { hash: { deep: true } } };
  t.equal(json2toml(hash), '[nested.hash]\ndeep = true\n');

  hash.nested.other = 12;
  t.equal(
    json2toml(hash),
    '[nested]\nother = 12\n[nested.hash]\ndeep = true\n'
  );

  hash.nested.nest = {};
  hash.nested.nest.again = 'it never ends';
  const toml =
    '[nested]\n' +
    'other = 12\n' +
    '[nested.hash]\n' +
    'deep = true\n' +
    '[nested.nest]\n' +
    'again = "it never ends"\n';
  t.equal(json2toml(hash), toml);
});

test('nested array of tables', (t) => {
  t.plan(2);

  const hash = { nested: [{ a: 'one' }, { a: 'two' }] };
  let toml = '[[nested]]\na = "one"\n[[nested]]\na = "two"\n';
  t.equal(json2toml(hash), toml);

  hash.other = {};
  hash.other.nest = [{ a: 'one' }, { a: 'two' }];
  toml =
    toml +
    '[[other.nest]]\n' +
    'a = "one"\n' +
    '[[other.nest]]\n' +
    'a = "two"\n';
  t.equal(json2toml(hash), toml);
});

test('nested array of tables with new line', (t) => {
  t.plan(2);

  const hash = { nested: [{ a: 'one' }, { a: 'two' }] };
  let toml = '[[nested]]\na = "one"\n\n[[nested]]\na = "two"\n\n';
  t.equal(json2toml(hash, { newlineAfterSection: true }), toml);

  hash.other = {};
  hash.other.nest = [{ a: 'one' }, { a: 'two' }];
  toml =
    toml +
    '[[other.nest]]\n' +
    'a = "one"\n\n' +
    '[[other.nest]]\n' +
    'a = "two"\n\n';
  t.equal(json2toml(hash, { newlineAfterSection: true }), toml);
});

test('pretty', (t) => {
  t.plan(1);

  const hash = { nested: { hash: { deep: true } } };
  const toml = '[nested.hash]\n  deep = true';

  t.equal(
    json2toml(hash, { indent: 2, newlineAfterSection: true }).trim(),
    toml
  );
});
