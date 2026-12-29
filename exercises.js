// A classic script rather than a module, so index.html also works when opened by double-click.
(() => {
  'use strict';

  const ALL_TABLES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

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

  const tablesText = tables => tables.length === ALL_TABLES.length ? '1-10' : tables.join(', ');

  function createTableExercise(type, tables, texts) {
    const table = tables[random(0, tables.length - 1)];
    const factor = random(1, 10);
    const description = `${texts.labels[type]} ${tablesText(tables)}`;
    return type === 'multiply'
      ? { description, question: `${table} ${texts.multiplySign} ${factor} =`, solution: table * factor, tries: [] }
      : { description, question: `${table * factor} ${texts.divideSign} ${table} =`, solution: factor, tries: [] };
  }

  function createExercise(type, { tables, bridge }, texts) {
    if (usesTables(type)) return createTableExercise(type, tables, texts);

    const [a, b] = NUMBERS[type](bridge);
    const adding = type.includes('+');
    return {
      description: texts.labels[type] + (bridge ? ` ${texts.withBridge}` : ''),
      question: `${a} ${adding ? '+' : '-'} ${b} =`,
      solution: adding ? a + b : a - b,
      tries: [],
    };
  }

  const isSolved = exercise => exercise.tries.includes(exercise.solution);

  class Session {
    exercises = [];

    constructor(texts) {
      this.texts = texts;
    }

    next(type, options) {
      if (usesTables(type) && options.tables.length === 0) return null;

      let exercise;
      for (let draws = 0; draws < 20; draws++) {
        exercise = createExercise(type, options, this.texts);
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

    get answered() {
      return this.exercises.filter(x => x.tries.length > 0);
    }

    get score() {
      const correct = this.exercises.filter(isSolved).length;
      const attempts = this.exercises.reduce((sum, x) => sum + x.tries.length, 0);
      return { correct, attempts, percentage: attempts ? Math.floor(correct * 100 / attempts) : 0 };
    }
  }

  const toRow = (x, texts) =>
    [x.description, x.question, x.tries.join(', '), x.tries.length, isSolved(x) ? texts.right : texts.wrong];

  // Only the separator needs quoting: no value can contain a quote or line break.
  function toCsv(exercises, texts) {
    const cell = value => String(value).includes(texts.separator) ? `"${value}"` : value;
    const rows = [texts.columns, ...exercises.map(x => toRow(x, texts))];
    return '\uFEFF' + rows.map(row => row.map(cell).join(texts.separator) + '\r\n').join('');
  }

  globalThis.Rekenen = { ALL_TABLES, Session, createExercise, isSolved, tablesText, toCsv, toRow, usesTables };
})();
