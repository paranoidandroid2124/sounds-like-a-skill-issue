#!/usr/bin/env node

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skillsRoot = safeDirectory(path.join(root, 'skills'), root, 'skills');
const evalsRoot = safeDirectory(path.join(root, 'evals'), root, 'evals');
const skillDirectories = directoryChildren(skillsRoot, skillsRoot);

assert(skillDirectories.length > 0, 'No skills found.');

let linkCount = 0;
for (const directory of skillDirectories) {
  const folder = path.basename(directory);
  const files = walk(directory, directory);
  const skillPath = path.join(directory, 'SKILL.md');
  const yamlPath = path.join(directory, 'agents', 'openai.yaml');
  assert(files.includes(skillPath), folder + ': missing or unsafe SKILL.md');
  assert(files.includes(yamlPath), folder + ': missing or unsafe agents/openai.yaml');

  const text = readSafe(skillPath, directory);
  const parsed = parseFrontmatter(text);
  assert(parsed.found, folder + ': invalid frontmatter');
  assert.equal(parsed.data.name, folder, folder + ': name must match folder');
  assert(parsed.data.description, folder + ': description is required');
  assert(/\b(?:Use when|Use for|when)\b/i.test(parsed.data.description), folder + ': description needs use trigger');
  assert(parsed.body.split(/\r?\n/).length < 500, folder + ': body must stay under 500 lines');

  const yaml = readSafe(yamlPath, directory);
  for (const key of ['display_name', 'short_description', 'default_prompt']) {
    assert(new RegExp('^\\s{2}' + key + ':\\s+"[^"]+"', 'm').test(yaml), folder + ': invalid ' + key);
  }
  assert(yaml.includes('$' + folder), folder + ': default_prompt must mention $' + folder);

  for (const markdown of files.filter(file => file.toLowerCase().endsWith('.md'))) {
    for (const target of localLinks(readSafe(markdown, directory))) {
      linkCount += 1;
      const resolved = path.resolve(path.dirname(markdown), target);
      assert(isWithin(directory, resolved), markdown + ': local link escapes skill root: ' + target);
      assert(fs.existsSync(resolved), markdown + ': broken link ' + target);
      safePath(resolved, directory, markdown + ': unsafe link ' + target);
    }
  }
}

validateTasks(path.join(evalsRoot, 'tasks.jsonl'), skillDirectories.map(directory => path.basename(directory)));

runSelfTest(path.join(root, 'skills', 'skill-issue', 'scripts', 'audit-skill.mjs'));
runSelfTest(path.join(root, 'skills', 'trust-me-bro', 'scripts', 'summarize-trials.mjs'));

for (const directory of skillDirectories) {
  const auditScript = safeFile(
    path.join(root, 'skills', 'skill-issue', 'scripts', 'audit-skill.mjs'),
    skillsRoot,
    'audit script'
  );
  const audit = spawnSync(process.execPath, [auditScript, directory, '--format', 'json'], { encoding: 'utf8' });
  assert.equal(audit.status, 0, audit.stdout + audit.stderr);
}

console.log('ok: ' + skillDirectories.length + ' skills, ' + linkCount + ' local links');

function validateTasks(file, skillNames) {
  const text = readSafe(file, evalsRoot);
  const ids = new Set();
  const coveredSkills = new Set();
  let count = 0;
  for (const [index, source] of text.split(/\r?\n/).entries()) {
    if (!source.trim()) continue;
    let task;
    try {
      task = JSON.parse(source);
    } catch (error) {
      throw new Error('evals/tasks.jsonl line ' + (index + 1) + ': invalid JSON: ' + error.message);
    }
    assert(task && typeof task === 'object' && !Array.isArray(task), 'Task line ' + (index + 1) + ': expected object');
    assert(nonempty(task.id), 'Task line ' + (index + 1) + ': id must be a non-empty string');
    assert(!ids.has(task.id), 'Task line ' + (index + 1) + ': duplicate id ' + task.id);
    ids.add(task.id);
    assert(nonempty(task.skill), 'Task ' + task.id + ': skill must be a non-empty string');
    assert(skillNames.includes(task.skill), 'Task ' + task.id + ': unknown skill ' + task.skill);
    coveredSkills.add(task.skill);
    assert(nonempty(task.fixture), 'Task ' + task.id + ': fixture must be a non-empty string');
    assert(!path.isAbsolute(task.fixture), 'Task ' + task.id + ': fixture must be relative');
    assert(nonempty(task.request), 'Task ' + task.id + ': request must be a non-empty string');
    assert(Array.isArray(task.assertions) && task.assertions.length > 0, 'Task ' + task.id + ': assertions must be non-empty');
    assert(task.assertions.every(nonempty), 'Task ' + task.id + ': every assertion must be a non-empty string');

    const fixture = path.resolve(evalsRoot, task.fixture);
    assert(isWithin(evalsRoot, fixture), 'Task ' + task.id + ': fixture escapes evals root');
    const fixtureRoot = safeDirectory(fixture, evalsRoot, 'Task ' + task.id + ' fixture');
    walk(fixtureRoot, fixtureRoot);
    const fixtureSkill = safeFile(path.join(fixtureRoot, 'SKILL.md'), fixtureRoot, 'Task ' + task.id + ' SKILL.md');
    const parsed = parseFrontmatter(readSafe(fixtureSkill, fixtureRoot));
    assert(parsed.found, 'Task ' + task.id + ': fixture has invalid frontmatter');
    assert.equal(parsed.data.name, path.basename(fixtureRoot), 'Task ' + task.id + ': fixture name must match folder');
    assert(parsed.data.description, 'Task ' + task.id + ': fixture description is required');
    count += 1;
  }
  assert(count > 0, 'evals/tasks.jsonl has no tasks');
  for (const skill of skillNames) {
    assert(coveredSkills.has(skill), 'evals/tasks.jsonl has no task for ' + skill);
  }
}

