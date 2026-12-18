import { readFileSync, readdirSync } from 'node:fs';

// Prose is authored separately from layout; the build validates and tracks it.
export default Object.fromEntries(readdirSync('src/_content').filter(name => name.endsWith('.md')).map(name =>
  [name.slice(0, -3), readFileSync(`src/_content/${name}`, 'utf8')]));
