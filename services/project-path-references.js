function StudioProjectPathReferences(stores, services) {
  var self = this;
  var pathRewriter = new StudioProjectPathRewriter(stores, services);
  this.isProjectText = pathRewriter.isProjectText;
  this.cleanPath = pathRewriter.cleanPath;
  this.mappedPath = pathRewriter.mappedPath;
  this.referenceEscapes = pathRewriter.referenceEscapes;
  this.rewriteReference = pathRewriter.rewriteReference;
  this.unescapeQuoted = pathRewriter.unescapeQuoted;
  this.escapeQuoted = pathRewriter.escapeQuoted;
  this.rewriteQuotedText = pathRewriter.rewriteQuotedText;
  this.rewriteData = pathRewriter.rewriteData;
  this.rewriteLoadedReferences = function(oldPath, newPath) {
    var partState;
    var paths;
    var i;
    var path;
    var fileState;
    var next;
    var parsed;
    if (stores.workspace.entry && stores.workspace.entryPath) {
      this.rewriteData(stores.workspace.entry, stores.workspace.entryPath, oldPath, newPath);
    }
    if (stores.editor.ui && stores.editor.ui !== stores.workspace.entry && stores.editor.uiPath) {
      this.rewriteData(stores.editor.ui, stores.editor.uiPath, oldPath, newPath);
    }
    partState = stores.editor.uiPartState;
    if (partState) {
      if (partState.fragment && partState.shell && stores.editor.uiPath) {
        this.rewriteData(partState.shell, stores.editor.uiPath, oldPath, newPath);
      }
      if (partState.files) {
        paths = services.utilities.keysOf(partState.files);
        for (i = 0; i < paths.length; i++) {
          path = paths[i];
          fileState = partState.files[path];
          if (!fileState) continue;
          if (fileState.doc) this.rewriteData(fileState.doc, path, oldPath, newPath);
          if (fileState.controls) this.rewriteData(fileState.controls, path, oldPath, newPath);
        }
      }
      if (partState.menus && partState.menusFile) {
        this.rewriteData(partState.menus, partState.menusFile, oldPath, newPath);
      }
    }
    if (stores.editor.scriptPath) {
      stores.editor.scriptText = this.rewriteQuotedText(
        stores.editor.scriptText || "", stores.editor.scriptPath, oldPath, newPath);
    }
    if (stores.editor.scenePath && stores.editor.sceneText && services.sceneDocument && services.sceneDocument.parseScene) {
      next = this.rewriteQuotedText(stores.editor.sceneText, stores.editor.scenePath, oldPath, newPath);
      if (next !== stores.editor.sceneText) {
        stores.editor.sceneText = next;
        parsed = services.sceneDocument.parseScene(next);
        if (parsed && parsed.ok) stores.editor.sceneDoc = parsed.doc;
      }
    }
    if (stores.editor.componentPath && stores.editor.componentText && services.componentDocument && services.componentDocument.parse) {
      next = this.rewriteQuotedText(
        stores.editor.componentText, stores.editor.componentPath, oldPath, newPath);
      if (next !== stores.editor.componentText) {
        stores.editor.componentText = next;
        parsed = services.componentDocument.parse(next);
        if (parsed && parsed.ok) stores.editor.componentDoc = parsed.doc;
      }
    }
  };

  this.remapPathList = function(list, oldPath, newPath) {
    var i;
    if (!list) return;
    for (i = 0; i < list.length; i++) list[i] = this.mappedPath(list[i], oldPath, newPath);
  };

  this.remapOpenPaths = function(oldPath, newPath) {
    var open = {};
    var key;
    var partState;
    var paths;
    var i;
    var mapped;
    var nextFiles;
    function mapField(target, name) {
      if (typeof target[name] === "string") {
        target[name] = self.mappedPath(target[name], oldPath, newPath);
      }
    }
    mapField(stores.workspace, "entryPath");
    mapField(stores.editor, "uiPath");
    mapField(stores.editor, "projectUiPath");
    mapField(stores.designer, "designFile");
    mapField(stores.workspace, "shownPath");
    mapField(stores.editor, "assetPath");
    mapField(stores.editor, "scriptPath");
    mapField(stores.editor, "scenePath");
    mapField(stores.editor, "componentPath");
    mapField(stores.editor, "uiPreviewPath");
    mapField(stores.editor, "menuPath");
    mapField(stores.workspace, "treeTogglePath");
    if (services.visitHistory && services.visitHistory.remapVisits) services.visitHistory.remapVisits(oldPath, newPath);
    this.remapPathList(stores.workspace.filePaths, oldPath, newPath);
    for (key in stores.workspace.fileOpen) {
      if (!Object.prototype.hasOwnProperty.call(stores.workspace.fileOpen, key)) continue;
      open[this.mappedPath(key, oldPath, newPath)] = stores.workspace.fileOpen[key];
    }
    stores.workspace.fileOpen = open;
    partState = stores.editor.uiPartState;
    if (!partState) return;
    if (partState.menusFile) partState.menusFile = this.mappedPath(partState.menusFile, oldPath, newPath);
    if (partState.files) {
      paths = services.utilities.keysOf(partState.files);
      nextFiles = {};
      for (i = 0; i < paths.length; i++) {
        mapped = this.mappedPath(paths[i], oldPath, newPath);
        nextFiles[mapped] = partState.files[paths[i]];
      }
      partState.files = nextFiles;
    }
    if (partState.idFile) {
      paths = services.utilities.keysOf(partState.idFile);
      for (i = 0; i < paths.length; i++) {
        partState.idFile[paths[i]] = this.mappedPath(partState.idFile[paths[i]], oldPath, newPath);
      }
    }
  };
}
