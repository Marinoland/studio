studioState.undoStack = [];

studioState.redoStack = [];

studioState.undoLimit = 100;

studioState.restoring = false;

studioState.writeQueue = [];

studioState.writeRunning = false;

studioState.writeWaiters = [];

studioState.writeFailed = false;

studioState.cloneData = function(value) {
  if (value == null) return null;
  return JSON.parse(JSON.stringify(value));
};

studioState.borrowDocuments = function() {
  return {
    entry: studioState.entry,
    ui: studioState.ui,
    uiPath: studioState.uiPath,
    uiPartState: studioState.uiPartState,
    projectUiPath: studioState.projectUiPath,
    designFile: studioState.designFile,
    designRootIds: studioState.designRootIds,
    selectedPath: studioState.selectedPath,
    scriptPath: studioState.scriptPath,
    scriptText: studioState.scriptText,
    scenePath: studioState.scenePath || "",
    sceneText: studioState.sceneText == null ? "" : studioState.sceneText,
    componentPath: studioState.componentPath || "",
    componentText: studioState.componentText == null ? "" : studioState.componentText,
    menuPath: studioState.menuPath || "",
    menuNote: studioState.menuNote || "",
    previewDoc: studioState.previewDoc,
    same: studioState.entry === studioState.ui
  };
};

studioState.installDocuments = function(snap) {
  studioState.entry = snap.entry;
  studioState.ui = snap.same ? snap.entry : snap.ui;
  studioState.uiPath = snap.uiPath || "";
  studioState.uiPartState = snap.uiPartState;
  studioState.projectUiPath = snap.projectUiPath || "";
  studioState.designFile = snap.designFile || "";
  studioState.designRootIds = snap.designRootIds ? snap.designRootIds.slice() : [];
  studioState.selectedPath = snap.selectedPath ? snap.selectedPath.slice() : [];
  studioState.scriptPath = snap.scriptPath || "";
  studioState.scriptText = snap.scriptText == null ? "" : snap.scriptText;
  studioState.scenePath = snap.scenePath || "";
  studioState.sceneText = snap.sceneText == null ? "" : snap.sceneText;
  studioState.componentPath = snap.componentPath || "";
  studioState.componentText = snap.componentText == null ? "" : snap.componentText;
  studioState.menuPath = snap.menuPath || "";
  studioState.menuNote = snap.menuNote || "";
  studioState.previewDoc = snap.previewDoc || null;
};

studioState.cloneDocuments = function() {
  var same = !!(studioState.entry && studioState.entry === studioState.ui);
  var entry = studioState.entry ? studioState.cloneData(studioState.entry) : null;
  return {
    entry: entry,
    ui: same ? entry : (studioState.ui ? studioState.cloneData(studioState.ui) : null),
    uiPath: studioState.uiPath,
    uiPartState: studioState.uiPartState ? studioState.cloneData(studioState.uiPartState) : null,
    projectUiPath: studioState.projectUiPath,
    designFile: studioState.designFile,
    designRootIds: studioState.designRootIds ? studioState.designRootIds.slice() : [],
    selectedPath: studioState.selectedPath ? studioState.selectedPath.slice() : [],
    scriptPath: studioState.scriptPath,
    scriptText: studioState.scriptText,
    scenePath: studioState.scenePath || "",
    sceneText: studioState.sceneText == null ? "" : studioState.sceneText,
    componentPath: studioState.componentPath || "",
    componentText: studioState.componentText == null ? "" : studioState.componentText,
    menuPath: studioState.menuPath || "",
    menuNote: studioState.menuNote || "",
    previewDoc: studioState.previewDoc ? studioState.cloneData(studioState.previewDoc) : null,
    same: same
  };
};

studioState.beginChange = function() {
  return studioState.cloneDocuments();
};

