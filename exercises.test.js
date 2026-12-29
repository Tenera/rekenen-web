const test = require('node:test');
const assert = require('node:assert/strict');
require('./exercises.js');

const { ALL_TABLES, createExercise, Session, toCsv } = globalThis.Rekenen;

const DRAWS = 5000;

function draw(type, options) {
  return Array.from({ length: DRAWS }, () => {
    const exercise = createExercise(type, options);
    const [, a, operator, b] = exercise.question.match(/^(\d+) (\S) (\d+) =$/);
    return {
      a: Number(a), operator, b: Number(b), solution: exercise.solution,
      T: Math.floor(a / 10), E: a % 10, t: Math.floor(b / 10), e: b % 10,
    };
  });
}

const rules = {
  'TE+E': {
    without: x => x.t === 0 && x.E + x.e <= 9,
    with: x => x.t === 0 && x.E + x.e >= 11,
  },
  'TE+TE': {
    without: x => x.t >= 1 && x.T + x.t <= 9 && x.E + x.e <= 9,
    with: x => x.t >= 1 && x.T + x.t <= 8 && x.E + x.e >= 11,
  },
  'TE-E': {
    without: x => x.t === 0 && x.e < x.E,
    with: x => x.t === 0 && x.e > x.E,
  },
  'TE-TE': {
    without: x => x.t >= 1 && x.t < x.T && x.e < x.E,
    with: x => x.t >= 1 && x.t < x.T && x.e > x.E,
  },
};

for (const [type, rule] of Object.entries(rules)) {
  for (const bridge of [false, true]) {
    test(`${type} ${bridge ? 'met' : 'zonder'} brug`, () => {
      const drawn = draw(type, { bridge });
      for (const x of drawn) {
        const text = `${x.a} ${x.operator} ${x.b}`;
        assert.ok(rule[bridge ? 'with' : 'without'](x), text);
        assert.ok(x.T >= 1 && x.E >= 1 && x.e >= 1, text);
        assert.equal(x.operator, type.includes('+') ? '+' : '-');
        assert.equal(x.solution, x.operator === '+' ? x.a + x.b : x.a - x.b);
        assert.ok(x.solution >= 1 && x.solution <= 99, text);
      }
      // TE + TE without brug can only have a 9 in the answer: every digit is at least 1.
      assert.ok(drawn.some(x => `${x.a} ${x.b} ${x.solution}`.includes('9')), 'digit 9 is used');
      if (type !== 'TE+TE' || bridge) {
        assert.ok(drawn.some(x => `${x.a} ${x.b}`.includes('9')), 'digit 9 is used in the question');
      }
    });
  }
}

test('maaltafels use only the chosen tables', () => {
  const drawn = draw('multiply', { tables: [6, 7] });
  for (const x of drawn) {
    assert.ok([6, 7].includes(x.a) && x.b >= 1 && x.b <= 10);
    assert.equal(x.solution, x.a * x.b);
  }
  assert.equal(new Set(drawn.map(x => `${x.a}x${x.b}`)).size, 20);
});

test('deeltafels use only the chosen tables', () => {
  const drawn = draw('divide', { tables: [6, 7] });
  for (const x of drawn) {
    assert.ok([6, 7].includes(x.b) && x.solution >= 1 && x.solution <= 10);
    assert.equal(x.solution * x.b, x.a);
  }
  assert.equal(new Set(drawn.map(x => `${x.a}/${x.b}`)).size, 20);
});

test('description records the options used', () => {
  assert.equal(createExercise('multiply', { tables: [6, 7] }).description, 'Maaltafels 6, 7');
  assert.equal(createExercise('divide', { tables: ALL_TABLES }).description, 'Deeltafels 1-10');
  assert.equal(createExercise('TE+TE', { bridge: true }).description, 'TE + TE met brug');
  assert.equal(createExercise('TE+TE', { bridge: false }).description, 'TE + TE');
});

test('no exercise without tables', () => {
  const session = new Session();
  assert.equal(session.next('multiply', { tables: [] }), null);
  assert.equal(session.exercises.length, 0);
});

test('wrong attempts count and a correct answer counts once', () => {
  const session = new Session();
  assert.deepEqual(session.score, { correct: 0, attempts: 0, percentage: 0 });

  const exercise = session.next('TE+E', { bridge: false });
  assert.equal(session.verify(exercise, exercise.solution + 1), false);
  assert.equal(session.verify(exercise, exercise.solution), true);
  session.verify(exercise, exercise.solution);
  assert.deepEqual(exercise.tries, [exercise.solution + 1, exercise.solution]);
  assert.deepEqual(session.score, { correct: 1, attempts: 2, percentage: 50 });
});

test('checking the same wrong answer again does not count', () => {
  const session = new Session();
  const exercise = session.next('TE+E', { bridge: false });
  const wrong = exercise.solution + 1;
  assert.equal(session.verify(exercise, wrong), false);
  assert.equal(session.verify(exercise, wrong), false);
  assert.deepEqual(exercise.tries, [wrong]);
  assert.equal(session.score.attempts, 1);

  session.verify(exercise, wrong + 1);
  session.verify(exercise, exercise.solution);
  assert.deepEqual(session.score, { correct: 1, attempts: 3, percentage: 33 });
});

test('an unanswered exercise is not in the results or the score', () => {
  const session = new Session();
  const exercise = session.next('TE+E', { bridge: false });
  session.verify(exercise, exercise.solution);
  session.next('TE+E', { bridge: false });
  assert.deepEqual(session.answered, [exercise]);
  assert.deepEqual(session.score, { correct: 1, attempts: 1, percentage: 100 });
});

test('a repeated question is a new row, checked against itself', () => {
  const session = new Session();
  for (let i = 0; i < 100; i++) {
    const exercise = session.next('multiply', { tables: [3] });
    assert.equal(session.exercises.at(-1), exercise);
    assert.equal(session.verify(exercise, exercise.solution), true);
  }
  assert.equal(session.exercises.length, 100);
  assert.deepEqual(session.score, { correct: 100, attempts: 100, percentage: 100 });
});

test('CSV opens in Excel with Belgian settings', () => {
  const csv = toCsv([
    { description: 'TE - TE met brug', question: '67 - 28 =', solution: 39, tries: [28, 29, 39] },
    { description: 'Deeltafels 5', question: '10 / 5 =', solution: 2, tries: [3] },
  ]);
  assert.equal(csv,
    '\uFEFFOefening;Vraag;Mijn oplossingen;Aantal pogingen;Resultaat\r\n' +
    'TE - TE met brug;67 - 28 =;28, 29, 39;3;Goed\r\n' +
    'Deeltafels 5;10 / 5 =;3;1;Fout\r\n');
});

test('index.html loads this version of exercises.js, not a cached older one', () => {
  const { readFileSync } = require('node:fs');
  const read = name => readFileSync(`${__dirname}/${name}`, 'utf8').replaceAll('\r\n', '\n');
  const version = require('node:crypto').createHash('sha256').update(read('exercises.js')).digest('hex').slice(0, 8);
  assert.ok(read('index.html').includes(`src="exercises.js?v=${version}"`), `use exercises.js?v=${version} in index.html`);
  assert.ok(read('sw.js').includes(`VERSION = '${version}'`), `use VERSION = '${version}' in sw.js`);
});
