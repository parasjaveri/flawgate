/**
 * FlawGate Declarative Pack DSL (`core/dsl.mjs`)
 * Safe recursive-descent expression parser, evaluator, validator, and compiler
 * for *.flawgate.json domain packs (no dynamic code execution).
 *
 * Zero runtime dependencies, zero filesystem imports — runs identically in
 * Node >=18, Cloudflare Workers, and browsers.
 */

import { round as engineRound } from './engine.mjs';
import { validatePack, VALID_CATEGORIES, VALID_SEVERITIES } from './schema.mjs';

export const DSL_VERSION = '1.0.0';

const MAX_EXPR_LENGTH = 2048;
const MAX_TOKENS = 512;
const MAX_DEPTH = 64;

const FORBIDDEN_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  '__defineGetter__',
  '__defineSetter__',
  '__lookupGetter__',
  '__lookupSetter__',
]);

const VALID_INPUT_TYPES = new Set(['number', 'string', 'boolean', 'enum']);
const SAFE_IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const KEBAB_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isFiniteNumber(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function isNullish(v) {
  return v === null || v === undefined;
}

const BUILTIN_FUNCTIONS = new Map([
  [
    'min',
    (args) => {
      if (args.length < 1) throw new Error('min() requires at least 1 argument.');
      for (const a of args) {
        if (!isFiniteNumber(a)) return null;
      }
      return Math.min(...args);
    },
  ],
  [
    'max',
    (args) => {
      if (args.length < 1) throw new Error('max() requires at least 1 argument.');
      for (const a of args) {
        if (!isFiniteNumber(a)) return null;
      }
      return Math.max(...args);
    },
  ],
  [
    'abs',
    (args) => {
      if (args.length !== 1) throw new Error('abs() requires exactly 1 argument.');
      return isFiniteNumber(args[0]) ? Math.abs(args[0]) : null;
    },
  ],
  [
    'round',
    (args) => {
      if (args.length < 1 || args.length > 2) {
        throw new Error('round() requires 1 or 2 arguments.');
      }
      const val = args[0];
      const dec = args.length === 2 ? args[1] : 0;
      if (!isFiniteNumber(val) || !isFiniteNumber(dec)) return null;
      const clampedDec = Math.max(0, Math.min(12, Math.trunc(dec)));
      return engineRound(val, clampedDec);
    },
  ],
  [
    'floor',
    (args) => {
      if (args.length !== 1) throw new Error('floor() requires exactly 1 argument.');
      return isFiniteNumber(args[0]) ? Math.floor(args[0]) : null;
    },
  ],
  [
    'ceil',
    (args) => {
      if (args.length !== 1) throw new Error('ceil() requires exactly 1 argument.');
      return isFiniteNumber(args[0]) ? Math.ceil(args[0]) : null;
    },
  ],
  [
    'clamp',
    (args) => {
      if (args.length !== 3) throw new Error('clamp() requires exactly 3 arguments (value, min, max).');
      const [val, lo, hi] = args;
      if (!isFiniteNumber(val) || !isFiniteNumber(lo) || !isFiniteNumber(hi)) return null;
      return Math.min(Math.max(val, lo), hi);
    },
  ],
  [
    'pow',
    (args) => {
      if (args.length !== 2) throw new Error('pow() requires exactly 2 arguments (base, exp).');
      const [base, exp] = args;
      if (!isFiniteNumber(base) || !isFiniteNumber(exp)) return null;
      const out = Math.pow(base, exp);
      return Number.isFinite(out) ? out : null;
    },
  ],
]);

export const ALLOWED_FUNCTIONS = Object.freeze([...BUILTIN_FUNCTIONS.keys()]);

/**
 * Tokenize a DSL expression safely without regex catastrophic backtracking.
 *
 * @param {string} source
 * @returns {Array<{ type: string, value: unknown, pos: number }>}
 */
function tokenize(source) {
  if (typeof source !== 'string') {
    throw new Error('Expression must be a string.');
  }
  if (source.length > MAX_EXPR_LENGTH) {
    throw new Error(`Expression exceeds max length (${MAX_EXPR_LENGTH} chars).`);
  }

  const tokens = [];
  let i = 0;
  const len = source.length;

  const push = (type, value, pos) => {
    if (tokens.length >= MAX_TOKENS) {
      throw new Error(`Expression exceeds max token limit (${MAX_TOKENS}).`);
    }
    tokens.push({ type, value, pos });
  };

  while (i < len) {
    const ch = source[i];

    // Whitespace
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i += 1;
      continue;
    }

    const start = i;

    // Two-character operators
    const two = source.slice(i, i + 2);
    if (two === '==' || two === '!=' || two === '>=' || two === '<=' || two === '&&' || two === '||') {
      push('OP', two, start);
      i += 2;
      continue;
    }

    // Single-character operators and punctuation
    if ('+-*/%^><!?:(),.'.includes(ch)) {
      const type =
        ch === '('
          ? 'LPAREN'
          : ch === ')'
            ? 'RPAREN'
            : ch === ','
              ? 'COMMA'
              : ch === '.'
                ? 'DOT'
                : ch === '?'
                  ? 'QUESTION'
                  : ch === ':'
                    ? 'COLON'
                    : 'OP';
      push(type, ch, start);
      i += 1;
      continue;
    }

    // String literal ('...' or "...")
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      let str = '';
      let closed = false;
      while (i < len) {
        const c = source[i];
        if (c === '\\') {
          i += 1;
          if (i >= len) throw new Error(`Unterminated escape in string at position ${start}.`);
          const esc = source[i];
          if (esc === 'n') str += '\n';
          else if (esc === 't') str += '\t';
          else if (esc === 'r') str += '\r';
          else if (esc === '\\') str += '\\';
          else if (esc === quote) str += quote;
          else str += esc;
          i += 1;
          continue;
        }
        if (c === quote) {
          closed = true;
          i += 1;
          break;
        }
        str += c;
        i += 1;
      }
      if (!closed) {
        throw new Error(`Unterminated string literal at position ${start}.`);
      }
      push('STRING', str, start);
      continue;
    }

    // Number literal (integer, decimal, optional exponent)
    if ((ch >= '0' && ch <= '9') || (ch === '.' && i + 1 < len && source[i + 1] >= '0' && source[i + 1] <= '9')) {
      let hasDot = false;
      while (i < len && ((source[i] >= '0' && source[i] <= '9') || (source[i] === '.' && !hasDot))) {
        if (source[i] === '.') hasDot = true;
        i += 1;
      }
      if (i < len && (source[i] === 'e' || source[i] === 'E')) {
        const expStart = i;
        i += 1;
        if (i < len && (source[i] === '+' || source[i] === '-')) i += 1;
        let expDigits = 0;
        while (i < len && source[i] >= '0' && source[i] <= '9') {
          expDigits += 1;
          i += 1;
        }
        if (expDigits === 0) {
          throw new Error(`Invalid numeric exponent at position ${expStart}.`);
        }
      }
      const rawNum = source.slice(start, i);
      const parsed = Number(rawNum);
      if (!Number.isFinite(parsed)) {
        throw new Error(`Invalid number "${rawNum}" at position ${start}.`);
      }
      push('NUMBER', parsed, start);
      continue;
    }

    // Identifier / keyword
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_') {
      while (
        i < len &&
        ((source[i] >= 'a' && source[i] <= 'z') ||
          (source[i] >= 'A' && source[i] <= 'Z') ||
          (source[i] >= '0' && source[i] <= '9') ||
          source[i] === '_')
      ) {
        i += 1;
      }
      const ident = source.slice(start, i);
      if (ident === 'true') push('BOOLEAN', true, start);
      else if (ident === 'false') push('BOOLEAN', false, start);
      else if (ident === 'null') push('NULL', null, start);
      else push('IDENT', ident, start);
      continue;
    }

    throw new Error(`Unexpected character "${ch}" at position ${start}.`);
  }

  push('EOF', null, len);
  return tokens;
}