studioState.describeUiFiles = function() {
  var jobs = [];
  var packed;
  var i;
  if (!studioState.ui || !studioState.uiPath) return jobs;
  if (studioState.uiPartState && studioState.uiPartState.fragment) {
    jobs.push({ path: studioState.uiPath, text: studioState.fragmentText() });
    return jobs;
  }
  if (!studioState.uiPartState) {
    jobs.push({ path: studioState.uiPath, text: JSON.stringify(studioState.ui, null, 2) + "\n" });
    return jobs;
  }
  packed = studioState.packUiDocument(studioState.ui, studioState.uiPartState, true);
  for (i = 0; i < packed.files.length; i++) jobs.push(packed.files[i]);
  jobs.push({ path: studioState.uiPath, text: JSON.stringify(packed.doc, null, 2) + "\n" });
  return jobs;
};

studioState.collectFileTexts = function() {
  var jobs = [];
  var seen = {};
  var uiJobs;
  var i;
  function add(path, text) {
    if (!path || seen[path]) return;
    seen[path] = true;
    jobs.push({ path: path, text: text });
  }
  uiJobs = studioState.describeUiFiles();
  for (i = 0; i < uiJobs.length; i++) add(uiJobs[i].path, uiJobs[i].text);
  if (studioState.entry && studioState.entryPath && studioState.entryPath !== studioState.uiPath) {
    add(studioState.entryPath, JSON.stringify(studioState.entry, null, 2) + "\n");
  }
  if (studioState.scriptPath) add(studioState.scriptPath, studioState.scriptText == null ? "" : studioState.scriptText);
  if (studioState.scenePath) add(studioState.scenePath, studioState.sceneText == null ? "" : studioState.sceneText);
  if (studioState.componentPath) add(studioState.componentPath, studioState.componentText == null ? "" : studioState.componentText);
  if (studioState.menuPath && studioState.previewDoc && studioState.previewDoc.ui &&
      !(studioState.uiPartState && studioState.uiPartState.menusFile === studioState.menuPath)) {
    add(studioState.menuPath, JSON.stringify(studioState.previewDoc, null, 2) + "\n");
  }
  return jobs;
};

studioState.fileTextsFrom = function(snap) {
  var saved = studioState.borrowDocuments();
  var texts;
  studioState.installDocuments(snap);
  try {
    texts = studioState.collectFileTexts();
  } finally {
    studioState.installDocuments(saved);
  }
  return texts;
};

studioState.textMap = function(list) {
  var map = {};
  var i;
  for (i = 0; i < list.length; i++) map[list[i].path] = list[i].text;
  return map;
};

studioState.enqueueWrites = function(jobs) {
  var i;
  var j;
  var job;
  var queued;
  var replaced;
  if (!studioState.project || !jobs) return;
  for (i = 0; i < jobs.length; i++) {
    if (!jobs[i] || !jobs[i].path) continue;
    job = {
      project: studioState.project,
      path: jobs[i].path,
      text: jobs[i].text,
      bytes: jobs[i].bytes,
      remove: jobs[i].remove
    };
    replaced = false;
    if (!job.bytes && !job.remove) {
      for (j = 0; j < studioState.writeQueue.length; j++) {
        queued = studioState.writeQueue[j];
        if (queued.project === job.project && queued.path === job.path && !queued.bytes && !queued.remove) {
          studioState.writeQueue[j] = job;
          replaced = true;
          break;
        }
      }
    }
    if (!replaced) studioState.writeQueue.push(job);
  }
  studioState.pumpWrites();
};

studioState.finishWriteWaiters = function() {
  var waiters = studioState.writeWaiters;
  var failed = studioState.writeFailed;
  var i;
  studioState.writeWaiters = [];
  studioState.writeFailed = false;
  for (i = 0; i < waiters.length; i++) waiters[i](failed);
};

