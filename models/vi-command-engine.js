function StudioViCommandEngine(getPageLines) {
  var viText = new StudioViText();
  var viMotion = new StudioViMotion(viText);
  var viHelpers = new StudioViStateHelpers(viText);
  var viEditOps = new StudioViEditOps(viText, viMotion, viHelpers);
  var viSearchOps = new StudioViSearchOps(viText, viHelpers, viEditOps);

  var viBreakLen = viText.viBreakLen;
  var viLineStart = viText.viLineStart;
  var viLineEnd = viText.viLineEnd;
  var viNormalPlace = viText.viNormalPlace;
  var viNextLine = viText.viNextLine;
  var viLineCount = viText.viLineCount;
  var viFirstNonBlank = viText.viFirstNonBlank;
  var viMoveDown = viMotion.viMoveDown;
  var viMoveUp = viMotion.viMoveUp;
  var viGoLine = viMotion.viGoLine;
  var viCharMotion = viMotion.viCharMotion;
  var viColumn = viMotion.viColumn;
  var viMotionKey = viMotion.viMotionKey;
  var viFinish = viHelpers.finish;
  var viNoteEdit = viHelpers.noteEdit;
  var viRepeat = viHelpers.repeat;
  var viTyped = viHelpers.typed;
  var viRemember = viHelpers.remember;
  var viHold = viHelpers.hold;
  var viSpecial = viHelpers.isSpecial;

  function insertAt(state, caret, at) {
    state.mode = "insert";
    viFinish(state);
    state.keepColumn = false;
    return { consumed: true, caret: at, status: "Vi insert" };
  }

  function handleInsertKey(state, text, caret, key) {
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
    return { consumed: false };
  }

  function runMotion(state, text, caret, name) {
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
      return viEditOps.applyLines(state, text, caret, vertical.caret, state.op === "c");
    }
    if (name === "G") {
      number = viTyped(state) || viLineCount(text);
      at = viGoLine(text, number);
      if (!state.op) {
        viRemember(state, text, at, false);
        viFinish(state);
        return viHold(at);
      }
      viNoteEdit(state, {
        kind: "motion", op: state.op, motion: "G", count: count, typed: viTyped(state)
      });
      return viEditOps.applyLines(state, text, caret, at, state.op === "c");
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
    return viEditOps.applyChar(state, text, caret, motion);
  }

  function runGg(state, text, caret) {
    var number = viTyped(state) || 1;
    var at = viGoLine(text, number);
    if (!state.op) {
      viRemember(state, text, at, false);
      viFinish(state);
      return viHold(at);
    }
    viNoteEdit(state, {
      kind: "gg", op: state.op, motion: "gg", count: number > 0 ? number : 1, typed: number
    });
    return viEditOps.applyLines(state, text, caret, at, state.op === "c");
  }

  function pageSpan() {
    var page = 20;
    var lines;
    if (typeof getPageLines === "function") {
      page = parseInt(getPageLines(), 10);
    }
    if (page !== page || page < 1) page = 20;
    if (page > 100000) page = 100000;
    lines = page > 2 ? page - 2 : page;
    return lines < 1 ? 1 : lines;
  }

  function runPage(state, text, caret, down) {
    var lines = pageSpan() * viRepeat(state);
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
    return viEditOps.applyLines(state, text, caret, vertical.caret, state.op === "c");
  }

  function runLines(state, text, caret, change) {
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
    return viEditOps.applyLines(state, text, caret, line, change);
  }

  var viReplay = new StudioViReplay(viHelpers, viEditOps, viSearchOps, {
    runLines: runLines,
    runMotion: runMotion,
    runGg: runGg
  });

  function handlePendingKey(state, text, caret, key) {
    var found;
    if (state.pending === "/" || state.pending === "?") {
      return viSearchOps.handleSearchKey(state, text, caret, key);
    }
    if (state.pending === "r") {
      if (key === "Escape" || viSpecial(key) || !key || key.length > 2) {
        viFinish(state);
        return viHold(caret);
      }
      return viEditOps.replace(state, text, caret, key);
    }
    if (state.pending === "f" || state.pending === "F" || state.pending === "t" || state.pending === "T") {
      if (key === "Escape" || viSpecial(key) || !key || key.length > 2) {
        viFinish(state);
        return viHold(caret);
      }
      found = viSearchOps.runFind(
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
      if (key === "g") return runGg(state, text, caret);
      viFinish(state);
      return viHold(caret);
    }
    return null;
  }

  this.command = function(state, text, caret, key) {
    var pendingResult;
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
    if (state.mode === "insert") return handleInsertKey(state, text, caret, key);
    caret = viNormalPlace(text, caret);
    pendingResult = handlePendingKey(state, text, caret, key);
    if (pendingResult) return pendingResult;
    if (key === "Escape") {
      viFinish(state);
      return viHold(caret);
    }
    if (key === "ctrl+b" || key === "ctrl+f") return runPage(state, text, caret, key === "ctrl+f");
    if (viHelpers.takeDigit(state, key)) return viHold(caret);
    if (key === "g" || key === "f" || key === "F" || key === "t" || key === "T") {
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
    if (state.op && key === state.op) return runLines(state, text, caret, state.op === "c");
    if (key === ".") return viReplay.replay(state, text, caret);
    if (key === "x" || key === "Delete") {
      if (state.op) {
        viFinish(state);
        return viHold(caret);
      }
      return viEditOps.deleteUnder(state, text, caret);
    }
    if (key === "X") {
      if (state.op) {
        viFinish(state);
        return viHold(caret);
      }
      return viEditOps.deleteBefore(state, text, caret);
    }
    if (!state.op && key === "D") {
      state.op = "d";
      return runMotion(state, text, caret, "$");
    }
    if (!state.op && key === "C") {
      state.op = "c";
      return runMotion(state, text, caret, "$");
    }
    if (!state.op && key === "J") return viEditOps.join(state, text, caret);
    if (!state.op && key === "u") {
      var times = viRepeat(state);
      viFinish(state);
      return { consumed: true, caret: caret, undo: times };
    }
    if (!state.op && (key === "n" || key === "N")) {
      var dir = (state.searchDir || 1) * (key === "N" ? -1 : 1);
      viFinish(state);
      if (!state.lastSearch) return viHold(caret);
      at = viSearchOps.searchAt(text, caret, state.lastSearch, dir);
      if (at < 0) {
        return { consumed: true, caret: caret, status: "Pattern not found: " + (dir < 0 ? "?" : "/") + state.lastSearch };
      }
      at = viNormalPlace(text, at);
      viRemember(state, text, at, false);
      return viHold(at);
    }
    if (!state.op && (key === ";" || key === ",")) {
      var find = state.lastFind;
      var findCount = viRepeat(state);
      viFinish(state);
      if (!find) return viHold(caret);
      found = viSearchOps.runFind(state, text, caret, find.ch, key === "," ? -find.dir : find.dir, find.till, findCount);
      return found || viHold(caret);
    }
    if (!state.op && (key === "p" || key === "P")) {
      var after = key === "p";
      viFinish(state);
      if (!state.yank) return viHold(caret);
      opened = state.yankLines ?
        viEditOps.pasteLine(text, caret, state.yank, after) :
        viEditOps.pasteChar(text, caret, state.yank, after);
      state.pendingChange = { kind: "paste", after: after, count: 1 };
      viRemember(state, opened.text, opened.caret, false);
      return { consumed: true, text: opened.text, caret: opened.caret };
    }
    if (!state.op && (key === "i" || key === "a" || key === "I" || key === "A" || key === "o" || key === "O")) {
      if (key === "i") return insertAt(state, caret, caret);
      if (key === "a") return insertAt(state, caret, viLineEnd(text, caret) > caret && viBreakLen(text, caret) === 0 ? caret + 1 : caret);
      if (key === "I") return insertAt(state, caret, viFirstNonBlank(text, caret));
      if (key === "A") return insertAt(state, caret, viLineEnd(text, caret));
      opened = viEditOps.openLine(text, caret, key === "o");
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
    if (name) return runMotion(state, text, caret, name);
    viFinish(state);
    return viHold(caret);
  };

  this.blockEnd = function(text, caret, mode) {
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
}
