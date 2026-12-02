import { parseDecimal, parseSize } from './helpers.js';
import { convertToUnsigned, convertToSigned } from './integerConversion.js';
import { sequentialMultiply, nonRestoringDivide, MAX_SUPPORTED_BITS } from './integerArithmetic.js';

// shortcut: caps Convert so a huge size cannot freeze the page, raise if larger sizes are needed
const MAX_CONVERT_BITS = 4096;

const $ = (id) => document.getElementById(id);

function card(title, body) {
    return `<div class="card"><h3>${title}</h3>${body}</div>`;
}

// textContent, so error messages are never parsed as HTML
function showError(out, message) {
    const el = document.createElement('div');
    el.className = 'err';
    el.setAttribute('role', 'alert');
    el.textContent = message;
    out.append(el);
}

// Bolds the bits that differ from the previous step
function markChanges(bits, previous) {
    if (!previous || previous.length !== bits.length) return bits;
    return [...bits].map((bit, i) => (bit === previous[i] ? bit : `<b>${bit}</b>`)).join('');
}

function stepTable(steps) {
    const rows = steps.map((s, i) => `<tr>
        <td>${s.step}</td>
        <td>${s.action}</td>
        <td class="r">${markChanges(s.A, steps[i - 1]?.A)}</td>
        <td class="r">${markChanges(s.Q, steps[i - 1]?.Q)}</td>
        <td class="r">${s.M}</td>
        <td>${s.count}</td>
        <td class="n">${s.note}</td>
    </tr>`);
    const head = ['Step', 'Action', 'A', 'Q', 'M', 'Count', 'Note'].map((h) => `<th scope="col">${h}</th>`).join('');
    return `<div class="scroll"><table><thead><tr>${head}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}

function value(binary, decimal) {
    return `<div class="bits">${binary}</div><div class="meta">Decimal: ${decimal}</div>`;
}

function operandCards(inputs) {
    return Object.entries(inputs)
        .map(([name, o]) => card(name[0].toUpperCase() + name.slice(1), value(o.binary, o.decimalString)))
        .join('');
}

// Clears old output, runs the process and shows any error it throws
function onClick(buttonId, outId, process) {
    const button = $(buttonId);
    if (!button) return;
    const out = $(outId);

    // Edited inputs no longer match the shown result
    button.form.addEventListener('input', () => out.replaceChildren());
    button.addEventListener('click', (event) => {
        event.preventDefault();
        out.replaceChildren();
        try {
            process(out);
        } catch (err) {
            showError(out, err.message);
        }
    });
}

onClick('c-go', 'c-out', (out) => {
    const num = parseDecimal($('c-n').value);
    const size = parseSize($('c-b').value, MAX_CONVERT_BITS);

    // Checked separately: a value can fit one representation but not the other
    for (const [title, convert] of [['Unsigned', convertToUnsigned], ['Signed (two’s complement)', convertToSigned]]) {
        try {
            out.insertAdjacentHTML('beforeend', card(title, `<div class="bits">${convert(num, size).join('')}</div>`));
        } catch (err) {
            showError(out, err.message);
        }
    }
});

onClick('m-go', 'm-out', (out) => {
    const { inputs, steps, result } = sequentialMultiply($('m-a').value, $('m-b').value, parseSize($('m-s').value, MAX_SUPPORTED_BITS));
    out.innerHTML = operandCards(inputs)
        + card('Steps', stepTable(steps))
        + card('Product', value(result.binary, result.decimalString));
});

onClick('d-go', 'd-out', (out) => {
    const { inputs, steps, result } = nonRestoringDivide($('d-a').value, $('d-b').value, parseSize($('d-s').value, MAX_SUPPORTED_BITS));
    const overflow = result.overflow
        ? `<p class="warn">Overflow: the quotient needs ${result.quotient.bitWidth} bits.</p>`
        : '';
    out.innerHTML = operandCards(inputs)
        + card('Steps', stepTable(steps))
        + card('Quotient', value(result.quotient.binary, result.quotient.decimalString) + overflow)
        + card('Remainder', value(result.remainder.binary, result.remainder.decimalString));
});