/**
 * Recursive-descent parser turning a DSL expression string into a validated AST.
 *
 * @param {string} source
 * @returns {object} AST node
 */
export function parseExpression(source) {
  const tokens = tokenize(source);
  let pos = 0;
  let depth = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const enter = () => {
    depth += 1;
    if (depth > MAX_DEPTH) {
      throw new Error(`Expression exceeds max nesting depth (${MAX_DEPTH}).`);
    }
  };
  const leave = () => {
    depth -= 1;
  };

  function parseTernary() {
    enter();
    try {
      let node = parseLogicalOr();
      if (peek().type === 'QUESTION') {
        consume();
        const consequent = parseTernary();
        if (peek().type !== 'COLON') {
          throw new Error(`Expected ":" in ternary expression at position ${peek().pos}.`);
        }
        consume();
        const alternate = parseTernary();
        node = { type: 'Ternary', test: node, consequent, alternate };
      }
      return node;
    } finally {
      leave();
    }
  }

  function parseLogicalOr() {
    let node = parseLogicalAnd();
    while (peek().type === 'OP' && peek().value === '||') {
      const op = consume().value;
      const right = parseLogicalAnd();
      node = { type: 'Binary', op, left: node, right };
    }
    return node;
  }

  function parseLogicalAnd() {
    let node = parseEquality();
    while (peek().type === 'OP' && peek().value === '&&') {
      const op = consume().value;
      const right = parseEquality();
      node = { type: 'Binary', op, left: node, right };
    }
    return node;
  }

  function parseEquality() {
    let node = parseComparison();
    while (peek().type === 'OP' && (peek().value === '==' || peek().value === '!=')) {
      const op = consume().value;
      const right = parseComparison();
      node = { type: 'Binary', op, left: node, right };
    }
    return node;
  }

  function parseComparison() {
    let node = parseAdditive();
    while (
      peek().type === 'OP' &&
      (peek().value === '>' || peek().value === '>=' || peek().value === '<' || peek().value === '<=')
    ) {
      const op = consume().value;
      const right = parseAdditive();
      node = { type: 'Binary', op, left: node, right };
    }
    return node;
  }

  function parseAdditive() {
    let node = parseMultiplicative();
    while (peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseMultiplicative();
      node = { type: 'Binary', op, left: node, right };
    }
    return node;
  }

  function parseMultiplicative() {
    let node = parseUnary();
    while (peek().type === 'OP' && (peek().value === '*' || peek().value === '/' || peek().value === '%')) {
      const op = consume().value;
      const right = parseUnary();
      node = { type: 'Binary', op, left: node, right };
    }
    return node;
  }

  function parseUnary() {
    if (peek().type === 'OP' && (peek().value === '-' || peek().value === '+' || peek().value === '!')) {
      enter();
      try {
        const op = consume().value;
        const argument = parseUnary();
        return { type: 'Unary', op, argument };
      } finally {
        leave();
      }
    }
    return parsePower();
  }

  function parsePower() {
    let node = parsePrimary();
    if (peek().type === 'OP' && peek().value === '^') {
      consume();
      const right = parseUnary();
      node = { type: 'Binary', op: '^', left: node, right };
    }
    return node;
  }

  function parsePrimary() {
    const tok = peek();

    if (tok.type === 'NUMBER' || tok.type === 'STRING' || tok.type === 'BOOLEAN' || tok.type === 'NULL') {
      consume();
      return { type: 'Literal', value: tok.value };
    }

    if (tok.type === 'LPAREN') {
      consume();
      const expr = parseTernary();
      if (peek().type !== 'RPAREN') {
        throw new Error(`Expected ")" at position ${peek().pos}.`);
      }
      consume();
      return expr;
    }

    if (tok.type === 'IDENT') {
      consume();
      const name = tok.value;

      if (FORBIDDEN_KEYS.has(name)) {
        throw new Error(`Forbidden identifier "${name}" at position ${tok.pos}.`);
      }

      // Function call: name(arg1, arg2, ...)
      if (peek().type === 'LPAREN') {
        if (!BUILTIN_FUNCTIONS.has(name)) {
          throw new Error(`Disallowed or unknown function "${name}" at position ${tok.pos}.`);
        }
        consume();
        const args = [];
        if (peek().type !== 'RPAREN') {
          args.push(parseTernary());
          while (peek().type === 'COMMA') {
            consume();
            args.push(parseTernary());
          }
        }
        if (peek().type !== 'RPAREN') {
          throw new Error(`Expected ")" after arguments to ${name}() at position ${peek().pos}.`);
        }
        consume();
        return { type: 'Call', name, args };
      }

      // Identifier or dotted path (e.g. inputs.seats, metrics.monthly_emi)
      const path = [name];
      while (peek().type === 'DOT') {
        consume();
        const seg = peek();
        if (seg.type !== 'IDENT') {
          throw new Error(`Expected property identifier after "." at position ${seg.pos}.`);
        }
        if (FORBIDDEN_KEYS.has(seg.value)) {
          throw new Error(`Forbidden property access "${seg.value}" at position ${seg.pos}.`);
        }
        consume();
        path.push(seg.value);
      }
      return { type: 'Identifier', path };
    }

    throw new Error(`Unexpected token "${tok.value ?? tok.type}" at position ${tok.pos}.`);
  }

  const ast = parseTernary();
  if (peek().type !== 'EOF') {
    throw new Error(`Unexpected trailing token "${peek().value ?? peek().type}" at position ${peek().pos}.`);
  }
  return ast;
}

