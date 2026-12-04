/**
 * Automated testing for correctness 
 * 
 * The expected answer is computed with JavaScript's BigInt arithmetic, the outputs from the app
 * are then compared to the expected answer.
 *
 * tests possible inputs as well as special cases (edge cases, etc.)
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { parseDecimal, parseSize } from '../src/js/helpers.js';
import { convertToUnsigned, convertToSigned } from '../src/js/integerConversion.js';
import { sequentialMultiply, nonRestoringDivide, MAX_SUPPORTED_BITS } from '../src/js/integerArithmetic.js';

const MAX_CONVERT_BITS = 4096;

function bitsOf(v, w) {
  const m = 1n << BigInt(w);
  return (((v % m) + m) % m).toString(2).padStart(w, '0');
}

const signedMin = (w) => -(1n << BigInt(w - 1));
const signedMax = (w) => (1n << BigInt(w - 1)) - 1n;
const unsignedMax = (w) => (1n << BigInt(w)) - 1n;
const abs = (v) => (v < 0n ? -v : v);

function* signedValues(w) {
  for (let v = signedMin(w); v <= signedMax(w); v++) yield v;
}

const str = (bitArray) => bitArray.join('');

describe('Exhaustive testing with all inputs', () => {
  test('conversion: every value from below signed min to above unsigned max, sizes 2-8', () => {
    let checked = 0;

    for (let w = 2; w <= 8; w++) {
      for (let v = signedMin(w) - 1n; v <= unsignedMax(w) + 1n; v++) {
        const fitsUnsigned = v >= 0n && v <= unsignedMax(w);
        const fitsSigned = v >= signedMin(w) && v <= signedMax(w);

        if (fitsUnsigned) {
          assert.equal(str(convertToUnsigned(v, w)), bitsOf(v, w), `unsigned ${v} @ ${w} bits`);
        }
        else {
          assert.throws(() => convertToUnsigned(v, w), RangeError, `unsigned ${v} @ ${w} bits should be rejected`);
        }

        if (fitsSigned) {
          assert.equal(str(convertToSigned(v, w)), bitsOf(v, w), `signed ${v} @ ${w} bits`);
        }
        else {
          assert.throws(() => convertToSigned(v, w), RangeError, `signed ${v} @ ${w} bits should be rejected`);
        }

        checked++;
      }
    }

    assert.ok(checked > 0);
  });

  const forms = {
    'decimal x decimal': (a, b, w) => [a.toString(), b.toString()],
    'binary x binary': (a, b, w) => ['0b' + bitsOf(a, w), '0b' + bitsOf(b, w)],
    'decimal x binary': (a, b, w) => [a.toString(), '0b' + bitsOf(b, w)]
  };

  for (const [formName, makeInputs] of Object.entries(forms)) {
    test(`multiplication: every operand pair, sizes 2-6 (${formName})`, () => {
      for (let w = 2; w <= 6; w++) {
        for (const a of signedValues(w)) {
          for (const b of signedValues(w)) {
            const [x, y] = makeInputs(a, b, w);
            const r = sequentialMultiply(x, y, w);
            const label = `${x} * ${y} @ ${w} bits`;

            assert.equal(r.result.decimalString, (a * b).toString(), label);
            assert.equal(r.result.binary, bitsOf(a * b, 2 * w), label);
            assert.equal(r.result.overflow, false, label);

            assert.equal(r.steps.length, 2 * w + 2, `${label}: step count`);
            const last = r.steps[r.steps.length - 1];
            const aq = BigInt('0b' + last.A + last.Q) & unsignedMax(2 * w);
            assert.equal(aq, abs(a * b), `${label}: final A:Q`);
          }
        }
      }
    });

    test(`division: every operand pair, sizes 2-6 (${formName})`, () => {
      for (let w = 2; w <= 6; w++) {
        for (const a of signedValues(w)) {
          for (const b of signedValues(w)) {
            if (b === 0n) continue;
            const [x, y] = makeInputs(a, b, w);
            const r = nonRestoringDivide(x, y, w);
            const label = `${x} / ${y} @ ${w} bits`;

            const q = a / b;
            const rem = a % b;
            const overflow = q > signedMax(w);

            assert.equal(r.result.quotient.decimalString, q.toString(), `${label}: quotient`);
            assert.equal(r.result.remainder.decimalString, rem.toString(), `${label}: remainder`);
            assert.equal(r.result.quotient.binary, bitsOf(q, overflow ? w + 1 : w), `${label}: quotient bits`);
            assert.equal(r.result.remainder.binary, bitsOf(rem, w), `${label}: remainder bits`);
            assert.equal(r.result.overflow, overflow, `${label}: overflow flag`);

            assert.equal(r.steps.length, w + 3, `${label}: step count`);
            const last = r.steps[r.steps.length - 1];
            assert.equal(last.Q, r.result.quotient.binary, `${label}: final Q row`);
            assert.equal(last.A, r.result.remainder.binary, `${label}: final A row`);
          }
        }
      }
    });
  }
});



describe('conversion at large sizes', () => {
  const TWO_53_PLUS_1 = 9007199254740993n; // the first integer that a normal JS Number cannot hold

  for (const w of [16, 32, 63, 64, 65, 128]) {
    test(`${w}-bit boundaries`, () => {
      const cases = [
        [0n, true, true],
        [1n, true, true],
        [-1n, false, true],
        [signedMax(w), true, true],
        [signedMax(w) + 1n, true, false],
        [signedMin(w), false, true],
        [signedMin(w) - 1n, false, false],
        [unsignedMax(w), true, false],
        [unsignedMax(w) + 1n, false, false],
        [TWO_53_PLUS_1, TWO_53_PLUS_1 <= unsignedMax(w), TWO_53_PLUS_1 <= signedMax(w)],
        [-TWO_53_PLUS_1, false, -TWO_53_PLUS_1 >= signedMin(w)]
      ];

      for (const [v, okU, okS] of cases) {
        const parsed = parseDecimal(v.toString());
        if (okU) assert.equal(str(convertToUnsigned(parsed, w)), bitsOf(v, w), `unsigned ${v}`);
        else assert.throws(() => convertToUnsigned(parsed, w), RangeError, `unsigned ${v}`);
        
        if (okS) assert.equal(str(convertToSigned(parsed, w)), bitsOf(v, w), `signed ${v}`);
        else assert.throws(() => convertToSigned(parsed, w), RangeError, `signed ${v}`);
      }
    });
  }

  test('4096-bit (largest size conversion page allows)', () => {
    const w = MAX_CONVERT_BITS;
    assert.equal(str(convertToUnsigned(unsignedMax(w), w)), '1'.repeat(w));
    assert.equal(str(convertToSigned(signedMin(w), w)), '1' + '0'.repeat(w - 1));
    assert.equal(str(convertToSigned(-1n, w)), '1'.repeat(w));
    assert.throws(() => convertToUnsigned(unsignedMax(w) + 1n, w), RangeError);
  });

  test('known small values written out by hand', () => {
    assert.equal(str(convertToUnsigned(13n, 8)), '00001101');
    assert.equal(str(convertToSigned(13n, 8)), '00001101');
    assert.equal(str(convertToSigned(-13n, 8)), '11110011');
    assert.throws(() => convertToUnsigned(-13n, 8), RangeError);
    assert.equal(str(convertToUnsigned(12n, 4)), '1100');
    assert.throws(() => convertToSigned(12n, 4), RangeError); // unsigned only
    assert.equal(str(convertToSigned(-2n, 2)), '10'); // smallest size
  });
});

describe('64-bit arithmetic extreme values', () => {
  const w = 64;
  const MIN = signedMin(w);
  const MAX = signedMax(w);

  const mulCases = [
    [MAX, MAX],
    [MIN, MIN],
    [MIN, -1n],
    [MIN, MAX],
    [123456789012345678n, -987654321n]
  ];
  for (const [a, b] of mulCases) {
    test(`multiply ${a} * ${b}`, () => {
      const r = sequentialMultiply(a.toString(), b.toString(), w);
      assert.equal(r.result.decimalString, (a * b).toString());
      assert.equal(r.result.binary, bitsOf(a * b, 2 * w));
    });
  }

  test('divide MIN / -1 reports overflow, quotient needs 65 bits', () => {
    const r = nonRestoringDivide(MIN.toString(), '-1', w);
    assert.equal(r.result.overflow, true);
    assert.equal(r.result.quotient.decimalString, (-MIN).toString());
    assert.equal(r.result.quotient.bitWidth, 65);
    assert.equal(r.result.remainder.decimalString, '0');
  });

  const divCases = [
    [MAX, 1n],
    [MAX, 7n],
    [MIN, 3n],
    [MIN, MAX],
    [123456789012345678n, -987654321n]
  ];
  for (const [a, b] of divCases) {
    test(`divide ${a} / ${b}`, () => {
      const r = nonRestoringDivide(a.toString(), b.toString(), w);
      assert.equal(r.result.quotient.decimalString, (a / b).toString());
      assert.equal(r.result.remainder.decimalString, (a % b).toString());
    });
  }
});

describe('division special cases', () => {
  test('divide by zero is rejected', () => {
    assert.throws(() => nonRestoringDivide('7', '0', 4), /zero/i);
    assert.throws(() => nonRestoringDivide('7', '0b0000', 4), /zero/i);
  });

  test('dividend of 0', () => {
    const r = nonRestoringDivide('0', '5', 4);
    assert.equal(r.result.quotient.decimalString, '0');
    assert.equal(r.result.remainder.decimalString, '0');
  });

  test('dividend smaller than divisor: 3 / 7 = 0 r 3', () => {
    const r = nonRestoringDivide('3', '7', 4);
    assert.equal(r.result.quotient.decimalString, '0');
    assert.equal(r.result.remainder.decimalString, '3');
  });

  test('exact division: 12 / 4 = 3 r 0', () => {
    const r = nonRestoringDivide('12', '4', 5);
    assert.equal(r.result.quotient.decimalString, '3');
    assert.equal(r.result.remainder.decimalString, '0');
  });

  test('remainder takes the dividend sign: -7 / 2 = -3 r -1', () => {
    const r = nonRestoringDivide('-7', '2', 4);
    assert.equal(r.result.quotient.decimalString, '-3');
    assert.equal(r.result.remainder.decimalString, '-1');
  });

  test('7 / -2 = -3 r 1', () => {
    const r = nonRestoringDivide('7', '-2', 4);
    assert.equal(r.result.quotient.decimalString, '-3');
    assert.equal(r.result.remainder.decimalString, '1');
  });
});

describe('input handling (data size)', () => {
  test('valid sizes are accepted', () => {
    assert.equal(parseSize('2', MAX_SUPPORTED_BITS), 2);
    assert.equal(parseSize('64', MAX_SUPPORTED_BITS), 64);
    assert.equal(parseSize(' 8 ', MAX_SUPPORTED_BITS), 8);
    assert.equal(parseSize('4096', MAX_CONVERT_BITS), 4096);
  });

  for (const [text, max] of [
    ['1', MAX_SUPPORTED_BITS],
    ['0', MAX_SUPPORTED_BITS],
    ['65', MAX_SUPPORTED_BITS],
    ['4097', MAX_CONVERT_BITS],
    ['8.0', MAX_SUPPORTED_BITS],
    ['-8', MAX_SUPPORTED_BITS],
    ['abc', MAX_SUPPORTED_BITS],
    ['', MAX_SUPPORTED_BITS]
  ]) {
    test(`size "${text}" is rejected (max ${max})`, () => {
      assert.throws(() => parseSize(text, max), RangeError);
    });
  }
});

describe('input handling (numbers)', () => {
  test('accepted decimal forms', () => {
    assert.equal(parseDecimal('+5'), 5n);
    assert.equal(parseDecimal('-0'), 0n);
    assert.equal(parseDecimal(' 7 '), 7n);
    assert.equal(sequentialMultiply(' 7 ', '+2', 5).result.decimalString, '14');
  });

  for (const text of ['3.5', '1e3', '', 'abc', '0x1F', '--5']) {
    test(`decimal "${text}" is rejected on the Convert page`, () => {
      assert.throws(() => parseDecimal(text), TypeError);
    });
    test(`operand "${text}" is rejected on Mult/Div`, () => {
      assert.throws(() => sequentialMultiply(text, '1', 8), TypeError);
      assert.throws(() => nonRestoringDivide(text, '1', 8), TypeError);
    });
  }

  test('"-0b11" is rejected', () => {
    assert.throws(() => sequentialMultiply('-0b11', '1', 4), TypeError);
  });

  test('binary is read as two\'s complement at its own length', () => {
    assert.equal(sequentialMultiply('0b1101', '1', 4).result.decimalString, '-3');
    assert.equal(sequentialMultiply('0b1101', '1', 8).result.decimalString, '-3');
    assert.equal(sequentialMultiply('0b01101', '1', 8).result.decimalString, '13');
  });

  test('binary operand too large for the data size is rejected', () => {
    assert.throws(() => sequentialMultiply('0b01101', '1', 4), RangeError);
    assert.throws(() => nonRestoringDivide('0b01101', '1', 4), RangeError);
  });

  test('binary typed without the 0b prefix is read as decimal', () => {
    assert.throws(() => sequentialMultiply('1101', '1', 4), RangeError);
  });

  test('decimal operand out of range is rejected', () => {
    assert.throws(() => sequentialMultiply('8', '1', 4), RangeError);
    assert.throws(() => sequentialMultiply('-9', '1', 4), RangeError);
    assert.throws(() => nonRestoringDivide('1', '8', 4), RangeError);
  });
});
