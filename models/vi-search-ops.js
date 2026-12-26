function StudioViSearchOps(viText, viHelpers, viEditOps) {
  var viNormalPlace = viText.viNormalPlace;
  var viIsCursor = viText.viIsCursor;
  var viFindHit = viText.viFindHit;
  var viFinish = viHelpers.finish;
  var viNoteEdit = viHelpers.noteEdit;
  var viRemember = viHelpers.remember;
  var viHold = viHelpers.hold;
  var viSpecial = viHelpers.isSpecial;

  this.searchAt = function(text, caret, query, dir) {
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
  };

  this.runFind = function(state, text, caret, ch, dir, till, count) {
    var hit = viFindHit(text, caret, ch, dir, count);
    var motion;
    var at;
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
      at = viIsCursor(text, motion.caret) ? motion.caret : caret;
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
    return viEditOps.applyChar(state, text, caret, motion);
  };

  this.handleSearchKey = function(state, text, caret, key) {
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
      at = this.searchAt(text, caret, query, dir);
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
    if (viSpecial(key) || !key || key.length > 2) {
      return { consumed: true, caret: caret, status: state.pending + state.search };
    }
    state.search += key;
    return { consumed: true, caret: caret, status: state.pending + state.search };
  };
}
