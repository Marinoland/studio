studioState.trim = function(text) {
  return String(text == null ? "" : text).replace(/^\s+|\s+$/g, "");
};

studioState.ends = function(text, suffix) {
  return text.length >= suffix.length && text.lastIndexOf(suffix) === text.length - suffix.length;
};

studioState.lower = function(text) {
  return String(text).toLowerCase();
};

studioState.projectName = function(path) {
  var parts = String(path || "").replace(/\\/g, "/").split("/");
  return parts[parts.length - 1] || "";
};

studioState.directoryOf = function(filePath) {
  var normalized = String(filePath || "").replace(/\\/g, "/");
  var slash = normalized.lastIndexOf("/");
  if (slash <= 0) return "";
  return normalized.substring(0, slash);
};

studioState.indexOf = function(list, value) {
  var i;
  for (i = 0; i < list.length; i++) if (list[i] === value) return i;
  return -1;
};

studioState.sameList = function(left, right) {
  var i;
  if (left === right) return true;
  if (!left || !right || left.length !== right.length) return false;
  for (i = 0; i < left.length; i++) if (left[i] !== right[i]) return false;
  return true;
};

studioState.keysOf = function(obj) {
  var key;
  var keys = [];
  if (!obj) return keys;
  for (key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) keys.push(key);
  }
  return keys;
};

studioState.message = function(text) {
  api.messageBox("Studio", text);
  dom.setStatus(text);
};

studioState.problem = function(error) {
  var text = error && error.message ? error.message : String(error);
  studioState.message(text);
};

studioState.isImage = function(path) {
  var name = studioState.lower(path);
  return studioState.ends(name, ".png") || studioState.ends(name, ".jpg") || studioState.ends(name, ".jpeg") || studioState.ends(name, ".gif");
};

studioState.isAsset = function(path) {
  return studioState.isImage(path) || studioState.ends(studioState.lower(path), ".wav");
};

studioState.isUi = function(path) {
  return typeof path === "string" && studioState.ends(studioState.lower(path), ".ui");
};

studioState.isScene = function(path) {
  return typeof path === "string" && studioState.ends(studioState.lower(path), ".scene");
};

studioState.isComponent = function(path) {
  return typeof path === "string" && studioState.ends(studioState.lower(path), ".component");
};

studioState.setChoices = function(id, labels, index) {
  studioState.quiet++;
  if (!labels || !labels.length) dom.setOptions(id, ["(none)"], 0);
  else dom.setOptions(id, labels, index < 0 || index >= labels.length ? 0 : index);
  studioState.quiet--;
};

studioState.showPage = function(next) {
  if (next !== "design") studioState.searchNavPath = "";
  studioState.page = next;
  studioState.uiSerial++;
  dom.suspendLayout();
  try {
    if (next !== "design") {
      studioState.hideAddList();
      if (studioState.hideScriptChoices) studioState.hideScriptChoices();
    }
    dom.setVisible("design", next === "design");
    dom.setVisible("project", next === "project");
    dom.setVisible("scene", next === "scene");
    dom.setVisible("component", next === "component");
    dom.setVisible("script", next === "script");
    dom.setVisible("assets", next === "assets");
    if (studioState.trackVisit) studioState.trackVisit();
  } finally {
    dom.resumeLayout();
  }
};

studioState.backStack = [];

studioState.forwardStack = [];

studioState.backLimit = 50;

studioState.backQuiet = 0;

studioState.backCurrent = null;

studioState.backTarget = "";

studioState.backSceneIndex = null;

studioState.backMenuText = "Back  Alt+Left";

studioState.forwardMenuText = "Forward  Alt+Right";

studioState.captureVisit = function() {
  var controlId = "";
  var node;
  var path = studioState.selectedPath || [];
  if (studioState.page === "design" && path.length && studioState.nodeAt) {
    node = studioState.nodeAt(path);
    if (typeof node === "string") controlId = node;
    else if (node && typeof node.id === "string") controlId = node.id;
  }
  return {
    page: studioState.page || "design",
    shownPath: studioState.shownPath || "",
    uiPath: studioState.uiPath || "",
    designFile: studioState.designFile || "",
    designRootIds: studioState.designRootIds ? studioState.designRootIds.slice() : [],
    controlId: controlId,
    selectedPath: path.slice(),
    scriptPath: studioState.scriptPath || "",
    scenePath: studioState.scenePath || "",
    sceneIndex: typeof studioState.sceneIndex === "number" ? studioState.sceneIndex : -1,
    componentPath: studioState.componentPath || "",
    assetPath: studioState.assetPath || "",
    uiPreviewPath: studioState.uiPreviewPath || "",
    menuPath: studioState.showingMenuFile && studioState.showingMenuFile() ? studioState.menuPath : ""
  };
};

