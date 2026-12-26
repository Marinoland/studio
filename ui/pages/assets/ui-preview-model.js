function StudioUiPreviewModel(stores, services, api) {
  this.oneLine = function(text, limit) {
    var flat = services.utilities.trim(String(text == null ? "" : text).replace(/\s+/g, " "));
    if (limit > 3 && flat.length > limit) return flat.substring(0, limit - 3) + "...";
    return flat;
  };

  this.previewLine = function(depth, kind, id, detail) {
    var pad = "";
    var i;
    var line;
    for (i = 0; i < depth && i < 12; i++) pad += "-- ";
    line = pad + (kind || "control");
    if (id && services.utilities.trim(id)) line += " " + services.utilities.trim(id);
    if (detail && services.utilities.trim(detail)) line += "  " + services.utilities.trim(detail);
    return line;
  };

  this.controlDetail = function(node) {
    var parts = [];
    var caption = "";
    if (typeof node.text === "string" && services.utilities.trim(node.text)) caption = services.uiPreviewModel.oneLine(node.text, 48);
    else if (typeof node.label === "string" && services.utilities.trim(node.label)) caption = services.uiPreviewModel.oneLine(node.label, 48);
    else if (typeof node.title === "string" && services.utilities.trim(node.title)) caption = services.uiPreviewModel.oneLine(node.title, 48);
    else if (typeof node.placeholder === "string" && services.utilities.trim(node.placeholder)) caption = services.uiPreviewModel.oneLine(node.placeholder, 48);
    else if (typeof node.value === "string" && services.utilities.trim(node.value)) caption = services.uiPreviewModel.oneLine(node.value, 48);
    if (caption) parts.push(caption);
    if (typeof node.backgroundColor === "string" && services.utilities.trim(node.backgroundColor)) {
      parts.push("bg " + services.uiPreviewModel.oneLine(node.backgroundColor, 24));
    }
    if (typeof node.foregroundColor === "string" && services.utilities.trim(node.foregroundColor)) {
      parts.push("fg " + services.uiPreviewModel.oneLine(node.foregroundColor, 24));
    }
    return parts.join("  ");
  };

  this.indexControlFiles = function(doc, filePath, into) {
    var controls;
    var ids;
    var i;
    function walk(node) {
      var children;
      var child;
      var j;
      var id;
      if (!node || typeof node !== "object") return;
      if (typeof node.id === "string") {
        id = services.utilities.trim(node.id);
        if (id && !into[id]) into[id] = filePath;
      }
      children = node.children;
      if (!children || Object.prototype.toString.call(children) !== "[object Array]") return;
      for (j = 0; j < children.length; j++) {
        child = children[j];
        if (child && typeof child === "object") walk(child);
      }
    }
    if (!doc || !filePath || !into) return;
    controls = doc.ui && doc.ui.controls;
    if (controls && typeof controls === "object" && Object.prototype.toString.call(controls) !== "[object Array]") {
      ids = services.utilities.keysOf(controls);
      for (i = 0; i < ids.length; i++) {
        if (!into[ids[i]]) into[ids[i]] = filePath;
        if (controls[ids[i]] && typeof controls[ids[i]] === "object") walk(controls[ids[i]]);
      }
    }
    if (doc.ui && doc.ui.window && doc.ui.window.layout) walk(doc.ui.window.layout);
  };

  this.indexIncludedControls = function(doc, filePath, into, seen, depth, done) {
    var includes;
    var index;
    services.uiPreviewModel.indexControlFiles(doc, filePath, into);
    includes = doc && doc.includes;
    if (!includes || Object.prototype.toString.call(includes) !== "[object Array]" || depth > 8 ||
        !api.workspace || !api.workspace.read) {
      done();
      return;
    }
    index = 0;
    function next() {
      var include;
      var child;
      if (index >= includes.length) {
        done();
        return;
      }
      include = includes[index];
      index++;
      if (typeof include !== "string" || !include) {
        next();
        return;
      }
      child = services.utilities.joinPath(filePath || "", include);
      if (!child || seen[child]) {
        next();
        return;
      }
      seen[child] = true;
      api.workspace.read(stores.workspace.project, child).then(function(text) {
        var parsed = null;
        try {
          parsed = JSON.parse(text);
        } catch (error) {
          parsed = null;
        }
        if (!parsed) {
          next();
          return;
        }
        services.uiPreviewModel.indexIncludedControls(parsed, child, into, seen, depth + 1, next);
      }, function() {
        next();
      });
    }
    next();
  };

  this.controlFileName = function(id, files) {
    var partState;
    var path;
    if (!id) return "";
    if (stores.editor.uiPreviewPath && stores.editor.uiPreviewPath === stores.editor.uiPath) {
      partState = stores.editor.uiPartState;
      if (partState && !partState.fragment && partState.idFile && partState.idFile[id]) return partState.idFile[id];
    }
    path = files && files[id];
    return path || "";
  };

  this.walkPreview = function(node, controls, depth, lines, seen, fallbackId, files) {
    var i;
    var children;
    var id;
    var defined;
    if (lines.length > 500) return;
    if (typeof node === "string") {
      lines.push(services.uiPreviewModel.previewLine(depth, "ref", node, services.uiPreviewModel.controlFileName(node, files)));
      return;
    }
    if (!node || typeof node !== "object") return;
    id = typeof node.id === "string" && services.utilities.trim(node.id) ? services.utilities.trim(node.id) : (fallbackId || "");
    if (id) seen[id] = true;
    if (id && stores.editor.uiPreviewPath) {
      defined = services.uiPreviewModel.controlFileName(id, files);
      if (defined && defined !== stores.editor.uiPreviewPath) {
        lines.push(services.uiPreviewModel.previewLine(depth, "ref", id, defined));
        return;
      }
    }
    lines.push(services.uiPreviewModel.previewLine(depth, node.type || "control", id, services.uiPreviewModel.controlDetail(node)));
    children = node.children;
    if (!children || Object.prototype.toString.call(children) !== "[object Array]") return;
    for (i = 0; i < children.length; i++) {
      services.uiPreviewModel.walkPreview(children[i], controls, depth + 1, lines, seen, "", files);
    }
  };

  this.itemText = function(item) {
    if (!item || typeof item !== "object") return "";
    if (typeof item.text === "string" && services.utilities.trim(item.text)) return services.uiPreviewModel.oneLine(item.text, 48);
    if (typeof item.label === "string" && services.utilities.trim(item.label)) return services.uiPreviewModel.oneLine(item.label, 48);
    return "";
  };

  this.uiPreviewLines = function(doc) {
    var lines = [];
    var seen = {};
    var controls = null;
    var ids;
    var i;
    var j;
    var win;
    var detail;
    var menus;
    var menu;
    var items;
    var text;
    var children;
    var files = stores.editor.uiControlFiles;
    if (!doc || typeof doc !== "object" || !doc.ui || typeof doc.ui !== "object") {
      return ["(not a ui document)"];
    }
    if (!files) {
      files = {};
      services.uiPreviewModel.indexControlFiles(doc, stores.editor.uiPreviewPath || "", files);
    }
    if (doc.ui.controls && typeof doc.ui.controls === "object") controls = doc.ui.controls;
    win = doc.ui.window;
    if (win && typeof win === "object") {
      detail = "";
      if (typeof win.title === "string" && services.utilities.trim(win.title)) detail = services.uiPreviewModel.oneLine(win.title, 48);
      if (typeof win.width === "number" && typeof win.height === "number") {
        detail = detail ? detail + "  " + win.width + "x" + win.height : String(win.width) + "x" + win.height;
      }
      if (typeof win.backgroundColor === "string" && services.utilities.trim(win.backgroundColor)) {
        detail = detail ? detail + "  bg " + services.uiPreviewModel.oneLine(win.backgroundColor, 24) : "bg " + services.uiPreviewModel.oneLine(win.backgroundColor, 24);
      }
      lines.push(services.uiPreviewModel.previewLine(0, "window", "", detail));
      children = win.layout && win.layout.children;
      if (children && Object.prototype.toString.call(children) === "[object Array]") {
        for (i = 0; i < children.length; i++) services.uiPreviewModel.walkPreview(children[i], controls, 1, lines, seen, "", files);
      }
    }
    if (controls) {
      ids = services.utilities.keysOf(controls);
      ids.sort();
      for (i = 0; i < ids.length; i++) {
        if (seen[ids[i]]) continue;
        seen[ids[i]] = true;
        services.uiPreviewModel.walkPreview(controls[ids[i]], controls, 0, lines, seen, ids[i], files);
      }
    }
    menus = doc.ui.menus;
    if (menus && Object.prototype.toString.call(menus) === "[object Array]") {
      for (i = 0; i < menus.length; i++) {
        menu = menus[i];
        if (!menu || typeof menu !== "object") continue;
        lines.push(services.uiPreviewModel.previewLine(0, "menu", "", services.uiPreviewModel.itemText(menu) || (typeof menu.label === "string" ? services.uiPreviewModel.oneLine(menu.label, 48) : "")));
        items = menu.items;
        if (!items || Object.prototype.toString.call(items) !== "[object Array]") continue;
        for (j = 0; j < items.length; j++) {
          text = services.uiPreviewModel.itemText(items[j]);
          if (text) lines.push(services.uiPreviewModel.previewLine(1, "item", "", text));
        }
      }
    }
    if (doc.ui.splash && typeof doc.ui.splash === "object" && typeof doc.ui.splash.image === "string" && services.utilities.trim(doc.ui.splash.image)) {
      lines.push(services.uiPreviewModel.previewLine(0, "splash", "", services.uiPreviewModel.oneLine(doc.ui.splash.image, 80)));
    }
    if (!lines.length) return ["(empty)"];
    if (lines.length > 500) {
      lines.length = 500;
      lines.push("(more)");
    }
    return lines;
  };

}
