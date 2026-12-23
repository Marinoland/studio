studioState.collectFiles = function(dir, depth, nodes, files, done) {
  if (!studioState.project || depth > 8) {
    done();
    return;
  }
  api.workspace.list(studioState.project, dir).then(function(entries) {
    var index = 0;
    function next() {
      var item;
      var rel;
      var node;
      if (!entries || index >= entries.length) {
        nodes.sort(studioState.compareTreeNodes);
        done();
        return;
      }
      item = entries[index];
      index++;
      if (!item || !item.name || item.name.charAt(0) === ".") {
        next();
        return;
      }
      if (!dir && item.directory && item.name === "build") {
        next();
        return;
      }
      rel = dir ? dir + "/" + item.name : item.name;
      node = { name: item.name, path: rel, directory: !!item.directory };
      if (item.directory) {
        node.children = [];
        nodes.push(node);
        studioState.collectFiles(rel, depth + 1, node.children, files, next);
      } else {
        nodes.push(node);
        files.push(rel);
        next();
      }
    }
    next();
  }, function() {
    done();
  });
};

studioState.compareTreeNodes = function(a, b) {
  if (a.directory !== b.directory) return a.directory ? -1 : 1;
  if (a.name < b.name) return -1;
  if (a.name > b.name) return 1;
  return 0;
};

studioState.treeIndent = function(depth) {
  var text = "";
  var i;
  for (i = 0; i < depth; i++) text += "  ";
  return text;
};

studioState.treeOpen = function(path, depth) {
  if (Object.prototype.hasOwnProperty.call(studioState.fileOpen, path)) return !!studioState.fileOpen[path];
  return depth === 0;
};

studioState.revealFile = function(path) {
  var parts;
  var acc;
  var i;
  if (!path || path.indexOf("/") < 0) return;
  parts = path.split("/");
  acc = "";
  for (i = 0; i < parts.length - 1; i++) {
    acc = acc ? acc + "/" + parts[i] : parts[i];
    studioState.fileOpen[acc] = true;
  }
};

studioState.appendFileRows = function(nodes, depth, labels) {
  var i;
  var node;
  var open;
  if (!nodes) return;
  for (i = 0; i < nodes.length; i++) {
    node = nodes[i];
    if (node.directory) {
      open = studioState.treeOpen(node.path, depth);
      labels.push(studioState.treeIndent(depth) + (open ? "\u25be " : "\u25b8 ") + node.name);
      studioState.fileRows.push({ path: node.path, directory: true, depth: depth });
      if (open) studioState.appendFileRows(node.children, depth + 1, labels);
    } else {
      labels.push(studioState.treeIndent(depth) + "  " + node.name);
      studioState.fileRows.push({ path: node.path, directory: false, depth: depth });
    }
  }
};

studioState.showFileTree = function(keepPath) {
  var labels = [];
  var index = 0;
  var i;
  studioState.fileRows = [];
  studioState.appendFileRows(studioState.fileTree, 0, labels);
  for (i = 0; i < studioState.fileRows.length; i++) {
    if (keepPath && studioState.fileRows[i].path === keepPath) index = i;
  }
  studioState.setChoices("files", labels, index);
};

studioState.refreshFiles = function(done) {
  var files = [];
  var tree = [];
  var keepFile = studioState.shownPath || studioState.scriptPath;
  studioState.collectFiles("", 0, tree, files, function() {
    files.sort();
    studioState.filePaths = files;
    studioState.fileTree = tree;
    if (keepFile) studioState.revealFile(keepFile);
    studioState.showFileTree(keepFile);
    if (studioState.assetPath && studioState.indexOf(files, studioState.assetPath) >= 0) studioState.showAsset(studioState.assetPath);
    else if (studioState.assetPath) {
      studioState.assetPath = "";
      dom.setText("asset-info", "No asset");
      studioState.clearPreview();
      studioState.showPage("design");
    }
    if (done) done();
  });
};

studioState.loadScript = function(path, done) {
  api.workspace.read(studioState.project, path).then(function(text) {
    studioState.busy = false;
    studioState.scriptPath = path;
    studioState.scriptText = text;
    studioState.quiet++;
    dom.setText("script-path", path);
    dom.setValue("script-body", text);
    studioState.applyScriptHighlight(path);
    studioState.quiet--;
    if (studioState.viReset) studioState.viReset();
    studioState.showPage("script");
    if (studioState.viShowCursor) studioState.viShowCursor();
    if (done) done(text);
  }, function(error) {
    studioState.busy = false;
    studioState.backTarget = "";
    studioState.problem(error);
  });
};

studioState.showDesignFile = function(path) {
  var roots;
  var first;
  studioState.designFile = path === studioState.uiPath ? "" : path;
  if (!studioState.designFile) {
    studioState.designRootIds = [];
    studioState.selectedPath = [];
  } else {
    roots = studioState.outerPartIds(path);
    studioState.designRootIds = roots;
    first = roots.length ? studioState.controlPath(roots[0]) : null;
    studioState.selectedPath = first ? first.slice() : [];
  }
  studioState.paintDesigner();
  studioState.showPage("design");
};

studioState.loadDesignDocument = function(path) {
  var token;
  if (!studioState.needProject()) return;
  studioState.busy = true;
  studioState.uiSerial++;
  token = studioState.uiSerial;
  api.workspace.read(studioState.project, path).then(function(text) {
    var doc;
    if (token !== studioState.uiSerial) return;
    try {
      doc = JSON.parse(text);
    } catch (error) {
      studioState.busy = false;
      studioState.problem(error);
      return;
    }
    if (!doc || !doc.ui) {
      if (doc && Object.prototype.toString.call(doc.includes) === "[object Array]" && doc.includes.length) {
        studioState.findUi(doc, path, 0, {}, function(found, foundPath) {
          if (token !== studioState.uiSerial) return;
          studioState.busy = false;
          if (!found || !foundPath || foundPath === path) {
            studioState.message("This file has no interface.");
            return;
          }
          studioState.loadDesignDocument(foundPath);
        });
        return;
      }
      studioState.busy = false;
      studioState.message("This file has no interface.");
      return;
    }
    if (doc.ui.window) {
      studioState.attachUi(doc, path, function() {
        if (token !== studioState.uiSerial) return;
        studioState.busy = false;
        studioState.designFile = "";
        studioState.designRootIds = [];
        studioState.selectedPath = [];
        studioState.paintDesigner();
        studioState.showPage("design");
      });
      return;
    }
    if (doc.ui.controls && typeof doc.ui.controls === "object" && studioState.keysOf(doc.ui.controls).length) {
      studioState.installFragment(doc, path);
      studioState.busy = false;
      studioState.paintDesigner();
      studioState.showPage("design");
      return;
    }
    studioState.busy = false;
    studioState.showMenuFile(path, doc);
  }, function(error) {
    if (token !== studioState.uiSerial) return;
    studioState.busy = false;
    studioState.problem(error);
  });
};

studioState.openUi = function(path) {
  var state;
  if (!path || studioState.busy) return;
  studioState.shownPath = path;
  state = studioState.uiPartState;
  if (state && state.fragment && path === studioState.uiPath) {
    studioState.designFile = path;
    studioState.paintDesigner();
    studioState.showPage("design");
    return;
  }
  if (path === studioState.uiPath || studioState.partFile(path)) {
    studioState.showDesignFile(path);
    return;
  }
  if (state && state.menusFile === path) {
    studioState.showMenuFile(path, studioState.menuSource(path, { ui: { menus: state.menus || [] } }));
    return;
  }
  if (path === studioState.projectUiPath) {
    studioState.reloadProjectUi();
    return;
  }
  studioState.loadDesignDocument(path);
};