studioState.pumpWrites = function() {
  var job;
  if (studioState.writeRunning) return;
  job = studioState.writeQueue.shift();
  if (!job) {
    studioState.finishWriteWaiters();
    return;
  }
  studioState.writeRunning = true;
  function done(error) {
    studioState.writeRunning = false;
    if (error) {
      studioState.writeFailed = true;
      studioState.problem(error);
    }
    studioState.pumpWrites();
  }
  if (!api.workspace) {
    done();
    return;
  }
  if (job.remove) {
    api.workspace.remove(job.project, job.path).then(function() { done(); }, done);
    return;
  }
  if (job.bytes) {
    api.workspace.writeBytes(job.project, job.path, job.bytes).then(function() { done(); }, done);
    return;
  }
  api.workspace.write(job.project, job.path, job.text).then(function() { done(); }, done);
};

studioState.whenWritesDone = function(done) {
  if (!studioState.writeRunning && !studioState.writeQueue.length) {
    done(false);
    return;
  }
  studioState.writeWaiters.push(done);
};

studioState.finishChange = function(before, extra) {
  var current;
  var beforeMap;
  var afterMap;
  var jobs = [];
  var undoFiles = [];
  var redoFiles;
  var names = {};
  var path;
  if (studioState.restoring || !before) return;
  current = studioState.cloneDocuments();
  beforeMap = studioState.textMap(studioState.fileTextsFrom(before));
  afterMap = studioState.textMap(studioState.fileTextsFrom(current));
  for (path in beforeMap) {
    if (Object.prototype.hasOwnProperty.call(beforeMap, path)) names[path] = true;
  }
  for (path in afterMap) {
    if (Object.prototype.hasOwnProperty.call(afterMap, path)) names[path] = true;
  }
  for (path in names) {
    if (!Object.prototype.hasOwnProperty.call(names, path)) continue;
    if (beforeMap[path] === afterMap[path]) continue;
    if (Object.prototype.hasOwnProperty.call(beforeMap, path)) undoFiles.push({ path: path, text: beforeMap[path] });
    else undoFiles.push({ path: path, remove: true });
    if (Object.prototype.hasOwnProperty.call(afterMap, path)) jobs.push({ path: path, text: afterMap[path] });
    else jobs.push({ path: path, remove: true });
  }
  redoFiles = jobs.slice();
  if (extra && extra.restoreBytes && extra.restoreBytes.path) {
    undoFiles.push({ path: extra.restoreBytes.path, bytes: extra.restoreBytes.data });
    redoFiles.push({ path: extra.restoreBytes.path, remove: true });
  }
  if (!undoFiles.length && !jobs.length) return;
  studioState.undoStack.push({
    before: before,
    after: current,
    files: undoFiles,
    forward: redoFiles
  });
  if (studioState.undoStack.length > studioState.undoLimit) studioState.undoStack.shift();
  studioState.redoStack = [];
  if (studioState.noteScriptsSaved) studioState.noteScriptsSaved();
  if (studioState.rememberPlatforms) studioState.rememberPlatforms();
  studioState.enqueueWrites(jobs);
};

studioState.keepEditorEdits = function() {
  var before;
  var current;
  if (studioState.restoring) return;
  if (studioState.scriptPath && dom.getValue) {
    current = dom.getValue("script-body");
    if (current !== studioState.scriptText) {
      before = studioState.beginChange();
      studioState.scriptText = current;
      studioState.finishChange(before);
    }
  }
  if (studioState.ui && studioState.ui.ui && studioState.ui.ui.window && studioState.commitProps) {
    before = studioState.beginChange();
    studioState.commitProps(false);
    studioState.finishChange(before);
  }
  if (studio.sceneEdited) studio.sceneEdited();
  if (studio.componentEdited) studio.componentEdited();
};

