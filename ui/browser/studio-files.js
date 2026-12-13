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

studioState.loadScript = function(path) {
  api.workspace.read(studioState.project, path).then(function(text) {
    studioState.busy = false;
    studioState.scriptPath = path;
    studioState.scriptText = text;
    studioState.quiet++;
    dom.setText("script-path", path);
    dom.setValue("script-body", text);
    studioState.quiet--;
    studioState.showPage("script");
  }, function(error) {
    studioState.busy = false;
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
  studioState.showPage("design");
  studioState.paintDesigner();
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
        studioState.showPage("design");
        studioState.paintDesigner();
      });
      return;
    }
    if (doc.ui.controls && typeof doc.ui.controls === "object" && studioState.keysOf(doc.ui.controls).length) {
      studioState.installFragment(doc, path);
      studioState.busy = false;
      studioState.showPage("design");
      studioState.paintDesigner();
      return;
    }
    studioState.busy = false;
    studioState.loadUiPreview(path);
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
    studioState.showPage("design");
    studioState.paintDesigner();
    return;
  }
  if (path === studioState.uiPath || studioState.partFile(path)) {
    studioState.showDesignFile(path);
    return;
  }
  if (state && state.menusFile === path) {
    studioState.loadUiPreview(path);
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
    studioState.showPage("assets");
    studioState.selectAsset(path);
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
  dom.setVisible("add-file-kinds", false);
  dom.setVisible("add-file-actions", false);
};

studioState.showCreateFile = function() {
  if (!studioState.needProject() || studioState.busy) return;
  if (studioState.addFileCreating) {
    studioState.hideAddFile();
    return;
  }
  studioState.hideNewProject();
  studioState.addFileCreating = true;
  dom.setValue("add-file-name", "");
  dom.setVisible("add-file-kinds", true);
  dom.setVisible("add-file-actions", true);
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
    studioState.quiet--;
    studioState.showPage("script");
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
  studioState.hideAddFile();
  studioState.newProjectOpen = true;
  dom.setVisible("new-project-row", true);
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
  if (studioState.quiet || studioState.busy) return;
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
