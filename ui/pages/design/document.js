studioState.uiPartState = null;

studioState.noteUiIdRename = function(oldId, newId) {
  var state = studioState.uiPartState;
  var file;
  var controls;
  var index;
  if (!oldId || oldId === newId) return;
  if (state && state.idFile) {
    file = state.idFile[oldId];
    if (file && state.files && state.files[file]) {
      controls = state.files[file].controls;
      state.idFile[newId] = file;
      delete state.idFile[oldId];
      controls[newId] = controls[oldId];
      delete controls[oldId];
    }
  }
  if (studioState.designRootIds) {
    for (index = 0; index < studioState.designRootIds.length; index++) {
      if (studioState.designRootIds[index] === oldId) studioState.designRootIds[index] = newId;
    }
  }
  if (studioState.renameVisitControl) studioState.renameVisitControl(oldId, newId);
};

studioState.replaceUiLink = function(doc, id, node) {
  var found = false;
  function walk(value) {
    var keys;
    var k;
    var i;
    var child;
    if (found || !value || typeof value !== "object") return;
    if (Object.prototype.toString.call(value) === "[object Array]") return;
    keys = studioState.keysOf(value);
    for (k = 0; k < keys.length; k++) {
      if (keys[k] === "children" && Object.prototype.toString.call(value.children) === "[object Array]") {
        for (i = 0; i < value.children.length; i++) {
          child = value.children[i];
          if (child === id) {
            value.children[i] = node;
            found = true;
          } else {
            walk(child);
          }
        }
      } else {
        walk(value[keys[k]]);
      }
    }
  }
  walk(doc);
  return found;
};

studioState.detachUiControl = function(doc, id) {
  var found = null;
  function walk(value) {
    var keys;
    var k;
    var i;
    var child;
    var copy;
    if (found || !value || typeof value !== "object") return;
    if (Object.prototype.toString.call(value) === "[object Array]") return;
    keys = studioState.keysOf(value);
    for (k = 0; k < keys.length; k++) {
      if (keys[k] === "children" && Object.prototype.toString.call(value.children) === "[object Array]") {
        for (i = 0; i < value.children.length; i++) {
          child = value.children[i];
          if (child && typeof child === "object" && child.id === id) {
            copy = JSON.parse(JSON.stringify(child));
            delete copy.id;
            value.children[i] = id;
            found = copy;
            return;
          }
          walk(child);
        }
      } else {
        walk(value[keys[k]]);
      }
    }
  }
  walk(doc);
  return found;
};

studioState.removeUiInclude = function(doc, filePath) {
  var listed = doc.includes;
  var base = studioState.uiPath || "";
  var i;
  var joined;
  if (!listed || Object.prototype.toString.call(listed) !== "[object Array]") return;
  for (i = listed.length - 1; i >= 0; i--) {
    if (typeof listed[i] !== "string") continue;
    joined = studioState.joinPath(base, listed[i]);
    if (joined === filePath) listed.splice(i, 1);
  }
  if (!listed.length) delete doc.includes;
};

studioState.takeUiParts = function(doc, loaded) {
  var state = { files: {}, idFile: {} };
  var i;
  var item;
  var controls;
  var ids;
  var c;
  var id;
  var spec;
  var node;
  var fileState;
  studioState.uiPartState = null;
  if (!doc || !doc.ui) return;
  for (i = 0; i < loaded.length; i++) {
    item = loaded[i];
    if (!item || !item.doc || !item.doc.ui || item.doc.ui.window) continue;
    if (item.doc.ui.menus && !doc.ui.menus) {
      doc.ui.menus = JSON.parse(JSON.stringify(item.doc.ui.menus));
      state.menusFile = item.path;
      state.menus = JSON.parse(JSON.stringify(item.doc.ui.menus));
    }
    controls = item.doc.ui.controls;
    if (!controls || typeof controls !== "object") continue;
    ids = studioState.keysOf(controls);
    for (c = 0; c < ids.length; c++) {
      id = ids[c];
      spec = controls[id];
      if (!spec || typeof spec !== "object") continue;
      node = JSON.parse(JSON.stringify(spec));
      node.id = id;
      if (!studioState.replaceUiLink(doc, id, node)) continue;
      if (!state.files[item.path]) {
        state.files[item.path] = {
          doc: JSON.parse(JSON.stringify(item.doc)),
          controls: {},
          originalIds: [],
          originalScripts: item.doc.scripts ? JSON.parse(JSON.stringify(item.doc.scripts)) : []
        };
      }
      fileState = state.files[item.path];
      fileState.controls[id] = JSON.parse(JSON.stringify(spec));
      fileState.originalIds.push(id);
      state.idFile[id] = item.path;
    }
  }
  if (state.menusFile || studioState.keysOf(state.idFile).length) studioState.uiPartState = state;
};

