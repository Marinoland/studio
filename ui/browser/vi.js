// The editor caret sits between characters. The vi cursor is the index of the
// character after that caret, and it never rests on a newline unless the line
// is empty. Indexes are JavaScript string indexes.

function StudioViController(stores, services, dom, actions, viCommands) {
  var controls = dom;
  var self = this;

  this.newVi = function() {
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

  this.viReset = function() {
    var vi = stores.editor.vi;
    var yank;
    var yankLines;
    var lastSearch;
    var searchDir;
    var lastFind;
    var lastChange;
    var show;
    if (!vi) {
      stores.editor.vi = self.newVi();
      return;
    }
    show = vi.mode !== "normal" || vi.pending !== "" || vi.op !== "";
    yank = vi.yank;
    yankLines = vi.yankLines;
    lastSearch = vi.lastSearch;
    searchDir = vi.searchDir;
    lastFind = vi.lastFind;
    lastChange = vi.lastChange;
    stores.editor.vi = self.newVi();
    stores.editor.vi.yank = yank;
    stores.editor.vi.yankLines = yankLines;
    stores.editor.vi.lastSearch = lastSearch;
    stores.editor.vi.searchDir = searchDir;
    stores.editor.vi.lastFind = lastFind;
    stores.editor.vi.lastChange = lastChange;
    if (show && stores.editor.viKeys && controls.setStatus) controls.setStatus("Vi command");
  };

  this.viPlace = function(text, caret) {
    var mode;
    var end;
    if (!controls.setSelection || typeof caret !== "number") return;
    mode = stores.editor.vi && stores.editor.vi.mode;
    end = viCommands.blockEnd(text, caret, mode);
    controls.setSelection("script-body", caret, end);
  };

  this.viShowCursor = function() {
    var range;
    var parts;
    var start;
    var end;
    var caret;
    var text;
    var block;
    if (!stores.editor.viKeys || !controls.selectionRange || !controls.getValue || !controls.setSelection) return;
    if (!stores.editor.vi) stores.editor.vi = self.newVi();
    try {
      range = controls.selectionRange("script-body");
      text = controls.getValue("script-body");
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
    block = viCommands.blockEnd(text, caret, stores.editor.vi.mode);
    if (start !== caret || end !== block) controls.setSelection("script-body", caret, block);
  };

  this.viCollapseBlock = function() {
    var range;
    var parts;
    var start;
    var end;
    var caret;
    var span;
    var text;
    var code;
    if (stores.editor.viKeys || !controls.selectionRange || !controls.getValue || !controls.setSelection) return;
    try {
      if (controls.focused && controls.focused() !== "script-body") return;
      range = controls.selectionRange("script-body");
      text = controls.getValue("script-body");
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
    controls.setSelection("script-body", caret, caret);
  };

  this.viPageLines = function() {
    var n = 0;
    if (controls.editorPage) {
      try {
        n = controls.editorPage("script-body");
      } catch (error) {
        n = 0;
      }
    }
    n = parseInt(n, 10);
    if (n !== n || n < 1) return 20;
    if (n > 100000) return 100000;
    return n;
  };

  this.commitScript = function(text, caret) {
    var before;
    if (!stores.editor.scriptPath) return;
    if (text === stores.editor.scriptText) {
      if (typeof caret === "number") self.viPlace(text, caret);
      return;
    }
    before = services.historySnapshot.beginChange();
    stores.shell.quiet++;
    try {
      if (controls.reviseText) controls.reviseText("script-body", text);
      else controls.setValue("script-body", text);
      stores.editor.scriptText = text;
    } finally {
      stores.shell.quiet--;
    }
    services.historyController.finishChange(before);
    if (typeof caret === "number") self.viPlace(text, caret);
  };

  this.viKey = function(event) {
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
    if (!stores.editor.viKeys) return false;
    if (!event || event.key == null) return false;
    key = String(event.key);
    if (key.indexOf("Mouse") === 0) return false;
    if (key.indexOf("+") !== -1 && key !== "ctrl+b" && key !== "ctrl+f") return false;
    if (!controls.focused || controls.focused() !== "script-body") return false;
    if (stores.shell.busy || stores.editor.restoring) return true;
    if (!controls.selectionRange || !controls.getValue || !controls.setSelection) return false;
    try {
      range = controls.selectionRange("script-body");
      text = controls.getValue("script-body");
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
    if (!stores.editor.vi) stores.editor.vi = self.newVi();
    result = viCommands.command(stores.editor.vi, text, caret, key);
    if (!result || !result.consumed) return false;
    if (result.undo) {
      times = result.undo;
      if (times < 1) times = 1;
      if (actions.undo) {
        for (n = 0; n < times; n++) actions.undo();
      }
      return true;
    }
    if (result.status && controls.setStatus) controls.setStatus(result.status);
    if (typeof result.text === "string" && result.text !== text) {
      if (stores.editor.vi.pendingChange) {
        stores.editor.vi.lastChange = stores.editor.vi.pendingChange;
      }
      stores.editor.vi.pendingChange = null;
      self.commitScript(result.text, result.caret);
      return true;
    }
    stores.editor.vi.pendingChange = null;
    if (typeof result.caret === "number") {
      block = viCommands.blockEnd(text, result.caret, stores.editor.vi.mode);
      lo = start < end ? start : end;
      hi = start > end ? start : end;
      if (result.caret !== lo || block !== hi) {
        controls.setSelection("script-body", result.caret, block);
      }
    }
    return true;
  };
}