studioState.visitKey = function(visit) {
  if (!visit) return "";
  if (visit.page === "design") {
    return ["design", visit.uiPath || "", visit.designFile || "", visit.controlId || ""].join("\n");
  }
  if (visit.page === "script") return "script\n" + (visit.scriptPath || "");
  if (visit.page === "scene") return ["scene", visit.scenePath || "", String(visit.sceneIndex)].join("\n");
  if (visit.page === "component") return "component\n" + (visit.componentPath || "");
  if (visit.page === "assets") return "assets\n" + (visit.assetPath || "");
  if (visit.page === "ui") return "ui\n" + (visit.uiPreviewPath || "");
  return (visit.page || "") + "\n" + (visit.shownPath || "");
};

studioState.refreshBackControls = function() {
  var canBack = !!(studioState.backStack && studioState.backStack.length);
  var canForward = !!(studioState.forwardStack && studioState.forwardStack.length);
  if (dom.setVisible) {
    dom.suspendLayout();
    try {
      dom.setVisible("back", canBack);
      dom.setVisible("forward", canForward);
      dom.setVisible("back-row", canBack || canForward);
    } finally {
      dom.resumeLayout();
    }
  }
  if (dom.setMenuEnabled) {
    dom.setMenuEnabled(studioState.backMenuText, canBack);
    dom.setMenuEnabled(studioState.forwardMenuText, canForward);
  }
};

studioState.trackVisit = function() {
  var here = studioState.captureVisit();
  var key = studioState.visitKey(here);
  if (studioState.backQuiet || studioState.restoring) {
    if (key === studioState.backTarget) studioState.backTarget = "";
    studioState.backCurrent = here;
    studioState.refreshBackControls();
    return;
  }
  if (studioState.backTarget) {
    if (key === studioState.backTarget) {
      studioState.backTarget = "";
      studioState.backCurrent = here;
      studioState.refreshBackControls();
      return;
    }
    studioState.backTarget = "";
  }
  if (!studioState.backCurrent) {
    studioState.backCurrent = here;
    studioState.refreshBackControls();
    return;
  }
  if (studioState.visitKey(studioState.backCurrent) === key) {
    studioState.backCurrent = here;
    return;
  }
  studioState.backStack.push(studioState.backCurrent);
  if (studioState.backStack.length > studioState.backLimit) studioState.backStack.shift();
  studioState.forwardStack = [];
  studioState.backCurrent = here;
  studioState.refreshBackControls();
};

studioState.noteVisit = function() {
  if (studioState.backQuiet) return;
  studioState.backCurrent = studioState.captureVisit();
};

studioState.noteSceneSelection = function() {
  if (!studioState.backCurrent || studioState.backCurrent.page !== "scene") return;
  studioState.backCurrent.sceneIndex = studioState.sceneIndex;
};

studioState.renameVisitControl = function(oldId, newId) {
  var i;
  var j;
  function rename(visit) {
    if (!visit) return;
    if (visit.controlId === oldId) visit.controlId = newId;
    if (!visit.designRootIds) return;
    for (j = 0; j < visit.designRootIds.length; j++) {
      if (visit.designRootIds[j] === oldId) visit.designRootIds[j] = newId;
    }
  }
  if (!oldId || oldId === newId) return;
  rename(studioState.backCurrent);
  for (i = 0; i < studioState.backStack.length; i++) rename(studioState.backStack[i]);
  for (i = 0; i < studioState.forwardStack.length; i++) rename(studioState.forwardStack[i]);
};