studioState.packUiDocument = function(doc, state, force) {
  var clone;
  var files = [];
  var grouped;
  var ids;
  var i;
  var id;
  var file;
  var paths;
  var idList;
  var j;
  var spec;
  var nextControls;
  var changed;
  var missing;
  var outDoc;
  var sameIds;
  var scriptsNow;
  var scriptsThen;
  if (!state) return { doc: doc, files: [] };
  clone = JSON.parse(JSON.stringify(doc));
  grouped = {};
  ids = studioState.keysOf(state.idFile);
  for (i = 0; i < ids.length; i++) {
    id = ids[i];
    file = state.idFile[id];
    if (!grouped[file]) grouped[file] = [];
    grouped[file].push(id);
  }
  paths = studioState.keysOf(state.files);
  for (i = 0; i < paths.length; i++) {
    file = paths[i];
    idList = grouped[file] || [];
    nextControls = {};
    changed = false;
    missing = false;
    for (j = 0; j < idList.length; j++) {
      id = idList[j];
      spec = studioState.detachUiControl(clone, id);
      if (!spec) {
        missing = true;
        continue;
      }
      nextControls[id] = spec;
      if (!state.files[file].controls[id] || JSON.stringify(state.files[file].controls[id]) !== JSON.stringify(spec)) {
        changed = true;
      }
    }
    sameIds = JSON.stringify(idList.slice().sort()) === JSON.stringify(state.files[file].originalIds.slice().sort());
    if (!sameIds) changed = true;
    if (missing) changed = true;
    scriptsNow = state.files[file].doc.scripts || [];
    scriptsThen = state.files[file].originalScripts || [];
    if (JSON.stringify(scriptsNow) !== JSON.stringify(scriptsThen)) changed = true;
    if (changed || force) {
      outDoc = JSON.parse(JSON.stringify(state.files[file].doc));
      if (!outDoc.ui || typeof outDoc.ui !== "object") outDoc.ui = {};
      if (studioState.keysOf(nextControls).length) outDoc.ui.controls = nextControls;
      else delete outDoc.ui.controls;
      files.push({ path: file, text: JSON.stringify(outDoc, null, 2) + "\n" });
    }
    /* A part that still lists scripts has to stay included so those scripts load. */
    if (!studioState.keysOf(nextControls).length && !scriptsNow.length) studioState.removeUiInclude(clone, file);
  }
  if (state.menusFile) {
    if (force || JSON.stringify(state.menus) !== JSON.stringify(clone.ui ? clone.ui.menus : null)) {
      files.push({
        path: state.menusFile,
        text: JSON.stringify({ ui: { menus: clone.ui && clone.ui.menus ? clone.ui.menus : [] } }, null, 2) + "\n"
      });
    }
    if (clone.ui) delete clone.ui.menus;
  }
  return { doc: clone, files: files };
};

studioState.attachUi = function(found, foundPath, done) {
  var listed;
  var loaded;
  var pending = 0;
  var initializing = true;
  var index;
  studioState.uiPartState = null;
  if (!found) {
    done();
    return;
  }
  studioState.ui = found;
  studioState.uiPath = foundPath;
  listed = found.includes;
  if (!listed || Object.prototype.toString.call(listed) !== "[object Array]" || !listed.length ||
      !api.workspace || !api.workspace.read) {
    done();
    return;
  }
  loaded = new Array(listed.length);
  function finishIncludes() {
    if (initializing || pending) return;
    studioState.takeUiParts(found, loaded);
    done();
  }
  function loadInclude(include, position) {
    var child;
    if (typeof include !== "string") return;
    child = studioState.joinPath(foundPath, include);
    pending++;
    api.workspace.read(studioState.project, child).then(function(text) {
      var parsed;
      try {
        parsed = JSON.parse(text);
      } catch (error) {
        parsed = null;
      }
      if (parsed) loaded[position] = { path: child, doc: parsed, text: text };
      pending--;
      finishIncludes();
    }, function() {
      pending--;
      finishIncludes();
    });
  }
  for (index = 0; index < listed.length; index++) loadInclude(listed[index], index);
  initializing = false;
  finishIncludes();
};