function safeOwnGet(obj, key) {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Forbidden property access "${key}".`);
  }
  if (!obj || typeof obj !== 'object') return undefined;
  if (!Object.prototype.hasOwnProperty.call(obj, key)) return undefined;
  return obj[key];
}

function resolvePath(path, scope) {
  if (!scope || typeof scope !== 'object') return null;

  if (path.length === 1) {
    const key = path[0];
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Forbidden identifier "${key}".`);
    }
    const hasStructured =
      (Object.prototype.hasOwnProperty.call(scope, 'metrics') && scope.metrics && typeof scope.metrics === 'object') ||
      (Object.prototype.hasOwnProperty.call(scope, 'inputs') && scope.inputs && typeof scope.inputs === 'object');

    if (hasStructured) {
      const fromMetrics = safeOwnGet(scope.metrics, key);
      if (fromMetrics !== undefined) return fromMetrics;
      const fromInputs = safeOwnGet(scope.inputs, key);
      if (fromInputs !== undefined) return fromInputs;
    }

    const fromRoot = safeOwnGet(scope, key);
    return fromRoot !== undefined ? fromRoot : null;
  }

  let current = safeOwnGet(scope, path[0]);
  for (let i = 1; i < path.length; i += 1) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return null;
    }
    current = safeOwnGet(current, path[i]);
  }
  return current !== undefined ? current : null;
}