studioState.remapVisits = function(oldPath, newPath) {
  var i;
  function mapVisit(visit) {
    if (!visit || !studioState.mappedPath) return;
    visit.shownPath = studioState.mappedPath(visit.shownPath, oldPath, newPath);
    visit.uiPath = studioState.mappedPath(visit.uiPath, oldPath, newPath);
    visit.designFile = studioState.mappedPath(visit.designFile, oldPath, newPath);
    visit.scriptPath = studioState.mappedPath(visit.scriptPath, oldPath, newPath);
    visit.scenePath = studioState.mappedPath(visit.scenePath, oldPath, newPath);
    visit.componentPath = studioState.mappedPath(visit.componentPath, oldPath, newPath);
    visit.assetPath = studioState.mappedPath(visit.assetPath, oldPath, newPath);
    visit.uiPreviewPath = studioState.mappedPath(visit.uiPreviewPath, oldPath, newPath);
    visit.menuPath = studioState.mappedPath(visit.menuPath, oldPath, newPath);
  }
  mapVisit(studioState.backCurrent);
  for (i = 0; i < studioState.backStack.length; i++) mapVisit(studioState.backStack[i]);
  for (i = 0; i < studioState.forwardStack.length; i++) mapVisit(studioState.forwardStack[i]);
};

studioState.resetBack = function() {
  studioState.backStack = [];
  studioState.forwardStack = [];
  studioState.backCurrent = null;
  studioState.backTarget = "";
  studioState.backSceneIndex = null;
  studioState.refreshBackControls();
};

studioState.locateVisitControl = function(visit) {
  var located = null;
  var node;
  var id;
  if (!visit || !visit.controlId) return [];
  if (studioState.controlPath) located = studioState.controlPath(visit.controlId);
  if (located) return located.slice();
  if (visit.selectedPath && visit.selectedPath.length && studioState.nodeAt) {
    node = studioState.nodeAt(visit.selectedPath);
    id = typeof node === "string" ? node : (node && node.id);
    if (id === visit.controlId) return visit.selectedPath.slice();
  }
  if (visit.designFile && visit.designRootIds && visit.designRootIds.length && studioState.controlPath) {
    located = studioState.controlPath(visit.designRootIds[0]);
    if (located) return located.slice();
  }
  return [];
};

studioState.restoreVisit = function(visit) {
  if (!visit) return;
  studioState.backQuiet++;
  studioState.backTarget = studioState.visitKey(visit);
  studioState.shownPath = visit.shownPath || "";
  if (visit.page === "design" && visit.menuPath && studioState.loadUiPreview) {
    studioState.loadUiPreview(visit.menuPath);
  } else if (visit.page === "design") {
    studioState.menuPath = "";
    studioState.designFile = visit.designFile || "";
    studioState.designRootIds = visit.designRootIds ? visit.designRootIds.slice() : [];
    studioState.selectedPath = studioState.locateVisitControl(visit);
    studioState.showPage("design");
    if (studioState.paintDesigner) studioState.paintDesigner();
  } else if (visit.page === "project") {
    studioState.showPage("project");
    if (studioState.paintProject) studioState.paintProject();
  } else if (visit.page === "script") {
    if (visit.scriptPath && visit.scriptPath !== studioState.scriptPath && studioState.loadScript) {
      studioState.busy = true;
      studioState.loadScript(visit.scriptPath);
    } else {
      studioState.showPage("script");
    }
  } else if (visit.page === "scene") {
    if (visit.scenePath && visit.scenePath !== studioState.scenePath && studioState.loadScene) {
      studioState.backSceneIndex = visit.sceneIndex;
      studioState.loadScene(visit.scenePath);
    } else {
      if (typeof visit.sceneIndex === "number") studioState.sceneIndex = visit.sceneIndex;
      studioState.showPage("scene");
      if (studioState.paintScene) studioState.paintScene();
    }
  } else if (visit.page === "component") {
    if (visit.componentPath && visit.componentPath !== studioState.componentPath && studioState.loadComponent) {
      studioState.loadComponent(visit.componentPath);
    } else {
      studioState.showPage("component");
      if (studioState.paintComponent) studioState.paintComponent();
    }
  } else if (visit.page === "assets") {
    if (visit.assetPath && studioState.selectAsset) studioState.selectAsset(visit.assetPath);
    studioState.shownPath = visit.shownPath || visit.assetPath || "";
    studioState.showPage("assets");
  } else if (visit.page === "ui") {
    if (visit.uiPreviewPath && studioState.loadUiPreview) studioState.loadUiPreview(visit.uiPreviewPath);
    else studioState.showPage("design");
  } else {
    studioState.showPage(visit.page || "design");
  }
  if (studioState.refreshFiles) studioState.refreshFiles(function() {});
  studioState.backQuiet--;
  studioState.refreshBackControls();
};

