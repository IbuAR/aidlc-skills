import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCommandLine } from '../../hooks/shell.js';

const argvs = (text) => {
  const r = parseCommandLine(text);
  assert.equal(r.error, undefined, `${text}: ${r.error}`);
  return r.commands.map((c) => c.argv);
};
const fails = (text) => assert.ok(parseCommandLine(text).error, `should not parse: ${JSON.stringify(text)}`);

test('splits on unquoted operators only', () => {
  assert.deepEqual(argvs('a 1; b && c || d | e & f\ng'), [['a', '1'], ['b'], ['c'], ['d'], ['e'], ['f'], ['g']]);
  assert.deepEqual(argvs('git commit -m "x; rm -r y && z | w"'), [['git', 'commit', '-m', 'x; rm -r y && z | w']]);
  assert.deepEqual(argvs("echo 'a;b' c\\;d"), [['echo', 'a;b', 'c;d']]);
});

test('marks commands that read from a pipe', () => {
  assert.deepEqual(parseCommandLine('curl x | sh').commands.map((c) => c.piped), [false, true]);
});

test('quotes, escapes, line continuations and comments', () => {
  assert.deepEqual(argvs('echo "a \\"b\\" $x" \'c d\' e\\ f'), [['echo', 'a "b" $x', 'c d', 'e f']]);
  assert.deepEqual(argvs('ls \\\n  -la'), [['ls', '-la']]);
  assert.deepEqual(argvs('ls # rm -rf /'), [['ls']]);
  assert.deepEqual(argvs('echo a#b'), [['echo', 'a#b']]);
  assert.deepEqual(argvs("echo $'a\\'b'"), [['echo', "a'b"]]);
});

test('heredoc bodies are data, not commands', () => {
  const text = "git commit -F - <<'EOF'\nrelease notes now list reverts\nrm -rf src; drop table x\nEOF\necho done";
  assert.deepEqual(argvs(text), [['git', 'commit', '-F', '-'], ['echo', 'done']]);
  assert.deepEqual(argvs('cat <<-END\n\tx\n\tEND\n'), [['cat']]);
});

test('command substitution, including a heredoc inside it, yields its own commands first', () => {
  const text = 'git commit -m "$(cat <<\'EOF\'\nfix: a ) paren\n\nCo-Authored-By: x\nEOF\n)"';
  assert.deepEqual(argvs(text), [['cat'], ['git', 'commit', '-m', '$(…)']]);
  assert.deepEqual(argvs('echo $(rm -rf src) `git reset --hard`'), [['rm', '-rf', 'src'], ['git', 'reset', '--hard'], ['echo', '$(…)', '`…`']]);
  assert.deepEqual(argvs('diff <(ls a) b'), [['ls', 'a'], ['diff', 'b']]);
  assert.deepEqual(argvs('echo $((1 + 2))'), [['echo', '$((1 + 2))']]);
});

test('subshells, groups and shell keywords', () => {
  assert.deepEqual(argvs('(cd a && rm -rf b)'), [['cd', 'a'], ['rm', '-rf', 'b']]);
  assert.deepEqual(argvs('{ ls; }'), [['ls']]);
  assert.deepEqual(argvs('if true; then rm -rf x; fi'), [['true'], ['rm', '-rf', 'x']]);
  assert.deepEqual(argvs('for f in a; do rm -r $f; done'), [['for', 'f', 'in', 'a'], ['rm', '-r', '$f']]);
});

test('redirections are not arguments', () => {
  assert.deepEqual(argvs('make test > out.log 2>&1'), [['make', 'test']]);
  assert.deepEqual(argvs('cat < in.txt >> deploy &> x'), [['cat']]);
  assert.deepEqual(argvs('grep x <<< "rm -rf /"'), [['grep', 'x']]);
});

test('wrappers are unwrapped to the command they run', () => {
  assert.deepEqual(argvs('env -i A=1 B=2 rm -rf x'), [['rm', '-rf', 'x']]);
  assert.deepEqual(argvs('FOO=1 nohup nice -n 5 timeout -s KILL 10 time -p command rm -rf x'), [['rm', '-rf', 'x']]);
  assert.deepEqual(argvs('find . -name "*.o" | xargs -0 -n 1 rm -rf'), [['find', '.', '-name', '*.o'], ['rm', '-rf']]);
  assert.deepEqual(argvs('bash -c "rm -rf src; ls"'), [['rm', '-rf', 'src'], ['ls']]);
  assert.deepEqual(argvs("sh -ec 'git push -f'"), [['git', 'push', '-f']]);
  assert.deepEqual(argvs("eval 'git reset' --hard"), [['git', 'reset', '--hard']]);
});

test('find -exec yields the command it runs, and keeps find itself', () => {
  assert.deepEqual(argvs('find . -type f -exec rm -rf {} \\;'), [['rm', '-rf', '{}'], ['find', '.', '-type', 'f', '-exec', 'rm', '-rf', '{}', ';']]);
  assert.deepEqual(argvs("find . -execdir chmod -R 777 {} '+'").map((a) => a[0]), ['chmod', 'find']);
});

test('input that cannot be parsed safely is an error', () => {
  for (const t of ['echo "abc', "echo 'abc", 'echo $(ls', 'echo `ls', 'cat <<EOF\nno end', 'echo \\', 'ls )', 'bash -c "echo \'x"']) fails(t);
});

test('empty input has no commands', () => {
  assert.deepEqual(argvs(''), []);
  assert.deepEqual(argvs('  \n ; '), []);
});
