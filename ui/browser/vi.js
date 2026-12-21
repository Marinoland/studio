// The editor caret sits between characters. The vi cursor is the index of the
// character after that caret, and it never rests on a newline unless the line
// is empty. Indexes are JavaScript string indexes.

studioState.newVi = function() {
  return {
    mode: "normal",
    count: 0,
    countSet: false,
    op: "",
    opCount: 0,
    pending: "",
    search: "",
    searchDir: 1,
    lastSearch: "",
    lastFind: null,
    yank: "",
    yankLines: false,
    column: 0,
    keepColumn: false,
    lastChange: null
  };
};

studioState.viReset = function() {
  var vi = studioState.vi;
  var yank;
  var yankLines;
  var lastSearch;
  var searchDir;
  var lastFind;
  var lastChange;
  var show;
  if (!vi) {
    studioState.vi = studioState.newVi();
    return;
  }
  show = vi.mode !== "normal" || vi.pending !== "" || vi.op !== "";
  yank = vi.yank;
  yankLines = vi.yankLines;
  lastSearch = vi.lastSearch;
  searchDir = vi.searchDir;
  lastFind = vi.lastFind;
  lastChange = vi.lastChange;
  studioState.vi = studioState.newVi();
  studioState.vi.yank = yank;
  studioState.vi.yankLines = yankLines;
  studioState.vi.lastSearch = lastSearch;
  studioState.vi.searchDir = searchDir;
  studioState.vi.lastFind = lastFind;
  studioState.vi.lastChange = lastChange;
  if (show && studioState.viKeys && dom.setStatus) dom.setStatus("Vi command");
};

function viBreakLen(text, index) {
  if (index < 0 || index >= text.length) return 0;
  if (text.charAt(index) === "\r") {
    if (index + 1 < text.length && text.charAt(index + 1) === "\n") return 2;
    return 1;
  }
  if (text.charAt(index) === "\n") return 1;
  return 0;
}

function viLineStart(text, index) {
  var i = index;
  if (i > text.length) i = text.length;
  if (i < 0) i = 0;
  if (i === text.length && i > 0 && (text.charAt(i - 1) === "\n" || text.charAt(i - 1) === "\r")) {
    i--;
    if (i > 0 && text.charAt(i) === "\n" && text.charAt(i - 1) === "\r") i--;
  }
  while (i > 0 && text.charAt(i - 1) !== "\n" && text.charAt(i - 1) !== "\r") i--;
  return i;
}

function viLineEnd(text, index) {
  var i = viLineStart(text, index);
  while (i < text.length && text.charAt(i) !== "\n" && text.charAt(i) !== "\r") i++;
  return i;
}

function viNormalPlace(text, index) {
  var start;
  var end;
  if (text.length === 0) return 0;
  if (index < 0) index = 0;
  if (index > text.length) index = text.length;
  start = viLineStart(text, index);
  end = viLineEnd(text, index);
  if (end <= start) return start;
  if (index >= end) return end - 1;
  return index;
}

function viIsCursor(text, index) {
  if (index < 0) return false;
  if (text.length === 0) return index === 0;
  return viNormalPlace(text, index) === index;
}

function viNextLine(text, index) {
  var end = viLineEnd(text, index);
  var br = viBreakLen(text, end);
  if (br === 0) return -1;
  if (end + br >= text.length) return -1;
  return end + br;
}

function viPrevLine(text, index) {
  var start = viLineStart(text, index);
  if (start === 0) return -1;
  return viLineStart(text, start - 1);
}

function viLineCount(text) {
  var n = 1;
  var i = 0;
  var b;
  if (text.length === 0) return 1;
  while (i < text.length) {
    b = viBreakLen(text, i);
    if (b > 0) {
      if (i + b < text.length) n++;
      i += b;
    } else {
      i++;
    }
  }
  return n;
}

function viLineStartAt(text, number) {
  var n = 1;
  var i = 0;
  var b;
  var last = viLineCount(text);
  if (number < 1) number = 1;
  if (number > last) number = last;
  if (text.length === 0 || number === 1) return 0;
  while (i < text.length && n < number) {
    b = viBreakLen(text, i);
    if (b > 0) {
      i += b;
      n++;
    } else {
      i++;
    }
  }
  if (i > text.length) return text.length;
  return i;
}

function viFirstNonBlank(text, index) {
  var i = viLineStart(text, index);
  var end = viLineEnd(text, index);
  while (i < end && (text.charAt(i) === " " || text.charAt(i) === "\t")) i++;
  return viNormalPlace(text, i);
}

function viPlaceColumn(text, line, column) {
  var start = viLineStart(text, line);
  var end = viLineEnd(text, line);
  var at;
  if (end <= start) return start;
  at = start + column;
  if (at >= end) at = end - 1;
  if (at < start) at = start;
  return at;
}

function viFileNewline(text) {
  if (text.indexOf("\r\n") !== -1) return "\r\n";
  return "\n";
}

function viIsWord(ch) {
  return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") ||
    (ch >= "0" && ch <= "9") || ch === "_";
}

function viIsBlank(ch) {
  return ch === " " || ch === "\t";
}

function viSkipSpace(text, index) {
  var i = index;
  var b;
  while (i < text.length) {
    b = viBreakLen(text, i);
    if (b > 0) {
      if (i + b >= text.length) return text.length;
      i += b;
    } else if (viIsBlank(text.charAt(i))) {
      i++;
    } else {
      break;
    }
  }
  return i;
}