studioState.back = function() {
  var visit;
  if (studioState.busy || studioState.restoring) return;
  if (!studioState.backStack.length) return;
  if (studioState.backCurrent) {
    studioState.forwardStack.push(studioState.backCurrent);
    if (studioState.forwardStack.length > studioState.backLimit) studioState.forwardStack.shift();
  }
  visit = studioState.backStack.pop();
  studioState.restoreVisit(visit);
};

studioState.forward = function() {
  var visit;
  if (studioState.busy || studioState.restoring) return;
  if (!studioState.forwardStack.length) return;
  if (studioState.backCurrent) {
    studioState.backStack.push(studioState.backCurrent);
    if (studioState.backStack.length > studioState.backLimit) studioState.backStack.shift();
  }
  visit = studioState.forwardStack.pop();
  studioState.restoreVisit(visit);
};

studio.back = studioState.back;

studio.forward = studioState.forward;

studioState.needProject = function() {
  if (!studioState.project) {
    studioState.message("Open a project first.");
    return false;
  }
  return true;
};

studioState.needUi = function() {
  if (!studioState.needProject()) return false;
  if (!studioState.ui || !studioState.ui.ui || !studioState.ui.ui.window || !studioState.ui.ui.window.layout) {
    studioState.message("This project has no window layout.");
    return false;
  }
  return true;
};

studioState.joinPath = function(parentFile, include) {
  var dir = String(parentFile || "").split("/");
  var parts;
  var out = [];
  var i;
  dir.pop();
  parts = dir.concat(String(include).replace(/\\/g, "/").split("/"));
  for (i = 0; i < parts.length; i++) {
    if (parts[i] === "" || parts[i] === ".") continue;
    if (parts[i] === "..") out.pop();
    else out.push(parts[i]);
  }
  return out.join("/");
};

studioState.relativePath = function(fromFile, targetPath) {
  var fromDir = studioState.directoryOf(fromFile);
  var from = fromDir ? fromDir.split("/") : [];
  var to = String(targetPath || "").replace(/\\/g, "/").split("/");
  var i = 0;
  var out = [];
  var up;
  while (i < from.length && i < to.length && from[i] === to[i]) i++;
  for (up = i; up < from.length; up++) out.push("..");
  while (i < to.length) {
    if (to[i] !== "" && to[i] !== ".") out.push(to[i]);
    i++;
  }
  return out.join("/");
};

studioState.scriptPathOk = function(path) {
  if (!path || path.charAt(0) === "/" || path.charAt(0) === "\\") return false;
  if (path.indexOf("..") !== -1) return false;
  return studioState.ends(studioState.lower(path), ".js");
};

studioState.scriptLanguage = function(path) {
  if (studioState.ends(studioState.lower(path || ""), ".js")) return "javascript";
  return "text";
};

studioState.applyScriptHighlight = function(path) {
  if (dom.setHighlight) dom.setHighlight("script-body", studioState.scriptLanguage(path));
};

studioState.applyScriptIndent = function() {
  if (dom.setScriptIndent) dom.setScriptIndent(!!studioState.indentTabs, studioState.indentSpaces);
};

studioState.saveStudioSettings = function() {
  if (!api.file || !api.file.write) return;
  api.file.write("studio-settings", JSON.stringify({
    useTabs: !!studioState.indentTabs,
    spaces: studioState.indentSpaces,
    viKeys: !!studioState.viKeys,
    outlineClosed: studioState.closedOutlineKeys ? studioState.closedOutlineKeys() : []
  }) + "\n").then(function() {}, function() {});
};