studioState.restoreEditor = function(keepScriptView) {
  studioState.quiet++;
  try {
    if (studioState.scriptPath) {
      dom.setText("script-path", studioState.scriptPath);
      if (keepScriptView && dom.reviseText) {
        dom.reviseText("script-body", studioState.scriptText);
      } else {
        dom.setValue("script-body", studioState.scriptText);
      }
      studioState.applyScriptHighlight(studioState.scriptPath);
    } else {
      dom.setText("script-path", "No script");
      dom.setValue("script-body", "");
      studioState.applyScriptHighlight("");
    }
    if (studioState.showPlatforms) studioState.showPlatforms();
    if (studioState.paintProject) studioState.paintProject();
    if (studioState.paintScene) studioState.paintScene();
    if (studioState.paintComponent) studioState.paintComponent();
    if (studioState.rememberPlatforms) studioState.rememberPlatforms();
    if (studioState.paintDesigner) studioState.paintDesigner();
    else if (studioState.paintUiScripts) studioState.paintUiScripts();
    if (studioState.assetPath && studioState.showAsset) studioState.showAsset(studioState.assetPath);
  } finally {
    studioState.quiet--;
  }
};

studioState.historyRefreshesFiles = function(record) {
  var lists;
  var i;
  var j;
  var file;
  if (!record) return false;
  if (record.rename) return true;
  lists = [record.files || [], record.forward || []];
  for (i = 0; i < lists.length; i++) {
    for (j = 0; j < lists[i].length; j++) {
      file = lists[i][j];
      if (file && (file.remove || file.bytes)) return true;
    }
  }
  return false;
};

studioState.applyHistory = function(snapshot, files, status, refresh) {
  var keepScriptView;
  keepScriptView = !!(studioState.scriptPath &&
    snapshot &&
    snapshot.scriptPath === studioState.scriptPath);
  studioState.restoring = true;
  studioState.installDocuments(snapshot);
  studioState.restoreEditor(keepScriptView);
  studioState.enqueueWrites(files);
  studioState.restoring = false;
  if (studioState.noteVisit) studioState.noteVisit();
  dom.setStatus(status);
  if (refresh) {
    studioState.whenWritesDone(function() {
      if (studioState.refreshFiles) studioState.refreshFiles(function() {});
    });
  }
};

studioState.revertRename = function(record, undoing) {
  var from = undoing ? record.rename.to : record.rename.from;
  var to = undoing ? record.rename.from : record.rename.to;
  var files = undoing ? (record.files || []) : (record.forward || []);
  var snapshot = undoing ? record.before : record.after;
  var status = undoing ? "Undid the last edit." : "Redid the last edit.";
  function fail(error) {
    studioState.busy = false;
    if (undoing) studioState.undoStack.push(record);
    else studioState.redoStack.push(record);
    studioState.problem(error);
  }
  studioState.busy = true;
  if (!api.workspace || !api.workspace.rename) {
    fail(new Error("Rename is unavailable."));
    return;
  }
  api.workspace.rename(studioState.project, from, to).then(function() {
    if (undoing) {
      studioState.redoStack.push(record);
      if (studioState.redoStack.length > studioState.undoLimit) studioState.redoStack.shift();
    } else {
      studioState.undoStack.push(record);
      if (studioState.undoStack.length > studioState.undoLimit) studioState.undoStack.shift();
    }
    studioState.remapOpenPaths(from, to);
    studioState.applyHistory(snapshot, files, status, true);
    studioState.whenWritesDone(function() {
      studioState.busy = false;
    });
  }, fail);
};

studioState.rememberFolder = function(path) {
  if (!path || !studioState.undoStack) return;
  studioState.undoStack.push({ mkdir: path });
  if (studioState.undoStack.length > studioState.undoLimit) studioState.undoStack.shift();
  studioState.redoStack = [];
};

