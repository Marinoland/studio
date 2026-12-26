function StudioHistoryController(stores, services, dom, actions, persistence) {
  var controls = dom;

  this.finishChange = function(before, extra) {
    var current;
    var changes;
    if (stores.editor.restoring || !before) return;
    current = services.historySnapshot.cloneDocuments();
    changes = persistence.filesBetween(before, current, extra);
    if (!changes.undoFiles.length && !changes.jobs.length) return;
    stores.editor.undoStack.push({
      before: before,
      after: current,
      files: changes.undoFiles,
      forward: changes.forwardFiles
    });
    if (stores.editor.undoStack.length > stores.editor.undoLimit) stores.editor.undoStack.shift();
    stores.editor.redoStack = [];
    if (services.platformController && services.platformController.rememberPlatforms) services.platformController.rememberPlatforms();
    persistence.enqueueWrites(changes.jobs);
  };

  this.keepEditorEdits = function() {
    var before;
    var current;
    if (stores.editor.restoring) return;
    if (stores.editor.scriptPath && controls.getValue) {
      current = controls.getValue("script-body");
      if (current !== stores.editor.scriptText) {
        before = services.historySnapshot.beginChange();
        stores.editor.scriptText = current;
        this.finishChange(before);
      }
    }
    if (stores.editor.ui && stores.editor.ui.ui && stores.editor.ui.ui.window && services.propertyCommitter && services.propertyCommitter.commitProps) {
      before = services.historySnapshot.beginChange();
      services.propertyCommitter.commitProps(false);
      this.finishChange(before);
    }
    if (actions.sceneEdited) actions.sceneEdited();
    if (actions.componentEdited) actions.componentEdited();
  };

  this.restoreEditor = function(keepScriptView) {
    stores.shell.quiet++;
    try {
      if (stores.editor.scriptPath) {
        controls.setText("script-path", stores.editor.scriptPath);
        if (keepScriptView && controls.reviseText) {
          controls.reviseText("script-body", stores.editor.scriptText);
        } else {
          controls.setValue("script-body", stores.editor.scriptText);
        }
        services.uiShell.applyScriptHighlight(stores.editor.scriptPath);
      } else {
        controls.setText("script-path", "No script");
        controls.setValue("script-body", "");
        services.uiShell.applyScriptHighlight("");
      }
      if (services.platformController && services.platformController.showPlatforms) services.platformController.showPlatforms();
      if (services.projectEditor && services.projectEditor.paintProject) services.projectEditor.paintProject();
      if (services.sceneEditor && services.sceneEditor.paintScene) services.sceneEditor.paintScene();
      if (services.componentEditor && services.componentEditor.paintComponent) services.componentEditor.paintComponent();
      if (services.platformController && services.platformController.rememberPlatforms) services.platformController.rememberPlatforms();
      if (services.designController && services.designController.paintDesigner) services.designController.paintDesigner();
      if (stores.editor.assetPath && services.assetEditor && services.assetEditor.showAsset) services.assetEditor.showAsset(stores.editor.assetPath);
    } finally {
      stores.shell.quiet--;
    }
  };

  this.undo = function() {
    var record;
    if (stores.shell.busy || stores.editor.restoring) return;
    if (!stores.editor.undoStack.length) {
      controls.setStatus("Nothing to undo.");
      return;
    }
    record = stores.editor.undoStack.pop();
    if (record.mkdir) {
      services.historyActions.revertFolder(record, true);
      return;
    }
    if (record.rename) {
      services.historyActions.revertRename(record, true);
      return;
    }
    if (record.remove) {
      services.historyActions.revertRemove(record, true);
      return;
    }
    stores.editor.redoStack.push(record);
    if (stores.editor.redoStack.length > stores.editor.undoLimit) stores.editor.redoStack.shift();
    services.historyActions.applyHistory(record.before, record.files || [], "Undid the last edit.", services.historyActions.historyRefreshesFiles(record));
  };

  this.redo = function() {
    var record;
    if (stores.shell.busy || stores.editor.restoring) return;
    if (!stores.editor.redoStack.length) {
      controls.setStatus("Nothing to redo.");
      return;
    }
    record = stores.editor.redoStack.pop();
    if (record.mkdir) {
      services.historyActions.revertFolder(record, false);
      return;
    }
    if (record.rename) {
      services.historyActions.revertRename(record, false);
      return;
    }
    if (record.remove) {
      services.historyActions.revertRemove(record, false);
      return;
    }
    stores.editor.undoStack.push(record);
    if (stores.editor.undoStack.length > stores.editor.undoLimit) stores.editor.undoStack.shift();
    services.historyActions.applyHistory(record.after, record.forward || [], "Redid the last edit.", services.historyActions.historyRefreshesFiles(record));
  };

  this.clearUndo = function() {
    stores.editor.undoStack = [];
    stores.editor.redoStack = [];
  };
}
