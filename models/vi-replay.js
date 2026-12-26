function StudioViReplay(viHelpers, viEditOps, viSearchOps, runners) {
  var viFinish = viHelpers.finish;
  var viRemember = viHelpers.remember;
  var viHold = viHelpers.hold;

  function replayCount(state, change) {
    if (state.countSet && state.count > 0) return state.count;
    if (change && change.count > 0) return change.count;
    return 1;
  }

  this.replay = function(state, text, caret) {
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
    count = replayCount(state, change);
    viFinish(state);
    if (change.kind === "lines") {
      state.count = count;
      state.countSet = true;
      state.op = change.change ? "c" : "d";
      return runners.runLines(state, text, caret, !!change.change);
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
      if (change.motion === "gg") return runners.runGg(state, text, caret);
      return runners.runMotion(state, text, caret, change.motion);
    }
    if (change.kind === "find") {
      state.op = change.op === "c" ? "c" : "d";
      found = viSearchOps.runFind(state, text, caret, change.ch, change.dir, !!change.till, count);
      if (!found) {
        viFinish(state);
        return viHold(caret);
      }
      return found;
    }
    if (change.kind === "x") {
      state.count = count;
      state.countSet = true;
      return viEditOps.deleteUnder(state, text, caret);
    }
    if (change.kind === "X") {
      state.count = count;
      state.countSet = true;
      return viEditOps.deleteBefore(state, text, caret);
    }
    if (change.kind === "r") {
      state.count = count;
      state.countSet = true;
      return viEditOps.replace(state, text, caret, change.arg);
    }
    if (change.kind === "J") {
      state.count = count;
      state.countSet = true;
      return viEditOps.join(state, text, caret);
    }
    if (change.kind === "open") {
      current = text;
      at = caret;
      for (i = 0; i < count; i++) {
        once = viEditOps.openLine(current, at, !!change.below);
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
        if (state.yankLines) once = viEditOps.pasteLine(current, at, state.yank, !!change.after);
        else once = viEditOps.pasteChar(current, at, state.yank, !!change.after);
        current = once.text;
        at = once.caret;
      }
      state.pendingChange = { kind: "paste", after: !!change.after, count: count };
      viRemember(state, current, at, false);
      return { consumed: true, text: current, caret: at };
    }
    return viHold(caret);
  };
}
