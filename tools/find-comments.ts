import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'svelte/compiler';

type Find = (source: string) => number[];

const matches =
  (pattern: RegExp): Find =>
  (source) =>
    [...source.matchAll(pattern)].filter((m) => m.groups?.['comment'] !== undefined).map((m) => m.index);

const STRING = String.raw`"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'`;
const BLOCK = String.raw`\/\*[\s\S]*?\*\/`;

const markup = matches(/(?<comment><!--)/g);
const css = matches(new RegExp(String.raw`${STRING}|url\([^)]*\)|(?<comment>${BLOCK})`, 'g'));
const json = matches(new RegExp(String.raw`${STRING}|(?<comment>\/\/.*|${BLOCK})`, 'g'));
const python = matches(new RegExp(String.raw`"""[\s\S]*?"""|'''[\s\S]*?'''|${STRING}|(?<comment>#.*)`, 'g'));
const yaml = matches(new RegExp(String.raw`${STRING}|(?<comment>(?<=^|\s)#.*)`, 'gm'));

const svelte: Find = (source) => {
  const { comments, css: style } = parse(source, { modern: true });
  const inStyle = style ? css(style.content.styles).map((at) => at + style.content.start) : [];
  return [...markup(source), ...comments.map((c) => c.start), ...inStyle];
};

const FINDERS: Record<string, Find> = {
  svelte,
  html: markup,
  svg: markup,
  css,
  json,
  webmanifest: json,
  py: python,
  yml: yaml,
};

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
  encoding: 'utf8',
})
  .split('\0')
  .filter((file) => file && existsSync(file));

for (const file of files) {
  const find = FINDERS[file.split('.').at(-1) ?? ''];
  if (!find) continue;
  const source = readFileSync(file, 'utf8');
  for (const at of find(source)) {
    console.error(`${file}:${source.slice(0, at).split('\n').length}: no comments`);
    process.exitCode = 1;
  }
}