function evalNode(node, scope) {
  switch (node.type) {
    case 'Literal':
      return node.value;

    case 'Identifier':
      return resolvePath(node.path, scope);

    case 'Unary': {
      const val = evalNode(node.argument, scope);
      if (node.op === '!') {
        if (isNullish(val)) return null;
        return !val;
      }
      if (node.op === '-') {
        if (!isFiniteNumber(val)) return null;
        return val === 0 ? 0 : -val;
      }
      if (node.op === '+') {
        return isFiniteNumber(val) ? val : null;
      }
      throw new Error(`Unsupported unary operator "${node.op}".`);
    }

    case 'Call': {
      const fn = BUILTIN_FUNCTIONS.get(node.name);
      if (!fn) {
        throw new Error(`Disallowed or unknown function "${node.name}".`);
      }
      const evaluatedArgs = node.args.map((arg) => evalNode(arg, scope));
      return fn(evaluatedArgs);
    }

    case 'Ternary': {
      const cond = evalNode(node.test, scope);
      if (isNullish(cond)) return null;
      return cond ? evalNode(node.consequent, scope) : evalNode(node.alternate, scope);
    }

    case 'Binary': {
      // Short-circuiting 3-valued logical ops
      if (node.op === '&&') {
        const left = evalNode(node.left, scope);
        if (left === false) return false;
        const right = evalNode(node.right, scope);
        if (right === false) return false;
        if (isNullish(left) || isNullish(right)) return null;
        return Boolean(left && right);
      }

      if (node.op === '||') {
        const left = evalNode(node.left, scope);
        if (left === true) return true;
        const right = evalNode(node.right, scope);
        if (right === true) return true;
        if (isNullish(left) || isNullish(right)) return null;
        return Boolean(left || right);
      }

      const left = evalNode(node.left, scope);
      const right = evalNode(node.right, scope);

      // Equality: explicit null comparison always returns a strict boolean
      if (node.op === '==' || node.op === '!=') {
        const comparesNullLiteral =
          (node.left.type === 'Literal' && node.left.value === null) ||
          (node.right.type === 'Literal' && node.right.value === null);

        if (comparesNullLiteral) {
          const bothNullish = isNullish(left) && isNullish(right);
          return node.op === '==' ? bothNullish : !bothNullish;
        }
        if (isNullish(left) || isNullish(right)) return null;
        return node.op === '==' ? left === right : left !== right;
      }

      // Ordering comparisons
      if (node.op === '>' || node.op === '>=' || node.op === '<' || node.op === '<=') {
        if (!isFiniteNumber(left) || !isFiniteNumber(right)) return null;
        if (node.op === '>') return left > right;
        if (node.op === '>=') return left >= right;
        if (node.op === '<') return left < right;
        return left <= right;
      }

      // String concatenation or numeric addition
      if (node.op === '+') {
        if (isNullish(left) || isNullish(right)) return null;
        if (typeof left === 'string' || typeof right === 'string') {
          return `${left}${right}`;
        }
        if (!isFiniteNumber(left) || !isFiniteNumber(right)) return null;
        const sum = left + right;
        return Number.isFinite(sum) ? sum : null;
      }

      // Numeric arithmetic
      if (!isFiniteNumber(left) || !isFiniteNumber(right)) return null;

      if (node.op === '-') {
        const out = left - right;
        return Number.isFinite(out) ? out : null;
      }
      if (node.op === '*') {
        const out = left * right;
        return Number.isFinite(out) ? out : null;
      }
      if (node.op === '/') {
        if (right === 0) return null;
        const out = left / right;
        return Number.isFinite(out) ? out : null;
      }
      if (node.op === '%') {
        if (right === 0) return null;
        const out = left % right;
        return Number.isFinite(out) ? out : null;
      }
      if (node.op === '^') {
        const out = Math.pow(left, right);
        return Number.isFinite(out) ? out : null;
      }

      throw new Error(`Unsupported binary operator "${node.op}".`);
    }

    default:
      throw new Error(`Unknown AST node type "${node.type}".`);
  }
}

