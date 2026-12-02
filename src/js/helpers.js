/**
 * Converts a POSITIVE decimal number into binary with 
 * the exact number of bits. 
 * 
 * @param {*} num decimal number input (number or BigInt); its absolute value is converted
 * @returns array representing the binary output
 */
export function convertToBinary(num) {
   let binaryOutput = [];
   let binaryStack = [];
   let quotient = BigInt(num);
   if(quotient < 0n) quotient = -quotient;
   let remainder = 0;

   while(quotient >= 2n){
        remainder = Number(quotient % 2n);
        binaryStack.push(remainder);
        quotient = quotient / 2n;
   }

   binaryStack.push(Number(quotient));

   while(binaryStack.length > 0) {
        binaryOutput.push(binaryStack.pop());
   }

   return binaryOutput;
}

/**
 * Appends 0's to the given binary number according to
 * the size.
 * 
 * @param {*} binaryNum array representing the binary
 * input to be appended
 * @param {*} size the intended number of bits
 */
export function appendBits(binaryNum, size) {

     while(binaryNum.length < size) {
          binaryNum.unshift(0);
     }

}

/**
 * Converts a valid binary number to twos complement.
 * 
 * 
 * @param {*} binaryNum array representing the binary input
 * @returns array representing the twos complement output
 */
export function convertToTwosComplement(binaryNum) {
    let twosComplement = [];
    let binaryStack = [...binaryNum]
    let oneFlag = false;
    let oneIndex = 999;
     
     if(!binaryNum.includes(1)) {
          return binaryNum;
     }

     //get the index of the least significant '1' bit
     while(binaryStack.length > 0 && oneFlag === false) {
          if(binaryStack.pop() === 1) {
               oneFlag = true
               oneIndex = binaryStack.length
          }
     }

     //get ones complement until it reaches the last '1' bit (oneIndex)
     let i = 0;
     while(i != oneIndex && oneFlag === true) {
          if(binaryNum[i] === 1) {
               twosComplement.push(0);
          } else {
               twosComplement.push(1);
          }

          i++;
     }
     //copy remaining bits
     while (i < binaryNum.length) {
          twosComplement.push(binaryNum[i]);
          i++;
     }

     return twosComplement;
}

/**
 * Checks if the inputted decimal number is 
 * within the SIGNED range of the given size
 * 
 * 
 * @param {*} num decimal number
 * @param {*} size number of intended bits
 * @returns true if it is within range false if not
 */
export function isWithinSignedRange(num, size) {
      const value = BigInt(num);
      const min = -(1n << (BigInt(size) - 1n));
      const max = (1n << (BigInt(size) - 1n)) - 1n;

     if(value >= min && value <= max) {
          return true;
     }
     return false;
}

/**
 * Checks if the inputted decimal number is 
 * within the UNSIGNED range of the given size
 * 
 * 
 * @param {*} num decimal number
 * @param {*} size number of intended bits
 * @returns true if it is within range false if not
 */
export function isWithinUnsignedRange(num, size) {
    const value = BigInt(num);
    const min = 0n;
    const max = (1n << BigInt(size)) - 1n;

    if(value >= min && value <= max) {
        return true;
     }
    return false;
}

/**
 * Parses a decimal text input.
 *
 * @param {string} text user input
 * @returns BigInt value (throws TypeError if not a whole number)
 */
export function parseDecimal(text) {
     if(!/^[+-]?\d+$/.test(text.trim())) {
          throw new TypeError('Enter a whole decimal number such as 13 or -13.');
     }
     return BigInt(text.trim());
}

/**
 * Parses a data size input.
 *
 * @param {string} text user input
 * @returns number of bits (throws RangeError if invalid)
 */
export function parseSize(text) {
     const size = /^\d+$/.test(text.trim()) ? Number(text) : 0;
     // shortcut: capped at 4096 bits so a huge size cannot freeze the page, raise if larger sizes are needed
     if(size < 2 || size > 4096) {
          throw new RangeError('Data size must be a whole number of bits from 2 to 4096.');
     }
     return size;
}