function viWordForward(text, caret) {
  var i = caret;
  var ch;
  if (i >= text.length) return -1;
  if (viBreakLen(text, i) > 0) return viSkipSpace(text, i);
  ch = text.charAt(i);
  if (viIsBlank(ch)) return viSkipSpace(text, i);
  if (viIsWord(ch)) {
    while (i < text.length && viIsWord(text.charAt(i))) i++;
  } else {
    while (i < text.length && viBreakLen(text, i) === 0 &&
        !viIsBlank(text.charAt(i)) && !viIsWord(text.charAt(i))) {
      i++;
    }
  }
  return viSkipSpace(text, i);
}

function viWordEnd(text, caret) {
  var i = caret;
  var ch;
  if (text.length === 0 || caret >= text.length) return -1;
  if (viBreakLen(text, i) > 0) i += viBreakLen(text, i);
  else i++;
  i = viSkipSpace(text, i);
  if (i >= text.length) return -1;
  ch = text.charAt(i);
  if (viIsWord(ch)) {
    while (i + 1 < text.length && viIsWord(text.charAt(i + 1))) i++;
  } else if (!viIsBlank(ch) && viBreakLen(text, i) === 0) {
    while (i + 1 < text.length && viBreakLen(text, i + 1) === 0 &&
        !viIsBlank(text.charAt(i + 1)) && !viIsWord(text.charAt(i + 1))) {
      i++;
    }
  } else {
    return -1;
  }
  return i;
}

function viWordBack(text, caret) {
  var i = caret;
  if (i <= 0) return -1;
  i--;
  while (i > 0 && (viIsBlank(text.charAt(i)) || viBreakLen(text, i) > 0)) i--;
  if (i < 0 || viBreakLen(text, i) > 0) return -1;
  if (viIsWord(text.charAt(i))) {
    while (i > 0 && viIsWord(text.charAt(i - 1))) i--;
  } else if (!viIsBlank(text.charAt(i))) {
    while (i > 0 && viBreakLen(text, i - 1) === 0 &&
        !viIsBlank(text.charAt(i - 1)) && !viIsWord(text.charAt(i - 1))) {
      i--;
    }
  }
  return i;
}

function viRepeatStep(text, caret, count, step) {
  var at = caret;
  var i;
  var next;
  for (i = 0; i < count; i++) {
    next = step(text, at);
    if (next < 0 || next === at) break;
    at = next;
  }
  return at;
}

function viFindHit(text, caret, ch, dir, count) {
  var start = viLineStart(text, caret);
  var end = viLineEnd(text, caret);
  var i;
  var seen = 0;
  if (!ch || count < 1) return -1;
  if (dir >= 0) {
    for (i = caret + 1; i < end; i++) {
      if (text.charAt(i) === ch) {
        seen++;
        if (seen === count) return i;
      }
    }
  } else {
    for (i = caret - 1; i >= start; i--) {
      if (text.charAt(i) === ch) {
        seen++;
        if (seen === count) return i;
      }
    }
  }
  return -1;
}

function viFinish(state) {
  state.op = "";
  state.opCount = 0;
  state.pending = "";
  state.search = "";
  state.count = 0;
  state.countSet = false;
}

function viNoteEdit(state, change) {
  if (!state || !state.op || state.op === "y") return;
  state.pendingChange = change;
}

function viRepeat(state) {
  var a = state.opCount > 0 ? state.opCount : 1;
  var b = state.countSet && state.count > 0 ? state.count : 1;
  var n = a * b;
  if (n > 1000000) n = 1000000;
  if (n < 1) n = 1;
  return n;
}

function viTyped(state) {
  if (state.countSet && state.count > 0) return state.count;
  if (state.opCount > 0) return state.opCount;
  return 0;
}

function viRemember(state, text, caret, sticky) {
  if (sticky) {
    state.keepColumn = true;
    state.column = 1000000;
    return;
  }
  state.keepColumn = false;
  state.column = caret - viLineStart(text, caret);
}

function viHold(caret) {
  return { consumed: true, caret: caret };
}

function viSpecial(key) {
  return key === "Escape" || key === "Backspace" || key === "Delete" ||
    key === "Enter" || key === "Tab" || key === "ArrowLeft" ||
    key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown";
}

function viBreakBefore(text, index) {
  if (index >= 2 && text.charAt(index - 2) === "\r" && text.charAt(index - 1) === "\n") return 2;
  if (index >= 1 && (text.charAt(index - 1) === "\n" || text.charAt(index - 1) === "\r")) return 1;
  return 0;
}

function viLineBounds(text, caret, dest) {
  var from = viLineStart(text, caret < dest ? caret : dest);
  var last = viLineStart(text, caret > dest ? caret : dest);
  var lastEnd = viLineEnd(text, last);
  var br = viBreakLen(text, lastEnd);
  var to;
  if (br > 0) to = lastEnd + br;
  else {
    to = text.length;
    if (from > 0) from -= viBreakBefore(text, from);
  }
  return { from: from, to: to };
}

function viAsLineYank(chunk) {
  var lead;
  var rest;
  if (!chunk) return "";
  lead = viBreakLen(chunk, 0);
  if (lead > 0 && lead < chunk.length) {
    rest = chunk.substring(lead);
    if (rest.charAt(rest.length - 1) !== "\n" && rest.charAt(rest.length - 1) !== "\r") {
      chunk = rest + chunk.substring(0, lead);
    }
  }
  if (chunk.charAt(chunk.length - 1) !== "\n" && chunk.charAt(chunk.length - 1) !== "\r") {
    if (chunk.indexOf("\r\n") !== -1) chunk += "\r\n";
    else if (chunk.indexOf("\r") !== -1) chunk += "\r";
    else chunk += "\n";
  }
  return chunk;
}