studioState.readStudioSettings = function(text) {
  var doc;
  var spaces;
  try {
    doc = JSON.parse(text);
  } catch (error) {
    return;
  }
  if (!doc || typeof doc !== "object") return;
  if (typeof doc.useTabs === "boolean") studioState.indentTabs = doc.useTabs;
  spaces = doc.spaces;
  if (typeof spaces === "number" && spaces >= 1 && spaces <= 8 && spaces === Math.floor(spaces)) {
    studioState.indentSpaces = spaces;
  }
  if (typeof doc.viKeys === "boolean") studioState.viKeys = doc.viKeys;
  if (Object.prototype.toString.call(doc.outlineClosed) === "[object Array]") {
    var closed = {};
    var index;
    var key;
    for (index = 0; index < doc.outlineClosed.length; index++) {
      key = doc.outlineClosed[index];
      if (typeof key === "string" && key.indexOf("\n") > 0) closed[key] = false;
    }
    studioState.outlineOpen = closed;
  }
};

studioState.applyViKeys = function(announce) {
  if (!studioState.vi && studioState.newVi) studioState.vi = studioState.newVi();
  if (studioState.viReset) studioState.viReset();
  if (dom.setViKeys) dom.setViKeys(!!studioState.viKeys);
  try {
    if (studioState.viKeys && studioState.viShowCursor && dom.focused && dom.focused() === "script-body") {
      studioState.viShowCursor();
    } else if (!studioState.viKeys && studioState.viCollapseBlock) {
      studioState.viCollapseBlock();
    }
  } catch (error) {}
  if (announce && dom.setStatus) {
    dom.setStatus(studioState.viKeys ? "Vi command" : "Vi keys off");
  }
};

studioState.loadStudioSettings = function() {
  studioState.applyScriptIndent();
  studioState.applyViKeys(false);
  if (!api.file || !api.file.read) return;
  api.file.read("studio-settings").then(function(text) {
    studioState.readStudioSettings(text);
    studioState.applyScriptIndent();
    studioState.applyViKeys(false);
  }, function() {});
};

studioState.showStudioSettings = function() {
  if (studioState.busy) return;
  studioState.quiet++;
  dom.setChecked("indent-tabs", !!studioState.indentTabs);
  dom.setValue("indent-spaces", String(studioState.indentSpaces));
  dom.setChecked("vi-keys", !!studioState.viKeys);
  studioState.quiet--;
  dom.setVisible("studio-settings", true);
};

studioState.hideStudioSettings = function() {
  studioState.quiet++;
  dom.setChecked("indent-tabs", !!studioState.indentTabs);
  dom.setValue("indent-spaces", String(studioState.indentSpaces));
  dom.setChecked("vi-keys", !!studioState.viKeys);
  studioState.quiet--;
  dom.setVisible("studio-settings", false);
};

studio.indentTabsEdited = function() {
  if (studioState.quiet) return;
  studioState.indentTabs = !!dom.getChecked("indent-tabs");
  studioState.applyScriptIndent();
  studioState.saveStudioSettings();
};

studio.indentSpacesEdited = function() {
  var text;
  var spaces;
  if (studioState.quiet) return;
  text = studioState.trim(dom.getValue("indent-spaces"));
  if (!/^\d+$/.test(text)) return;
  spaces = parseInt(text, 10);
  if (spaces < 1 || spaces > 8) {
    studioState.message("Spaces must be from 1 to 8.");
    studioState.quiet++;
    dom.setValue("indent-spaces", String(studioState.indentSpaces));
    studioState.quiet--;
    return;
  }
  if (spaces === studioState.indentSpaces) return;
  studioState.indentSpaces = spaces;
  studioState.applyScriptIndent();
  studioState.saveStudioSettings();
};

studio.viKeysEdited = function() {
  if (studioState.quiet) return;
  studioState.viKeys = !!dom.getChecked("vi-keys");
  studioState.applyViKeys(true);
  studioState.saveStudioSettings();
};

studio.showStudioSettings = studioState.showStudioSettings;

studio.hideStudioSettings = studioState.hideStudioSettings;

studio.exit = function() {
  api.quit();
};

studio.showAbout = function() {
  api.messageBox(
    "About Marino Studio",
    "Marino Studio edits Marino Framework projects. Open a project, change its windows, scripts, and files, and build or run it for Linux, Windows, Android, and Web."
  );
};