/**
 * Parse and evaluate a safe DSL expression against a scope object.
 *
 * @param {string} expr
 * @param {object} [scope={}]
 * @returns {number | string | boolean | null}
 */
export function evaluateExpression(expr, scope = {}) {
  const ast = parseExpression(expr);
  return evalNode(ast, scope);
}

/**
 * Extract {{...}} expression placeholders from a template string.
 *
 * @param {string} template
 * @returns {string[]}
 */
function extractTemplateExpressions(template) {
  const exprs = [];
  const re = /\{\{([^{}]+)\}\}/g;
  let match;
  while ((match = re.exec(template)) !== null) {
    exprs.push(match[1].trim());
  }
  return exprs;
}

/**
 * Safely interpolate {{expr}} placeholders in a detail/note string using the DSL.
 *
 * @param {string} template
 * @param {object} scope
 * @returns {string}
 */
export function interpolateTemplate(template, scope) {
  if (typeof template !== 'string') return '';
  return template.replace(/\{\{([^{}]+)\}\}/g, (_, rawExpr) => {
    const val = evaluateExpression(rawExpr.trim(), scope);
    if (isNullish(val)) return 'N/A';
    return String(val);
  });
}

/**
 * Validate a declarative *.flawgate.json pack definition.
 * Checks structure, schema rules, input types, and parses every DSL expression
 * so broken or unsafe expressions are caught at load/CLI validation time.
 *
 * @param {unknown} json
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateDeclarativePack(json) {
  const errors = [];

  if (!json || typeof json !== 'object' || Array.isArray(json)) {
    return { valid: false, errors: ['Declarative pack must be a non-null JSON object.'] };
  }

  for (const field of ['id', 'version', 'name', 'category', 'tagline', 'summary']) {
    if (typeof json[field] !== 'string' || !json[field].trim()) {
      errors.push(`Missing required non-empty string field "${field}".`);
    }
  }

  if (typeof json.id === 'string' && !KEBAB_RE.test(json.id)) {
    errors.push(`Pack id "${json.id}" must be lowercase kebab-case.`);
  }

  if (typeof json.category === 'string' && !VALID_CATEGORIES.has(json.category)) {
    errors.push(`Invalid category "${json.category}". Expected one of: ${[...VALID_CATEGORIES].join(', ')}.`);
  }

  if (!Array.isArray(json.keywords) || json.keywords.length < 3) {
    errors.push('Field "keywords" must be an array of at least 3 non-empty strings.');
  } else {
    for (const kw of json.keywords) {
      if (typeof kw !== 'string' || !kw.trim()) {
        errors.push('Every entry in "keywords" must be a non-empty string.');
        break;
      }
    }
  }

  if (!json.archetypes || typeof json.archetypes !== 'object') {
    errors.push('Field "archetypes" must define { optimizer, verifier, skeptic }.');
  } else {
    for (const role of ['optimizer', 'verifier', 'skeptic']) {
      if (typeof json.archetypes[role] !== 'string' || !json.archetypes[role].trim()) {
        errors.push(`Missing required non-empty string "archetypes.${role}".`);
      }
    }
  }

  if (
    json.maxOutputWords !== undefined &&
    (typeof json.maxOutputWords !== 'number' || !Number.isInteger(json.maxOutputWords) || json.maxOutputWords < 50 || json.maxOutputWords > 250)
  ) {
    errors.push('Field "maxOutputWords" must be an integer between 50 and 250.');
  }

  // Inputs validation
  const inputKeys = new Set();
  if (!Array.isArray(json.inputs) || json.inputs.length < 2) {
    errors.push('Field "inputs" must declare at least 2 input definitions.');
  } else {
    json.inputs.forEach((field, idx) => {
      if (!field || typeof field !== 'object') {
        errors.push(`inputs[${idx}] must be an object.`);
        return;
      }
      if (typeof field.key !== 'string' || !SAFE_IDENT_RE.test(field.key) || FORBIDDEN_KEYS.has(field.key)) {
        errors.push(`inputs[${idx}].key "${field.key}" must be a safe identifier.`);
      } else if (inputKeys.has(field.key)) {
        errors.push(`Duplicate input key "${field.key}".`);
      } else {
        inputKeys.add(field.key);
      }
      if (typeof field.label !== 'string' || !field.label.trim()) {
        errors.push(`inputs[${idx}] (${field.key || 'unnamed'}) missing label.`);
      }
      if (!VALID_INPUT_TYPES.has(field.type)) {
        errors.push(`inputs[${idx}] (${field.key || 'unnamed'}) has invalid type "${field.type}".`);
      }
      if (field.type === 'enum' && (!Array.isArray(field.options) || field.options.length < 2)) {
        errors.push(`inputs[${idx}] (${field.key || 'unnamed'}) of type "enum" must provide at least 2 options.`);
      }
    });
  }

  // Metrics validation
  const metricKeys = new Set();
  if (!Array.isArray(json.metrics)) {
    errors.push('Field "metrics" must be an array of derived metric definitions.');
  } else {
    json.metrics.forEach((m, idx) => {
      if (!m || typeof m !== 'object') {
        errors.push(`metrics[${idx}] must be an object.`);
        return;
      }
      if (typeof m.key !== 'string' || !SAFE_IDENT_RE.test(m.key) || FORBIDDEN_KEYS.has(m.key)) {
        errors.push(`metrics[${idx}].key "${m.key}" must be a safe identifier.`);
      } else if (metricKeys.has(m.key)) {
        errors.push(`Duplicate metric key "${m.key}".`);
      } else {
        metricKeys.add(m.key);
      }
      if (typeof m.expr !== 'string' || !m.expr.trim()) {
        errors.push(`metrics[${idx}] (${m.key || 'unnamed'}) missing "expr" string.`);
      } else {
        try {
          parseExpression(m.expr);
        } catch (err) {
          errors.push(`metrics[${idx}] (${m.key || 'unnamed'}) invalid expr: ${err.message}`);
        }
      }
      if (m.when !== undefined) {
        if (typeof m.when !== 'string' || !m.when.trim()) {
          errors.push(`metrics[${idx}] (${m.key || 'unnamed'}) "when" must be a non-empty string.`);
        } else {
          try {
            parseExpression(m.when);
          } catch (err) {
            errors.push(`metrics[${idx}] (${m.key || 'unnamed'}) invalid when: ${err.message}`);
          }
        }
      }
      if (m.round !== undefined && (!Number.isInteger(m.round) || m.round < 0 || m.round > 8)) {
        errors.push(`metrics[${idx}] (${m.key || 'unnamed'}) "round" must be an integer in [0, 8].`);
      }
    });
  }

  // Optional notes validation
  if (json.notes !== undefined) {
    if (!Array.isArray(json.notes)) {
      errors.push('Field "notes" must be an array if provided.');
    } else {
      json.notes.forEach((n, idx) => {
        const text = typeof n === 'string' ? n : n?.text;
        if (typeof text !== 'string' || !text.trim()) {
          errors.push(`notes[${idx}] must be a non-empty string or { text, when? } object.`);
          return;
        }
        for (const expr of extractTemplateExpressions(text)) {
          try {
            parseExpression(expr);
          } catch (err) {
            errors.push(`notes[${idx}] invalid template "{{${expr}}}": ${err.message}`);
          }
        }
        if (typeof n === 'object' && n.when !== undefined) {
          try {
            parseExpression(n.when);
          } catch (err) {
            errors.push(`notes[${idx}] invalid when: ${err.message}`);
          }
        }
      });
    }
  }

  // Thresholds validation
  const thresholdIds = new Set();
  if (!Array.isArray(json.thresholds) || json.thresholds.length < 3) {
    errors.push('Field "thresholds" must define at least 3 red-flag rules.');
  } else {
    json.thresholds.forEach((rule, idx) => {
      if (!rule || typeof rule !== 'object') {
        errors.push(`thresholds[${idx}] must be an object.`);
        return;
      }
      if (typeof rule.id !== 'string' || !KEBAB_RE.test(rule.id)) {
        errors.push(`thresholds[${idx}].id "${rule.id}" must be lowercase kebab-case.`);
      } else if (thresholdIds.has(rule.id)) {
        errors.push(`Duplicate threshold id "${rule.id}".`);
      } else {
        thresholdIds.add(rule.id);
      }
      if (!VALID_SEVERITIES.has(rule.severity)) {
        errors.push(`thresholds[${idx}] (${rule.id || 'unnamed'}) has invalid severity "${rule.severity}".`);
      }
      if (typeof rule.label !== 'string' || !rule.label.trim()) {
        errors.push(`thresholds[${idx}] (${rule.id || 'unnamed'}) missing label.`);
      }
      if (typeof rule.penalty !== 'number' || !Number.isFinite(rule.penalty) || rule.penalty < 0 || rule.penalty > 10) {
        errors.push(`thresholds[${idx}] (${rule.id || 'unnamed'}) penalty must be a number in [0, 10].`);
      }
      if (
        rule.scoreCap !== undefined &&
        (typeof rule.scoreCap !== 'number' || !Number.isFinite(rule.scoreCap) || rule.scoreCap < 0 || rule.scoreCap > 10)
      ) {
        errors.push(`thresholds[${idx}] (${rule.id || 'unnamed'}) scoreCap must be a number in [0, 10].`);
      }
      if (typeof rule.ruleText !== 'string' || !rule.ruleText.trim()) {
        errors.push(`thresholds[${idx}] (${rule.id || 'unnamed'}) missing ruleText.`);
      }
      const condExpr = rule.condition;
      if (typeof condExpr !== 'string' || !condExpr.trim()) {
        errors.push(`thresholds[${idx}] (${rule.id || 'unnamed'}) missing "condition" expression.`);
      } else {
        try {
          parseExpression(condExpr);
        } catch (err) {
          errors.push(`thresholds[${idx}] (${rule.id || 'unnamed'}) invalid condition: ${err.message}`);
        }
      }
      if (rule.when !== undefined) {
        if (typeof rule.when !== 'string' || !rule.when.trim()) {
          errors.push(`thresholds[${idx}] (${rule.id || 'unnamed'}) "when" must be a non-empty string.`);
        } else {
          try {
            parseExpression(rule.when);
          } catch (err) {
            errors.push(`thresholds[${idx}] (${rule.id || 'unnamed'}) invalid when: ${err.message}`);
          }
        }
      }
      if (rule.detail !== undefined) {
        if (typeof rule.detail !== 'string' || !rule.detail.trim()) {
          errors.push(`thresholds[${idx}] (${rule.id || 'unnamed'}) "detail" must be a non-empty string.`);
        } else {
          for (const expr of extractTemplateExpressions(rule.detail)) {
            try {
              parseExpression(expr);
            } catch (err) {
              errors.push(`thresholds[${idx}] (${rule.id || 'unnamed'}) invalid detail "{{${expr}}}": ${err.message}`);
            }
          }
        }
      }
    });
  }

  // Blind spots validation
  if (!Array.isArray(json.blindSpots) || json.blindSpots.length < 2) {
    errors.push('Field "blindSpots" must define at least 2 domain blind spots.');
  } else {
    for (const spot of json.blindSpots) {
      if (typeof spot !== 'string' || !spot.trim()) {
        errors.push('Every entry in "blindSpots" must be a non-empty string.');
        break;
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Compile a declarative *.flawgate.json object into a validated FlawGate runtime pack
 * 100% compatible with core/schema.mjs, core/engine.mjs, and core/compiler.mjs.
 *
 * Pre-parses all metric, note, and threshold ASTs once at compile time for <1ms execution.
 *
 * @param {object} json
 * @returns {object} Validated FlawGate pack
 */
