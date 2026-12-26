function StudioPropertyValueReader(stores, services, dom) {
  var controls = dom;
  var self = this;

  this.readDimension = function(id, label, report) {
    var text = services.utilities.trim(controls.getValue(id));
    var number;
    var match;
    if (text === "") return { ok: true, empty: true };
    if (/^\d+$/.test(text)) {
      number = parseInt(text, 10);
      if (number > 0 && number <= 2147483647) return { ok: true, value: number };
    }
    match = /^(\d+(?:\.\d+)?)%$/.exec(text);
    if (match) {
      number = Number(match[1]);
      if (isFinite(number) && number > 0 && number <= 100) return { ok: true, value: text };
    }
    if (report) services.uiShell.message(label + " must be a positive number or a percent up to 100%.");
    return { ok: false };
  };

  this.readNonNegative = function(id, label, report) {
    var text = services.utilities.trim(controls.getValue(id));
    var number;
    if (text === "") return { ok: true, empty: true };
    if (/^\d+$/.test(text)) {
      number = parseInt(text, 10);
      if (number <= 2147483647) return { ok: true, value: number };
    }
    if (report) services.uiShell.message(label + " must be a non-negative integer.");
    return { ok: false };
  };

  this.readPositiveInt = function(id, label, report) {
    var text = services.utilities.trim(controls.getValue(id));
    var number;
    if (text === "") return { ok: true, empty: true };
    if (/^\d+$/.test(text)) {
      number = parseInt(text, 10);
      if (number > 0 && number <= 2147483647) return { ok: true, value: number };
    }
    if (report) services.uiShell.message(label + " must be a positive integer.");
    return { ok: false };
  };

  this.readInt = function(id, label, report) {
    var text = services.utilities.trim(controls.getValue(id));
    var number;
    if (/^-?\d+$/.test(text)) {
      number = parseInt(text, 10);
      if (number >= -2147483648 && number <= 2147483647) return { ok: true, value: number };
    }
    if (report) services.uiShell.message(label + " must be an integer.");
    return { ok: false };
  };

  this.readPositiveNumber = function(id, label, report) {
    var text = services.utilities.trim(controls.getValue(id));
    var number;
    if (text === "") return { ok: true, empty: true };
    if (!/^\d+(?:\.\d+)?$/.test(text)) {
      if (report) services.uiShell.message(label + " must be a positive number.");
      return { ok: false };
    }
    number = Number(text);
    if (!isFinite(number) || number <= 0) {
      if (report) services.uiShell.message(label + " must be a positive number.");
      return { ok: false };
    }
    return { ok: true, value: number };
  };

  this.readFontSize = function(id, report) {
    var text = services.utilities.trim(controls.getValue(id));
    var match;
    var number;
    if (text === "") return { ok: true, empty: true };
    if (/^\d+$/.test(text)) {
      number = parseInt(text, 10);
      if (number > 0 && number <= 2147483647) return { ok: true, value: number };
    }
    match = /^(\d+(?:\.\d+)?)(px|pt)$/.exec(text);
    if (match && isFinite(Number(match[1])) && Number(match[1]) > 0) return { ok: true, value: text };
    if (report) services.uiShell.message("Font size must be a positive pixel count or a size like 16px or 12pt.");
    return { ok: false };
  };

  this.readColor = function(id, report) {
    var text = services.utilities.trim(controls.getValue(id));
    if (text === "") return { ok: true, empty: true };
    if (/^#[0-9A-Fa-f]{6}$/.test(text)) return { ok: true, value: text };
    if (report) services.uiShell.message("Color must be #RRGGBB.");
    return { ok: false };
  };

  this.isNonNegInt = function(value) {
    return typeof value === "number" && isFinite(value) && Math.floor(value) === value &&
      value >= 0 && value <= 2147483647;
  };

  this.mediaBounds = function(rule) {
    var hasMin = Object.prototype.hasOwnProperty.call(rule, "minWidth");
    var hasMax = Object.prototype.hasOwnProperty.call(rule, "maxWidth");
    if (!hasMin && !hasMax) return false;
    if (hasMin && !self.isNonNegInt(rule.minWidth)) return false;
    if (hasMax && !self.isNonNegInt(rule.maxWidth)) return false;
    return true;
  };

  this.readJsonArray = function(id, label, report) {
    var text = services.utilities.trim(controls.getValue(id));
    var value;
    if (text === "") return { ok: true, empty: true };
    try {
      value = JSON.parse(text);
    } catch (error) {
      if (report) services.uiShell.message(label + " must be a JSON array.");
      return { ok: false };
    }
    if (Object.prototype.toString.call(value) !== "[object Array]") {
      if (report) services.uiShell.message(label + " must be a JSON array.");
      return { ok: false };
    }
    return { ok: true, value: value };
  };

  this.readLayoutMedia = function(id, report) {
    var parsed = self.readJsonArray(id, "Layout media", report);
    var i;
    var rule;
    if (!parsed.ok || parsed.empty) return parsed;
    for (i = 0; i < parsed.value.length; i++) {
      rule = parsed.value[i];
      if (!rule || typeof rule !== "object" || Object.prototype.toString.call(rule) === "[object Array]" ||
          (rule.type !== "vertical" && rule.type !== "horizontal") ||
          !self.mediaBounds(rule)) {
        if (report) services.uiShell.message("Layout media rules need type vertical or horizontal, and a minWidth or maxWidth.");
        return { ok: false };
      }
    }
    return parsed;
  };

  this.readControlMedia = function(id, report) {
    var parsed = self.readJsonArray(id, "Media", report);
    var i;
    var rule;
    if (!parsed.ok || parsed.empty) return parsed;
    for (i = 0; i < parsed.value.length; i++) {
      rule = parsed.value[i];
      if (!rule || typeof rule !== "object" || Object.prototype.toString.call(rule) === "[object Array]" ||
          typeof rule.visible !== "boolean" || !self.mediaBounds(rule)) {
        if (report) services.uiShell.message("Media rules need visible, and a minWidth or maxWidth.");
        return { ok: false };
      }
    }
    return parsed;
  };

  this.actionFileOk = function(file) {
    return !!file && services.utilities.ends(file, ".js") && file.indexOf("..") === -1 && file.charAt(0) !== "/";
  };

  this.readActionFunction = function(fnId, report) {
    var fn = services.utilities.trim(controls.getValue(fnId));
    if (!fn) return { ok: true, empty: true };
    if (!fn) {
      if (report) services.uiShell.message("The action function is required.");
      return { ok: false };
    }
    return { ok: true, fn: fn };
  };

  this.splitOptions = function(text) {
    var parts = String(text || "").split(",");
    var out = [];
    var i;
    var piece;
    for (i = 0; i < parts.length; i++) {
      piece = services.utilities.trim(parts[i]);
      if (piece) out.push(piece);
    }
    return out;
  };
}
