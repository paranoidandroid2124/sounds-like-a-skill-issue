#!/usr/bin/env node

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const MAX_FILE_BYTES = 5 * 1024 * 1024;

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
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return value.slice(1, -1);
    }
  }
  return value;
}

function walk(directory, root, findings) {
  const files = [];
  let entries;
  try {
    entries = fs.readdirSync(directory, { withFileTypes: true });
  } catch (error) {
    findings.push(finding('error', 'read-directory', error.message, directory));
    return files;
  }

  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) {
      findings.push(finding('error', 'symbolic-link', 'Symbolic links are not allowed.', full));
      continue;
    }

    let real;
    try {
      real = fs.realpathSync(full);
    } catch (error) {
      findings.push(finding('error', 'realpath', error.message, full));
      continue;
    }
    if (!isWithin(root, real)) {
      findings.push(finding('error', 'path-escape', 'Real path escapes the skill root.', full));
      continue;
    }

    if (entry.isDirectory()) {
      files.push(...walk(real, root, findings));
    } else if (entry.isFile()) {
      const bytes = fs.statSync(real).size;
      if (bytes > MAX_FILE_BYTES) {
        findings.push(finding(
          'error',
          'file-size',
          'File is ' + bytes + ' bytes; maximum audited size is ' + MAX_FILE_BYTES + '.',
          real
        ));
      } else {
        files.push(real);
      }
    }
  }
  return files;
}

function auditSkill(directory) {
  const requestedRoot = path.resolve(directory);
  const findings = [];
  if (!fs.existsSync(requestedRoot)) {
    return emptyReport(requestedRoot, finding('error', 'missing-skill', 'Skill directory is missing.', requestedRoot));
  }
  if (fs.lstatSync(requestedRoot).isSymbolicLink()) {
    return emptyReport(requestedRoot, finding('error', 'symbolic-link', 'Skill root cannot be a symbolic link.', requestedRoot));
  }

  const root = fs.realpathSync(requestedRoot);
  if (!fs.statSync(root).isDirectory()) {
    return emptyReport(root, finding('error', 'skill-root', 'Skill root is not a directory.', root));
  }

  const files = walk(root, root, findings);
  const skillPath = path.join(root, 'SKILL.md');
  if (!fs.existsSync(skillPath)) {
    findings.push(finding('error', 'missing-skill', 'SKILL.md is missing.', root));
    return { root, metrics: {}, findings };
  }
  if (!files.includes(skillPath)) {
    findings.push(finding('error', 'unsafe-skill', 'SKILL.md could not be safely read.', skillPath));
    return { root, metrics: repositoryMetrics(files), findings };
  }

  const text = readSafe(skillPath, root);
  const parsed = parseFrontmatter(text);
  const markdownFiles = files.filter(file => file.toLowerCase().endsWith('.md'));
  const folderName = path.basename(root);

  if (!parsed.found) {
    findings.push(finding('error', 'frontmatter', 'YAML frontmatter is missing.', skillPath));
  }
  if (!parsed.data.name) {
    findings.push(finding('error', 'name', 'Frontmatter name is missing.', skillPath));
  } else if (parsed.data.name !== folderName) {
    findings.push(finding(
      'error',
      'name-mismatch',
      'Frontmatter name "' + parsed.data.name + '" does not match folder "' + folderName + '".',
      skillPath
    ));
  }
  if (!parsed.data.description) {
    findings.push(finding('error', 'description', 'Frontmatter description is missing.', skillPath));
  } else if (!/\b(?:use when|use for|when)\b/i.test(parsed.data.description)) {
    findings.push(finding(
      'warn',
      'trigger',
      'Description does not state a clear use condition.',
      skillPath
    ));
  }

  const bodyLines = parsed.body.split(/\r?\n/).length;
  if (bodyLines > 500) {
    findings.push(finding(
      'warn',
      'body-size',
      'SKILL.md body is ' + bodyLines + ' lines; route conditional detail to references.',
      skillPath
    ));
  }

  if (/(?:\b1%\b|\b(?:any|every)\s+(?:task|turn|response|conversation)\b)/i.test(text)) {
    findings.push(finding(
      'warn',
      'broad-trigger',
      'Potential always-on trigger found; confirm the scope is intentional.',
      skillPath
    ));
  }

  const mandates = text.match(/\b(?:MUST|ALWAYS|NEVER|REQUIRED)\b/g) || [];
  if (mandates.length > 8) {
    findings.push(finding(
      'note',
      'mandate-density',
      mandates.length + ' uppercase mandates found; check for repeated enforcement prose.',
      skillPath
    ));
  }

  const modelPins = unique(text.match(
    /\b(?:gpt-\d+(?:\.\d+)?(?:-[\w.-]+)?|claude-(?:fable|mythos|opus|sonnet|haiku)[\w.-]*|gemini-\d+(?:\.\d+)?[\w.-]*)\b/gi
  ) || []);
  if (modelPins.length) {
    findings.push(finding(
      'note',
      'model-pin',
      'Review version-sensitive model names: ' + modelPins.join(', ') + '.',
      skillPath
    ));
  }

  const repeated = repeatedLines(parsed.body);
  if (repeated.length) {
    findings.push(finding(
      'note',
      'repetition',
      'Repeated substantive lines: ' + repeated.slice(0, 3).join(' | '),
      skillPath
    ));
  }

  const routedFiles = new Set();
  for (const markdown of markdownFiles) {
    let links;
    try {
      links = localLinks(readSafe(markdown, root));
    } catch (error) {
      findings.push(finding('error', 'read-markdown', error.message, markdown));
      continue;
    }
    for (const target of links) {
      const linked = inspectLocalTarget(markdown, target, root, findings);
      if (markdown === skillPath && linked && linked !== skillPath && fs.statSync(linked).isFile()) routedFiles.add(linked);
    }
  }

  const routedTexts = [...routedFiles].map(file => readSafe(file, root));
  const scriptFiles = files.filter(file => path.relative(root, file).split(path.sep)[0] === 'scripts');
  const routedCharacters = routedTexts.reduce((sum, value) => sum + value.length, 0);
  const routedBytes = [...routedFiles].reduce((sum, file) => sum + fs.statSync(file).size, 0);
  const scriptBytes = scriptFiles.reduce((sum, file) => sum + fs.statSync(file).size, 0);
  const allBytes = files.reduce((sum, file) => sum + fs.statSync(file).size, 0);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return {
    root,
    metrics: {
      repository_files: files.length,
      repository_markdown_files: markdownFiles.length,
      repository_bytes: allBytes,
      skill_lines: text.split(/\r?\n/).length,
      body_lines: bodyLines,
      skill_words: words,
      skill_bytes: Buffer.byteLength(text),
      skill_estimated_tokens_proxy: tokenProxy(text.length),
      directly_routed_resource_files: routedFiles.size,
      directly_routed_resource_bytes: routedBytes,
      directly_routed_resource_estimated_tokens_proxy: tokenProxy(routedCharacters),
      package_script_files: scriptFiles.length,
      package_script_bytes: scriptBytes,
      combined_instruction_bytes_proxy: Buffer.byteLength(text) + routedBytes,
      combined_instruction_estimated_tokens_proxy: tokenProxy(text.length + routedCharacters),
      token_proxy_method: 'ceil(UTF-16 code units / 4); not a model tokenizer'
    },
    directly_routed_resources: [...routedFiles].map(file => path.relative(root, file)),
    findings
  };
}

