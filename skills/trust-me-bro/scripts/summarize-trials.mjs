#!/usr/bin/env node

import assert from 'node:assert/strict';
import fs from 'node:fs';

function readJsonl(file) {
  return fs.readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .filter(line => line.trim())
    .map((line, index) => {
      try {
        return JSON.parse(line);
      } catch (error) {
        throw new Error('Invalid JSON on line ' + (index + 1) + ': ' + error.message);
      }
    });
}

function validate(row, index) {
  for (const field of ['task', 'trial', 'condition', 'passed']) {
    if (!(field in row)) throw new Error('Row ' + (index + 1) + ' is missing ' + field + '.');
  }
  if (!Number.isInteger(row.trial) || row.trial < 1) {
    throw new Error('Row ' + (index + 1) + ' has an invalid trial.');
  }
  if (typeof row.task !== 'string' || !row.task.trim()) {
    throw new Error('Row ' + (index + 1) + ' task must be a non-empty string.');
  }
  if (typeof row.condition !== 'string' || !row.condition.trim()) {
    throw new Error('Row ' + (index + 1) + ' condition must be a non-empty string.');
  }
  if (typeof row.passed !== 'boolean') {
    throw new Error('Row ' + (index + 1) + ' passed must be boolean.');
  }
  for (const field of ['tokens', 'seconds', 'interventions']) {
    if (field in row && (!Number.isFinite(row[field]) || row[field] < 0)) {
      throw new Error('Row ' + (index + 1) + ' ' + field + ' must be finite and nonnegative.');
    }
  }
}

