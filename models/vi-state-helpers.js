function StudioViStateHelpers(viText) {
  var viLineStart = viText.viLineStart;

  this.finish = function(state) {
    state.op = "";
    state.opCount = 0;
    state.pending = "";
    state.search = "";
    state.count = 0;
    state.countSet = false;
  };

  this.noteEdit = function(state, change) {
    if (!state || !state.op || state.op === "y") return;
    state.pendingChange = change;
  };

  this.repeat = function(state) {
    var a = state.opCount > 0 ? state.opCount : 1;
    var b = state.countSet && state.count > 0 ? state.count : 1;
    var n = a * b;
    if (n > 1000000) n = 1000000;
    if (n < 1) n = 1;
    return n;
  };

  this.typed = function(state) {
    if (state.countSet && state.count > 0) return state.count;
    if (state.opCount > 0) return state.opCount;
    return 0;
  };

  this.remember = function(state, text, caret, sticky) {
    if (sticky) {
      state.keepColumn = true;
      state.column = 1000000;
      return;
    }
    state.keepColumn = false;
    state.column = caret - viLineStart(text, caret);
  };

  this.hold = function(caret) {
    return { consumed: true, caret: caret };
  };

  this.isSpecial = function(key) {
    return key === "Escape" || key === "Backspace" || key === "Delete" ||
      key === "Enter" || key === "Tab" || key === "ArrowLeft" ||
      key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown";
  };

  this.takeDigit = function(state, key) {
    var n;
    if (key.length !== 1 || key < "0" || key > "9") return false;
    if (key === "0" && !state.countSet) return false;
    n = state.count * 10 + (key.charCodeAt(0) - 48);
    if (n > 1000000) n = 1000000;
    state.count = n;
    state.countSet = true;
    return true;
  };
}
