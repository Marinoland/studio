function StudioProjectPathRewriter(stores, services) {
  var textExtensions = {
    ".js": true,
    ".json": true,
    ".ui": true,
    ".mfproj": true,
    ".scene": true,
    ".component": true,
    ".txt": true,
    ".md": true,
    ".css": true,
    ".html": true,
    ".svg": true,
    ".xml": true,
    ".sh": true,
    ".bat": true
  };

  this.isProjectText = function(path) {
    return !!textExtensions[services.fileBrowser.extensionOf(path)];
  };

  this.cleanPath = function(value) {
    var slash;
    var parts;
    var out = [];
    var i;
    var segment;
    if (typeof value !== "string" || !value) return "";
    if (value.indexOf("://") >= 0) return "";
    slash = value.replace(/\\/g, "/");
    if (slash.charAt(0) === "/" || /^[A-Za-z]:/.test(slash)) return "";
    parts = slash.split("/");
    for (i = 0; i < parts.length; i++) {
      segment = parts[i];
      if (segment === "" || segment === ".") continue;
      if (segment === "..") {
        if (!out.length) return "";
        out.pop();
        continue;
      }
      out.push(segment);
    }
    return out.join("/");
  };

  this.mappedPath = function(path, oldPath, newPath) {
    if (!path || !oldPath) return path || "";
    if (path === oldPath) return newPath;
    if (path.length > oldPath.length &&
        path.substring(0, oldPath.length) === oldPath &&
        path.charAt(oldPath.length) === "/") {
      return newPath + path.substring(oldPath.length);
    }
    return path;
  };

  this.referenceEscapes = function(container, value) {
    var depth = 0;
    var dir = services.utilities.directoryOf(container || "file");
    var parts = String(value || "").replace(/\\/g, "/").split("/");
    var i;
    var segment;
    if (dir) depth = dir.split("/").length;
    for (i = 0; i < parts.length; i++) {
      segment = parts[i];
      if (segment === "" || segment === ".") continue;
      if (segment === "..") {
        if (depth === 0) return true;
        depth--;
        continue;
      }
      depth++;
    }
    return false;
  };

  this.rewriteReference = function(container, value, oldPath, newPath) {
    var cleaned;
    var joined;
    var joinedMapped;
    var containerMapped;
    var projectMapped;
    var relative;
    if (typeof value !== "string" || !value) return value;
    if (value.indexOf("://") >= 0) return value;
    if (value.charAt(0) === "/" || value.charAt(0) === "\\" || /^[A-Za-z]:/.test(value)) return value;
    if (this.referenceEscapes(container, value)) return value;
    joined = services.utilities.joinPath(container || "", value);
    joinedMapped = this.mappedPath(joined, oldPath, newPath);
    if (joinedMapped !== joined) {
      containerMapped = this.mappedPath(container || "", oldPath, newPath);
      relative = services.utilities.relativePath(containerMapped || "file", joinedMapped);
      return relative || value;
    }
    cleaned = this.cleanPath(value);
    if (!cleaned) return value;
    projectMapped = this.mappedPath(cleaned, oldPath, newPath);
    if (projectMapped === cleaned) return value;
    if (cleaned.indexOf("/") >= 0 || joined === cleaned) return projectMapped;
    return value;
  };

  this.unescapeQuoted = function(text) {
    var out = "";
    var i = 0;
    var hex;
    if (text.indexOf("\\") < 0) return text;
    while (i < text.length) {
      if (text.charAt(i) !== "\\") {
        out += text.charAt(i);
        i++;
        continue;
      }
      i++;
      if (i >= text.length) break;
      if (text.charAt(i) === "n") out += "\n";
      else if (text.charAt(i) === "r") out += "\r";
      else if (text.charAt(i) === "t") out += "\t";
      else if (text.charAt(i) === "u" && i + 4 < text.length) {
        hex = text.substring(i + 1, i + 5);
        if (/^[0-9A-Fa-f]{4}$/.test(hex)) {
          out += String.fromCharCode(parseInt(hex, 16));
          i += 5;
          continue;
        }
        out += text.charAt(i);
      } else out += text.charAt(i);
      i++;
    }
    return out;
  };

  this.escapeQuoted = function(text, quote) {
    var out = "";
    var i;
    var ch;
    for (i = 0; i < text.length; i++) {
      ch = text.charAt(i);
      if (ch === "\\") out += "\\\\";
      else if (ch === quote) out += "\\" + quote;
      else if (ch === "\n") out += "\\n";
      else if (ch === "\r") out += "\\r";
      else if (ch === "\t") out += "\\t";
      else out += ch;
    }
    return out;
  };

  this.rewriteQuotedText = function(text, container, oldPath, newPath) {
    var out = "";
    var i = 0;
    var quote;
    var j;
    var escaped;
    var raw;
    var value;
    var rewritten;
    if (typeof text !== "string" || !text) return text || "";
    while (i < text.length) {
      quote = text.charAt(i);
      if (quote !== "\"" && quote !== "'") {
        out += quote;
        i++;
        continue;
      }
      j = i + 1;
      escaped = false;
      while (j < text.length) {
        if (escaped) {
          escaped = false;
          j++;
          continue;
        }
        if (text.charAt(j) === "\\") {
          escaped = true;
          j++;
          continue;
        }
        if (text.charAt(j) === quote) break;
        j++;
      }
      if (j >= text.length) {
        out += text.substring(i);
        break;
      }
      raw = text.substring(i + 1, j);
      value = this.unescapeQuoted(raw);
      rewritten = this.rewriteReference(container, value, oldPath, newPath);
      if (rewritten !== value) out += quote + this.escapeQuoted(rewritten, quote) + quote;
      else out += text.substring(i, j + 1);
      i = j + 1;
    }
    return out;
  };

  this.rewriteData = function(value, container, oldPath, newPath) {
    var i;
    var keys;
    var key;
    if (typeof value === "string") return this.rewriteReference(container, value, oldPath, newPath);
    if (Object.prototype.toString.call(value) === "[object Array]") {
      for (i = 0; i < value.length; i++) {
        value[i] = this.rewriteData(value[i], container, oldPath, newPath);
      }
      return value;
    }
    if (value && Object.prototype.toString.call(value) === "[object Object]") {
      keys = services.utilities.keysOf(value);
      for (i = 0; i < keys.length; i++) {
        key = keys[i];
        value[key] = this.rewriteData(value[key], container, oldPath, newPath);
      }
    }
    return value;
  };

}