function viEndsBreak(chunk) {
  if (!chunk) return false;
  var end = chunk.charAt(chunk.length - 1);
  return end === "\n" || end === "\r";
}

function viSearchAt(text, caret, query, dir) {
  var at;
  if (!query) return -1;
  if (dir >= 0) {
    at = text.indexOf(query, caret + 1);
    if (at < 0) at = text.indexOf(query);
  } else {
    at = caret > 0 ? text.lastIndexOf(query, caret - 1) : -1;
    if (at < 0) at = text.lastIndexOf(query);
  }
  if (at === caret) return -1;
  return at;
}

function viMoveDown(text, caret, count, column) {
  var line = viLineStart(text, caret);
  var i;
  var moved = false;
  var next;
  for (i = 0; i < count; i++) {
    next = viNextLine(text, line);
    if (next < 0) break;
    line = next;
    moved = true;
  }
  return { moved: moved, caret: viPlaceColumn(text, line, column) };
}

function viMoveUp(text, caret, count, column) {
  var line = viLineStart(text, caret);
  var i;
  var moved = false;
  var next;
  for (i = 0; i < count; i++) {
    next = viPrevLine(text, line);
    if (next < 0) break;
    line = next;
    moved = true;
  }
  return { moved: moved, caret: viPlaceColumn(text, line, column) };
}

function viGoLine(text, number) {
  return viFirstNonBlank(text, viLineStartAt(text, number));
}

function viCharMotion(text, caret, name, count) {
  var end = viLineEnd(text, caret);
  var start = viLineStart(text, caret);
  var last = end <= start ? start : end - 1;
  var at;
  var raw;
  if (name === "h") {
    at = caret - count;
    if (at < start) at = start;
    return { kind: "char", caret: at, from: at, to: caret, horizontal: true };
  }
  if (name === "l") {
    at = caret + count;
    if (at > last) at = last;
    return { kind: "char", caret: at, from: caret, to: at, horizontal: true };
  }
  if (name === "0") {
    return { kind: "char", caret: start, from: start, to: caret, horizontal: true };
  }
  if (name === "^") {
    at = viFirstNonBlank(text, caret);
    if (at >= caret) return { kind: "char", caret: at, from: caret, to: at, horizontal: true };
    return { kind: "char", caret: at, from: at, to: caret, horizontal: true };
  }
  if (name === "$") {
    return {
      kind: "char",
      caret: last,
      from: caret,
      to: end,
      horizontal: true,
      sticky: true
    };
  }
  if (name === "w") {
    raw = viRepeatStep(text, caret, count, viWordForward);
    at = viIsCursor(text, raw) ? raw : caret;
    return { kind: "char", caret: at, from: caret, to: raw > caret ? raw : caret, horizontal: true };
  }
  if (name === "b") {
    raw = viRepeatStep(text, caret, count, viWordBack);
    if (raw < 0) raw = caret;
    return { kind: "char", caret: raw, from: raw, to: caret, horizontal: true };
  }
  if (name === "e") {
    raw = viRepeatStep(text, caret, count, viWordEnd);
    if (raw < 0) raw = caret;
    at = raw;
    if (raw === caret) return { kind: "fail", caret: caret };
    if (raw > caret) return { kind: "char", caret: at, from: caret, to: raw + 1, horizontal: true };
    return { kind: "char", caret: at, from: raw, to: caret + 1, horizontal: true };
  }
  return { kind: "fail", caret: caret };
}

function viColumn(state, text, caret) {
  if (!state.keepColumn) state.column = caret - viLineStart(text, caret);
  state.keepColumn = true;
  return state.column;
}

function viApplyChar(state, text, caret, motion) {
  var removed;
  var at;
  var chunk;
  if (!motion || motion.kind === "fail" || motion.from === motion.to) {
    viFinish(state);
    return viHold(caret);
  }
  chunk = text.substring(motion.from, motion.to);
  if (state.op === "y") {
    state.yank = chunk;
    state.yankLines = false;
    at = motion.from;
    viRemember(state, text, at, false);
    viFinish(state);
    return viHold(at);
  }
  removed = text.substring(0, motion.from) + text.substring(motion.to);
  at = viNormalPlace(removed, motion.from);
  state.yank = chunk;
  state.yankLines = false;
  viRemember(state, removed, at, false);
  if (state.op === "c") {
    state.mode = "insert";
    viFinish(state);
    return { consumed: true, text: removed, caret: motion.from, status: "Vi insert" };
  }
  viFinish(state);
  return { consumed: true, text: removed, caret: at };
}

function viApplyLines(state, text, caret, dest, change) {
  var bounds = viLineBounds(text, caret, dest);
  var chunk = viAsLineYank(text.substring(bounds.from, bounds.to));
  var removed;
  var indentAt;
  var at;
  state.yank = chunk;
  state.yankLines = true;
  if (state.op === "y") {
    viFinish(state);
    return viHold(caret);
  }
  if (change) {
    indentAt = viLineStart(text, caret < dest ? caret : dest);
    while (indentAt < viLineEnd(text, indentAt) &&
        (text.charAt(indentAt) === " " || text.charAt(indentAt) === "\t")) {
      indentAt++;
    }
    removed = text.substring(0, indentAt) + text.substring(viLineEnd(text, dest));
    state.mode = "insert";
    viRemember(state, removed, indentAt, false);
    viFinish(state);
    return { consumed: true, text: removed, caret: indentAt, status: "Vi insert" };
  }
  removed = text.substring(0, bounds.from) + text.substring(bounds.to);
  at = viFirstNonBlank(removed, bounds.from);
  viRemember(state, removed, at, false);
  viFinish(state);
  return { consumed: true, text: removed, caret: at };
}