studioState.revertFolder = function(record, undoing) {
  var path = record && record.mkdir;
  function fail(error) {
    studioState.busy = false;
    if (undoing) studioState.undoStack.push(record);
    else studioState.redoStack.push(record);
    studioState.problem(error);
  }
  function finish() {
    if (undoing) {
      studioState.redoStack.push(record);
      if (studioState.redoStack.length > studioState.undoLimit) studioState.redoStack.shift();
    } else {
      studioState.undoStack.push(record);
      if (studioState.undoStack.length > studioState.undoLimit) studioState.undoStack.shift();
    }
    studioState.busy = false;
    if (studioState.refreshFiles) studioState.refreshFiles(function() {});
    dom.setStatus(undoing ? "Undid the last edit." : "Redid the last edit.");
  }
  if (!path || !api.workspace) {
    fail(new Error(undoing ? "Could not remove the folder." : "New folder is unavailable."));
    return;
  }
  studioState.busy = true;
  if (undoing) {
    if (!api.workspace.remove) {
      fail(new Error("Could not remove the folder."));
      return;
    }
    api.workspace.remove(studioState.project, path).then(finish, fail);
    return;
  }
  if (!api.workspace.mkdir) {
    fail(new Error("New folder is unavailable."));
    return;
  }
  api.workspace.mkdir(studioState.project, path).then(function() {
    if (!studioState.fileOpen) studioState.fileOpen = {};
    studioState.fileOpen[path] = true;
    finish();
  }, fail);
};

studioState.revertRemove = function(record, undoing) {
  var dirs = record.remove && record.remove.dirs ? record.remove.dirs : [];
  var jobs = undoing ? (record.files || []) : (record.forward || []);
  var snapshot = undoing ? record.before : record.after;
  var status = undoing ? "Undid the last edit." : "Redid the last edit.";
  function fail(error) {
    studioState.busy = false;
    if (undoing) studioState.undoStack.push(record);
    else studioState.redoStack.push(record);
    studioState.problem(error);
  }
  function remember() {
    if (undoing) {
      studioState.redoStack.push(record);
      if (studioState.redoStack.length > studioState.undoLimit) studioState.redoStack.shift();
    } else {
      studioState.undoStack.push(record);
      if (studioState.undoStack.length > studioState.undoLimit) studioState.undoStack.shift();
    }
  }
  studioState.busy = true;
  if (undoing) {
    studioState.makeRemovedDirs(dirs, function(error) {
      if (error) {
        fail(error);
        return;
      }
      remember();
      studioState.applyHistory(snapshot, jobs, status, true);
      studioState.whenWritesDone(function() {
        studioState.busy = false;
      });
    });
    return;
  }
  remember();
  studioState.applyHistory(snapshot, jobs, status, false);
  studioState.whenWritesDone(function(failed) {
    if (failed) {
      studioState.busy = false;
      return;
    }
    studioState.removePaths(dirs, function(error) {
      studioState.busy = false;
      if (error) studioState.problem(error);
      if (studioState.refreshFiles) studioState.refreshFiles(function() {});
    });
  });
};

studio.undo = function() {
  var record;
  if (studioState.busy || studioState.restoring) return;
  if (!studioState.undoStack.length) {
    dom.setStatus("Nothing to undo.");
    return;
  }
  record = studioState.undoStack.pop();
  if (record.mkdir) {
    studioState.revertFolder(record, true);
    return;
  }
  if (record.rename) {
    studioState.revertRename(record, true);
    return;
  }
  if (record.remove) {
    studioState.revertRemove(record, true);
    return;
  }
  studioState.redoStack.push(record);
  if (studioState.redoStack.length > studioState.undoLimit) studioState.redoStack.shift();
  studioState.applyHistory(record.before, record.files || [], "Undid the last edit.", studioState.historyRefreshesFiles(record));
};

studio.redo = function() {
  var record;
  if (studioState.busy || studioState.restoring) return;
  if (!studioState.redoStack.length) {
    dom.setStatus("Nothing to redo.");
    return;
  }
  record = studioState.redoStack.pop();
  if (record.mkdir) {
    studioState.revertFolder(record, false);
    return;
  }
  if (record.rename) {
    studioState.revertRename(record, false);
    return;
  }
  if (record.remove) {
    studioState.revertRemove(record, false);
    return;
  }
  studioState.undoStack.push(record);
  if (studioState.undoStack.length > studioState.undoLimit) studioState.undoStack.shift();
  studioState.applyHistory(record.after, record.forward || [], "Redid the last edit.", studioState.historyRefreshesFiles(record));
};

studioState.clearUndo = function() {
  studioState.undoStack = [];
  studioState.redoStack = [];
};