studioState.openFile = function(path) {
  studioState.shownPath = path;
  if (path === studioState.entryPath) {
    studioState.showPage("project");
    if (studioState.paintProject) studioState.paintProject();
    return;
  }
  if (studioState.isUi(path)) {
    studioState.openUi(path);
    return;
  }
  if (studioState.isAsset(path)) {
    studioState.selectAsset(path);
    studioState.showPage("assets");
    return;
  }
  if (studioState.isScene(path)) {
    studioState.loadScene(path);
    return;
  }
  if (studioState.isComponent(path)) {
    studioState.loadComponent(path);
    return;
  }
  studioState.uiSerial++;
  studioState.busy = true;
  studioState.loadScript(path);
};

studioState.creatableFileKinds = function() {
  var kinds = [];
  var i;
  for (i = 0; i < studioState.fileKinds.length; i++) {
    if (studioState.fileKinds[i].create) kinds.push(studioState.fileKinds[i]);
  }
  return kinds;
};

studioState.fileKindLabels = function() {
  var kinds = studioState.creatableFileKinds();
  var labels = [];
  var i;
  for (i = 0; i < kinds.length; i++) labels.push(kinds[i].label);
  return labels;
};

studioState.selectedFileKind = function() {
  var kinds = studioState.creatableFileKinds();
  var index = dom.getSelectedIndex("add-file-kinds");
  if (index < 0 || index >= kinds.length) return null;
  return kinds[index];
};

studioState.extensionMatches = function(path, kind) {
  var name = studioState.lower(path);
  var i;
  for (i = 0; i < kind.extensions.length; i++) {
    if (studioState.ends(name, kind.extensions[i])) return true;
  }
  return false;
};

studioState.extensionOf = function(name) {
  var dot = name.lastIndexOf(".");
  if (dot <= 0) return "";
  return studioState.lower(name.substring(dot));
};

studioState.placeDirectory = function() {
  var owner = studioState.scriptDocument ? studioState.scriptDocument() : null;
  if (!owner || owner.entry || !studioState.isUi(owner.path)) return "";
  return studioState.directoryOf(owner.path);
};

studioState.placePath = function(name) {
  var base = studioState.projectName(name);
  var ext = studioState.extensionOf(base);
  var stem;
  var dir;
  if (ext === ".png" || ext === ".jpg" || ext === ".jpeg" || ext === ".gif" || ext === ".wav") {
    return "assets/" + base;
  }
  if (ext === ".ui") {
    stem = base.substring(0, base.length - ext.length);
    return "ui/" + stem + "/" + base;
  }
  if (ext === ".js" || ext === ".json") {
    dir = studioState.placeDirectory();
    if (dir) return dir + "/" + base;
    stem = base.substring(0, base.length - ext.length);
    return "ui/" + stem + "/" + base;
  }
  if (ext === ".scene" || ext === ".component") {
    dir = studioState.placeDirectory();
    if (dir) return dir + "/" + base;
    return (ext === ".scene" ? "scenes/" : "components/") + base;
  }
  return base;
};

studioState.nameForKind = function(raw, kind) {
  var name = studioState.trim(raw).replace(/\\/g, "/");
  var ext;
  if (!name) return { error: "A file name is required." };
  if (name.indexOf("/") !== -1 || name.indexOf("..") !== -1 || name.charAt(0) === ".") {
    return { error: "The file name must be a single file name." };
  }
  ext = studioState.extensionOf(name);
  if (!ext) name += kind.extensions[0];
  else if (!studioState.extensionMatches(name, kind)) {
    return { error: "Use a " + kind.extensions[0] + " file name." };
  }
  return { name: name };
};

studioState.newFileText = function(name, extension) {
  var base;
  var idName;
  var title;
  if (extension === ".scene") return studioState.formatScene(studioState.blankScene());
  if (extension === ".component") return studioState.formatComponent(studioState.blankComponent());
  if (extension === ".js") {
    base = name.substring(0, name.length - 3);
    idName = base.replace(/[^A-Za-z0-9_]/g, "");
    if (!idName || !/^[A-Za-z_]/.test(idName)) idName = "script" + idName;
    return "var " + idName + " = new function() {\n  this.start = function() {\n  };\n}();\n";
  }
  title = name.substring(0, name.length - extension.length);
  return JSON.stringify({
    ui: {
      window: {
        title: title,
        width: 800,
        height: 600,
        layout: {
          type: "vertical",
          spread: false,
          children: [{ id: "title", type: "label", text: title }]
        }
      },
      menus: []
    }
  }, null, 2) + "\n";
};

studioState.hideAddFile = function() {
  studioState.addFileCreating = false;
  dom.suspendLayout();
  try {
    dom.setVisible("add-file-kinds", false);
    dom.setVisible("add-file-actions", false);
  } finally {
    dom.resumeLayout();
  }
};

studioState.showCreateFile = function() {
  if (!studioState.needProject() || studioState.busy) return;
  if (studioState.addFileCreating) {
    studioState.hideAddFile();
    return;
  }
  dom.suspendLayout();
  try {
    studioState.hideNewProject();
    studioState.addFileCreating = true;
    dom.setValue("add-file-name", "");
    dom.setVisible("add-file-kinds", true);
    dom.setVisible("add-file-actions", true);
  } finally {
    dom.resumeLayout();
  }
};

studioState.showCreatedFile = function(name, text, extension) {
  var owner;
  dom.setValue("add-file-name", "");
  studioState.hideAddFile();
  studioState.shownPath = name;
  studioState.refreshFiles(function() {});
  if (extension === ".js") {
    owner = studioState.attachNewScript(name);
    studioState.scriptPath = name;
    studioState.scriptText = text;
    studioState.quiet++;
    dom.setText("script-path", name);
    dom.setValue("script-body", text);
    studioState.applyScriptHighlight(name);
    studioState.quiet--;
    studioState.showPage("script");
    if (studioState.viShowCursor) studioState.viShowCursor();
    if (owner) dom.setStatus("Created " + name + ". Included from " + owner.path + ".");
    else dom.setStatus("Created " + name + ".");
    return;
  }
  dom.setStatus("Created " + name + ".");
  if (extension === ".scene" || extension === ".component") {
    studioState.openFile(name);
    return;
  }
  studioState.openUi(name);
};

studioState.placeImported = function(result) {
  var source = studioState.trim(result && (result.path || result.name) || "");
  var dest = studioState.placePath(source);
  if (!source) {
    studioState.busy = false;
    studioState.message("Import did not return a file.");
    return;
  }
  if (dest === source) {
    studioState.busy = false;
    studioState.finishImport(source);
    return;
  }
  if (studioState.indexOf(studioState.filePaths, dest) >= 0) {
    api.workspace.remove(studioState.project, source).then(function() {
      studioState.busy = false;
      studioState.message("That file already exists.");
    }, function(error) {
      studioState.busy = false;
      studioState.problem(error);
    });
    return;
  }
  if (!api.workspace.readBytes || !api.workspace.writeBytes) {
    studioState.busy = false;
    studioState.finishImport(source);
    return;
  }
  api.workspace.readBytes(studioState.project, source).then(function(data) {
    api.workspace.writeBytes(studioState.project, dest, data).then(function() {
      api.workspace.remove(studioState.project, source).then(function() {
        studioState.busy = false;
        studioState.finishImport(dest);
      }, function(error) {
        studioState.busy = false;
        studioState.problem(error);
      });
    }, function(error) {
      studioState.busy = false;
      studioState.problem(error);
    });
  }, function(error) {
    studioState.busy = false;
    studioState.problem(error);
  });
};