export function compileDeclarativePack(json) {
  const check = validateDeclarativePack(json);
  if (!check.valid) {
    throw new Error(`Invalid declarative pack "${json?.id || 'unknown'}": ${check.errors.join(' | ')}`);
  }

  // Pre-compile metric ASTs
  const compiledMetrics = json.metrics.map((m) => ({
    key: m.key,
    exprAst: parseExpression(m.expr),
    whenAst: m.when ? parseExpression(m.when) : null,
    roundDecimals: m.round,
    hidden: Boolean(m.hidden),
  }));

  // Pre-compile notes
  const compiledNotes = (json.notes || []).map((n) => {
    const text = typeof n === 'string' ? n : n.text;
    const whenAst = typeof n === 'object' && n.when ? parseExpression(n.when) : null;
    return { text, whenAst };
  });

  // Pre-compile threshold ASTs
  const compiledThresholds = json.thresholds.map((rule) => {
    const condAst = parseExpression(rule.condition);
    const whenAst = rule.when ? parseExpression(rule.when) : null;
    const detailTemplate = rule.detail || rule.ruleText;

    const compiledRule = {
      id: rule.id,
      severity: rule.severity,
      label: rule.label,
      penalty: rule.penalty,
      ruleText: rule.ruleText,
      test(ctx) {
        const scope = { inputs: ctx.inputs || {}, metrics: ctx.metrics || {} };
        if (whenAst) {
          const guard = evalNode(whenAst, scope);
          if (!guard) return null;
        }
        const outcome = evalNode(condAst, scope);
        if (isNullish(outcome)) return null;
        const triggered = Boolean(outcome);
        return {
          triggered,
          detail: triggered ? interpolateTemplate(detailTemplate, scope) : rule.ruleText,
        };
      },
    };

    if (typeof rule.scoreCap === 'number') {
      compiledRule.scoreCap = rule.scoreCap;
    }

    return compiledRule;
  });

  const pack = {
    id: json.id,
    version: json.version,
    name: json.name,
    category: json.category,
    tagline: json.tagline,
    summary: json.summary,
    keywords: [...json.keywords],
    maxOutputWords: json.maxOutputWords ?? 250,
    declarative: true,
    archetypes: {
      optimizer: json.archetypes.optimizer,
      verifier: json.archetypes.verifier,
      skeptic: json.archetypes.skeptic,
    },
    inputs: json.inputs.map((field) => ({ ...field })),
    calculate(inputs) {
      const safeInputs = inputs && typeof inputs === 'object' ? inputs : {};
      const evalMetrics = {};
      const publicMetrics = {};
      const scope = { inputs: safeInputs, metrics: evalMetrics };

      for (const m of compiledMetrics) {
        if (m.whenAst) {
          const guard = evalNode(m.whenAst, scope);
          if (!guard) continue;
        }
        let val = evalNode(m.exprAst, scope);
        if (isNullish(val)) continue;
        if (typeof val === 'number') {
          if (!Number.isFinite(val)) continue;
          if (m.roundDecimals !== undefined) {
            val = engineRound(val, m.roundDecimals);
          }
        }
        evalMetrics[m.key] = val;
        if (!m.hidden) {
          publicMetrics[m.key] = val;
        }
      }

      const notes = [];
      for (const note of compiledNotes) {
        if (note.whenAst) {
          const guard = evalNode(note.whenAst, scope);
          if (!guard) continue;
        }
        notes.push(interpolateTemplate(note.text, scope));
      }

      return { metrics: publicMetrics, notes };
    },
    thresholds: compiledThresholds,
    blindSpots: [...json.blindSpots],
  };

  return validatePack(pack);
}