function viDeleteUnder(state, text, caret) {
  var end = viLineEnd(text, caret);
  var count = viRepeat(state);
  var n;
  var removed;
  var at;
  viFinish(state);
  if (caret >= end) return viHold(caret);
  n = count;
  if (n > end - caret) n = end - caret;
  state.pendingChange = { kind: "x", count: count };
  removed = text.substring(0, caret) + text.substring(caret + n);
  at = caret;
  if (at >= viLineEnd(removed, at) && at > viLineStart(removed, at)) at--;
  at = viNormalPlace(removed, at);
  state.yank = text.substring(caret, caret + n);
  state.yankLines = false;
  viRemember(state, removed, at, false);
  return { consumed: true, text: removed, caret: at };
}

function viDeleteBefore(state, text, caret) {
  var start = viLineStart(text, caret);
  var count = viRepeat(state);
  var n;
  var from;
  var removed;
  viFinish(state);
  n = count;
  if (n > caret - start) n = caret - start;
  if (n < 1) return viHold(caret);
  from = caret - n;
  state.pendingChange = { kind: "X", count: count };
  removed = text.substring(0, from) + text.substring(caret);
  state.yank = text.substring(from, caret);
  state.yankLines = false;
  viRemember(state, removed, from, false);
  return { consumed: true, text: removed, caret: viNormalPlace(removed, from) };
}

function viJoin(state, text, caret) {
  var count = viRepeat(state);
  var times = count;
  var current = text;
  var at = caret;
  var i;
  var once;
  if (times < 2) times = 1;
  else times = times - 1;
  viFinish(state);
  for (i = 0; i < times; i++) {
    once = viJoinOnce(current, at);
    if (!once) break;
    current = once.text;
    at = once.caret;
  }
  if (current === text) return viHold(caret);
  state.pendingChange = { kind: "J", count: count };
  viRemember(state, current, at, false);
  return { consumed: true, text: current, caret: at };
}

function viJoinOnce(text, caret) {
  var start = viLineStart(text, caret);
  var end = viLineEnd(text, caret);
  var br = viBreakLen(text, end);
  var next;
  var nextEnd;
  var content;
  var leftBlank;
  var space;
  var at;
  if (br === 0 || end + br >= text.length) return null;
  next = end + br;
  nextEnd = viLineEnd(text, next);
  content = next;
  while (content < nextEnd && viIsBlank(text.charAt(content))) content++;
  leftBlank = end === start || viIsBlank(text.charAt(end - 1));
  space = !leftBlank && content < nextEnd;
  if (space) at = end;
  else if (end > start) at = end - 1;
  else at = end;
  return {
    text: text.substring(0, end) + (space ? " " : "") + text.substring(content),
    caret: at
  };
}

function viOpen(text, caret, below) {
  var nl = viFileNewline(text);
  var at;
  var next;
  if (below) {
    at = viLineEnd(text, caret);
    next = text.substring(0, at) + nl + text.substring(at);
    if (viBreakLen(text, at) === 0) next += nl;
    return { text: next, caret: at + nl.length };
  }
  at = viLineStart(text, caret);
  next = text.substring(0, at) + nl + text.substring(at);
  return { text: next, caret: at };
}

function viPasteLine(text, caret, yank, after) {
  var chunk = yank;
  var at;
  var caretAt;
  var end;
  var br;
  var next;
  if (!viEndsBreak(chunk)) chunk += viFileNewline(text);
  if (after) {
    end = viLineEnd(text, caret);
    br = viBreakLen(text, end);
    if (br > 0 && end + br < text.length) {
      at = end + br;
      caretAt = at;
    } else {
      at = text.length;
      if (text.length > 0 && br === 0) {
        chunk = viFileNewline(text) + chunk;
        caretAt = text.length + (viFileNewline(text).length);
      } else {
        caretAt = at;
      }
    }
  } else {
    at = viLineStart(text, caret);
    caretAt = at;
  }
  next = text.substring(0, at) + chunk + text.substring(at);
  return { text: next, caret: viFirstNonBlank(next, caretAt) };
}

function viPasteChar(text, caret, yank, after) {
  var at = caret;
  var next;
  var landed;
  if (after && caret < text.length && viBreakLen(text, caret) === 0) at = caret + 1;
  next = text.substring(0, at) + yank + text.substring(at);
  landed = yank.length ? at + yank.length - 1 : at;
  return { text: next, caret: viNormalPlace(next, landed) };
}

function viReplace(state, text, caret, ch) {
  var count = viRepeat(state);
  var end = viLineEnd(text, caret);
  var rep = "";
  var i;
  var removed;
  var at;
  viFinish(state);
  if (count > end - caret) return viHold(caret);
  state.pendingChange = { kind: "r", count: count, arg: ch };
  for (i = 0; i < count; i++) rep += ch;
  removed = text.substring(0, caret) + rep + text.substring(caret + count);
  at = caret + count - 1;
  viRemember(state, removed, at, false);
  return { consumed: true, text: removed, caret: at };
}