studioState.finishImport = function(path) {
  studioState.hideAddFile();
  studioState.shownPath = path;
  studioState.refreshFiles(function() {
    if (studioState.ends(studioState.lower(path), ".js")) studioState.attachNewScript(path);
    if (studioState.isAsset(path)) {
      studioState.selectAsset(path);
      studioState.showPage("assets");
      dom.setStatus("Imported " + path + ".");
      return;
    }
    dom.setStatus("Imported " + path + ".");
    studioState.openFile(path);
  });
};

studioState.hideNewProject = function() {
  studioState.newProjectOpen = false;
  dom.setVisible("new-project-row", false);
};

studioState.showNewProject = function() {
  if (studioState.busy) return;
  if (studioState.newProjectOpen) {
    studioState.hideNewProject();
    return;
  }
  dom.suspendLayout();
  try {
    studioState.hideAddFile();
    studioState.newProjectOpen = true;
    dom.setVisible("new-project-row", true);
  } finally {
    dom.resumeLayout();
  }
};

studio.showNewProject = studioState.showNewProject;

studio.createProject = function() {
  var name = studioState.trim(dom.getValue("new-name"));
  if (studioState.busy) return;
  if (!name) {
    studioState.message("A project name is required.");
    return;
  }
  studioState.busy = true;
  api.workspace.create(name).then(function(result) {
    studioState.busy = false;
    dom.setValue("new-name", "");
    studioState.hideNewProject();
    studioState.refreshProjects(result && result.path ? result.path : name);
  }, function(error) {
    studioState.busy = false;
    studioState.problem(error);
  });
};

studio.showCreateFile = studioState.showCreateFile;

studio.createAddedFile = function() {
  var kind = studioState.selectedFileKind();
  var named;
  var text;
  if (!studioState.needProject() || studioState.busy || !studioState.addFileCreating) return;
  if (!kind || !kind.create) return;
  named = studioState.nameForKind(dom.getValue("add-file-name"), kind);
  if (named.error) {
    studioState.message(named.error);
    return;
  }
  named.path = studioState.placePath(named.name);
  if (studioState.indexOf(studioState.filePaths, named.path) >= 0) {
    studioState.message("That file already exists.");
    return;
  }
  text = studioState.newFileText(named.name, kind.extensions[0]);
  studioState.busy = true;
  studioState.uiSerial++;
  api.workspace.write(studioState.project, named.path, text).then(function() {
    studioState.busy = false;
    studioState.showCreatedFile(named.path, text, kind.extensions[0]);
  }, function(error) {
    studioState.busy = false;
    studioState.problem(error);
  });
};

studio.importAddedFile = function() {
  if (!studioState.needProject() || studioState.busy) return;
  studioState.hideAddFile();
  studioState.hideNewProject();
  studioState.busy = true;
  api.workspace.importFile(studioState.project, "").then(function(result) {
    if (!result || result.canceled) {
      studioState.busy = false;
      dom.setStatus("Import canceled.");
      return;
    }
    studioState.placeImported(result);
  }, function(error) {
    studioState.busy = false;
    studioState.problem(error);
  });
};

studio.fileChanged = function() {
  var index;
  var row;
  var path;
  var now;
  if (studioState.quiet || studioState.busy || studioState.fileDragging) return;
  index = dom.getSelectedIndex("files");
  if (index < 0 || !studioState.fileRows || !studioState.fileRows[index]) return;
  row = studioState.fileRows[index];
  if (row.directory) {
    /* A double-click selects the row and then activates it. Keep one toggle. */
    now = Date.now();
    if (studioState.treeTogglePath === row.path && now - studioState.treeToggleAt < 400) return;
    studioState.treeTogglePath = row.path;
    studioState.treeToggleAt = now;
    studioState.fileOpen[row.path] = !studioState.treeOpen(row.path, row.depth);
    studioState.showFileTree(row.path);
    return;
  }
  path = row.path;
  if (studioState.searchNavPath && path === studioState.searchNavPath) return;
  studioState.searchNavPath = "";
  studioState.shownPath = path;
  if (path === studioState.entryPath) {
    studioState.showPage("project");
    if (studioState.paintProject) studioState.paintProject();
    return;
  }
  if (studioState.isUi(path)) {
    studioState.openUi(path);
    return;
  }
  if (path === studioState.scriptPath) {
    studioState.showPage("script");
    return;
  }
  if (path === studioState.scenePath) {
    studioState.showPage("scene");
    return;
  }
  if (path === studioState.componentPath) {
    studioState.showPage("component");
    return;
  }
  studioState.openFile(path);
};

studioState.renamePath = "";

studioState.projectTextExtensions = {
  ".js": true,
  ".json": true,
  ".ui": true,
  ".mfproj": true,
  ".scene": true,
  ".component": true,
  ".txt": true,
  ".md": true,
  ".css": true,
  ".html": true,
  ".svg": true,
  ".xml": true,
  ".sh": true,
  ".bat": true
};

studioState.isProjectText = function(path) {
  return !!studioState.projectTextExtensions[studioState.extensionOf(path)];
};

studioState.cleanPath = function(value) {
  var slash;
  var parts;
  var out = [];
  var i;
  var segment;
  if (typeof value !== "string" || !value) return "";
  if (value.indexOf("://") >= 0) return "";
  slash = value.replace(/\\/g, "/");
  if (slash.charAt(0) === "/" || /^[A-Za-z]:/.test(slash)) return "";
  parts = slash.split("/");
  for (i = 0; i < parts.length; i++) {
    segment = parts[i];
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      if (!out.length) return "";
      out.pop();
      continue;
    }
    out.push(segment);
  }
  return out.join("/");
};

studioState.mappedPath = function(path, oldPath, newPath) {
  if (!path || !oldPath) return path || "";
  if (path === oldPath) return newPath;
  if (path.length > oldPath.length &&
      path.substring(0, oldPath.length) === oldPath &&
      path.charAt(oldPath.length) === "/") {
    return newPath + path.substring(oldPath.length);
  }
  return path;
};

studioState.referenceEscapes = function(container, value) {
  var depth = 0;
  var dir = studioState.directoryOf(container || "file");
  var parts = String(value || "").replace(/\\/g, "/").split("/");
  var i;
  var segment;
  if (dir) depth = dir.split("/").length;
  for (i = 0; i < parts.length; i++) {
    segment = parts[i];
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      if (depth === 0) return true;
      depth--;
      continue;
    }
    depth++;
  }
  return false;
};

studioState.rewriteReference = function(container, value, oldPath, newPath) {
  var cleaned;
  var joined;
  var joinedMapped;
  var containerMapped;
  var projectMapped;
  var relative;
  if (typeof value !== "string" || !value) return value;
  if (value.indexOf("://") >= 0) return value;
  if (value.charAt(0) === "/" || value.charAt(0) === "\\" || /^[A-Za-z]:/.test(value)) return value;
  if (studioState.referenceEscapes(container, value)) return value;
  joined = studioState.joinPath(container || "", value);
  joinedMapped = studioState.mappedPath(joined, oldPath, newPath);
  if (joinedMapped !== joined) {
    containerMapped = studioState.mappedPath(container || "", oldPath, newPath);
    relative = studioState.relativePath(containerMapped || "file", joinedMapped);
    return relative || value;
  }
  cleaned = studioState.cleanPath(value);
  if (!cleaned) return value;
  projectMapped = studioState.mappedPath(cleaned, oldPath, newPath);
  if (projectMapped === cleaned) return value;
  if (cleaned.indexOf("/") >= 0 || joined === cleaned) return projectMapped;
  return value;
};

