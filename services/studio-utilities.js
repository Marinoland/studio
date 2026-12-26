function StudioUtilities() {
  var self = this;

  this.trim = function(text) {
    return String(text == null ? "" : text).replace(/^\s+|\s+$/g, "");
  };

  this.ends = function(text, suffix) {
    return text.length >= suffix.length && text.lastIndexOf(suffix) === text.length - suffix.length;
  };

  this.lower = function(text) {
    return String(text).toLowerCase();
  };

  this.projectName = function(path) {
    var parts = String(path || "").replace(/\\/g, "/").split("/");
    return parts[parts.length - 1] || "";
  };

  this.directoryOf = function(filePath) {
    var normalized = String(filePath || "").replace(/\\/g, "/");
    var slash = normalized.lastIndexOf("/");
    if (slash <= 0) return "";
    return normalized.substring(0, slash);
  };

  this.indexOf = function(list, value) {
    var i;
    for (i = 0; i < list.length; i++) if (list[i] === value) return i;
    return -1;
  };

  this.sameList = function(left, right) {
    var i;
    if (left === right) return true;
    if (!left || !right || left.length !== right.length) return false;
    for (i = 0; i < left.length; i++) if (left[i] !== right[i]) return false;
    return true;
  };

  this.keysOf = function(obj) {
    var key;
    var keys = [];
    if (!obj) return keys;
    for (key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) keys.push(key);
    }
    return keys;
  };

  this.isImage = function(path) {
    var name = self.lower(path);
    return self.ends(name, ".png") || self.ends(name, ".jpg") || self.ends(name, ".jpeg") || self.ends(name, ".gif");
  };

  this.isAsset = function(path) {
    return self.isImage(path) || self.ends(self.lower(path), ".wav");
  };

  this.isUi = function(path) {
    return typeof path === "string" && self.ends(self.lower(path), ".ui");
  };

  this.isScene = function(path) {
    return typeof path === "string" && self.ends(self.lower(path), ".scene");
  };

  this.isComponent = function(path) {
    return typeof path === "string" && self.ends(self.lower(path), ".component");
  };

  this.joinPath = function(parentFile, include) {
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

  this.relativePath = function(fromFile, targetPath) {
    var fromDir = self.directoryOf(fromFile);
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

  this.omitScripts = function(doc) {
    if (doc && typeof doc === "object") delete doc.scripts;
    return doc;
  };

  this.scriptLanguage = function(path) {
    if (self.ends(self.lower(path || ""), ".js")) return "javascript";
    return "text";
  };
}