function viRunFind(state, text, caret, ch, dir, till, count) {
  var hit = viFindHit(text, caret, ch, dir, count);
  var motion;
  if (hit < 0) return null;
  state.lastFind = { ch: ch, dir: dir, till: !!till };
  if (till) {
    if (dir >= 0) {
      motion = { kind: "char", caret: hit > caret ? hit - 1 : caret, from: caret, to: hit, horizontal: true };
    } else {
      motion = { kind: "char", caret: hit + 1, from: hit + 1, to: caret + 1, horizontal: true };
    }
  } else if (dir >= 0) {
    motion = { kind: "char", caret: hit, from: caret, to: hit + 1, horizontal: true };
  } else {
    motion = { kind: "char", caret: hit, from: hit, to: caret + 1, horizontal: true };
  }
  if (!state.op) {
    var at = viIsCursor(text, motion.caret) ? motion.caret : caret;
    viRemember(state, text, at, false);
    viFinish(state);
    return viHold(at);
  }
  viNoteEdit(state, {
    kind: "find",
    op: state.op,
    ch: ch,
    dir: dir,
    till: !!till,
    count: count
  });
  return viApplyChar(state, text, caret, motion);
}

function viInsertAt(state, text, caret, at) {
  state.mode = "insert";
  viFinish(state);
  state.keepColumn = false;
  return { consumed: true, caret: at, status: "Vi insert" };
}

function viCommandInsert(state, text, caret, key) {
  var at;
  if (key === "Escape") {
    state.mode = "normal";
    viFinish(state);
    at = caret;
    if (at > viLineStart(text, at)) at--;
    at = viNormalPlace(text, at);
    viRemember(state, text, at, false);
    return { consumed: true, caret: at, status: "Vi command" };
  }
  if (key === "Tab" || key === "Enter" || key === "Backspace" || key === "Delete" ||
      key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown") {
    return { consumed: false };
  }
  return { consumed: false };
}

function viCommandSearch(state, text, caret, key) {
  var dir;
  var query;
  var at;
  if (key === "Escape") {
    viFinish(state);
    return { consumed: true, caret: caret, status: "Vi command" };
  }
  if (key === "Enter") {
    dir = state.pending === "?" ? -1 : 1;
    query = state.search;
    state.lastSearch = query;
    state.searchDir = dir;
    viFinish(state);
    if (!query) return { consumed: true, caret: caret, status: "Vi command" };
    at = viSearchAt(text, caret, query, dir);
    if (at < 0) {
      return { consumed: true, caret: caret, status: "Pattern not found: " + (dir < 0 ? "?" : "/") + query };
    }
    at = viNormalPlace(text, at);
    viRemember(state, text, at, false);
    return { consumed: true, caret: at, status: "Vi command" };
  }
  if (key === "Backspace") {
    if (state.search.length > 0) state.search = state.search.substring(0, state.search.length - 1);
    return { consumed: true, caret: caret, status: state.pending + state.search };
  }
  if (viSpecial(key) || !key || key.length > 2) return { consumed: true, caret: caret, status: state.pending + state.search };
  state.search += key;
  return { consumed: true, caret: caret, status: state.pending + state.search };
}

function viTakeDigit(state, key) {
  var n;
  if (key.length !== 1 || key < "0" || key > "9") return false;
  if (key === "0" && !state.countSet) return false;
  n = state.count * 10 + (key.charCodeAt(0) - 48);
  if (n > 1000000) n = 1000000;
  state.count = n;
  state.countSet = true;
  return true;
}

function viMotionKey(key, op) {
  if (key === "h" || key === "ArrowLeft" || key === "Backspace") return "h";
  if (key === "l" || key === "ArrowRight") return "l";
  if (key === "j" || key === "ArrowDown") return "j";
  if (key === "k" || key === "ArrowUp") return "k";
  if (op && key === "Enter") return "j";
  if (key === "0" || key === "$" || key === "^" || key === "w" || key === "b" || key === "e" || key === "G") return key;
  return "";
}

function viRunMotion(state, text, caret, name) {
  var count = viRepeat(state);
  var motion;
  var vertical;
  var number;
  var at;
  if (name === "j" || name === "k") {
    vertical = name === "j" ?
      viMoveDown(text, caret, count, viColumn(state, text, caret)) :
      viMoveUp(text, caret, count, viColumn(state, text, caret));
    if (!state.op) return viHold(vertical.caret);
    if (!vertical.moved) {
      viFinish(state);
      return viHold(caret);
    }
    viNoteEdit(state, {
      kind: "motion", op: state.op, motion: name, count: count, typed: viTyped(state)
    });
    return viApplyLines(state, text, caret, vertical.caret, state.op === "c");
  }
  if (name === "G") {
    number = viTyped(state);
    if (!number) number = viLineCount(text);
    at = viGoLine(text, number);
    if (!state.op) {
      viRemember(state, text, at, false);
      viFinish(state);
      return viHold(at);
    }
    viNoteEdit(state, {
      kind: "motion", op: state.op, motion: "G", count: count, typed: viTyped(state)
    });
    return viApplyLines(state, text, caret, at, state.op === "c");
  }
  motion = viCharMotion(text, caret, name, count);
  if (!state.op) {
    if (motion.kind === "fail") {
      viFinish(state);
      return viHold(caret);
    }
    viRemember(state, text, motion.caret, !!motion.sticky);
    viFinish(state);
    return viHold(motion.caret);
  }
  viNoteEdit(state, {
    kind: "motion", op: state.op, motion: name, count: count, typed: viTyped(state)
  });
  return viApplyChar(state, text, caret, motion);
}

function viRunGg(state, text, caret) {
  var number = viTyped(state);
  var at;
  if (!number) number = 1;
  at = viGoLine(text, number);
  if (!state.op) {
    viRemember(state, text, at, false);
    viFinish(state);
    return viHold(at);
  }
  viNoteEdit(state, {
    kind: "gg", op: state.op, motion: "gg", count: number > 0 ? number : 1, typed: number
  });
  return viApplyLines(state, text, caret, at, state.op === "c");
}