studioState.unescapeQuoted = function(text) {
  var out = "";
  var i = 0;
  var hex;
  if (text.indexOf("\\") < 0) return text;
  while (i < text.length) {
    if (text.charAt(i) !== "\\") {
      out += text.charAt(i);
      i++;
      continue;
    }
    i++;
    if (i >= text.length) break;
    if (text.charAt(i) === "n") out += "\n";
    else if (text.charAt(i) === "r") out += "\r";
    else if (text.charAt(i) === "t") out += "\t";
    else if (text.charAt(i) === "u" && i + 4 < text.length) {
      hex = text.substring(i + 1, i + 5);
      if (/^[0-9A-Fa-f]{4}$/.test(hex)) {
        out += String.fromCharCode(parseInt(hex, 16));
        i += 5;
        continue;
      }
      out += text.charAt(i);
    } else out += text.charAt(i);
    i++;
  }
  return out;
};

studioState.escapeQuoted = function(text, quote) {
  var out = "";
  var i;
  var ch;
  for (i = 0; i < text.length; i++) {
    ch = text.charAt(i);
    if (ch === "\\") out += "\\\\";
    else if (ch === quote) out += "\\" + quote;
    else if (ch === "\n") out += "\\n";
    else if (ch === "\r") out += "\\r";
    else if (ch === "\t") out += "\\t";
    else out += ch;
  }
  return out;
};

studioState.rewriteQuotedText = function(text, container, oldPath, newPath) {
  var out = "";
  var i = 0;
  var quote;
  var j;
  var escaped;
  var raw;
  var value;
  var rewritten;
  if (typeof text !== "string" || !text) return text || "";
  while (i < text.length) {
    quote = text.charAt(i);
    if (quote !== "\"" && quote !== "'") {
      out += quote;
      i++;
      continue;
    }
    j = i + 1;
    escaped = false;
    while (j < text.length) {
      if (escaped) {
        escaped = false;
        j++;
        continue;
      }
      if (text.charAt(j) === "\\") {
        escaped = true;
        j++;
        continue;
      }
      if (text.charAt(j) === quote) break;
      j++;
    }
    if (j >= text.length) {
      out += text.substring(i);
      break;
    }
    raw = text.substring(i + 1, j);
    value = studioState.unescapeQuoted(raw);
    rewritten = studioState.rewriteReference(container, value, oldPath, newPath);
    if (rewritten !== value) out += quote + studioState.escapeQuoted(rewritten, quote) + quote;
    else out += text.substring(i, j + 1);
    i = j + 1;
  }
  return out;
};

studioState.rewriteData = function(value, container, oldPath, newPath) {
  var i;
  var keys;
  var key;
  if (typeof value === "string") return studioState.rewriteReference(container, value, oldPath, newPath);
  if (Object.prototype.toString.call(value) === "[object Array]") {
    for (i = 0; i < value.length; i++) {
      value[i] = studioState.rewriteData(value[i], container, oldPath, newPath);
    }
    return value;
  }
  if (value && Object.prototype.toString.call(value) === "[object Object]") {
    keys = studioState.keysOf(value);
    for (i = 0; i < keys.length; i++) {
      key = keys[i];
      value[key] = studioState.rewriteData(value[key], container, oldPath, newPath);
    }
  }
  return value;
};

studioState.rewriteLoadedReferences = function(oldPath, newPath) {
  var state;
  var paths;
  var i;
  var path;
  var fileState;
  var next;
  var parsed;
  if (studioState.entry && studioState.entryPath) {
    studioState.rewriteData(studioState.entry, studioState.entryPath, oldPath, newPath);
  }
  if (studioState.ui && studioState.ui !== studioState.entry && studioState.uiPath) {
    studioState.rewriteData(studioState.ui, studioState.uiPath, oldPath, newPath);
  }
  state = studioState.uiPartState;
  if (state) {
    if (state.fragment && state.shell && studioState.uiPath) {
      studioState.rewriteData(state.shell, studioState.uiPath, oldPath, newPath);
    }
    if (state.files) {
      paths = studioState.keysOf(state.files);
      for (i = 0; i < paths.length; i++) {
        path = paths[i];
        fileState = state.files[path];
        if (!fileState) continue;
        if (fileState.doc) studioState.rewriteData(fileState.doc, path, oldPath, newPath);
        if (fileState.controls) studioState.rewriteData(fileState.controls, path, oldPath, newPath);
        if (fileState.originalScripts) studioState.rewriteData(fileState.originalScripts, path, oldPath, newPath);
      }
    }
    if (state.menus && state.menusFile) {
      studioState.rewriteData(state.menus, state.menusFile, oldPath, newPath);
    }
  }
  if (studioState.scriptPath) {
    studioState.scriptText = studioState.rewriteQuotedText(
      studioState.scriptText || "", studioState.scriptPath, oldPath, newPath);
  }
  if (studioState.scenePath && studioState.sceneText && studioState.parseScene) {
    next = studioState.rewriteQuotedText(studioState.sceneText, studioState.scenePath, oldPath, newPath);
    if (next !== studioState.sceneText) {
      studioState.sceneText = next;
      parsed = studioState.parseScene(next);
      if (parsed && parsed.ok) studioState.sceneDoc = parsed.doc;
    }
  }
  if (studioState.componentPath && studioState.componentText && studioState.parseComponent) {
    next = studioState.rewriteQuotedText(
      studioState.componentText, studioState.componentPath, oldPath, newPath);
    if (next !== studioState.componentText) {
      studioState.componentText = next;
      parsed = studioState.parseComponent(next);
      if (parsed && parsed.ok) studioState.componentDoc = parsed.doc;
    }
  }
};

studioState.remapPathList = function(list, oldPath, newPath) {
  var i;
  if (!list) return;
  for (i = 0; i < list.length; i++) list[i] = studioState.mappedPath(list[i], oldPath, newPath);
};

studioState.remapOpenPaths = function(oldPath, newPath) {
  var open = {};
  var key;
  var state;
  var paths;
  var i;
  var mapped;
  var nextFiles;
  function mapField(name) {
    if (typeof studioState[name] === "string") {
      studioState[name] = studioState.mappedPath(studioState[name], oldPath, newPath);
    }
  }
  mapField("entryPath");
  mapField("uiPath");
  mapField("projectUiPath");
  mapField("designFile");
  mapField("shownPath");
  mapField("assetPath");
  mapField("scriptPath");
  mapField("scenePath");
  mapField("componentPath");
  mapField("uiPreviewPath");
  mapField("menuPath");
  mapField("treeTogglePath");
  mapField("scriptChoiceOwner");
  if (studioState.remapVisits) studioState.remapVisits(oldPath, newPath);
  studioState.remapPathList(studioState.uiScriptPaths, oldPath, newPath);
  studioState.remapPathList(studioState.scriptChoicePaths, oldPath, newPath);
  studioState.remapPathList(studioState.filePaths, oldPath, newPath);
  for (key in studioState.fileOpen) {
    if (!Object.prototype.hasOwnProperty.call(studioState.fileOpen, key)) continue;
    open[studioState.mappedPath(key, oldPath, newPath)] = studioState.fileOpen[key];
  }
  studioState.fileOpen = open;
  state = studioState.uiPartState;
  if (!state) return;
  if (state.menusFile) state.menusFile = studioState.mappedPath(state.menusFile, oldPath, newPath);
  if (state.files) {
    paths = studioState.keysOf(state.files);
    nextFiles = {};
    for (i = 0; i < paths.length; i++) {
      mapped = studioState.mappedPath(paths[i], oldPath, newPath);
      nextFiles[mapped] = state.files[paths[i]];
    }
    state.files = nextFiles;
  }
  if (state.idFile) {
    paths = studioState.keysOf(state.idFile);
    for (i = 0; i < paths.length; i++) {
      state.idFile[paths[i]] = studioState.mappedPath(state.idFile[paths[i]], oldPath, newPath);
    }
  }
};

