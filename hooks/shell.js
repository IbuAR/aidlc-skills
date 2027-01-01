// A small, zero-dependency shell command-line parser for the safety hooks.
// It finds every command a line would run (including inside $(), backticks, bash -c, eval, xargs and find -exec),
// with quotes removed, so rules look at real argv words and never at quoted text or heredoc bodies.
// Anything it cannot parse with confidence is an error: command-safety then asks,
// and aidlc-ignore falls back to looking for ignored names anywhere in the line.

class ParseError extends Error {}

const KEYWORDS_LEADING = new Set(['!', 'then', 'do', 'else', 'elif', 'if', 'while', 'until', '{', '}']);
const KEYWORDS_ALONE = new Set(['fi', 'done', 'esac', '}', '{']);
const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh']);
const XARGS_VALUE = new Set(['-I', '-i', '-L', '-l', '-n', '-P', '-s', '-d', '-E', '-e', '-a']);
const FIND_EXEC = new Set(['-exec', '-execdir', '-ok', '-okdir']);
const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/;

const base = (word = '') => word.split('/').pop();

/**
 * Parse a command line. Returns { commands: [{ argv, piped }], files, error? }.
 * `piped` is true when the command reads the output of the one before it. `files` are redirection targets.
 */
export function parseCommandLine(text) {
  try {
    const parser = new Parser(text);
    return { commands: parser.parseAll(), files: parser.files };
  } catch (e) {
    if (e instanceof ParseError) return { commands: [], files: [], error: e.message };
    throw e;
  }
}

class Parser {
  constructor(text) {
    this.s = text;
    this.i = 0;
    this.out = [];
    this.files = [];
    this.heredocs = []; // pending { delim, strip } waiting for the next newline
  }

  parseAll() {
    this.parseList(null);
    if (this.heredocs.length) throw new ParseError(`heredoc <<${this.heredocs[0].delim} has no body`);
    return this.out;
  }

  /** Parse commands until `term` (')' for $( and subshells) or the end. */
  parseList(term) {
    const s = this.s;
    let words = [];
    let word = null;
    let piped = false;
    let dropNext = false; // the next word is a redirection target, not an argument
    let hereString = false; // ...and that target is data, not a file
    const endWord = () => {
      if (word === null) return;
      if (dropNext) {
        dropNext = false;
        if (!hereString) this.files.push(word);
        hereString = false;
      } else words.push(word);
      word = null;
    };
    const endCommand = (nextPiped) => {
      endWord();
      if (dropNext) throw new ParseError('a redirection has no target');
      this.emit(words, piped);
      words = [];
      piped = nextPiped;
    };
    const add = (text) => {
      word = (word ?? '') + text;
    };

    while (this.i < s.length) {
      const c = s[this.i];
      const next = s[this.i + 1];
      if (c === ')' ) {
        if (term !== ')') throw new ParseError('unmatched )');
        endCommand(false);
        this.i++;
        return;
      }
      if (c === '\\') {
        if (next === undefined) throw new ParseError('trailing backslash');
        if (next !== '\n') add(next);
        this.i += 2;
      } else if (c === "'") {
        add(this.readSingle());
      } else if (c === '"') {
        add(this.readDouble());
      } else if (c === '$' && next === "'") {
        add(this.readAnsi());
      } else if (c === '$' && next === '(') {
        add(this.readDollarParen());
      } else if (c === '`') {
        add(this.readBacktick());
      } else if (c === '#' && word === null) {
        while (this.i < s.length && s[this.i] !== '\n') this.i++;
      } else if (c === ' ' || c === '\t') {
        endWord();
        this.i++;
      } else if (c === '\n') {
        endCommand(false);
        this.i++;
        this.readHeredocBodies();
      } else if (c === ';') {
        endCommand(false);
        this.i += next === ';' ? 2 : 1;
      } else if (c === '&' && next === '&') {
        endCommand(false);
        this.i += 2;
      } else if (c === '|' && next === '|') {
        endCommand(false);
        this.i += 2;
      } else if (c === '|') {
        endCommand(true);
        this.i += next === '&' ? 2 : 1;
      } else if (c === '&' && next === '>') {
        endWord();
        this.i += s[this.i + 2] === '>' ? 3 : 2;
        dropNext = true;
      } else if (c === '&') {
        endCommand(false);
        this.i++;
      } else if (c === '(' && word === null && words.length === 0) {
        this.i++;
        this.parseList(')'); // subshell: its commands are emitted in order
      } else if ((c === '<' || c === '>') && next === '(') {
        this.i += 2;
        endWord();
        this.parseList(')'); // process substitution: its command runs; the outer command sees only a file name
      } else if (c === '<' || c === '>') {
        if (word !== null && /^\d+$/.test(word)) word = null; // an fd number like 2>
        endWord();
        hereString = s.startsWith('<<<', this.i);
        this.readRedirection();
        if (this.pendingTarget) {
          dropNext = true;
          this.pendingTarget = false;
        }
      } else {
        add(c);
        this.i++;
      }
    }
    if (term) throw new ParseError(`unclosed ${term === ')' ? '(' : term}`);
    endCommand(false);
  }