function viPageSpan() {
  var page = 20;
  var lines;
  if (typeof studioState.viPageLines === "function") {
    page = parseInt(studioState.viPageLines(), 10);
  }
  if (page !== page || page < 1) page = 20;
  if (page > 100000) page = 100000;
  lines = page > 2 ? page - 2 : page;
  if (lines < 1) lines = 1;
  return lines;
}

function viRunPage(state, text, caret, down) {
  var lines = viPageSpan() * viRepeat(state);
  var column;
  var vertical;
  if (lines > 1000000) lines = 1000000;
  if (lines < 1) lines = 1;
  column = viColumn(state, text, caret);
  vertical = down ?
    viMoveDown(text, caret, lines, column) :
    viMoveUp(text, caret, lines, column);
  if (!state.op) {
    viFinish(state);
    return viHold(vertical.caret);
  }
  if (!vertical.moved) {
    viFinish(state);
    return viHold(caret);
  }
  return viApplyLines(state, text, caret, vertical.caret, state.op === "c");
}

function viRunLines(state, text, caret, change) {
  var count = viRepeat(state);
  var line = viLineStart(text, caret);
  var i;
  var next;
  for (i = 1; i < count; i++) {
    next = viNextLine(text, line);
    if (next < 0) break;
    line = next;
  }
  state.op = change ? "c" : state.op;
  if (!state.op) state.op = "d";
  if (state.op !== "y") {
    state.pendingChange = { kind: "lines", count: count, change: !!change };
  }
  return viApplyLines(state, text, caret, line, change);
}

function viReplayCount(state, change) {
  if (state.countSet && state.count > 0) return state.count;
  if (change && change.count > 0) return change.count;
  return 1;
}

function viReplay(state, text, caret) {
  var change = state.lastChange;
  var count;
  var typed;
  var lineCount;
  var found;
  var current;
  var at;
  var once;
  var i;
  if (!change) {
    viFinish(state);
    return viHold(caret);
  }
  typed = !!(state.countSet && state.count > 0);
  count = viReplayCount(state, change);
  viFinish(state);
  if (change.kind === "lines") {
    state.count = count;
    state.countSet = true;
    state.op = change.change ? "c" : "d";
    return viRunLines(state, text, caret, !!change.change);
  }
  if (change.kind === "motion" || change.kind === "gg") {
    state.op = change.op === "c" ? "c" : "d";
    if (change.motion === "G" || change.motion === "gg") {
      lineCount = typed ? count : change.typed;
      if (lineCount > 0) {
        state.count = lineCount;
        state.countSet = true;
      }
    } else {
      state.count = count;
      state.countSet = true;
    }
    if (change.motion === "gg") return viRunGg(state, text, caret);
    return viRunMotion(state, text, caret, change.motion);
  }
  if (change.kind === "find") {
    state.op = change.op === "c" ? "c" : "d";
    found = viRunFind(state, text, caret, change.ch, change.dir, !!change.till, count);
    if (!found) {
      viFinish(state);
      return viHold(caret);
    }
    return found;
  }
  if (change.kind === "x") {
    state.count = count;
    state.countSet = true;
    return viDeleteUnder(state, text, caret);
  }
  if (change.kind === "X") {
    state.count = count;
    state.countSet = true;
    return viDeleteBefore(state, text, caret);
  }
  if (change.kind === "r") {
    state.count = count;
    state.countSet = true;
    return viReplace(state, text, caret, change.arg);
  }
  if (change.kind === "J") {
    state.count = count;
    state.countSet = true;
    return viJoin(state, text, caret);
  }
  if (change.kind === "open") {
    current = text;
    at = caret;
    for (i = 0; i < count; i++) {
      once = viOpen(current, at, !!change.below);
      current = once.text;
      at = once.caret;
    }
    state.mode = "insert";
    state.pendingChange = { kind: "open", below: !!change.below, count: count };
    return { consumed: true, text: current, caret: at, status: "Vi insert" };
  }
  if (change.kind === "paste") {
    if (!state.yank) return viHold(caret);
    current = text;
    at = caret;
    for (i = 0; i < count; i++) {
      if (state.yankLines) once = viPasteLine(current, at, state.yank, !!change.after);
      else once = viPasteChar(current, at, state.yank, !!change.after);
      current = once.text;
      at = once.caret;
    }
    state.pendingChange = { kind: "paste", after: !!change.after, count: count };
    viRemember(state, current, at, false);
    return { consumed: true, text: current, caret: at };
  }
  return viHold(caret);
}