studioState.findTreeNode = function(path) {
  function walk(nodes) {
    var i;
    var found;
    if (!nodes) return null;
    for (i = 0; i < nodes.length; i++) {
      if (nodes[i].path === path) return nodes[i];
      if (nodes[i].directory) {
        found = walk(nodes[i].children);
        if (found) return found;
      }
    }
    return null;
  }
  return walk(studioState.fileTree);
};

studioState.singleFileName = function(raw) {
  var name = studioState.trim(raw).replace(/\\/g, "/");
  if (!name) return { error: "A file name is required." };
  if (name === "." || name === ".." || name.indexOf("/") !== -1 || name.charAt(0) === ".") {
    return { error: "The file name must be a single file name." };
  }
  return { name: name };
};

studioState.showRenamedFile = function() {
  if (studioState.scriptPath && dom.setText) {
    dom.setText("script-path", studioState.scriptPath);
    studioState.applyScriptHighlight(studioState.scriptPath);
  }
  if (studioState.scenePath && dom.setText) dom.setText("scene-path", studioState.scenePath);
  if (studioState.componentPath && dom.setText) dom.setText("component-path", studioState.componentPath);
  if (studioState.paintProject) studioState.paintProject();
  if (studioState.paintScene) studioState.paintScene();
  if (studioState.paintComponent) studioState.paintComponent();
  if (studioState.ui && studioState.paintDesigner) studioState.paintDesigner();
  if (studioState.paintUiScripts) studioState.paintUiScripts();
  if (studioState.assetPath && studioState.showAsset && studioState.page === "assets") {
    studioState.showAsset(studioState.assetPath);
  }
  if (studioState.shownPath) studioState.revealFile(studioState.shownPath);
  studioState.refreshFiles(function() {});
};

studioState.collectRenameEdits = function(files, oldPath, newPath, done) {
  var disk = [];
  var memory = studioState.textMap(studioState.collectFileTexts());
  var index = 0;
  function next(error) {
    var path;
    var rewritten;
    if (error) {
      done(error);
      return;
    }
    if (index >= files.length) {
      done(null, disk);
      return;
    }
    path = files[index];
    index++;
    if (Object.prototype.hasOwnProperty.call(memory, path) || !studioState.isProjectText(path)) {
      next();
      return;
    }
    api.workspace.read(studioState.project, path).then(function(text) {
      rewritten = studioState.rewriteQuotedText(text, path, oldPath, newPath);
      if (rewritten !== text) {
        disk.push({
          path: path,
          before: text,
          after: rewritten,
          target: studioState.mappedPath(path, oldPath, newPath)
        });
      }
      next();
    }, next);
  }
  next();
};

studioState.rememberRename = function(oldPath, newPath, captured, beforeMemory, beforeSnap) {
  var undoFiles = [];
  var redoFiles = [];
  var afterMemory = studioState.textMap(studioState.collectFileTexts());
  var names = {};
  var path;
  var target;
  var i;
  var change;
  for (path in beforeMemory) {
    if (Object.prototype.hasOwnProperty.call(beforeMemory, path)) names[path] = true;
  }
  for (path in afterMemory) {
    if (Object.prototype.hasOwnProperty.call(afterMemory, path)) names[path] = true;
  }
  for (path in names) {
    if (!Object.prototype.hasOwnProperty.call(names, path)) continue;
    if (beforeMemory[path] === afterMemory[path]) continue;
    target = studioState.mappedPath(path, oldPath, newPath);
    if (Object.prototype.hasOwnProperty.call(beforeMemory, path)) {
      undoFiles.push({ path: path, text: beforeMemory[path] });
    } else undoFiles.push({ path: path, remove: true });
    if (Object.prototype.hasOwnProperty.call(afterMemory, path)) {
      redoFiles.push({ path: target, text: afterMemory[path] });
    } else redoFiles.push({ path: target, remove: true });
  }
  for (i = 0; i < captured.length; i++) {
    change = captured[i];
    if (Object.prototype.hasOwnProperty.call(beforeMemory, change.path)) continue;
    undoFiles.push({ path: change.path, text: change.before });
    redoFiles.push({ path: change.target, text: change.after });
  }
  studioState.remapOpenPaths(oldPath, newPath);
  studioState.undoStack.push({
    rename: { from: oldPath, to: newPath },
    before: beforeSnap,
    after: studioState.cloneDocuments(),
    files: undoFiles,
    forward: redoFiles
  });
  if (studioState.undoStack.length > studioState.undoLimit) studioState.undoStack.shift();
  studioState.redoStack = [];
  return redoFiles;
};

studioState.renameProjectPath = function(oldPath, newPath, done) {
  var files;
  if (!api.workspace || !api.workspace.rename) {
    done(new Error("Rename is unavailable."));
    return;
  }
  studioState.pullScript();
  studioState.whenWritesDone(function(failed) {
    if (failed) {
      done(new Error("Could not save the project before renaming."));
      return;
    }
    files = studioState.filePaths ? studioState.filePaths.slice() : [];
    if (studioState.indexOf(files, oldPath) < 0) files.push(oldPath);
    studioState.collectRenameEdits(files, oldPath, newPath, function(error, captured) {
      if (error) {
        done(error);
        return;
      }
      studioState.pullScript();
      studioState.whenWritesDone(function(flushFailed) {
        var beforeSnap;
        var beforeMemory;
        if (flushFailed) {
          done(new Error("Could not save the project before renaming."));
          return;
        }
        beforeSnap = studioState.cloneDocuments();
        beforeMemory = studioState.textMap(studioState.collectFileTexts());
        api.workspace.rename(studioState.project, oldPath, newPath).then(function() {
          var redoFiles;
          studioState.rewriteLoadedReferences(oldPath, newPath);
          redoFiles = studioState.rememberRename(oldPath, newPath, captured, beforeMemory, beforeSnap);
          studioState.enqueueWrites(redoFiles);
          studioState.whenWritesDone(function(writeFailed) {
            studioState.showRenamedFile();
            done(writeFailed ? new Error("Could not update references after renaming.") : null);
          });
        }, done);
      });
    });
  });
};

studio.beginRenameFile = function() {
  var index;
  var row;
  var node;
  if (studioState.quiet || studioState.busy) return;
  if (!studioState.needProject()) return;
  index = dom.getSelectedIndex("files");
  row = studioState.fileRows && studioState.fileRows[index];
  if (!row) {
    studioState.message("Choose a file.");
    return;
  }
  if (row.path === studioState.entryPath) {
    studioState.message("The project file name has to match the project directory.");
    return;
  }
  node = studioState.findTreeNode(row.path);
  studioState.renamePath = row.path;
  studioState.renameDirectory = !!(row.directory || (node && node.directory));
  studioState.quiet++;
  dom.setValue("rename-file-name", studioState.projectName(row.path));
  studioState.quiet--;
  dom.setVisible("rename-file", true);
};

studio.cancelRenameFile = function() {
  studioState.renamePath = "";
  dom.setVisible("rename-file", false);
  dom.setStatus("Rename canceled.");
};