  readSingle() {
    const end = this.s.indexOf("'", this.i + 1);
    if (end === -1) throw new ParseError("unterminated '");
    const text = this.s.slice(this.i + 1, end);
    this.i = end + 1;
    return text;
  }

  readAnsi() {
    let out = '';
    this.i += 2;
    while (this.i < this.s.length) {
      const c = this.s[this.i];
      if (c === "'") {
        this.i++;
        return out;
      }
      if (c === '\\' && this.i + 1 < this.s.length) {
        const n = this.s[this.i + 1];
        out += { n: '\n', t: '\t', "'": "'", '\\': '\\' }[n] ?? `\\${n}`;
        this.i += 2;
      } else {
        out += c;
        this.i++;
      }
    }
    throw new ParseError("unterminated $'");
  }

  readDouble() {
    let out = '';
    this.i++;
    while (this.i < this.s.length) {
      const c = this.s[this.i];
      const next = this.s[this.i + 1];
      if (c === '"') {
        this.i++;
        return out;
      }
      if (c === '\\' && next !== undefined && '"\\$`\n'.includes(next)) {
        if (next !== '\n') out += next;
        this.i += 2;
      } else if (c === '$' && next === '(') {
        out += this.readDollarParen();
      } else if (c === '`') {
        out += this.readBacktick();
      } else {
        out += c;
        this.i++;
      }
    }
    throw new ParseError('unterminated "');
  }

  /** `$(...)` runs a command; `$((...))` is arithmetic and runs nothing. */
  readDollarParen() {
    if (this.s[this.i + 2] === '(') {
      const end = this.s.indexOf('))', this.i + 3);
      if (end === -1) throw new ParseError('unclosed $((');
      const text = this.s.slice(this.i, end + 2);
      this.i = end + 2;
      return text;
    }
    this.i += 2;
    this.parseList(')');
    return '$(…)';
  }

