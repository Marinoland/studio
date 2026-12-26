function StudioViEditOps(viText, viMotion, viHelpers) {
  var viBreakLen = viText.viBreakLen;
  var viLineStart = viText.viLineStart;
  var viLineEnd = viText.viLineEnd;
  var viNormalPlace = viText.viNormalPlace;
  var viFirstNonBlank = viText.viFirstNonBlank;
  var viFileNewline = viText.viFileNewline;
  var viIsBlank = viText.viIsBlank;
  var viLineBounds = viMotion.viLineBounds;
  var viFinish = viHelpers.finish;
  var viRepeat = viHelpers.repeat;
  var viRemember = viHelpers.remember;
  var viHold = viHelpers.hold;

  function asLineYank(chunk) {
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

  function endsBreak(chunk) {
    if (!chunk) return false;
    var end = chunk.charAt(chunk.length - 1);
    return end === "\n" || end === "\r";
  }

  function joinOnce(text, caret) {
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

  this.applyChar = function(state, text, caret, motion) {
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
  };

  this.applyLines = function(state, text, caret, dest, change) {
    var bounds = viLineBounds(text, caret, dest);
    var chunk = asLineYank(text.substring(bounds.from, bounds.to));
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
  };

  this.deleteUnder = function(state, text, caret) {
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
  };

  this.deleteBefore = function(state, text, caret) {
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
  };

  this.join = function(state, text, caret) {
    var count = viRepeat(state);
    var times = count < 2 ? 1 : count - 1;
    var current = text;
    var at = caret;
    var i;
    var once;
    viFinish(state);
    for (i = 0; i < times; i++) {
      once = joinOnce(current, at);
      if (!once) break;
      current = once.text;
      at = once.caret;
    }
    if (current === text) return viHold(caret);
    state.pendingChange = { kind: "J", count: count };
    viRemember(state, current, at, false);
    return { consumed: true, text: current, caret: at };
  };

  this.openLine = function(text, caret, below) {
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
  };

  this.pasteLine = function(text, caret, yank, after) {
    var chunk = yank;
    var at;
    var caretAt;
    var end;
    var br;
    var next;
    if (!endsBreak(chunk)) chunk += viFileNewline(text);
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
          caretAt = text.length + viFileNewline(text).length;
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
  };

  this.pasteChar = function(text, caret, yank, after) {
    var at = caret;
    var next;
    var landed;
    if (after && caret < text.length && viBreakLen(text, caret) === 0) at = caret + 1;
    next = text.substring(0, at) + yank + text.substring(at);
    landed = yank.length ? at + yank.length - 1 : at;
    return { text: next, caret: viNormalPlace(next, landed) };
  };

  this.replace = function(state, text, caret, ch) {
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
  };
}