studio.confirmRenameFile = function() {
  var named;
  var oldPath;
  var dir;
  var newPath;
  if (studioState.quiet || studioState.busy) return;
  if (!studioState.needProject()) return;
  oldPath = studioState.renamePath;
  if (!oldPath) {
    studioState.message("Choose a file.");
    return;
  }
  named = studioState.singleFileName(dom.getValue("rename-file-name"));
  if (named.error) {
    studioState.message(named.error);
    return;
  }
  dir = studioState.directoryOf(oldPath);
  newPath = dir ? dir + "/" + named.name : named.name;
  if (newPath === oldPath) {
    studioState.renamePath = "";
    dom.setVisible("rename-file", false);
    dom.setStatus("Name unchanged.");
    return;
  }
  if (studioState.indexOf(studioState.filePaths, newPath) >= 0 || studioState.findTreeNode(newPath)) {
    studioState.message("That file already exists.");
    return;
  }
  studioState.renamePath = "";
  dom.setVisible("rename-file", false);
  studioState.busy = true;
  studioState.renameProjectPath(oldPath, newPath, function(error) {
    studioState.busy = false;
    if (error) studioState.problem(error);
    else dom.setStatus("Renamed " + oldPath + " to " + newPath + ".");
  });
};

studioState.folderParent = null;

studioState.contextPath = null;

studioState.contextDirectory = false;

studioState.fileMenuItem = function(text, message, fn) {
  return {
    text: text,
    message: message,
    action: { function: fn }
  };
};

studioState.fileContextItems = function() {
  var items = [studioState.fileMenuItem("New folder", "New folder", "studio.beginNewFolder()")];
  var path = studioState.contextPath;
  var name;
  if (!path || path === studioState.entryPath) return items;
  name = studioState.projectName(path);
  items.push(studioState.fileMenuItem("Rename", "Rename", "studio.beginRenameFile()"));
  items.push(studioState.fileMenuItem("Delete " + name, "Delete " + name, "studio.deleteFile()"));
  return items;
};

studio.fileContext = function(event) {
  var index;
  var row;
  function show(items) {
    if (!dom.setContextMenu) return;
    try { dom.setContextMenu("files", items); } catch (error) {}
  }
  studioState.folderParent = "";
  studioState.contextPath = "";
  studioState.contextDirectory = false;
  if (!event || typeof event.index !== "number") {
    show(studioState.fileContextItems());
    return;
  }
  index = event.index;
  if (index < 0 || index !== Math.floor(index)) {
    show(studioState.fileContextItems());
    return;
  }
  row = studioState.fileRows && studioState.fileRows[index];
  if (!row || !row.path) {
    show(studioState.fileContextItems());
    return;
  }
  studioState.contextPath = row.path;
  studioState.contextDirectory = !!row.directory;
  if (row.directory) studioState.folderParent = row.path;
  else studioState.folderParent = studioState.directoryOf(row.path);
  show(studioState.fileContextItems());
};

studio.beginNewFolder = function() {
  if (studioState.quiet || studioState.busy) return;
  if (!studioState.needProject()) return;
  if (typeof studioState.folderParent !== "string") {
    studioState.message("Choose a folder.");
    return;
  }
  studioState.quiet++;
  dom.setValue("new-folder-name", "");
  studioState.quiet--;
  dom.setVisible("new-folder", true);
};

studio.cancelNewFolder = function() {
  dom.setVisible("new-folder", false);
  dom.setStatus("New folder canceled.");
};

studio.confirmNewFolder = function() {
  var named;
  var parent;
  var path;
  if (studioState.quiet || studioState.busy) return;
  if (!studioState.needProject()) return;
  if (typeof studioState.folderParent !== "string") {
    studioState.message("Choose a folder.");
    return;
  }
  named = studioState.singleFileName(dom.getValue("new-folder-name"));
  if (named.error) {
    studioState.message(named.error);
    return;
  }
  parent = studioState.folderParent;
  if (!parent && named.name === "build") {
    studioState.message("The build folder is reserved.");
    return;
  }
  path = parent ? parent + "/" + named.name : named.name;
  if (studioState.indexOf(studioState.filePaths, path) >= 0 || studioState.findTreeNode(path)) {
    studioState.message("That file already exists.");
    return;
  }
  if (!api.workspace || !api.workspace.mkdir) {
    studioState.message("New folder is unavailable.");
    return;
  }
  dom.setVisible("new-folder", false);
  studioState.busy = true;
  api.workspace.mkdir(studioState.project, path).then(function() {
    studioState.busy = false;
    if (studioState.rememberFolder) studioState.rememberFolder(path);
    if (parent) studioState.fileOpen[parent] = true;
    studioState.fileOpen[path] = true;
    studioState.refreshFiles(function() {
      studioState.showFileTree(path);
      dom.setStatus("Created folder " + path + ".");
    });
  }, function(error) {
    studioState.busy = false;
    studioState.problem(error);
  });
};

studioState.pathRemoved = function(path, files, dirs) {
  var i;
  if (!path) return false;
  if (files) {
    for (i = 0; i < files.length; i++) if (files[i] === path) return true;
  }
  if (dirs) {
    for (i = 0; i < dirs.length; i++) if (studioState.fileInside(path, dirs[i])) return true;
  }
  return false;
};

studioState.collectDeleteTree = function(path, directory, done) {
  var files = [];
  var dirs = [];
  function rejectProject(rel) {
    return rel === studioState.entryPath || studioState.fileInside(studioState.entryPath, rel);
  }
  function walk(dir, next) {
    api.workspace.list(studioState.project, dir, true).then(function(entries) {
      var index = 0;
      function step(error) {
        var item;
        var rel;
        if (error) {
          next(error);
          return;
        }
        if (!entries || index >= entries.length) {
          next();
          return;
        }
        item = entries[index];
        index++;
        if (!item || !item.name) {
          step();
          return;
        }
        rel = dir ? dir + "/" + item.name : item.name;
        if (rejectProject(rel)) {
          step(new Error("The project file cannot be deleted."));
          return;
        }
        if (item.directory) {
          walk(rel, function(walkError) {
            if (walkError) {
              step(walkError);
              return;
            }
            dirs.push(rel);
            step();
          });
          return;
        }
        files.push(rel);
        step();
      }
      step();
    }, next);
  }
  if (!directory) {
    done(null, { files: [path], dirs: [] });
    return;
  }
  if (rejectProject(path)) {
    done(new Error("The project file cannot be deleted."));
    return;
  }
  walk(path, function(error) {
    if (error) {
      done(error);
      return;
    }
    dirs.push(path);
    done(null, { files: files, dirs: dirs });
  });
};

studioState.captureDeleteFiles = function(paths, done) {
  var captured = [];
  var index = 0;
  function next(error) {
    var path;
    if (error) {
      done(error);
      return;
    }
    if (!paths || index >= paths.length) {
      done(null, captured);
      return;
    }
    path = paths[index];
    index++;
    if (studioState.isProjectText(path)) {
      api.workspace.read(studioState.project, path).then(function(text) {
        captured.push({ path: path, text: text == null ? "" : String(text) });
        next();
      }, next);
      return;
    }
    if (!api.workspace.readBytes) {
      next(new Error("Removing a file is unavailable."));
      return;
    }
    api.workspace.readBytes(studioState.project, path).then(function(data) {
      captured.push({ path: path, bytes: data == null ? "" : String(data) });
      next();
    }, next);
  }
  next();
};

studioState.removePaths = function(paths, done) {
  var removed = [];
  var index = 0;
  function next(error) {
    var path;
    if (error) {
      done(error, removed);
      return;
    }
    if (!paths || index >= paths.length) {
      done(null, removed);
      return;
    }
    path = paths[index];
    index++;
    api.workspace.remove(studioState.project, path).then(function() {
      removed.push(path);
      next();
    }, next);
  }
  next();
};

