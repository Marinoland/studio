function StudioSearchNavigation(stores, services, api, dom, location) {
  var controls = dom;
  var self = this;

  this.codeSelection = function() {
    var text = "";
    var flat;
    if (!controls.getSelection) return "";
    try {
      text = controls.getSelection("script-body") || "";
    } catch (error) {
      return "";
    }
    text = String(text);
    // The vi command cursor is a one-character selection, not a search query.
    if (stores.editor.viKeys && (!stores.editor.vi || stores.editor.vi.mode !== "insert")) {
      if (text.length === 1) return "";
      if (text.length === 2 && text.charCodeAt(0) >= 0xD800 && text.charCodeAt(0) <= 0xDBFF &&
          text.charCodeAt(1) >= 0xDC00 && text.charCodeAt(1) <= 0xDFFF) {
        return "";
      }
    }
    flat = services.utilities.trim(text.replace(/[\r\n]+/g, " "));
    if (!flat) return "";
    if (flat.length > 240) flat = flat.substring(0, 240);
    return flat;
  };

  this.editorText = function() {
    var live;
    if (controls.getValue) {
      try {
        live = controls.getValue("script-body");
      } catch (error) {
        live = null;
      }
      if (typeof live === "string") return live;
    }
    return stores.editor.scriptText || "";
  };

  this.mapTextIndex = function(from, to, index) {
    var i = 0;
    var j = 0;
    if (from === to || index <= 0) return index < 0 ? 0 : index;
    while (i < index && i < from.length && j < to.length) {
      if (from.charAt(i) === to.charAt(j)) {
        i++;
        j++;
        continue;
      }
      if (from.charAt(i) === "\r" && from.charAt(i + 1) === "\n") {
        i++;
        continue;
      }
      if (to.charAt(j) === "\r" && to.charAt(j + 1) === "\n") {
        j++;
        continue;
      }
      if (from.charAt(i) === "\n" || from.charAt(i) === "\r" ||
          to.charAt(j) === "\n" || to.charAt(j) === "\r") {
        i++;
        j++;
        continue;
      }
      return index;
    }
    return j;
  };

  this.placeScriptMatch = function(text, start, end) {
    var value;
    var from;
    var to;
    services.uiShell.showPage("script");
    if (!controls.setSelection) return;
    value = controls.getValue("script-body");
    if (typeof value !== "string") value = text;
    from = self.mapTextIndex(text, value, start);
    to = self.mapTextIndex(text, value, end);
    controls.setSelection("script-body", from, to);
  };

  this.revealScriptMatch = function(path, text, start, end) {
    if (path === stores.editor.scriptPath) {
      self.placeScriptMatch(self.editorText(), start, end);
      return;
    }
    stores.shell.uiSerial++;
    stores.shell.busy = true;
    services.fileOpening.loadScript(path, function(loaded) {
      self.placeScriptMatch(loaded, start, end);
    });
  };

  this.searchInEditor = function(path) {
    if (!path || path === stores.workspace.entryPath) return false;
    if (services.utilities.isUi(path) || services.utilities.isAsset(path)) return false;
    if (services.utilities.isScene(path) || services.utilities.isComponent(path)) return false;
    return true;
  };

  this.revealUiMatch = function(path, hit) {
    var serial = stores.designer.uiPlaceSerial;
    function finish(text) {
      var place;
      if (serial !== stores.designer.uiPlaceSerial) return;
      place = location.uiPlaceAt(text, hit.start) || {};
      place.path = path;
      place.status = location.uiPlaceLabel(path, hit, place);
      stores.designer.pendingUiPlace = place;
      if (!stores.shell.busy) services.fileOpening.openFile(path);
    }
    if (!stores.workspace.project || !api.workspace || !api.workspace.read) {
      controls.setStatus(path + ":" + hit.line);
      services.fileOpening.openFile(path);
      return;
    }
    api.workspace.read(stores.workspace.project, path).then(function(body) {
      finish(body == null ? "" : String(body));
    }, function() {
      if (serial !== stores.designer.uiPlaceSerial) return;
      controls.setStatus(path + ":" + hit.line);
      if (!stores.shell.busy) services.fileOpening.openFile(path);
    });
  };

  this.openSearchHit = function(hit) {
    var path = hit && hit.path;
    if (!path || stores.shell.busy) return;
    stores.designer.uiPlaceSerial = (stores.designer.uiPlaceSerial || 0) + 1;
    stores.designer.pendingUiPlace = null;
    // showFileTree selects the row, and that selection arrives after the hit has
    // already opened the file. A second open would replace the matched control.
    stores.workspace.searchNavPath = path;
    services.projectFileTree.revealFile(path);
    stores.workspace.shownPath = path;
    services.projectFileTree.showFileTree(path);
    if (self.searchInEditor(path)) {
      controls.setStatus(path + ":" + hit.line);
      self.revealScriptMatch(path, "", hit.start, hit.end);
      return;
    }
    if (services.utilities.isUi(path)) {
      self.revealUiMatch(path, hit);
      return;
    }
    controls.setStatus(path + ":" + hit.line);
    services.fileOpening.openFile(path);
  };
}