studioState.viCommand = function(state, text, caret, key) {
  var name;
  var at;
  var opened;
  var found;
  var vertical;
  if (!state) return { consumed: false };
  if (text == null) text = "";
  text = String(text);
  if (caret < 0 || caret !== caret) caret = 0;
  key = key == null ? "" : String(key);
  if (state.mode === "insert") return viCommandInsert(state, text, caret, key);
  caret = viNormalPlace(text, caret);
  if (state.pending === "/" || state.pending === "?") return viCommandSearch(state, text, caret, key);
  if (state.pending === "r") {
    if (key === "Escape" || viSpecial(key) || !key || key.length > 2) {
      viFinish(state);
      return viHold(caret);
    }
    return viReplace(state, text, caret, key);
  }
  if (state.pending === "f" || state.pending === "F" || state.pending === "t" || state.pending === "T") {
    if (key === "Escape" || viSpecial(key) || !key || key.length > 2) {
      viFinish(state);
      return viHold(caret);
    }
    found = viRunFind(
      state, text, caret, key,
      state.pending === "F" || state.pending === "T" ? -1 : 1,
      state.pending === "t" || state.pending === "T",
      viRepeat(state)
    );
    if (!found) {
      viFinish(state);
      return viHold(caret);
    }
    return found;
  }
  if (state.pending === "g") {
    if (key === "g") return viRunGg(state, text, caret);
    viFinish(state);
    return viHold(caret);
  }
  if (key === "Escape") {
    viFinish(state);
    return viHold(caret);
  }
  if (key === "ctrl+b" || key === "ctrl+f") {
    return viRunPage(state, text, caret, key === "ctrl+f");
  }
  if (viTakeDigit(state, key)) return viHold(caret);
  if (key === "g") {
    state.pending = "g";
    return viHold(caret);
  }
  if (key === "f" || key === "F" || key === "t" || key === "T") {
    state.pending = key;
    return viHold(caret);
  }
  if (!state.op && (key === "/" || key === "?")) {
    state.pending = key;
    state.search = "";
    return { consumed: true, caret: caret, status: key };
  }
  if (!state.op && key === "r") {
    state.pending = "r";
    return viHold(caret);
  }
  if (!state.op && (key === "d" || key === "y" || key === "c")) {
    state.op = key;
    state.opCount = state.countSet && state.count > 0 ? state.count : 0;
    state.count = 0;
    state.countSet = false;
    return viHold(caret);
  }
  if (state.op && key === state.op) {
    return viRunLines(state, text, caret, state.op === "c");
  }
  if (key === ".") return viReplay(state, text, caret);
  if (key === "x" || key === "Delete") {
    if (state.op) {
      viFinish(state);
      return viHold(caret);
    }
    return viDeleteUnder(state, text, caret);
  }
  if (key === "X") {
    if (state.op) {
      viFinish(state);
      return viHold(caret);
    }
    return viDeleteBefore(state, text, caret);
  }
  if (!state.op && key === "D") {
    state.op = "d";
    return viRunMotion(state, text, caret, "$");
  }
  if (!state.op && key === "C") {
    state.op = "c";
    return viRunMotion(state, text, caret, "$");
  }
  if (!state.op && key === "J") return viJoin(state, text, caret);
  if (!state.op && key === "u") {
    var times = viRepeat(state);
    viFinish(state);
    return { consumed: true, caret: caret, undo: times };
  }
  if (!state.op && (key === "n" || key === "N")) {
    var dir = state.searchDir || 1;
    if (key === "N") dir = -dir;
    viFinish(state);
    if (!state.lastSearch) return viHold(caret);
    at = viSearchAt(text, caret, state.lastSearch, dir);
    if (at < 0) {
      return { consumed: true, caret: caret, status: "Pattern not found: " + (dir < 0 ? "?" : "/") + state.lastSearch };
    }
    at = viNormalPlace(text, at);
    viRemember(state, text, at, false);
    return viHold(at);
  }
  if (!state.op && (key === ";" || key === ",")) {
    var find = state.lastFind;
    var findDir;
    var findCount = viRepeat(state);
    viFinish(state);
    if (!find) return viHold(caret);
    findDir = key === "," ? -find.dir : find.dir;
    found = viRunFind(state, text, caret, find.ch, findDir, find.till, findCount);
    if (!found) return viHold(caret);
    return found;
  }
  if (!state.op && (key === "p" || key === "P")) {
    var after = key === "p";
    viFinish(state);
    if (!state.yank) return viHold(caret);
    if (state.yankLines) opened = viPasteLine(text, caret, state.yank, after);
    else opened = viPasteChar(text, caret, state.yank, after);
    state.pendingChange = { kind: "paste", after: after, count: 1 };
    viRemember(state, opened.text, opened.caret, false);
    return { consumed: true, text: opened.text, caret: opened.caret };
  }
  if (!state.op && (key === "i" || key === "a" || key === "I" || key === "A" || key === "o" || key === "O")) {
    if (key === "i") return viInsertAt(state, text, caret, caret);
    if (key === "a") return viInsertAt(state, text, caret, viLineEnd(text, caret) > caret && viBreakLen(text, caret) === 0 ? caret + 1 : caret);
    if (key === "I") return viInsertAt(state, text, caret, viFirstNonBlank(text, caret));
    if (key === "A") return viInsertAt(state, text, caret, viLineEnd(text, caret));
    opened = viOpen(text, caret, key === "o");
    state.mode = "insert";
    viFinish(state);
    state.pendingChange = { kind: "open", below: key === "o", count: 1 };
    return { consumed: true, text: opened.text, caret: opened.caret, status: "Vi insert" };
  }
  if (!state.op && key === "Enter") {
    vertical = viMoveDown(text, caret, viRepeat(state), viColumn(state, text, caret));
    at = viFirstNonBlank(text, vertical.caret);
    viRemember(state, text, at, false);
    viFinish(state);
    return viHold(at);
  }
  if (!state.op && key === "Tab") {
    viFinish(state);
    return viHold(caret);
  }
  name = viMotionKey(key, state.op);
  if (name) return viRunMotion(state, text, caret, name);
  viFinish(state);
  return viHold(caret);
};

studioState.viBlockEnd = function(text, caret, mode) {
  var code;
  var next;
  text = text == null ? "" : String(text);
  if (typeof caret !== "number" || caret !== caret || caret < 0) return 0;
  if (mode === "insert" || caret >= text.length) return caret;
  if (text.charAt(caret) === "\n" || text.charAt(caret) === "\r") return caret;
  code = text.charCodeAt(caret);
  if (code >= 0xD800 && code <= 0xDBFF && caret + 1 < text.length) {
    next = text.charCodeAt(caret + 1);
    if (next >= 0xDC00 && next <= 0xDFFF) return caret + 2;
  }
  return caret + 1;
};

