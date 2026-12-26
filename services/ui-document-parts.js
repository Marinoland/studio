function StudioUiDocumentParts(stores, services, api, treeLinks) {
  var self = this;
  stores.editor.uiPartState = null;

  this.noteUiIdRename = function(oldId, newId) {
    var partState = stores.editor.uiPartState;
    var file;
    var controls;
    var index;
    if (!oldId || oldId === newId) return;
    if (partState && partState.idFile) {
      file = partState.idFile[oldId];
      if (file && partState.files && partState.files[file]) {
        controls = partState.files[file].controls;
        partState.idFile[newId] = file;
        delete partState.idFile[oldId];
        controls[newId] = controls[oldId];
        delete controls[oldId];
      }
    }
    if (stores.designer.designRootIds) {
      for (index = 0; index < stores.designer.designRootIds.length; index++) {
        if (stores.designer.designRootIds[index] === oldId) stores.designer.designRootIds[index] = newId;
      }
    }
    if (services.visitHistory && services.visitHistory.renameVisitControl) services.visitHistory.renameVisitControl(oldId, newId);
  };

  this.replaceUiLink = treeLinks.replaceUiLink;
  this.detachUiControl = treeLinks.detachUiControl;

  this.removeUiInclude = function(doc, filePath) {
    treeLinks.removeUiInclude(doc, stores.editor.uiPath || "", filePath);
  };

  this.takeUiParts = function(doc, loaded) {
    var partState = { files: {}, idFile: {} };
    var i;
    var item;
    var controls;
    var ids;
    var c;
    var id;
    var spec;
    var node;
    var fileState;
    stores.editor.uiPartState = null;
    if (!doc || !doc.ui) return;
    for (i = 0; i < loaded.length; i++) {
      item = loaded[i];
      if (!item || !item.doc || !item.doc.ui || item.doc.ui.window) continue;
      if (item.doc.ui.menus && !doc.ui.menus) {
        doc.ui.menus = JSON.parse(JSON.stringify(item.doc.ui.menus));
        partState.menusFile = item.path;
        partState.menus = JSON.parse(JSON.stringify(item.doc.ui.menus));
      }
      controls = item.doc.ui.controls;
      if (!controls || typeof controls !== "object") continue;
      ids = services.utilities.keysOf(controls);
      for (c = 0; c < ids.length; c++) {
        id = ids[c];
        spec = controls[id];
        if (!spec || typeof spec !== "object") continue;
        node = JSON.parse(JSON.stringify(spec));
        node.id = id;
        if (!treeLinks.replaceUiLink(doc, id, node)) continue;
        if (!partState.files[item.path]) {
          partState.files[item.path] = {
            doc: services.utilities.omitScripts(JSON.parse(JSON.stringify(item.doc))),
            controls: {},
            originalIds: []
          };
        }
        fileState = partState.files[item.path];
        fileState.controls[id] = JSON.parse(JSON.stringify(spec));
        fileState.originalIds.push(id);
        partState.idFile[id] = item.path;
      }
    }
    if (partState.menusFile || services.utilities.keysOf(partState.idFile).length) stores.editor.uiPartState = partState;
  };

  this.packUiDocument = function(doc, partState, force) {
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
    if (!partState) return { doc: doc, files: [] };
    clone = services.utilities.omitScripts(JSON.parse(JSON.stringify(doc)));
    grouped = {};
    ids = services.utilities.keysOf(partState.idFile);
    for (i = 0; i < ids.length; i++) {
      id = ids[i];
      file = partState.idFile[id];
      if (!grouped[file]) grouped[file] = [];
      grouped[file].push(id);
    }
    paths = services.utilities.keysOf(partState.files);
    for (i = 0; i < paths.length; i++) {
      file = paths[i];
      idList = grouped[file] || [];
      nextControls = {};
      changed = false;
      missing = false;
      for (j = 0; j < idList.length; j++) {
        id = idList[j];
        spec = treeLinks.detachUiControl(clone, id);
        if (!spec) {
          missing = true;
          continue;
        }
        nextControls[id] = spec;
        if (!partState.files[file].controls[id] || JSON.stringify(partState.files[file].controls[id]) !== JSON.stringify(spec)) {
          changed = true;
        }
      }
      sameIds = JSON.stringify(idList.slice().sort()) === JSON.stringify(partState.files[file].originalIds.slice().sort());
      if (!sameIds || missing) changed = true;
      if (partState.files[file].doc && partState.files[file].doc.scripts) changed = true;
      if (changed || force) {
        outDoc = services.utilities.omitScripts(JSON.parse(JSON.stringify(partState.files[file].doc)));
        if (!outDoc.ui || typeof outDoc.ui !== "object") outDoc.ui = {};
        if (services.utilities.keysOf(nextControls).length) outDoc.ui.controls = nextControls;
        else delete outDoc.ui.controls;
        files.push({ path: file, text: JSON.stringify(outDoc, null, 2) + "\n" });
      }
      if (!services.utilities.keysOf(nextControls).length) {
        treeLinks.removeUiInclude(clone, stores.editor.uiPath || "", file);
      }
    }
    if (partState.menusFile) {
      if (force || JSON.stringify(partState.menus) !== JSON.stringify(clone.ui ? clone.ui.menus : null)) {
        files.push({
          path: partState.menusFile,
          text: JSON.stringify({ ui: { menus: clone.ui && clone.ui.menus ? clone.ui.menus : [] } }, null, 2) + "\n"
        });
      }
      if (clone.ui) delete clone.ui.menus;
    }
    return { doc: clone, files: files };
  };

  this.attachUi = function(found, foundPath, done) {
    var listed;
    var loaded;
    var pending = 0;
    var initializing = true;
    var index;
    stores.editor.uiPartState = null;
    if (!found) {
      done();
      return;
    }
    stores.editor.ui = services.utilities.omitScripts(found);
    stores.editor.uiPath = foundPath;
    listed = found.includes;
    if (!listed || Object.prototype.toString.call(listed) !== "[object Array]" || !listed.length ||
        !api.workspace || !api.workspace.read) {
      done();
      return;
    }
    loaded = new Array(listed.length);
    function finishIncludes() {
      if (initializing || pending) return;
      self.takeUiParts(found, loaded);
      done();
    }
    function loadInclude(include, position) {
      var child;
      if (typeof include !== "string") return;
      child = services.utilities.joinPath(foundPath, include);
      pending++;
      api.workspace.read(stores.workspace.project, child).then(function(text) {
        var parsed;
        try {
          parsed = JSON.parse(text);
        } catch (error) {
          parsed = null;
        }
        if (parsed) loaded[position] = { path: child, doc: services.utilities.omitScripts(parsed), text: text };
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

  this.installFragment = function(doc, path) {
    var shell = services.utilities.omitScripts(JSON.parse(JSON.stringify(doc || { ui: {} })));
    var controls = doc && doc.ui && doc.ui.controls ? doc.ui.controls : {};
    var ids = services.utilities.keysOf(controls);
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
    stores.editor.ui = {
      ui: {
        window: {
          title: "",
          layout: { type: "vertical", children: children }
        }
      }
    };
    stores.editor.uiPath = path;
    stores.editor.uiPartState = { fragment: true, shell: shell };
    stores.designer.designFile = path;
    stores.designer.designRootIds = [];
    stores.designer.selectedPath = children.length ? [0] : [];
  };

  this.fragmentText = function() {
    var shell = services.utilities.omitScripts(JSON.parse(JSON.stringify(stores.editor.uiPartState && stores.editor.uiPartState.shell ? stores.editor.uiPartState.shell : { ui: {} })));
    var controls = {};
    var children;
    var i;
    var node;
    var spec;
    var id;
    if (!shell.ui || typeof shell.ui !== "object") shell.ui = {};
    delete shell.ui.window;
    children = services.controlTree.layoutChildren();
    for (i = 0; i < children.length; i++) {
      node = children[i];
      if (!node || typeof node !== "object" || typeof node.id !== "string" || !node.id) continue;
      spec = JSON.parse(JSON.stringify(node));
      id = spec.id;
      delete spec.id;
      controls[id] = spec;
    }
    if (services.utilities.keysOf(controls).length) shell.ui.controls = controls;
    else delete shell.ui.controls;
    return JSON.stringify(shell, null, 2) + "\n";
  };

  this.pushUiJobs = function(jobs) {
    var packed;
    var i;
    if (stores.editor.uiPartState && stores.editor.uiPartState.fragment) {
      jobs.push({ path: stores.editor.uiPath, text: self.fragmentText() });
      return;
    }
    if (!stores.editor.uiPartState) {
      services.utilities.omitScripts(stores.editor.ui);
      jobs.push({ path: stores.editor.uiPath, text: JSON.stringify(stores.editor.ui, null, 2) + "\n" });
      return;
    }
    packed = self.packUiDocument(stores.editor.ui, stores.editor.uiPartState);
    for (i = 0; i < packed.files.length; i++) jobs.push(packed.files[i]);
    jobs.push({ path: stores.editor.uiPath, text: JSON.stringify(packed.doc, null, 2) + "\n" });
  };
}
