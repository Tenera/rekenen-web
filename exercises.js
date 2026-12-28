// A classic script rather than a module, so index.html also works when opened by double-click.
(() => {
  'use strict';

  const ALL_TABLES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  const LABELS = {
    multiply: 'Maaltafels',
    divide: 'Deeltafels',
    'TE+E': 'TE + E',
    'TE+TE': 'TE + TE',
    'TE-E': 'TE - E',
    'TE-TE': 'TE - TE',
  };

  // Both ends included.
  const random = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

  const usesTables = type => type === 'multiply' || type === 'divide';

  // Units making exactly 10 are never used, as in the original app.
  function unitsToAdd(bridge) {
    const first = bridge ? random(2, 9) : random(1, 8);
    return [first, bridge ? random(11 - first, 9) : random(1, 9 - first)];
  }

  function unitsToSubtract(bridge) {
    const first = bridge ? random(1, 8) : random(2, 9);
    return [first, bridge ? random(first + 1, 9) : random(1, first - 1)];
  }

  const NUMBERS = {
    'TE+E'(bridge) {
      const [u1, u2] = unitsToAdd(bridge);
      return [random(1, bridge ? 8 : 9) * 10 + u1, u2];
    },
    'TE+TE'(bridge) {
      const [u1, u2] = unitsToAdd(bridge);
      const maxTens = bridge ? 8 : 9;
      const t1 = random(1, maxTens - 1);
      return [t1 * 10 + u1, random(1, maxTens - t1) * 10 + u2];
    },
    'TE-E'(bridge) {
      const [u1, u2] = unitsToSubtract(bridge);
      return [random(1, 9) * 10 + u1, u2];
    },
    'TE-TE'(bridge) {
      const [u1, u2] = unitsToSubtract(bridge);
      const t1 = random(2, 9);
      return [t1 * 10 + u1, random(1, t1 - 1) * 10 + u2];
    },
  };

  function createTableExercise(type, tables) {
    const table = tables[random(0, tables.length - 1)];
    const factor = random(1, 10);
    const chosen = tables.length === ALL_TABLES.length ? '1-10' : tables.join(', ');
    const description = `${LABELS[type]} ${chosen}`;
    return type === 'multiply'
      ? { description, question: `${table} x ${factor} =`, solution: table * factor, tries: [] }
      : { description, question: `${table * factor} / ${table} =`, solution: factor, tries: [] };
  }

  function createExercise(type, { tables, bridge }) {
    if (usesTables(type)) return createTableExercise(type, tables);

    const [a, b] = NUMBERS[type](bridge);
    const adding = type.includes('+');
    return {
      description: LABELS[type] + (bridge ? ' met brug' : ''),
      question: `${a} ${adding ? '+' : '-'} ${b} =`,
      solution: adding ? a + b : a - b,
      tries: [],
    };
  }

  const isSolved = exercise => exercise.tries.includes(exercise.solution);

  class Session {
    exercises = [];

    next(type, options) {
      if (usesTables(type) && options.tables.length === 0) return null;

      let exercise;
      for (let draws = 0; draws < 20; draws++) {
        exercise = createExercise(type, options);
        if (!this.exercises.some(x => x.question === exercise.question)) break;
      }
      this.exercises.push(exercise);
      return exercise;
    }

    verify(exercise, answer) {
      // Pressing Enter again on the same answer is not a new attempt.
      if (!isSolved(exercise) && exercise.tries.at(-1) !== answer) exercise.tries.push(answer);
      return isSolved(exercise);
    }

    get score() {
      const correct = this.exercises.filter(isSolved).length;
      const attempts = this.exercises.reduce((sum, x) => sum + x.tries.length, 0);
      return { correct, attempts, percentage: attempts ? Math.floor(correct * 100 / attempts) : 100 };
    }
  }

  const COLUMNS = ['Oefening', 'Vraag', 'Mijn oplossingen', 'Aantal pogingen', 'Resultaat'];

  function resultText(exercise) {
    if (exercise.tries.length === 0) return 'Niet gemaakt';
    return isSolved(exercise) ? 'Goed' : 'Fout';
  }

  const toRow = x => [x.description, x.question, x.tries.join(', '), x.tries.length, resultText(x)];

  // No quoting needed: no value can contain a semicolon, quote or line break.
  const toCsv = exercises =>
    '\uFEFF' + [COLUMNS, ...exercises.map(toRow)].map(row => row.join(';') + '\r\n').join('');

  globalThis.Rekenen = { ALL_TABLES, COLUMNS, LABELS, Session, createExercise, isSolved, toCsv, toRow, usesTables };
})();
