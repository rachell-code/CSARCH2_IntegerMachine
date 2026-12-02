// Run: node tests/selfcheck.mjs
import assert from 'node:assert';
import { parseDecimal, parseSize } from '../src/js/helpers.js';
import { convertToUnsigned, convertToSigned } from '../src/js/integerConversion.js';
import { sequentialMultiply, nonRestoringDivide } from '../src/js/integerArithmetic.js';

for (const bad of ['', ' ', '1.5', 'abc', '0x1F', '1e3']) assert.throws(() => parseDecimal(bad));
for (const bad of ['', '1', '-8', '2.5', '4097', '1e1']) assert.throws(() => parseSize(bad));
assert.equal(parseDecimal(' -13 '), -13n);
assert.equal(parseSize('128'), 128);

// Conversion, including just outside each range
for (const size of [2, 5, 8]) {
    for (let n = -(2 ** size) - 1; n <= 2 ** size + 1; n++) {
        if (n >= 0 && n < 2 ** size) assert.equal(convertToUnsigned(n, size).join(''), n.toString(2).padStart(size, '0'));
        else assert.throws(() => convertToUnsigned(n, size), RangeError);

        if (n >= -(2 ** (size - 1)) && n < 2 ** (size - 1)) {
            assert.equal(convertToSigned(n, size).join(''), BigInt.asUintN(size, BigInt(n)).toString(2).padStart(size, '0'));
        } else assert.throws(() => convertToSigned(n, size), RangeError);
    }
}
// 64 and beyond
for (const size of [64, 128, 4096]) {
    const min = -(1n << BigInt(size - 1));
    assert.equal(convertToSigned(min, size).join(''), '1' + '0'.repeat(size - 1));
    assert.throws(() => convertToSigned(min - 1n, size), RangeError);
    assert.equal(convertToSigned(-1n, size).join(''), '1'.repeat(size));
    assert.equal(convertToUnsigned((1n << BigInt(size)) - 1n, size).join(''), '1'.repeat(size));
}

// Every 4-bit operand pair
for (let a = -8; a < 8; a++) {
    for (let b = -8; b < 8; b++) {
        const product = sequentialMultiply(a, b, 4).result;
        assert.equal(BigInt(product.decimalString), BigInt(a * b));
        assert.equal(BigInt.asIntN(8, BigInt('0b' + product.binary)), BigInt(a * b));
        if (b === 0) {
            assert.throws(() => nonRestoringDivide(a, b, 4), RangeError);
            continue;
        }
        const { quotient, remainder } = nonRestoringDivide(a, b, 4).result;
        assert.equal(BigInt(quotient.decimalString), BigInt(a) / BigInt(b));
        assert.equal(BigInt(remainder.decimalString), BigInt(a) % BigInt(b));
    }
}
assert.equal(sequentialMultiply('0b1101', -3, 4).result.decimal, 9);
assert.throws(() => sequentialMultiply(13, 1, 4), RangeError);
console.log('All checks passed');
