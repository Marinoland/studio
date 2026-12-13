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
  studioState.page = next;
  if (next !== "ui") studioState.uiSerial++;
  if (next !== "design") {
    studioState.hideAddList();
    if (studioState.hideScriptChoices) studioState.hideScriptChoices();
  }
  dom.setVisible("page-design", next === "design");
  dom.setVisible("page-project", next === "project");
  dom.setVisible("page-scene", next === "scene");
  dom.setVisible("page-component", next === "component");
  dom.setVisible("page-script", next === "script");
  dom.setVisible("page-assets", next === "assets");
  dom.setVisible("page-ui", next === "ui");
};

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

studioState.applyScriptIndent = function() {
  if (dom.setScriptIndent) dom.setScriptIndent(!!studioState.indentTabs, studioState.indentSpaces);
};

studioState.saveStudioSettings = function() {
  if (!api.file || !api.file.write) return;
  api.file.write("studio-settings", JSON.stringify({
    useTabs: !!studioState.indentTabs,
    spaces: studioState.indentSpaces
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
};

studioState.loadStudioSettings = function() {
  studioState.applyScriptIndent();
  if (!api.file || !api.file.read) return;
  api.file.read("studio-settings").then(function(text) {
    studioState.readStudioSettings(text);
    studioState.applyScriptIndent();
  }, function() {});
};

studioState.showStudioSettings = function() {
  if (studioState.busy) return;
  studioState.quiet++;
  dom.setChecked("indent-tabs", !!studioState.indentTabs);
  dom.setValue("indent-spaces", String(studioState.indentSpaces));
  studioState.quiet--;
  dom.setVisible("studio-settings", true);
};

studioState.hideStudioSettings = function() {
  studioState.quiet++;
  dom.setChecked("indent-tabs", !!studioState.indentTabs);
  dom.setValue("indent-spaces", String(studioState.indentSpaces));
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
