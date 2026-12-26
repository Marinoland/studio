function StudioHistorySnapshot(stores, services) {
  this.cloneData = function(value) {
    if (value == null) return null;
    return JSON.parse(JSON.stringify(value));
  };

  this.borrowDocuments = function() {
    return {
      entry: stores.workspace.entry,
      ui: stores.editor.ui,
      uiPath: stores.editor.uiPath,
      uiPartState: stores.editor.uiPartState,
      projectUiPath: stores.editor.projectUiPath,
      designFile: stores.designer.designFile,
      designRootIds: stores.designer.designRootIds,
      selectedPath: stores.designer.selectedPath,
      scriptPath: stores.editor.scriptPath,
      scriptText: stores.editor.scriptText,
      scenePath: stores.editor.scenePath || "",
      sceneText: stores.editor.sceneText == null ? "" : stores.editor.sceneText,
      componentPath: stores.editor.componentPath || "",
      componentText: stores.editor.componentText == null ? "" : stores.editor.componentText,
      menuPath: stores.editor.menuPath || "",
      menuNote: stores.editor.menuNote || "",
      previewDoc: stores.editor.previewDoc,
      same: stores.workspace.entry === stores.editor.ui
    };
  };

  this.installDocuments = function(snap) {
    stores.workspace.entry = snap.entry;
    stores.editor.ui = snap.same ? snap.entry : snap.ui;
    stores.editor.uiPath = snap.uiPath || "";
    stores.editor.uiPartState = snap.uiPartState;
    stores.editor.projectUiPath = snap.projectUiPath || "";
    stores.designer.designFile = snap.designFile || "";
    stores.designer.designRootIds = snap.designRootIds ? snap.designRootIds.slice() : [];
    stores.designer.selectedPath = snap.selectedPath ? snap.selectedPath.slice() : [];
    stores.editor.scriptPath = snap.scriptPath || "";
    stores.editor.scriptText = snap.scriptText == null ? "" : snap.scriptText;
    stores.editor.scenePath = snap.scenePath || "";
    stores.editor.sceneText = snap.sceneText == null ? "" : snap.sceneText;
    stores.editor.componentPath = snap.componentPath || "";
    stores.editor.componentText = snap.componentText == null ? "" : snap.componentText;
    stores.editor.menuPath = snap.menuPath || "";
    stores.editor.menuNote = snap.menuNote || "";
    stores.editor.previewDoc = snap.previewDoc || null;
  };

  this.cloneDocuments = function() {
    var same = !!(stores.workspace.entry && stores.workspace.entry === stores.editor.ui);
    var entry = stores.workspace.entry ? services.historySnapshot.cloneData(stores.workspace.entry) : null;
    return {
      entry: entry,
      ui: same ? entry : (stores.editor.ui ? services.historySnapshot.cloneData(stores.editor.ui) : null),
      uiPath: stores.editor.uiPath,
      uiPartState: stores.editor.uiPartState ? services.historySnapshot.cloneData(stores.editor.uiPartState) : null,
      projectUiPath: stores.editor.projectUiPath,
      designFile: stores.designer.designFile,
      designRootIds: stores.designer.designRootIds ? stores.designer.designRootIds.slice() : [],
      selectedPath: stores.designer.selectedPath ? stores.designer.selectedPath.slice() : [],
      scriptPath: stores.editor.scriptPath,
      scriptText: stores.editor.scriptText,
      scenePath: stores.editor.scenePath || "",
      sceneText: stores.editor.sceneText == null ? "" : stores.editor.sceneText,
      componentPath: stores.editor.componentPath || "",
      componentText: stores.editor.componentText == null ? "" : stores.editor.componentText,
      menuPath: stores.editor.menuPath || "",
      menuNote: stores.editor.menuNote || "",
      previewDoc: stores.editor.previewDoc ? services.historySnapshot.cloneData(stores.editor.previewDoc) : null,
      same: same
    };
  };

  this.beginChange = function() {
    return services.historySnapshot.cloneDocuments();
  };

  this.describeUiFiles = function() {
    var jobs = [];
    var packed;
    var i;
    if (!stores.editor.ui || !stores.editor.uiPath) return jobs;
    if (stores.editor.uiPartState && stores.editor.uiPartState.fragment) {
      jobs.push({ path: stores.editor.uiPath, text: services.uiDocumentParts.fragmentText() });
      return jobs;
    }
    if (!stores.editor.uiPartState) {
      services.utilities.omitScripts(stores.editor.ui);
      jobs.push({ path: stores.editor.uiPath, text: JSON.stringify(stores.editor.ui, null, 2) + "\n" });
      return jobs;
    }
    packed = services.uiDocumentParts.packUiDocument(stores.editor.ui, stores.editor.uiPartState, true);
    for (i = 0; i < packed.files.length; i++) jobs.push(packed.files[i]);
    jobs.push({ path: stores.editor.uiPath, text: JSON.stringify(packed.doc, null, 2) + "\n" });
    return jobs;
  };

  this.collectFileTexts = function() {
    var jobs = [];
    var seen = {};
    var uiJobs;
    var i;
    function add(path, text) {
      if (!path || seen[path]) return;
      seen[path] = true;
      jobs.push({ path: path, text: text });
    }
    uiJobs = services.historySnapshot.describeUiFiles();
    for (i = 0; i < uiJobs.length; i++) add(uiJobs[i].path, uiJobs[i].text);
    if (stores.workspace.entry && stores.workspace.entryPath && stores.workspace.entryPath !== stores.editor.uiPath) {
      services.utilities.omitScripts(stores.workspace.entry);
      add(stores.workspace.entryPath, JSON.stringify(stores.workspace.entry, null, 2) + "\n");
    }
    if (stores.editor.scriptPath) add(stores.editor.scriptPath, stores.editor.scriptText == null ? "" : stores.editor.scriptText);
    if (stores.editor.scenePath) add(stores.editor.scenePath, stores.editor.sceneText == null ? "" : stores.editor.sceneText);
    if (stores.editor.componentPath) add(stores.editor.componentPath, stores.editor.componentText == null ? "" : stores.editor.componentText);
    if (stores.editor.menuPath && stores.editor.previewDoc && stores.editor.previewDoc.ui &&
        !(stores.editor.uiPartState && stores.editor.uiPartState.menusFile === stores.editor.menuPath)) {
      add(stores.editor.menuPath, JSON.stringify(stores.editor.previewDoc, null, 2) + "\n");
    }
    return jobs;
  };

  this.fileTextsFrom = function(snap) {
    var saved = services.historySnapshot.borrowDocuments();
    var texts;
    services.historySnapshot.installDocuments(snap);
    try {
      texts = services.historySnapshot.collectFileTexts();
    } finally {
      services.historySnapshot.installDocuments(saved);
    }
    return texts;
  };

}