studioState.makeRemovedDirs = function(dirs, done) {
  var index = dirs ? dirs.length - 1 : -1;
  function next(error) {
    var path;
    var text;
    if (error) {
      done(error);
      return;
    }
    if (index < 0) {
      done(null);
      return;
    }
    path = dirs[index];
    index--;
    if (!path) {
      next();
      return;
    }
    if (!api.workspace || !api.workspace.mkdir) {
      next(new Error("Could not restore the folder."));
      return;
    }
    api.workspace.mkdir(studioState.project, path).then(function() {
      next();
    }, function(error) {
      text = error && error.message ? error.message : String(error);
      if (text === "That file already exists.") next();
      else next(error);
    });
  }
  next();
};

studioState.dropQueuedPaths = function(files, dirs) {
  var kept = [];
  var i;
  var job;
  if (!studioState.writeQueue) return;
  for (i = 0; i < studioState.writeQueue.length; i++) {
    job = studioState.writeQueue[i];
    if (job && job.path && studioState.pathRemoved(job.path, files, dirs)) continue;
    kept.push(job);
  }
  studioState.writeQueue = kept;
};

studioState.dropDeletedReferences = function(files, dirs) {
  var resources;
  var i;
  if (studioState.entry && studioState.entry.resources &&
      Object.prototype.toString.call(studioState.entry.resources) === "[object Array]") {
    resources = studioState.entry.resources;
    for (i = resources.length - 1; i >= 0; i--) {
      if (studioState.pathRemoved(resources[i], files, dirs)) resources.splice(i, 1);
    }
    if (!resources.length) delete studioState.entry.resources;
  }
  if (studioState.entry && studioState.entry.application &&
      studioState.pathRemoved(studioState.entry.application.icon, files, dirs)) {
    delete studioState.entry.application.icon;
  }
  if (studioState.ui && studioState.ui.ui && studioState.ui.ui.splash &&
      studioState.pathRemoved(studioState.ui.ui.splash.image, files, dirs)) {
    delete studioState.ui.ui.splash;
  }
};

studioState.removedUiFile = function(files, dirs) {
  var state = studioState.uiPartState;
  var keys;
  var i;
  if (studioState.pathRemoved(studioState.uiPath, files, dirs)) return true;
  if (studioState.pathRemoved(studioState.projectUiPath, files, dirs)) return true;
  if (studioState.pathRemoved(studioState.designFile, files, dirs)) return true;
  if (!state || !state.files || !studioState.keysOf) return false;
  keys = studioState.keysOf(state.files);
  for (i = 0; i < keys.length; i++) {
    if (studioState.pathRemoved(keys[i], files, dirs)) return true;
  }
  return false;
};

studioState.forgetRemovedEditors = function(files, dirs) {
  var unloadUi = studioState.removedUiFile(files, dirs);
  var state = studioState.uiPartState;
  var clearMenu = studioState.pathRemoved(studioState.menuPath, files, dirs) ||
    studioState.pathRemoved(studioState.uiPreviewPath, files, dirs) ||
    !!(state && studioState.pathRemoved(state.menusFile, files, dirs));
  var open = {};
  var key;
  if (studioState.pathRemoved(studioState.scriptPath, files, dirs)) {
    studioState.scriptPath = "";
    studioState.scriptText = "";
    if (studioState.viReset) studioState.viReset();
  }
  if (studioState.pathRemoved(studioState.scenePath, files, dirs)) {
    studioState.scenePath = "";
    studioState.sceneText = "";
    studioState.sceneDoc = null;
  }
  if (studioState.pathRemoved(studioState.componentPath, files, dirs)) {
    studioState.componentPath = "";
    studioState.componentText = "";
    studioState.componentDoc = null;
  }
  if (studioState.pathRemoved(studioState.assetPath, files, dirs)) {
    studioState.assetPath = "";
    if (dom.setText) dom.setText("asset-info", "No asset");
    if (studioState.clearPreview) studioState.clearPreview();
    if (studioState.page === "assets" && studioState.showPage) studioState.showPage("design");
  }
  if (studioState.pathRemoved(studioState.shownPath, files, dirs)) studioState.shownPath = "";
  if (clearMenu) {
    studioState.menuPath = "";
    studioState.menuNote = "";
    studioState.previewDoc = null;
    studioState.uiPreviewPath = "";
    if (state && studioState.pathRemoved(state.menusFile, files, dirs)) {
      state.menusFile = "";
      state.menus = null;
    }
  }
  if (unloadUi) {
    studioState.ui = null;
    studioState.uiPath = "";
    studioState.uiPartState = null;
    studioState.designFile = "";
    studioState.designRootIds = [];
    studioState.selectedPath = [];
    studioState.projectUiPath = "";
    studioState.menuPath = "";
    studioState.menuNote = "";
    studioState.previewDoc = null;
    studioState.uiPreviewPath = "";
  }
  if (!studioState.fileOpen) return;
  for (key in studioState.fileOpen) {
    if (!Object.prototype.hasOwnProperty.call(studioState.fileOpen, key)) continue;
    if (!studioState.pathRemoved(key, files, dirs)) open[key] = studioState.fileOpen[key];
  }
  studioState.fileOpen = open;
};

studioState.deleteFileJobs = function(captured, beforeSnap) {
  var beforeMap = studioState.textMap(studioState.fileTextsFrom(beforeSnap));
  var afterMap = studioState.textMap(studioState.collectFileTexts());
  var undoFiles = [];
  var redoFiles = [];
  var immediate = [];
  var removed = {};
  var names = {};
  var i;
  var item;
  var path;
  var beforeText;
  for (i = 0; i < captured.length; i++) {
    item = captured[i];
    removed[item.path] = true;
    if (Object.prototype.hasOwnProperty.call(item, "text")) {
      beforeText = Object.prototype.hasOwnProperty.call(beforeMap, item.path) ? beforeMap[item.path] : item.text;
      undoFiles.push({ path: item.path, text: beforeText });
    } else {
      undoFiles.push({ path: item.path, bytes: item.bytes });
    }
    redoFiles.push({ path: item.path, remove: true });
  }
  for (path in beforeMap) {
    if (Object.prototype.hasOwnProperty.call(beforeMap, path)) names[path] = true;
  }
  for (path in afterMap) {
    if (Object.prototype.hasOwnProperty.call(afterMap, path)) names[path] = true;
  }
  for (path in names) {
    if (!Object.prototype.hasOwnProperty.call(names, path)) continue;
    if (removed[path]) continue;
    if (beforeMap[path] === afterMap[path]) continue;
    if (Object.prototype.hasOwnProperty.call(beforeMap, path) &&
        Object.prototype.hasOwnProperty.call(afterMap, path)) {
      undoFiles.push({ path: path, text: beforeMap[path] });
      redoFiles.push({ path: path, text: afterMap[path] });
      immediate.push({ path: path, text: afterMap[path] });
    } else if (Object.prototype.hasOwnProperty.call(afterMap, path)) {
      undoFiles.push({ path: path, remove: true });
      redoFiles.push({ path: path, text: afterMap[path] });
      immediate.push({ path: path, text: afterMap[path] });
    }
  }
  return { undoFiles: undoFiles, redoFiles: redoFiles, immediate: immediate };
};

studioState.rememberDelete = function(dirs, captured, beforeSnap) {
  var jobs = studioState.deleteFileJobs(captured, beforeSnap);
  studioState.undoStack.push({
    remove: { dirs: dirs },
    before: beforeSnap,
    after: studioState.cloneDocuments(),
    files: jobs.undoFiles,
    forward: jobs.redoFiles
  });
  if (studioState.undoStack.length > studioState.undoLimit) studioState.undoStack.shift();
  studioState.redoStack = [];
  return jobs.immediate;
};