studioState.installFragment = function(doc, path) {
  var shell = JSON.parse(JSON.stringify(doc || { ui: {} }));
  var controls = doc && doc.ui && doc.ui.controls ? doc.ui.controls : {};
  var ids = studioState.keysOf(controls);
  var children = [];
  var i;
  var id;
  var node;
  if (shell.ui && typeof shell.ui === "object") delete shell.ui.window;
  for (i = 0; i < ids.length; i++) {
    id = ids[i];
    if (!controls[id] || typeof controls[id] !== "object") continue;
    node = JSON.parse(JSON.stringify(controls[id]));
    node.id = id;
    children.push(node);
  }
  studioState.ui = {
    ui: {
      window: {
        title: "",
        layout: { type: "vertical", children: children }
      }
    }
  };
  studioState.uiPath = path;
  studioState.uiPartState = { fragment: true, shell: shell };
  studioState.designFile = path;
  studioState.designRootIds = [];
  studioState.selectedPath = children.length ? [0] : [];
};

studioState.fragmentText = function() {
  var shell = JSON.parse(JSON.stringify(studioState.uiPartState && studioState.uiPartState.shell ? studioState.uiPartState.shell : { ui: {} }));
  var controls = {};
  var children;
  var i;
  var node;
  var spec;
  var id;
  if (!shell.ui || typeof shell.ui !== "object") shell.ui = {};
  delete shell.ui.window;
  children = studioState.layoutChildren();
  for (i = 0; i < children.length; i++) {
    node = children[i];
    if (!node || typeof node !== "object" || typeof node.id !== "string" || !node.id) continue;
    spec = JSON.parse(JSON.stringify(node));
    id = spec.id;
    delete spec.id;
    controls[id] = spec;
  }
  if (studioState.keysOf(controls).length) shell.ui.controls = controls;
  else delete shell.ui.controls;
  return JSON.stringify(shell, null, 2) + "\n";
};

studioState.scriptPaths = function(doc, filePath) {
  var listed = doc && doc.scripts;
  var out = [];
  var i;
  var item;
  var joined;
  if (!listed || Object.prototype.toString.call(listed) !== "[object Array]") return out;
  for (i = 0; i < listed.length; i++) {
    item = listed[i];
    if (typeof item !== "string" || !item) continue;
    joined = studioState.joinPath(filePath, item);
    if (joined) out.push(joined);
  }
  return out;
};

studioState.scriptDocument = function() {
  var state = studioState.uiPartState;
  if (studioState.showingMenuFile && studioState.showingMenuFile()) return null;
  if (state && state.fragment && state.shell && studioState.uiPath) {
    return { doc: state.shell, path: studioState.uiPath, fragment: true };
  }
  if (studioState.designFile && state && state.files && state.files[studioState.designFile]) {
    return { doc: state.files[studioState.designFile].doc, path: studioState.designFile, part: true };
  }
  if (studioState.ui && studioState.uiPath) {
    return { doc: studioState.ui, path: studioState.uiPath };
  }
  return null;
};

studioState.writeScriptPaths = function(owner, paths) {
  var listed = [];
  var i;
  var relative;
  var before;
  for (i = 0; i < paths.length; i++) {
    if (!studioState.scriptPathOk(paths[i])) continue;
    relative = studioState.relativePath(owner.path, paths[i]);
    if (!relative || studioState.joinPath(owner.path, relative) !== paths[i]) continue;
    listed.push(relative);
  }
  before = studioState.beginChange();
  if (listed.length) owner.doc.scripts = listed;
  else delete owner.doc.scripts;
  studioState.finishChange(before);
};

studioState.attachNewScript = function(name) {
  var owner = studioState.scriptDocument();
  var paths;
  if (!owner || !studioState.scriptPathOk(name)) return null;
  paths = studioState.scriptPaths(owner.doc, owner.path);
  if (studioState.indexOf(paths, name) >= 0) return owner;
  paths.push(name);
  studioState.writeScriptPaths(owner, paths);
  if (studioState.paintUiScripts) studioState.paintUiScripts();
  return owner;
};

studioState.noteScriptsSaved = function() {
  var state = studioState.uiPartState;
  var paths;
  var i;
  if (!state || !state.files) return;
  paths = studioState.keysOf(state.files);
  for (i = 0; i < paths.length; i++) {
    state.files[paths[i]].originalScripts = JSON.parse(JSON.stringify(state.files[paths[i]].doc.scripts || []));
  }
};

studioState.pushUiJobs = function(jobs) {
  var packed;
  var i;
  if (studioState.uiPartState && studioState.uiPartState.fragment) {
    jobs.push({ path: studioState.uiPath, text: studioState.fragmentText() });
    return;
  }
  if (!studioState.uiPartState) {
    jobs.push({ path: studioState.uiPath, text: JSON.stringify(studioState.ui, null, 2) + "\n" });
    return;
  }
  packed = studioState.packUiDocument(studioState.ui, studioState.uiPartState);
  for (i = 0; i < packed.files.length; i++) jobs.push(packed.files[i]);
  jobs.push({ path: studioState.uiPath, text: JSON.stringify(packed.doc, null, 2) + "\n" });
};