function emptyReport(root, item) {
  return { root, metrics: {}, findings: [item] };
}

function repositoryMetrics(files) {
  return {
    repository_files: files.length,
    repository_bytes: files.reduce((sum, file) => sum + fs.statSync(file).size, 0)
  };
}

function readSafe(file, root) {
  if (!fs.existsSync(file)) throw new Error('Missing file: ' + file);
  if (hasSymbolicLinkComponent(root, file)) throw new Error('Symbolic-link traversal is not allowed: ' + file);
  if (fs.lstatSync(file).isSymbolicLink()) throw new Error('Symbolic link is not allowed: ' + file);
  const real = fs.realpathSync(file);
  if (!isWithin(root, real)) throw new Error('Real path escapes skill root: ' + file);
  const stat = fs.statSync(real);
  if (!stat.isFile()) throw new Error('Expected file: ' + file);
  if (stat.size > MAX_FILE_BYTES) throw new Error('File exceeds ' + MAX_FILE_BYTES + ' bytes: ' + file);
  return fs.readFileSync(real, 'utf8');
}

function inspectLocalTarget(markdown, target, root, findings) {
  const resolved = path.resolve(path.dirname(markdown), target);
  if (!isWithin(root, resolved)) {
    findings.push(finding('error', 'link-escape', 'Local link escapes the skill root: ' + target, markdown));
    return null;
  }
  if (!fs.existsSync(resolved)) {
    findings.push(finding('error', 'broken-link', 'Missing local link target: ' + target, markdown));
    return null;
  }
  if (hasSymbolicLinkComponent(root, resolved)) {
    findings.push(finding('error', 'symbolic-link', 'Local link traverses a symbolic link: ' + target, markdown));
    return null;
  }
  if (fs.lstatSync(resolved).isSymbolicLink()) {
    findings.push(finding('error', 'symbolic-link', 'Local link targets a symbolic link: ' + target, markdown));
    return null;
  }
  const real = fs.realpathSync(resolved);
  if (!isWithin(root, real)) {
    findings.push(finding('error', 'link-escape', 'Local link real path escapes the skill root: ' + target, markdown));
    return null;
  }
  if (fs.statSync(real).isFile() && fs.statSync(real).size > MAX_FILE_BYTES) {
    findings.push(finding('error', 'file-size', 'Local link target exceeds ' + MAX_FILE_BYTES + ' bytes: ' + target, markdown));
    return null;
  }
  return real;
}

