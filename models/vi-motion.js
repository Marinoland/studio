function StudioViMotion(viText) {
  var viBreakLen = viText.viBreakLen;
  var viLineStart = viText.viLineStart;
  var viLineEnd = viText.viLineEnd;
  var viNormalPlace = viText.viNormalPlace;
  var viNextLine = viText.viNextLine;
  var viPrevLine = viText.viPrevLine;
  var viLineStartAt = viText.viLineStartAt;
  var viFirstNonBlank = viText.viFirstNonBlank;
  var viPlaceColumn = viText.viPlaceColumn;
  var viRepeatStep = viText.viRepeatStep;
  var viWordForward = viText.viWordForward;
  var viWordEnd = viText.viWordEnd;
  var viWordBack = viText.viWordBack;
  var viIsCursor = viText.viIsCursor;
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

  function viMotionKey(key, op) {
    if (key === "h" || key === "ArrowLeft" || key === "Backspace") return "h";
    if (key === "l" || key === "ArrowRight") return "l";
    if (key === "j" || key === "ArrowDown") return "j";
    if (key === "k" || key === "ArrowUp") return "k";
    if (op && key === "Enter") return "j";
    if (key === "0" || key === "$" || key === "^" || key === "w" || key === "b" || key === "e" || key === "G") return key;
    return "";
  }

  this.viBreakBefore = viBreakBefore;
  this.viLineBounds = viLineBounds;
  this.viMoveDown = viMoveDown;
  this.viMoveUp = viMoveUp;
  this.viGoLine = viGoLine;
  this.viCharMotion = viCharMotion;
  this.viColumn = viColumn;
  this.viMotionKey = viMotionKey;
}
