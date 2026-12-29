'use strict';

const isDate = require('lodash.isdate');
const isEmpty = require('lodash.isempty');
const isPlainObject = require('lodash.isplainobject');
const strftime = require('strftime');

/**
 * @typedef {object} Options
 * @property {number} [indent] Number of spaces for indentation.
 * @property {boolean} [newlineAfterSection] Whether or not to output a newline
 *   after the last pair in a hash if that hash wasn't empty.
 */

/**
 * @param {unknown} obj
 * @returns {string}
 */
function format(obj) {
  return isDate(obj) ? strftime('%FT%TZ', obj) : JSON.stringify(obj);
}

/**
 * @param {unknown} value
 * @returns {value is object[]}
 */
function isArrayOfTables(value) {
  return Array.isArray(value) && isPlainObject(value[0]);
}

/**
 * @param {string} key
 * @returns {string}
 */
function escapeKey(key) {
  return /^[a-zA-Z0-9-_]*$/.test(key) ? key : `"${key}"`;
}

/**
 * @param {string} prefix
 * @param {string} key
 * @returns {string}
 */
function joinKeys(prefix, key) {
  return isEmpty(prefix) ? escapeKey(key) : `${prefix}.${escapeKey(key)}`;
}

/**
 * @param {object} hash
 * @param {Options} options
 * @returns {string}
 */
module.exports = (hash, options = {}) => {
  /**
   * @param {object} hash
   * @param {string} prefix
   * @param {boolean} [isArrayElement] Whether `hash` belongs to an array of
   *   tables, in which case its header was already written.
   * @returns {void}
   */
  function visit(hash, prefix, isArrayElement = false) {
    /** @type {[string, object][]} */
    const nestedPairs = [];

    /** @type {[string, object[]][]} */
    const tableArrayPairs = [];

    /** @type {[string, unknown][]} */
    const simplePairs = [];
    const indentStr = ''.padStart(options.indent || 0, ' ');

    for (const key of Object.keys(hash)) {
      // @ts-expect-error
      const value = hash[key];

      if (value === undefined) {
        throw new TypeError(
          `Cannot convert \`undefined\` at key "${key}" to TOML.`
        );
      }

      if (value === null) {
        throw new TypeError(`Cannot convert \`null\` at key "${key}" to TOML.`);
      }

      if (
        Array.isArray(value) &&
        value.length > value.filter(() => true).length
      ) {
        throw new TypeError(
          `Cannot convert sparse array at key "${key}" to TOML.`
        );
      }

      if (isPlainObject(value)) {
        nestedPairs.push([key, value]);
      } else if (isArrayOfTables(value)) {
        tableArrayPairs.push([key, value]);
      } else {
        simplePairs.push([key, value]);
      }
    }

    if (!(isEmpty(prefix) || isEmpty(simplePairs) || isArrayElement)) {
      toml += `[${prefix}]\n`;
    }

    for (const [key, value] of simplePairs) {
      toml += `${indentStr}${escapeKey(key)} = ${format(value)}\n`;
    }

    if (!isEmpty(simplePairs) && options.newlineAfterSection) {
      toml += '\n';
    }

    for (const [key, tables] of tableArrayPairs) {
      const path = joinKeys(prefix, key);

      for (const table of tables) {
        toml += `[[${path}]]\n`;
        visit(table, path, true);
      }
    }

    for (const [key, value] of nestedPairs) {
      visit(value, joinKeys(prefix, key));
    }
  }

  let toml = '';

  visit(hash, '');

  return toml;
};