function mean(rows, field) {
  const values = rows.map(row => row[field]).filter(Number.isFinite);
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

function wilson(successes, total) {
  if (!total) return [0, 0];
  const z = 1.96;
  const p = successes / total;
  const denominator = 1 + z * z / total;
  const center = (p + z * z / (2 * total)) / denominator;
  const margin = z * Math.sqrt((p * (1 - p) + z * z / (4 * total)) / total) / denominator;
  return [Math.max(0, center - margin), Math.min(1, center + margin)];
}

function summarize(rows, reference = 'baseline', comparison = 'candidate') {
  if (typeof reference !== 'string' || !reference) {
    throw new Error('Reference condition must be a non-empty string.');
  }
  if (typeof comparison !== 'string' || !comparison || comparison === reference) {
    throw new Error('Comparison condition must be non-empty and differ from the reference.');
  }
  rows.forEach(validate);
  const groups = new Map();
  const pairs = new Map();
  for (const row of rows) {
    if (!groups.has(row.condition)) groups.set(row.condition, []);
    groups.get(row.condition).push(row);

    const task = String(row.task);
    if (!pairs.has(task)) pairs.set(task, new Map());
    const trials = pairs.get(task);
    if (!trials.has(row.trial)) trials.set(row.trial, new Map());
    const conditions = trials.get(row.trial);
    if (conditions.has(row.condition)) {
      throw new Error('Duplicate row for task ' + JSON.stringify(task) +
        ', trial ' + row.trial + ', condition ' + JSON.stringify(row.condition) + '.');
    }
    conditions.set(row.condition, row);
  }

  const conditionEntries = [];
  for (const [condition, items] of groups) {
    const passes = items.filter(item => item.passed).length;
    const interval = wilson(passes, items.length);
    conditionEntries.push([condition, {
      runs: items.length,
      passes,
      pass_rate: passes / items.length,
      wilson_95: interval,
      mean_tokens: mean(items, 'tokens'),
      mean_seconds: mean(items, 'seconds'),
      mean_interventions: mean(items, 'interventions')
    }]);
  }

  const paired = { reference, comparison, comparable: 0, improvements: 0, regressions: 0, ties: 0 };
  for (const [task, trials] of pairs) {
    for (const [trial, conditions] of trials) {
      const missing = [reference, comparison].filter(name => !conditions.has(name));
      if (missing.length) {
        throw new Error('Incomplete pair for task ' + JSON.stringify(task) + ', trial ' + trial +
          ': missing ' + missing.map(name => JSON.stringify(name)).join(', ') + '.');
      }
      const referenced = conditions.get(reference);
      const compared = conditions.get(comparison);
      paired.comparable += 1;
      if (compared.passed && !referenced.passed) paired.improvements += 1;
      else if (!compared.passed && referenced.passed) paired.regressions += 1;
      else paired.ties += 1;
    }
  }
  return { rows: rows.length, conditions: Object.fromEntries(conditionEntries), paired };
}

function percent(value) {
  return (value * 100).toFixed(1) + '%';
}

function number(value, digits) {
  return value === null ? 'n/a' : value.toFixed(digits);
}

function toMarkdown(report) {
  const lines = [
    '# Trust Me, Bro trial summary',
    '',
    '| Condition | Runs | Passes | Pass rate | 95% Wilson | Mean tokens | Mean seconds | Mean interventions |',
    '|---|---:|---:|---:|---:|---:|---:|---:|'
  ];
  for (const [name, result] of Object.entries(report.conditions)) {
    lines.push(
      '| ' + name +
      ' | ' + result.runs +
      ' | ' + result.passes +
      ' | ' + percent(result.pass_rate) +
      ' | ' + percent(result.wilson_95[0]) + '–' + percent(result.wilson_95[1]) +
      ' | ' + number(result.mean_tokens, 0) +
      ' | ' + number(result.mean_seconds, 1) +
      ' | ' + number(result.mean_interventions, 1) + ' |'
    );
  }
  lines.push(
    '',
    'Paired ' + report.paired.reference + '/' + report.paired.comparison + ' runs: ' + report.paired.comparable +
    '; improvements: ' + report.paired.improvements +
    '; regressions: ' + report.paired.regressions +
    '; ties: ' + report.paired.ties + '.'
  );
  return lines.join('\n');
}

function selfTest() {
  const report = summarize([
    { task: 'a', trial: 1, condition: 'baseline', passed: false, tokens: 10 },
    { task: 'a', trial: 1, condition: 'candidate', passed: true, tokens: 12 },
    { task: 'b', trial: 1, condition: 'baseline', passed: true, tokens: 9 },
    { task: 'b', trial: 1, condition: 'candidate', passed: true, tokens: 11 }
  ]);
  assert.equal(report.conditions.candidate.pass_rate, 1);
  assert.equal(report.paired.improvements, 1);
  assert.equal(report.paired.regressions, 0);
  assert.equal(report.paired.ties, 1);

  const previous = summarize([
    { task: 'a', trial: 1, condition: 'previous', passed: false },
    { task: 'a', trial: 1, condition: 'candidate', passed: true }
  ], 'previous', 'candidate');
  assert.equal(previous.paired.reference, 'previous');
  assert.equal(previous.paired.comparison, 'candidate');
  assert.equal(previous.paired.improvements, 1);

  const prototype = summarize([
    { task: '__proto__', trial: 1, condition: 'baseline', passed: false },
    { task: '__proto__', trial: 1, condition: '__proto__', passed: true }
  ], 'baseline', '__proto__');
  assert.equal(prototype.paired.improvements, 1);
  assert.equal(Object.hasOwn(prototype.conditions, '__proto__'), true);

  assert.throws(() => summarize([
    { task: 'a', trial: 1, condition: 'baseline', passed: true },
    { task: 'a', trial: 1, condition: 'baseline', passed: false },
    { task: 'a', trial: 1, condition: 'candidate', passed: true }
  ]), /Duplicate row/);
  assert.throws(() => summarize([
    { task: 'a', trial: 1, condition: 'baseline', passed: true }
  ]), /Incomplete pair/);
  assert.throws(() => summarize([
    { task: 'a', trial: 1, condition: 'baseline', passed: true, tokens: -1 },
    { task: 'a', trial: 1, condition: 'candidate', passed: true }
  ]), /tokens must be finite and nonnegative/);
  assert.throws(() => summarize([
    { task: 'a', trial: 1, condition: 'baseline', passed: true, seconds: Infinity },
    { task: 'a', trial: 1, condition: 'candidate', passed: true }
  ]), /seconds must be finite and nonnegative/);
  assert.throws(() => summarize([
    { task: '', trial: 1, condition: 'baseline', passed: true },
    { task: '', trial: 1, condition: 'candidate', passed: true }
  ]), /task must be a non-empty string/);
  assert.deepEqual(parseArgs(['results.jsonl', '--reference', 'previous', '--comparison', 'candidate', '--format', 'json']), {
    file: 'results.jsonl', format: 'json', reference: 'previous', comparison: 'candidate'
  });
  console.log('ok: summarize-trials self-test');
}

function parseArgs(args) {
  let file;
  let format = 'markdown';
  let reference = 'baseline';
  let comparison = 'candidate';
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--format' || arg === '--reference' || arg === '--comparison') {
      const value = args[++index];
      if (!value || value.startsWith('--')) throw new Error(arg + ' requires a value.');
      if (arg === '--format') format = value;
      else if (arg === '--reference') reference = value;
      else comparison = value;
    } else if (arg.startsWith('--')) {
      throw new Error('Unknown option: ' + arg);
    } else if (file) {
      throw new Error('Unexpected argument: ' + arg);
    } else {
      file = arg;
    }
  }
  if (!['markdown', 'json'].includes(format)) throw new Error('Format must be markdown or json.');
  return { file, format, reference, comparison };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) {
    selfTest();
    return;
  }
  const { file, format, reference, comparison } = parseArgs(args);
  if (!file) {
    throw new Error('Usage: summarize-trials.mjs <results.jsonl> [--reference baseline] [--comparison candidate] [--format json]');
  }
  const report = summarize(readJsonl(file), reference, comparison);
  console.log(format === 'json' ? JSON.stringify(report, null, 2) : toMarkdown(report));
}

main();