studioState.viPlace = function(text, caret) {
  var mode;
  var end;
  if (!dom.setSelection || typeof caret !== "number") return;
  mode = studioState.vi && studioState.vi.mode;
  end = studioState.viBlockEnd(text, caret, mode);
  dom.setSelection("script-body", caret, end);
};

studioState.viShowCursor = function() {
  var range;
  var parts;
  var start;
  var end;
  var caret;
  var text;
  var block;
  if (!studioState.viKeys || !dom.selectionRange || !dom.getValue || !dom.setSelection) return;
  if (!studioState.vi) studioState.vi = studioState.newVi();
  try {
    range = dom.selectionRange("script-body");
    text = dom.getValue("script-body");
  } catch (error) {
    return;
  }
  parts = String(range == null ? "" : range).split(" ");
  if (parts.length < 2) return;
  start = parseInt(parts[0], 10);
  end = parseInt(parts[1], 10);
  if (start !== start || end !== end) return;
  caret = start < end ? start : end;
  text = text == null ? "" : String(text);
  block = studioState.viBlockEnd(text, caret, studioState.vi.mode);
  if (start !== caret || end !== block) dom.setSelection("script-body", caret, block);
};

studioState.viCollapseBlock = function() {
  var range;
  var parts;
  var start;
  var end;
  var caret;
  var span;
  var text;
  var code;
  if (studioState.viKeys || !dom.selectionRange || !dom.getValue || !dom.setSelection) return;
  try {
    if (dom.focused && dom.focused() !== "script-body") return;
    range = dom.selectionRange("script-body");
    text = dom.getValue("script-body");
  } catch (error) {
    return;
  }
  parts = String(range == null ? "" : range).split(" ");
  if (parts.length < 2) return;
  start = parseInt(parts[0], 10);
  end = parseInt(parts[1], 10);
  if (start !== start || end !== end || start === end) return;
  caret = start < end ? start : end;
  span = (start < end ? end : start) - caret;
  text = text == null ? "" : String(text);
  if (text.charAt(caret) === "\n" || text.charAt(caret) === "\r") return;
  if (span === 2) {
    code = text.charCodeAt(caret);
    if (!(code >= 0xD800 && code <= 0xDBFF)) return;
  } else if (span !== 1) {
    return;
  }
  dom.setSelection("script-body", caret, caret);
};

studioState.viPageLines = function() {
  var n = 0;
  if (dom.editorPage) {
    try {
      n = dom.editorPage("script-body");
    } catch (error) {
      n = 0;
    }
  }
  n = parseInt(n, 10);
  if (n !== n || n < 1) return 20;
  if (n > 100000) return 100000;
  return n;
};

studioState.commitScript = function(text, caret) {
  var before;
  if (!studioState.scriptPath) return;
  if (text === studioState.scriptText) {
    if (typeof caret === "number") studioState.viPlace(text, caret);
    return;
  }
  before = studioState.beginChange();
  studioState.quiet++;
  try {
    if (dom.reviseText) dom.reviseText("script-body", text);
    else dom.setValue("script-body", text);
    studioState.scriptText = text;
  } finally {
    studioState.quiet--;
  }
  studioState.finishChange(before);
  if (typeof caret === "number") studioState.viPlace(text, caret);
};

studioState.viKey = function(event) {
  var key;
  var range;
  var parts;
  var start;
  var end;
  var caret;
  var text;
  var result;
  var times;
  var n;
  var block;
  var lo;
  var hi;
  if (!studioState.viKeys) return false;
  if (!event || event.key == null) return false;
  key = String(event.key);
  if (key.indexOf("Mouse") === 0) return false;
  if (key.indexOf("+") !== -1 && key !== "ctrl+b" && key !== "ctrl+f") return false;
  if (!dom.focused || dom.focused() !== "script-body") return false;
  if (studioState.busy || studioState.restoring) return true;
  if (!dom.selectionRange || !dom.getValue || !dom.setSelection) return false;
  try {
    range = dom.selectionRange("script-body");
    text = dom.getValue("script-body");
  } catch (error) {
    return false;
  }
  parts = String(range == null ? "" : range).split(" ");
  if (parts.length < 2) return false;
  start = parseInt(parts[0], 10);
  end = parseInt(parts[1], 10);
  if (start !== start || end !== end) return false;
  caret = start < end ? start : end;
  if (text == null) text = "";
  text = String(text);
  if (!studioState.vi) studioState.vi = studioState.newVi();
  result = studioState.viCommand(studioState.vi, text, caret, key);
  if (!result || !result.consumed) return false;
  if (result.undo) {
    times = result.undo;
    if (times < 1) times = 1;
    if (studio.undo) {
      for (n = 0; n < times; n++) studio.undo();
    }
    return true;
  }
  if (result.status && dom.setStatus) dom.setStatus(result.status);
  if (typeof result.text === "string" && result.text !== text) {
    if (studioState.vi.pendingChange) {
      studioState.vi.lastChange = studioState.vi.pendingChange;
    }
    studioState.vi.pendingChange = null;
    studioState.commitScript(result.text, result.caret);
    return true;
  }
  studioState.vi.pendingChange = null;
  if (typeof result.caret === "number") {
    block = studioState.viBlockEnd(text, result.caret, studioState.vi.mode);
    lo = start < end ? start : end;
    hi = start > end ? start : end;
    if (result.caret !== lo || block !== hi) {
      dom.setSelection("script-body", result.caret, block);
    }
  }
  return true;
};

if (!studioState.vi) studioState.vi = studioState.newVi();

api.onReady(function() {
  if (!api.onKey) return;
  api.onKey(function(event) {
    return studioState.viKey(event);
  });
});