studio.deleteFile = function() {
  var path;
  var directory;
  function stop(error) {
    studioState.quiet--;
    studioState.busy = false;
    if (error) studioState.problem(error);
  }
  if (studioState.quiet || studioState.busy) return;
  if (!studioState.needProject()) return;
  path = studioState.contextPath;
  if (typeof path !== "string" || !path) {
    studioState.message("Choose a file.");
    return;
  }
  if (path === studioState.entryPath) {
    studioState.message("The project file cannot be deleted.");
    return;
  }
  if (!api.workspace || !api.workspace.remove) {
    studioState.message("Delete is unavailable.");
    return;
  }
  directory = !!studioState.contextDirectory;
  studioState.contextPath = "";
  studioState.contextDirectory = false;
  studioState.busy = true;
  if (studioState.pullScript) studioState.pullScript();
  studioState.quiet++;
  studioState.whenWritesDone(function(failed) {
    if (failed) {
      stop(new Error("Could not save the project before deleting."));
      return;
    }
    studioState.collectDeleteTree(path, directory, function(listError, tree) {
      if (listError) {
        stop(listError);
        return;
      }
      studioState.captureDeleteFiles(tree.files, function(readError, captured) {
        var beforeSnap;
        if (readError) {
          stop(readError);
          return;
        }
        beforeSnap = studioState.cloneDocuments();
        studioState.dropQueuedPaths(tree.files, tree.dirs);
        studioState.whenWritesDone(function() {
          studioState.removePaths(tree.files, function(removeError, removedFiles) {
            var removedSet = {};
            var kept = [];
            var i;
            for (i = 0; i < removedFiles.length; i++) removedSet[removedFiles[i]] = true;
            for (i = 0; i < captured.length; i++) {
              if (removedSet[captured[i].path]) kept.push(captured[i]);
            }
            function finish(dirError, removedDirs) {
              var immediate;
              if (!kept.length && (!removedDirs || !removedDirs.length)) {
                stop(removeError || dirError);
                return;
              }
              studioState.dropDeletedReferences(removedFiles, removedDirs || []);
              studioState.forgetRemovedEditors(removedFiles, removedDirs || []);
              immediate = studioState.rememberDelete(removedDirs || [], kept, beforeSnap);
              if (immediate && immediate.length) studioState.enqueueWrites(immediate);
              studioState.restoreEditor(false);
              if (studioState.noteVisit) studioState.noteVisit();
              studioState.whenWritesDone(function(writeFailed) {
                studioState.refreshFiles(function() {
                  studioState.quiet--;
                  studioState.busy = false;
                  if (removeError || dirError) studioState.problem(removeError || dirError);
                  else if (writeFailed) studioState.message("Could not update the project after deleting.");
                  else dom.setStatus("Removed " + path + ".");
                });
              });
            }
            if (removeError) {
              finish(null, []);
              return;
            }
            studioState.removePaths(tree.dirs, finish);
          });
        });
      });
    });
  });
};

studioState.fileDragging = false;
studioState.fileDragPath = null;
studioState.fileDrop = null;

studioState.fileInside = function(path, folder) {
  if (!path || !folder) return false;
  if (path === folder) return true;
  return path.length > folder.length &&
    path.substring(0, folder.length) === folder &&
    path.charAt(folder.length) === "/";
};

studioState.fileCanDrag = function(index) {
  var row;
  studioState.fileDragPath = null;
  studioState.fileDrop = null;
  studioState.fileDragging = false;
  if (studioState.quiet || studioState.busy || !studioState.project) return false;
  if (!studioState.fileRows || index < 0 || index >= studioState.fileRows.length) return false;
  row = studioState.fileRows[index];
  if (!row || !row.path || row.path === studioState.entryPath) return false;
  studioState.fileDragPath = row.path;
  studioState.fileDragging = true;
  return true;
};

studioState.fileDropTarget = function(fromIndex, overIndex, place) {
  var fromPath = studioState.fileDragPath;
  var rows = studioState.fileRows;
  var over;
  var destDir;
  var name;
  var newPath;
  if (!fromPath) {
    if (!rows || fromIndex < 0 || fromIndex >= rows.length || !rows[fromIndex]) return null;
    fromPath = rows[fromIndex].path;
  }
  if (!fromPath || fromPath === studioState.entryPath) return null;
  if (!rows || overIndex < 0 || overIndex >= rows.length) return null;
  over = rows[overIndex];
  if (!over || !over.path) return null;
  if (place === "into") {
    if (!over.directory) return null;
    destDir = over.path;
  } else if (place === "before" || place === "after") {
    destDir = studioState.directoryOf(over.path);
  } else {
    return null;
  }
  if (studioState.fileInside(destDir, fromPath)) return null;
  name = studioState.projectName(fromPath);
  if (!name || name === "." || name === "..") return null;
  newPath = destDir ? destDir + "/" + name : name;
  if (newPath === fromPath) return null;
  if (studioState.indexOf(studioState.filePaths || [], newPath) >= 0) return null;
  if (studioState.findTreeNode(newPath)) return null;
  return {
    path: fromPath,
    newPath: newPath,
    mark: overIndex,
    markPlace: place
  };
};

studioState.previewFileDrop = function(fromIndex, overIndex, place) {
  var drop = studioState.fileDropTarget(fromIndex, overIndex, place);
  studioState.fileDrop = drop;
  if (dom.setDropMark) {
    if (drop) dom.setDropMark("files", drop.mark, drop.markPlace);
    else dom.setDropMark("files", -1, "");
  }
};

studioState.finishFileDrop = function() {
  var drop = studioState.fileDrop;
  var oldPath;
  var newPath;
  studioState.fileDrop = null;
  studioState.fileDragPath = null;
  studioState.fileDragging = false;
  if (dom.setDropMark) dom.setDropMark("files", -1, "");
  if (!drop || studioState.busy || !studioState.project) return;
  oldPath = drop.path;
  newPath = drop.newPath;
  if (!oldPath || !newPath || oldPath === newPath) return;
  if (oldPath === studioState.entryPath) return;
  if (studioState.indexOf(studioState.filePaths || [], newPath) >= 0) return;
  if (studioState.findTreeNode(newPath)) return;
  studioState.busy = true;
  studioState.renameProjectPath(oldPath, newPath, function(error) {
    studioState.busy = false;
    if (error) studioState.problem(error);
    else dom.setStatus("Renamed " + oldPath + " to " + newPath + ".");
  });
};

studioState.fileReorder = function(event) {
  var place = event && typeof event.place === "string" ? event.place : "";
  var index = event && typeof event.index === "number" ? event.index : -1;
  var from = event && typeof event.from === "number" ? event.from : -1;
  if (place === "start") return studioState.fileCanDrag(index);
  if (place === "cancel") {
    studioState.fileDrop = null;
    studioState.fileDragPath = null;
    studioState.fileDragging = false;
    if (dom.setDropMark) dom.setDropMark("files", -1, "");
    return false;
  }
  if (place === "before" || place === "after" || place === "into") {
    studioState.previewFileDrop(from, index, place);
    return false;
  }
  if (place === "drop") {
    studioState.finishFileDrop();
    return false;
  }
  return false;
};

studio.fileReorder = studioState.fileReorder;

studio.scriptEdited = function() {
  var current;
  var before;
  if (studioState.restoring || studioState.quiet || !studioState.scriptPath) return;
  current = dom.getValue("script-body");
  if (current === studioState.scriptText) return;
  before = studioState.beginChange();
  studioState.scriptText = current;
  studioState.finishChange(before);
};