  readBacktick() {
    let end = this.i + 1;
    while (end < this.s.length && this.s[end] !== '`') end += this.s[end] === '\\' ? 2 : 1;
    if (end >= this.s.length) throw new ParseError('unterminated `');
    this.nested(this.s.slice(this.i + 1, end).replace(/\\`/g, '`'));
    this.i = end + 1;
    return '`…`';
  }

  /** After `<` or `>`: heredoc, here-string, fd duplication, or a plain redirection that takes a file name. */
  readRedirection() {
    const s = this.s;
    if (s.startsWith('<<<', this.i)) {
      this.i += 3;
      this.pendingTarget = true; // the here-string word is data
      return;
    }
    if (s.startsWith('<<', this.i)) {
      const strip = s[this.i + 2] === '-';
      this.i += strip ? 3 : 2;
      while (s[this.i] === ' ' || s[this.i] === '\t') this.i++;
      let delim = '';
      while (this.i < s.length && !/[\s;&|<>()]/.test(s[this.i])) {
        const c = s[this.i];
        if (c === "'") delim += this.readSingle();
        else if (c === '"') delim += this.readDouble();
        else if (c === '\\') {
          delim += s[this.i + 1] ?? '';
          this.i += 2;
        } else {
          delim += c;
          this.i++;
        }
      }
      if (!delim) throw new ParseError('heredoc has no delimiter');
      this.heredocs.push({ delim, strip });
      return;
    }
    while (this.i < s.length && '<>|'.includes(s[this.i])) this.i++;
    if (s[this.i - 1] !== '&' && s[this.i] === '&') {
      this.i++;
      if (/[\d-]/.test(s[this.i] ?? '')) {
        while (/[\d-]/.test(s[this.i] ?? '')) this.i++;
        return; // >&2, <&-: no file name
      }
    }
    this.pendingTarget = true;
  }

  readHeredocBodies() {
    while (this.heredocs.length) {
      const { delim, strip } = this.heredocs.shift();
      for (;;) {
        if (this.i >= this.s.length) throw new ParseError(`heredoc <<${delim} is not closed`);
        let end = this.s.indexOf('\n', this.i);
        if (end === -1) end = this.s.length;
        const line = this.s.slice(this.i, end);
        this.i = Math.min(end + 1, this.s.length);
        if ((strip ? line.replace(/^\t+/, '') : line) === delim) break;
      }
    }
  }

  /** Parse a string that a command will run itself (bash -c, eval, backticks), appending its commands. */
  nested(text) {
    const inner = new Parser(text);
    this.out.push(...inner.parseAll());
    this.files.push(...inner.files);
  }

  /** Strip keywords and wrappers, emit the command, and anything it runs. */
  emit(words, piped) {
    let argv = words;
    while (argv.length && KEYWORDS_LEADING.has(argv[0])) argv = argv.slice(1);
    if (!argv.length || (argv.length === 1 && KEYWORDS_ALONE.has(argv[0]))) return;
    argv = this.unwrap(argv);
    if (!argv) return;
    if (argv[0] === 'find') this.emitFindExec(argv);
    this.out.push({ argv, piped });
  }

  /** Peel off env, nohup, timeout, xargs and friends; hand shell strings to the parser. Returns the argv to classify, or null. */
  unwrap(argv) {
    for (;;) {
      while (argv.length && ASSIGNMENT.test(argv[0])) argv = argv.slice(1);
      if (!argv.length) return null;
      const b = base(argv[0]);
      let rest = argv.slice(1);
      if (b === 'env') {
        while (rest.length && (rest[0].startsWith('-') || ASSIGNMENT.test(rest[0]))) rest = rest.slice(rest[0] === '-u' ? 2 : 1);
      } else if (['command', 'exec', 'nohup', 'builtin'].includes(b)) {
        // nothing to skip
      } else if (b === 'time') {
        while (rest[0]?.startsWith('-')) rest = rest.slice(1);
      } else if (b === 'nice') {
        if (rest[0] === '-n') rest = rest.slice(2);
        else if (/^-\d+$/.test(rest[0] ?? '')) rest = rest.slice(1);
      } else if (b === 'timeout') {
        while (rest[0]?.startsWith('-')) rest = rest.slice(['-s', '-k', '--signal', '--kill-after'].includes(rest[0]) ? 2 : 1);
        rest = rest.slice(1); // the duration
      } else if (b === 'xargs') {
        while (rest[0]?.startsWith('-')) rest = rest.slice(XARGS_VALUE.has(rest[0]) ? 2 : 1);
        if (!rest.length) rest = ['echo'];
      } else if (SHELLS.has(b)) {
        const c = rest.findIndex((w) => /^-[a-zA-Z]*c[a-zA-Z]*$/.test(w));
        if (c === -1) return argv;
        if (rest[c + 1] === undefined) throw new ParseError(`${b} -c has no command`);
        this.nested(rest[c + 1]);
        return null;
      } else if (b === 'eval') {
        this.nested(rest.join(' '));
        return null;
      } else {
        return argv;
      }
      argv = rest;
    }
  }

  emitFindExec(argv) {
    for (let k = 1; k < argv.length; k++) {
      if (!FIND_EXEC.has(argv[k])) continue;
      let end = k + 1;
      while (end < argv.length && argv[end] !== ';' && argv[end] !== '+') end++;
      const cmd = this.unwrap(argv.slice(k + 1, end));
      if (cmd) this.out.push({ argv: cmd, piped: false });
      k = end;
    }
  }
}