function hasSymbolicLinkComponent(root, target) {
  if (!isWithin(path.resolve(root), path.resolve(target))) return true;
  const relative = path.relative(path.resolve(root), path.resolve(target));
  let current = path.resolve(root);
  for (const part of relative.split(path.sep).filter(Boolean)) {
    current = path.join(current, part);
    if (fs.existsSync(current) && fs.lstatSync(current).isSymbolicLink()) return true;
  }
  return false;
}

function isWithin(root, target) {
  const relative = path.relative(root, target);
  return relative === '' || (!path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep));
}

function tokenProxy(characters) {
  return Math.ceil(characters / 4);
}

function finding(severity, code, message, file) {
  return { severity, code, message, file: path.relative(process.cwd(), file) || '.' };
}

function unique(values) {
  return [...new Set(values.map(value => value.toLowerCase()))];
}

function repeatedLines(body) {
  const counts = new Map();
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim().replace(/^[-*]\s+/, '').replace(/\s+/g, ' ');
    if (line.length < 30 || line.startsWith('#') || line.startsWith(String.fromCharCode(96, 96, 96))) continue;
    counts.set(line, (counts.get(line) || 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, count]) => count > 1)
    .map(([line]) => line);
}

function localLinks(markdown) {
  const links = [];
  const pattern = /\[[^\]]*]\(([^)]+)\)/g;
  for (const match of markdown.matchAll(pattern)) {
    let target = match[1].trim();
    if (target.startsWith('<') && target.includes('>')) {
      target = target.slice(1, target.indexOf('>'));
    } else {
      target = target.split(/\s+["']/)[0];
    }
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

function toMarkdown(report) {
  const lines = ['# Skill audit', '', 'Target: ' + report.root, '', '## Metrics', ''];
  for (const [key, value] of Object.entries(report.metrics)) {
    lines.push('- ' + key + ': ' + value);
  }
  if (report.directly_routed_resources) {
    lines.push(
      '- directly_routed_resources: ' +
      (report.directly_routed_resources.length ? report.directly_routed_resources.join(', ') : 'none')
    );
  }
  lines.push('', '## Findings', '');
  if (!report.findings.length) {
    lines.push('- none');
  } else {
    for (const item of report.findings) {
      lines.push(
        '- [' + item.severity + '] ' + item.code + ': ' + item.message + ' (' + item.file + ')'
      );
    }
  }
  return lines.join('\n');
}

function selfTest() {
  const parsed = parseFrontmatter(
    '---\nname: demo\ndescription: Use when testing.\nlicense: MIT\nmetadata:\n  owner: test\nallowed-tools: Read\n---\n\n# Demo\n'
  );
  assert.equal(parsed.data.name, 'demo');
  assert.equal(parsed.data.description, 'Use when testing.');
  assert.equal(parsed.data.license, 'MIT');
  assert.equal(parsed.body.trim(), '# Demo');
  assert.deepEqual(unique(['GPT-5.6', 'gpt-5.6']), ['gpt-5.6']);
  assert.match('claude-fable-5', /claude-(?:fable|mythos|opus|sonnet|haiku)[\w.-]*/i);
  assert.deepEqual(localLinks('[x](references/x.md) [web](https://example.com)'), ['references/x.md']);
  assert.equal(isWithin(path.resolve('a'), path.resolve('a', 'b')), true);
  assert.equal(isWithin(path.resolve('a'), path.resolve('outside')), false);

  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-audit-'));
  try {
    fs.mkdirSync(path.join(temp, 'references'));
    fs.writeFileSync(
      path.join(temp, 'SKILL.md'),
      '---\nname: ' + path.basename(temp) + '\ndescription: Use when testing.\nlicense: MIT\n---\n\n[x](references/x.md)\n'
    );
    fs.writeFileSync(path.join(temp, 'references', 'x.md'), 'routed detail\n');
    let report = auditSkill(temp);
    assert.equal(report.findings.some(item => item.severity === 'error'), false);
    assert.equal(report.metrics.directly_routed_resource_files, 1);
    assert(report.metrics.combined_instruction_bytes_proxy > report.metrics.skill_bytes);

    fs.writeFileSync(path.join(temp, 'too-large.bin'), '');
    fs.truncateSync(path.join(temp, 'too-large.bin'), MAX_FILE_BYTES + 1);
    report = auditSkill(temp);
    assert(report.findings.some(item => item.code === 'file-size'));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
  console.log('ok: audit-skill self-test');
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) {
    selfTest();
    return;
  }
  const formatIndex = args.indexOf('--format');
  const format = formatIndex >= 0 ? args[formatIndex + 1] : 'markdown';
  const target = args.find(arg => !arg.startsWith('--') && arg !== format) || '.';
  const report = auditSkill(target);
  console.log(format === 'json' ? JSON.stringify(report, null, 2) : toMarkdown(report));
  if (report.findings.some(item => item.severity === 'error')) process.exitCode = 1;
}

main();