function nonempty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function runSelfTest(script) {
  const safeScript = safeFile(script, skillsRoot, 'self-test script');
  const result = spawnSync(process.execPath, [safeScript, '--self-test'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
}

function directoryChildren(directory, boundary) {
  const result = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    assert(!entry.isSymbolicLink(), full + ': symbolic links are not allowed');
    if (entry.isDirectory()) result.push(safeDirectory(full, boundary, full));
  }
  return result;
}

function walk(directory, boundary) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    assert(!entry.isSymbolicLink(), full + ': symbolic links are not allowed');
    safePath(full, boundary, full);
    if (entry.isDirectory()) files.push(...walk(full, boundary));
    else if (entry.isFile()) {
      assert(fs.statSync(full).size <= MAX_FILE_BYTES, full + ': file exceeds ' + MAX_FILE_BYTES + ' bytes');
      files.push(full);
    }
  }
  return files;
}

function readSafe(file, boundary) {
  const safe = safeFile(file, boundary, file);
  return fs.readFileSync(safe, 'utf8');
}

function safeFile(file, boundary, label) {
  const safe = safePath(file, boundary, label);
  const stat = fs.statSync(safe);
  assert(stat.isFile(), label + ': expected file');
  assert(stat.size <= MAX_FILE_BYTES, label + ': file exceeds ' + MAX_FILE_BYTES + ' bytes');
  return safe;
}

function safeDirectory(directory, boundary, label) {
  const safe = safePath(directory, boundary, label);
  assert(fs.statSync(safe).isDirectory(), label + ': expected directory');
  return safe;
}

function safePath(target, boundary, label) {
  assert(fs.existsSync(target), label + ': missing');
  assert(!hasSymbolicLinkComponent(boundary, target), label + ': symbolic-link traversal is not allowed');
  assert(!fs.lstatSync(target).isSymbolicLink(), label + ': symbolic links are not allowed');
  const boundaryReal = fs.realpathSync(boundary);
  const targetReal = fs.realpathSync(target);
  assert(isWithin(boundaryReal, targetReal), label + ': real path escapes boundary');
  return targetReal;
}

function hasSymbolicLinkComponent(boundary, target) {
  if (!isWithin(path.resolve(boundary), path.resolve(target))) return true;
  const relative = path.relative(path.resolve(boundary), path.resolve(target));
  let current = path.resolve(boundary);
  for (const part of relative.split(path.sep).filter(Boolean)) {
    current = path.join(current, part);
    if (fs.existsSync(current) && fs.lstatSync(current).isSymbolicLink()) return true;
  }
  return false;
}

function isWithin(boundary, target) {
  const relative = path.relative(boundary, target);
  return relative === '' || (!path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep));
}

function parseFrontmatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) return { data: {}, body: text, found: false };
  const data = {};
  let current = null;
  for (const line of match[1].split(/\r?\n/)) {
    const field = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (field) {
      current = field[1];
      const value = field[2].trim();
      data[current] = value === '>' || value === '|' ? '' : unquote(value);
    } else if (current && /^\s+/.test(line)) {
      data[current] = (data[current] + ' ' + line.trim()).trim();
    }
  }
  return { data, body: text.slice(match[0].length), found: true };
}

function unquote(value) {
  if (value.length > 1) {
    const first = value[0];
    const last = value[value.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) return value.slice(1, -1);
  }
  return value;
}

function localLinks(markdown) {
  const links = [];
  for (const match of markdown.matchAll(/\[[^\]]*]\(([^)]+)\)/g)) {
    let target = match[1].trim();
    if (target.startsWith('<') && target.includes('>')) target = target.slice(1, target.indexOf('>'));
    else target = target.split(/\s+["']/)[0];
    target = target.split('#')[0];
    if (!target || /^(?:https?:|mailto:|data:|#)/i.test(target)) continue;
    try {
      links.push(decodeURIComponent(target));
    } catch {
      throw new Error('Invalid percent-encoding in local link: ' + target);
    }
  }
  return links;
}
