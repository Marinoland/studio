studioState.iconNames = [
  "add", "apply", "assets", "back", "delete", "design", "down",
  "edit", "embed", "forward", "import", "open", "preview", "save", "script", "settings", "up"
];

studioState.borderStyles = ["(default)", "solid", "dashed", "dotted", "none"];

studioState.alignments = ["(default)", "start", "center", "end"];

studioState.orientations = ["(default)", "landscape", "portrait"];

studioState.propValueIds = [
  "prop-id", "prop-text", "prop-clicked", "prop-label", "prop-value",
  "prop-placeholder", "prop-autocomplete", "prop-options", "prop-selected",
  "prop-min", "prop-max", "prop-width", "prop-height", "prop-margin",
  "prop-padding", "prop-font", "prop-max-width", "prop-aspect",
  "prop-bg", "prop-fg", "prop-theme-bg", "prop-theme-fg",
  "prop-border-color", "prop-border-width", "prop-media", "prop-layout-media",
  "prop-scene", "prop-action-fn", "prop-enter-fn"
];

studioState.propCheckIds = [
  "prop-password", "prop-checked", "prop-highlight", "prop-readonly", "prop-follow",
  "prop-center", "prop-spread", "prop-fullscreen", "prop-status"
];

studioState.propFieldIds = [
  "prop-id", "prop-text", "prop-clicked", "prop-icon-field", "prop-label", "prop-value",
  "prop-placeholder", "prop-autocomplete", "prop-password", "prop-options", "prop-selected",
  "prop-checked", "prop-min", "prop-max", "prop-highlight", "prop-readonly", "prop-follow",
  "prop-width", "prop-height", "prop-margin", "prop-padding", "prop-font", "prop-max-width",
  "prop-aspect", "prop-center", "prop-bg-field", "prop-fg-field", "prop-theme-bg-field",
  "prop-theme-fg-field", "prop-border-style", "prop-border-color-field", "prop-border-width",
  "prop-media", "prop-layout", "prop-spread", "prop-align", "prop-layout-media", "prop-scene",
  "prop-fullscreen", "prop-status", "prop-orientation", "prop-action-fn",
  "prop-enter-fn"
];

studioState.propFieldsFor = function(kind) {
  var placed = [
    "prop-id", "prop-width", "prop-height", "prop-margin", "prop-padding",
    "prop-max-width", "prop-aspect", "prop-center", "prop-media"
  ];
  var chrome = [
    "prop-font", "prop-bg-field", "prop-fg-field", "prop-border-style",
    "prop-border-color-field", "prop-border-width"
  ];
  var surface = [
    "prop-bg-field", "prop-border-style", "prop-border-color-field", "prop-border-width"
  ];
  var action = ["prop-action-fn"];
  var extra = [];
  if (kind === "window") {
    return [
      "prop-text", "prop-width", "prop-height", "prop-bg-field", "prop-fg-field",
      "prop-theme-bg-field", "prop-theme-fg-field", "prop-layout", "prop-spread",
      "prop-align", "prop-layout-media", "prop-fullscreen", "prop-status", "prop-orientation"
    ];
  }
  if (kind === "link") return ["prop-id"];
  if (kind === "dialog") return ["prop-id", "prop-label", "prop-bg-field", "prop-fg-field"];
  if (kind === "graphics") {
    return [
      "prop-id", "prop-width", "prop-height", "prop-margin", "prop-max-width",
      "prop-aspect", "prop-center", "prop-bg-field", "prop-media", "prop-scene"
    ];
  }
  if (kind === "image" || kind === "wireframe") return placed.concat(surface);
  if (kind === "label") extra = ["prop-text"];
  else if (kind === "button") extra = ["prop-text", "prop-clicked", "prop-icon-field"].concat(action);
  else if (kind === "textField") {
    extra = ["prop-label", "prop-value", "prop-placeholder", "prop-autocomplete", "prop-password"].concat(action);
    extra = extra.concat(["prop-enter-fn"]);
  } else if (kind === "textArea") extra = ["prop-label", "prop-value", "prop-highlight", "prop-readonly", "prop-follow"].concat(action);
  else if (kind === "checkbox") extra = ["prop-label", "prop-checked"].concat(action);
  else if (kind === "slider") extra = ["prop-label", "prop-min", "prop-max", "prop-value"].concat(action);
  else if (kind === "comboBox" || kind === "list" || kind === "radioGroup") {
    extra = ["prop-label", "prop-options", "prop-selected"].concat(action);
  } else if (kind === "group") extra = ["prop-layout", "prop-spread", "prop-align", "prop-layout-media"];
  else if (kind === "scrollPanel" || kind === "panel") extra = kind === "scrollPanel" ? ["prop-label"] : [];
  return extra.concat(placed).concat(chrome);
};

studioState.showPropFields = function(ids) {
  var shown = {};
  var i;
  for (i = 0; i < ids.length; i++) shown[ids[i]] = true;
  dom.suspendLayout();
  try {
    for (i = 0; i < studioState.propFieldIds.length; i++) {
      dom.setVisible(studioState.propFieldIds[i], !!shown[studioState.propFieldIds[i]]);
    }
  } finally {
    dom.resumeLayout();
  }
};

studioState.choiceList = function(base, current) {
  var list = base.slice();
  if (current && studioState.indexOf(list, current) < 0) list.push(current);
  return list;
};

studioState.setChoice = function(id, base, current) {
  var list = studioState.choiceList(base, current);
  var index = current ? studioState.indexOf(list, current) : 0;
  if (index < 0) index = 0;
  studioState.quiet++;
  dom.setOptions(id, list, index);
  studioState.quiet--;
};

studioState.readChoice = function(id, base, current) {
  var list = studioState.choiceList(base, current);
  var index = dom.getSelectedIndex(id);
  if (typeof index !== "number" || index < 0 || index >= list.length) return list[0];
  return list[index];
};

studioState.layoutOptions = function(allowCenter, current) {
  var list = allowCenter ? ["vertical", "horizontal", "center"] : ["vertical", "horizontal"];
  if (current && current !== "center" && studioState.indexOf(list, current) < 0) list = list.concat([current]);
  if (current === "center" && allowCenter && studioState.indexOf(list, current) < 0) list.push(current);
  return list;
};

studioState.setLayoutChoice = function(type, allowCenter) {
  var list = studioState.layoutOptions(!!allowCenter, type);
  var index = type ? studioState.indexOf(list, type) : 0;
  if (index < 0) index = 0;
  studioState.quiet++;
  dom.setOptions("prop-layout", list, index);
  studioState.quiet--;
};

studioState.layoutChoice = function(allowCenter, current) {
  var list = studioState.layoutOptions(!!allowCenter, current);
  var index = dom.getSelectedIndex("prop-layout");
  if (typeof index !== "number" || index < 0 || index >= list.length) return "vertical";
  return list[index];
};

studioState.clearProps = function() {
  var i;
  studioState.quiet++;
  try {
    for (i = 0; i < studioState.propValueIds.length; i++) dom.setValue(studioState.propValueIds[i], "");
    for (i = 0; i < studioState.propCheckIds.length; i++) dom.setChecked(studioState.propCheckIds[i], false);
    studioState.setLayoutChoice("vertical", true);
    studioState.setChoice("prop-icon", ["(none)"].concat(studioState.iconNames), "");
    studioState.paintIconPreview();
    studioState.setChoice("prop-border-style", studioState.borderStyles, "");
    studioState.setChoice("prop-align", studioState.alignments, "");
    studioState.setChoice("prop-orientation", studioState.orientations, "");
    studioState.showPropFields([]);
    studioState.paintColorSwatches();
  } finally {
    studioState.quiet--;
  }
};

studioState.paintSwatch = function(fieldId, swatchId) {
  var text = studioState.trim(dom.getValue(fieldId));
  if (/^#[0-9A-Fa-f]{6}$/.test(text)) dom.setBackground(swatchId, text);
  else dom.setBackground(swatchId, "");
};

studioState.paintColorSwatches = function() {
  studioState.paintSwatch("prop-bg", "prop-bg-swatch");
  studioState.paintSwatch("prop-fg", "prop-fg-swatch");
  studioState.paintSwatch("prop-border-color", "prop-border-swatch");
  studioState.paintSwatch("prop-theme-bg", "prop-theme-bg-swatch");
  studioState.paintSwatch("prop-theme-fg", "prop-theme-fg-swatch");
};

studioState.pickSwatch = function(fieldId) {
  var current = studioState.trim(dom.getValue(fieldId));
  if (!/^#[0-9A-Fa-f]{6}$/.test(current)) current = "#000000";
  api.pickColor(current).then(function(chosen) {
    var existing;
    if (typeof chosen !== "string" || !/^#[0-9A-Fa-f]{6}$/.test(chosen)) return;
    existing = studioState.trim(dom.getValue(fieldId));
    if (existing.toLowerCase() === chosen.toLowerCase()) return;
    studioState.quiet++;
    try {
      dom.setValue(fieldId, chosen.toLowerCase());
    } finally {
      studioState.quiet--;
    }
    studioState.propsEdited();
  });
};

studioState.paintIconPreview = function() {
  var node = null;
  var current = "";
  var name;
  if (studioState.selectedPath && studioState.selectedPath.length) {
    node = studioState.nodeAt(studioState.selectedPath);
  }
  if (node && typeof node === "object" && typeof node.icon === "string") current = node.icon;
  name = studioState.readChoice("prop-icon", ["(none)"].concat(studioState.iconNames), current);
  if (!name || name === "(none)") name = "";
  dom.setIcon("prop-icon-preview", name);
};

studioState.primaryEvent = function(node) {
  if (!node || typeof node !== "object") return "";
  if (node.type === "button") return "click";
  if (node.type === "checkbox" || node.type === "comboBox" || node.type === "radioGroup" || node.type === "list") {
    return "change";
  }
  if (node.type === "textField" || node.type === "textArea" || node.type === "slider") return "input";
  return "";
};

studioState.mediaText = function(value) {
  if (!value) return "";
  try {
    return JSON.stringify(value, null, 2);
  } catch (error) {
    return "";
  }
};

studioState.setCheckedDefault = function(id, value) {
  dom.setChecked(id, value !== false);
};

studioState.fillControl = function(node) {
  var eventName;
  var action;
  if (dom.setText) dom.setText("prop-clicked", "Clicked text");
  dom.setValue("prop-id", node.id || "");
  if (typeof node.text === "string") dom.setValue("prop-text", node.text);
  if (typeof node.clickedText === "string") dom.setValue("prop-clicked", node.clickedText);
  studioState.setChoice("prop-icon", ["(none)"].concat(studioState.iconNames), node.icon);
  studioState.paintIconPreview();
  if (typeof node.label === "string") dom.setValue("prop-label", node.label);
  if (node.value !== undefined && node.value !== null) dom.setValue("prop-value", String(node.value));
  if (typeof node.placeholder === "string") dom.setValue("prop-placeholder", node.placeholder);
  if (typeof node.autocomplete === "string") dom.setValue("prop-autocomplete", node.autocomplete);
  dom.setChecked("prop-password", node.password === true);
  if (node.options && node.options.join) dom.setValue("prop-options", node.options.join(", "));
  if (typeof node.selectedIndex === "number") dom.setValue("prop-selected", String(node.selectedIndex));
  if (typeof node.checked === "boolean") dom.setChecked("prop-checked", node.checked);
  if (typeof node.min === "number") dom.setValue("prop-min", String(node.min));
  if (typeof node.max === "number") dom.setValue("prop-max", String(node.max));
  dom.setChecked("prop-highlight", node.highlight === "javascript");
  dom.setChecked("prop-readonly", node.readOnly === true);
  dom.setChecked("prop-follow", node.followEnd === true);
  if (node.width !== undefined) dom.setValue("prop-width", String(node.width));
  if (node.height !== undefined) dom.setValue("prop-height", String(node.height));
  if (typeof node.margin === "number") dom.setValue("prop-margin", String(node.margin));
  if (typeof node.padding === "number") dom.setValue("prop-padding", String(node.padding));
  if (node.fontSize !== undefined) dom.setValue("prop-font", String(node.fontSize));
  if (typeof node.maxWidth === "number") dom.setValue("prop-max-width", String(node.maxWidth));
  if (typeof node.aspectRatio === "number") dom.setValue("prop-aspect", String(node.aspectRatio));
  else if (node.type === "graphics") dom.setValue("prop-aspect", "1.6");
  dom.setChecked("prop-center", node.center === true);
  if (typeof node.backgroundColor === "string") dom.setValue("prop-bg", node.backgroundColor);
  if (typeof node.foregroundColor === "string") dom.setValue("prop-fg", node.foregroundColor);
  studioState.setChoice("prop-border-style", studioState.borderStyles, node.borderStyle);
  if (typeof node.borderColor === "string") dom.setValue("prop-border-color", node.borderColor);
  if (typeof node.borderWidth === "number") dom.setValue("prop-border-width", String(node.borderWidth));
  dom.setValue("prop-media", studioState.mediaText(node.media));
  if (node.type === "group") {
    studioState.setLayoutChoice(node.layout && node.layout.type, false);
    studioState.setCheckedDefault("prop-spread", node.layout && node.layout.spread);
    studioState.setChoice("prop-align", studioState.alignments, node.layout && node.layout.align);
    dom.setValue("prop-layout-media", studioState.mediaText(node.layout && node.layout.media));
  }
  if (typeof node.scene === "string") dom.setValue("prop-scene", node.scene);
  eventName = studioState.primaryEvent(node);
  if (eventName && node.actions && node.actions[eventName]) {
    action = node.actions[eventName];
    if (typeof action["function"] === "string") dom.setValue("prop-action-fn", action["function"]);
  }
  if (node.type === "textField" && node.actions && node.actions.enter) {
    action = node.actions.enter;
    if (typeof action["function"] === "string") dom.setValue("prop-enter-fn", action["function"]);
  }
  studioState.paintColorSwatches();
};

studioState.fillProperties = function() {
  var node;
  var win;
  var theme;
  studioState.quiet++;
  try {
    studioState.clearProps();
    if (!studioState.ui || !studioState.ui.ui || !studioState.ui.ui.window) return;
    if (!studioState.selectedPath.length) {
      if (studioState.uiPartState && studioState.uiPartState.fragment) return;
      win = studioState.ui.ui.window;
      if (dom.setText) {
        dom.setText("prop-text", "Title");
        dom.setText("prop-clicked", "Clicked text");
      }
      dom.setValue("prop-text", win.title || "");
      if (win.width !== undefined) dom.setValue("prop-width", String(win.width));
      if (win.height !== undefined) dom.setValue("prop-height", String(win.height));
      if (typeof win.backgroundColor === "string") dom.setValue("prop-bg", win.backgroundColor);
      if (typeof win.foregroundColor === "string") dom.setValue("prop-fg", win.foregroundColor);
      theme = studioState.ui.ui.theme;
      if (theme && typeof theme === "object") {
        if (typeof theme.backgroundColor === "string") dom.setValue("prop-theme-bg", theme.backgroundColor);
        if (typeof theme.foregroundColor === "string") dom.setValue("prop-theme-fg", theme.foregroundColor);
      }
      studioState.setLayoutChoice(win.layout && win.layout.type, true);
      studioState.setCheckedDefault("prop-spread", win.layout && win.layout.spread);
      studioState.setChoice("prop-align", studioState.alignments, win.layout && win.layout.align);
      dom.setValue("prop-layout-media", studioState.mediaText(win.layout && win.layout.media));
      dom.setChecked("prop-fullscreen", win.fullscreen === true);
      studioState.setCheckedDefault("prop-status", win.status);
      studioState.setChoice("prop-orientation", studioState.orientations, win.orientation);
      studioState.paintColorSwatches();
      studioState.showPropFields(studioState.propFieldsFor("window"));
      return;
    }
    node = studioState.nodeAt(studioState.selectedPath);
    if (node === undefined) return;
    if (dom.setText) dom.setText("prop-text", "Text");
    if (typeof node === "string") {
      dom.setValue("prop-id", node);
      studioState.showPropFields(studioState.propFieldsFor("link"));
      return;
    }
    studioState.fillControl(node);
    studioState.showPropFields(studioState.propFieldsFor(node.type));
  } finally {
    studioState.quiet--;
  }
};

studioState.readDimension = function(id, label, report) {
  var text = studioState.trim(dom.getValue(id));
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
  if (report) studioState.message(label + " must be a positive number or a percent up to 100%.");
  return { ok: false };
};

studioState.readNonNegative = function(id, label, report) {
  var text = studioState.trim(dom.getValue(id));
  var number;
  if (text === "") return { ok: true, empty: true };
  if (/^\d+$/.test(text)) {
    number = parseInt(text, 10);
    if (number <= 2147483647) return { ok: true, value: number };
  }
  if (report) studioState.message(label + " must be a non-negative integer.");
  return { ok: false };
};

studioState.readPositiveInt = function(id, label, report) {
  var text = studioState.trim(dom.getValue(id));
  var number;
  if (text === "") return { ok: true, empty: true };
  if (/^\d+$/.test(text)) {
    number = parseInt(text, 10);
    if (number > 0 && number <= 2147483647) return { ok: true, value: number };
  }
  if (report) studioState.message(label + " must be a positive integer.");
  return { ok: false };
};

studioState.readInt = function(id, label, report) {
  var text = studioState.trim(dom.getValue(id));
  var number;
  if (/^-?\d+$/.test(text)) {
    number = parseInt(text, 10);
    if (number >= -2147483648 && number <= 2147483647) return { ok: true, value: number };
  }
  if (report) studioState.message(label + " must be an integer.");
  return { ok: false };
};

studioState.readPositiveNumber = function(id, label, report) {
  var text = studioState.trim(dom.getValue(id));
  var number;
  if (text === "") return { ok: true, empty: true };
  if (!/^\d+(?:\.\d+)?$/.test(text)) {
    if (report) studioState.message(label + " must be a positive number.");
    return { ok: false };
  }
  number = Number(text);
  if (!isFinite(number) || number <= 0) {
    if (report) studioState.message(label + " must be a positive number.");
    return { ok: false };
  }
  return { ok: true, value: number };
};

studioState.readFontSize = function(id, report) {
  var text = studioState.trim(dom.getValue(id));
  var match;
  var number;
  if (text === "") return { ok: true, empty: true };
  if (/^\d+$/.test(text)) {
    number = parseInt(text, 10);
    if (number > 0 && number <= 2147483647) return { ok: true, value: number };
  }
  match = /^(\d+(?:\.\d+)?)(px|pt)$/.exec(text);
  if (match && isFinite(Number(match[1])) && Number(match[1]) > 0) return { ok: true, value: text };
  if (report) studioState.message("Font size must be a positive pixel count or a size like 16px or 12pt.");
  return { ok: false };
};

studioState.readColor = function(id, report) {
  var text = studioState.trim(dom.getValue(id));
  if (text === "") return { ok: true, empty: true };
  if (/^#[0-9A-Fa-f]{6}$/.test(text)) return { ok: true, value: text };
  if (report) studioState.message("Color must be #RRGGBB.");
  return { ok: false };
};

studioState.isNonNegInt = function(value) {
  return typeof value === "number" && isFinite(value) && Math.floor(value) === value &&
    value >= 0 && value <= 2147483647;
};

studioState.mediaBounds = function(rule) {
  var hasMin = Object.prototype.hasOwnProperty.call(rule, "minWidth");
  var hasMax = Object.prototype.hasOwnProperty.call(rule, "maxWidth");
  if (!hasMin && !hasMax) return false;
  if (hasMin && !studioState.isNonNegInt(rule.minWidth)) return false;
  if (hasMax && !studioState.isNonNegInt(rule.maxWidth)) return false;
  return true;
};

studioState.readJsonArray = function(id, label, report) {
  var text = studioState.trim(dom.getValue(id));
  var value;
  if (text === "") return { ok: true, empty: true };
  try {
    value = JSON.parse(text);
  } catch (error) {
    if (report) studioState.message(label + " must be a JSON array.");
    return { ok: false };
  }
  if (!Array.isArray(value)) {
    if (report) studioState.message(label + " must be a JSON array.");
    return { ok: false };
  }
  return { ok: true, value: value };
};

studioState.readLayoutMedia = function(id, report) {
  var parsed = studioState.readJsonArray(id, "Layout media", report);
  var i;
  var rule;
  if (!parsed.ok || parsed.empty) return parsed;
  for (i = 0; i < parsed.value.length; i++) {
    rule = parsed.value[i];
    if (!rule || typeof rule !== "object" || Array.isArray(rule) ||
        (rule.type !== "vertical" && rule.type !== "horizontal") ||
        !studioState.mediaBounds(rule)) {
      if (report) studioState.message("Layout media rules need type vertical or horizontal, and a minWidth or maxWidth.");
      return { ok: false };
    }
  }
  return parsed;
};

studioState.readControlMedia = function(id, report) {
  var parsed = studioState.readJsonArray(id, "Media", report);
  var i;
  var rule;
  if (!parsed.ok || parsed.empty) return parsed;
  for (i = 0; i < parsed.value.length; i++) {
    rule = parsed.value[i];
    if (!rule || typeof rule !== "object" || Array.isArray(rule) ||
        typeof rule.visible !== "boolean" || !studioState.mediaBounds(rule)) {
      if (report) studioState.message("Media rules need visible, and a minWidth or maxWidth.");
      return { ok: false };
    }
  }
  return parsed;
};

studioState.actionFileOk = function(file) {
  return !!file && studioState.ends(file, ".js") && file.indexOf("..") === -1 && file.charAt(0) !== "/";
};

studioState.readActionFunction = function(fnId, report) {
  var fn = studioState.trim(dom.getValue(fnId));
  if (!fn) return { ok: true, empty: true };
  if (!fn) {
    if (report) studioState.message("The action function is required.");
    return { ok: false };
  }
  return { ok: true, fn: fn };
};

studioState.splitOptions = function(text) {
  var parts = String(text || "").split(",");
  var out = [];
  var i;
  var piece;
  for (i = 0; i < parts.length; i++) {
    piece = studioState.trim(parts[i]);
    if (piece) out.push(piece);
  }
  return out;
};

studioState.assignOptional = function(node, key, reading) {
  if (!reading || reading.empty) delete node[key];
  else node[key] = reading.value;
};

studioState.assignTrue = function(object, key, checked) {
  if (checked) object[key] = true;
  else if (object[key] === true) delete object[key];
};

studioState.assignDefaultTrue = function(object, key, checked) {
  if (checked) {
    if (object[key] === false) delete object[key];
  } else object[key] = false;
};

studioState.assignChoice = function(object, key, value) {
  if (!value || value === "(default)" || value === "(none)") delete object[key];
  else object[key] = value;
};

studioState.sameJson = function(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
};

studioState.applyLayout = function(owner, type, spreadChecked, align, media) {
  var layout;
  var fresh = !owner.layout || typeof owner.layout !== "object" || Array.isArray(owner.layout);
  if (type === "center") media = { empty: true };
  if (fresh && type === "vertical" && spreadChecked && (!align || align === "(default)") && (!media || media.empty)) {
    return;
  }
  if (fresh) owner.layout = {};
  layout = owner.layout;
  if (layout.type !== type) layout.type = type;
  studioState.assignDefaultTrue(layout, "spread", spreadChecked);
  if (!align || align === "(default)") delete layout.align;
  else layout.align = align;
  if (!media || media.empty) delete layout.media;
  else if (!studioState.sameJson(layout.media, media.value)) layout.media = media.value;
};

studioState.applyTheme = function(bg, fg) {
  var theme = studioState.ui.ui.theme;
  var missing = !theme || typeof theme !== "object" || Array.isArray(theme);
  if (missing) {
    if (bg.empty && fg.empty) return;
    studioState.ui.ui.theme = {};
    theme = studioState.ui.ui.theme;
  }
  studioState.assignOptional(theme, "backgroundColor", bg);
  studioState.assignOptional(theme, "foregroundColor", fg);
  if (!studioState.keysOf(theme).length) delete studioState.ui.ui.theme;
};

studioState.writeAction = function(node, eventName, reading) {
  var action;
  if (!eventName) return;
  if (reading.empty) {
    if (node.actions && node.actions[eventName]) delete node.actions[eventName];
  } else {
    if (!node.actions || typeof node.actions !== "object" || Array.isArray(node.actions)) node.actions = {};
    action = node.actions[eventName];
    if (!action || typeof action !== "object" || Array.isArray(action)) {
      action = {};
      node.actions[eventName] = action;
    }
    action["function"] = reading.fn;
  }
  if (node.actions && !studioState.keysOf(node.actions).length) delete node.actions;
};

studioState.needsLabel = function(type) {
  return type === "textArea" || type === "checkbox" || type === "slider" ||
    type === "comboBox" || type === "list" || type === "radioGroup" ||
    type === "scrollPanel" || type === "dialog";
};

studioState.applyCommon = function(node, report) {
  var type = node.type;
  var text = dom.getValue("prop-text");
  var clicked = dom.getValue("prop-clicked");
  var label = studioState.trim(dom.getValue("prop-label"));
  var value = dom.getValue("prop-value");
  var width = studioState.readDimension("prop-width", "Width", report);
  var height = studioState.readDimension("prop-height", "Height", report);
  var margin = studioState.readNonNegative("prop-margin", "Margin", report);
  var padding = studioState.readNonNegative("prop-padding", "Padding", report);
  var font = studioState.readFontSize("prop-font", report);
  var maxWidth = studioState.readPositiveInt("prop-max-width", "Max width", report);
  var aspect = studioState.readPositiveNumber("prop-aspect", "Aspect ratio", report);
  var bg = studioState.readColor("prop-bg", report);
  var fg = studioState.readColor("prop-fg", report);
  var borderColor = studioState.readColor("prop-border-color", report);
  var borderWidth = studioState.readNonNegative("prop-border-width", "Border width", report);
  var media = studioState.readControlMedia("prop-media", report);
  var scenePath = null;
  var primary = { ok: true, empty: true };
  var enter = { ok: true, empty: true };
  var options;
  var selected;
  var minimum;
  var maximum;
  var slider;
  var layoutType;
  var align;
  var layoutMedia = { ok: true, empty: true };
  var icon;
  var placeholder;
  var autocomplete;
  var borderStyle;
  if (!width.ok || !height.ok || !margin.ok || !padding.ok || !font.ok || !maxWidth.ok || !aspect.ok) return false;
  if (!bg.ok || !fg.ok || !borderColor.ok || !borderWidth.ok || !media.ok) return false;
  if (type === "graphics" && studioState.readScenePath) {
    scenePath = studioState.readScenePath("prop-scene", report);
    if (!scenePath.ok) return false;
  }
  if (type === "label" && studioState.trim(text) === "") {
    if (report) studioState.message("Label text is required.");
    return false;
  }
  if (type === "button") {
    if (!text || text.length === 0) {
      if (report) studioState.message("Button text is required.");
      return false;
    }
    if (!clicked || clicked.length === 0) {
      if (report) studioState.message("Clicked text is required.");
      return false;
    }
    icon = studioState.readChoice("prop-icon", ["(none)"].concat(studioState.iconNames), node.icon);
  }
  if (studioState.needsLabel(type) && !label) {
    if (report) studioState.message("A label is required.");
    return false;
  }
  if (type === "slider") {
    minimum = studioState.readInt("prop-min", "Minimum", report);
    maximum = studioState.readInt("prop-max", "Maximum", report);
    slider = studioState.readInt("prop-value", "Value", report);
    if (!minimum.ok || !maximum.ok || !slider.ok) return false;
    if (minimum.value >= maximum.value) {
      if (report) studioState.message("Slider minimum must be less than maximum.");
      return false;
    }
    if (slider.value < minimum.value || slider.value > maximum.value) {
      if (report) studioState.message("Slider value must be inside the range.");
      return false;
    }
  }
  if (type === "comboBox" || type === "list" || type === "radioGroup") {
    options = studioState.splitOptions(dom.getValue("prop-options"));
    if (!options.length) {
      if (report) studioState.message("Add at least one option.");
      return false;
    }
    selected = studioState.readInt("prop-selected", "Selected index", report);
    if (!selected.ok || selected.value < 0 || selected.value >= options.length) {
      if (report) studioState.message("Selected index must point at an option.");
      return false;
    }
  }
  if (type === "group") {
    layoutType = studioState.layoutChoice(false, node.layout && node.layout.type);
    align = studioState.readChoice("prop-align", studioState.alignments, node.layout && node.layout.align);
    if (layoutType !== "center") {
      layoutMedia = studioState.readLayoutMedia("prop-layout-media", report);
      if (!layoutMedia.ok) return false;
    }
  }
  if (studioState.primaryEvent(node)) {
    primary = studioState.readActionFunction("prop-action-fn", report);
    if (!primary.ok) return false;
  }
  if (type === "textField") {
    enter = studioState.readActionFunction("prop-enter-fn", report);
    if (!enter.ok) return false;
  }
  borderStyle = studioState.readChoice("prop-border-style", studioState.borderStyles, node.borderStyle);
  if (type === "label") node.text = text;
  if (type === "button") {
    node.text = text;
    node.clickedText = clicked;
    studioState.assignChoice(node, "icon", icon);
  }
  if (type === "textField") {
    placeholder = studioState.trim(dom.getValue("prop-placeholder"));
    autocomplete = studioState.trim(dom.getValue("prop-autocomplete"));
    if (label) node.label = label;
    else delete node.label;
    node.value = value == null ? "" : String(value);
    if (placeholder) node.placeholder = placeholder;
    else delete node.placeholder;
    if (autocomplete) node.autocomplete = autocomplete;
    else delete node.autocomplete;
    studioState.assignTrue(node, "password", !!dom.getChecked("prop-password"));
  }
  if (type === "textArea") {
    node.label = label;
    node.value = value == null ? "" : String(value);
    if (dom.getChecked("prop-highlight")) node.highlight = "javascript";
    else if (node.highlight === "javascript") delete node.highlight;
    studioState.assignTrue(node, "readOnly", !!dom.getChecked("prop-readonly"));
    studioState.assignTrue(node, "followEnd", !!dom.getChecked("prop-follow"));
  }
  if (studioState.needsLabel(type) && type !== "textArea") node.label = label;
  if (type === "checkbox") node.checked = !!dom.getChecked("prop-checked");
  if (type === "slider") {
    node.min = minimum.value;
    node.max = maximum.value;
    node.value = slider.value;
  }
  if (type === "comboBox" || type === "list" || type === "radioGroup") {
    node.options = options;
    node.selectedIndex = selected.value;
  }
  if (type === "group") {
    studioState.applyLayout(node, layoutType, !!dom.getChecked("prop-spread"), align, layoutMedia);
  }
  if ((type === "group" || type === "panel" || type === "scrollPanel" || type === "dialog") && !node.children) {
    node.children = [];
  }
  if (type === "scrollPanel" && height.empty) node.height = 160;
  else studioState.assignOptional(node, "height", height);
  studioState.assignOptional(node, "width", width);
  studioState.assignOptional(node, "margin", margin);
  studioState.assignOptional(node, "padding", padding);
  studioState.assignOptional(node, "fontSize", font);
  studioState.assignOptional(node, "maxWidth", maxWidth);
  if (type === "graphics" && aspect.empty) aspect = { ok: true, empty: false, value: 1.6 };
  studioState.assignOptional(node, "aspectRatio", aspect);
  studioState.assignTrue(node, "center", !!dom.getChecked("prop-center"));
  studioState.assignOptional(node, "backgroundColor", bg);
  studioState.assignOptional(node, "foregroundColor", fg);
  studioState.assignChoice(node, "borderStyle", borderStyle);
  studioState.assignOptional(node, "borderColor", borderColor);
  studioState.assignOptional(node, "borderWidth", borderWidth);
  if (media.empty) delete node.media;
  else if (!studioState.sameJson(node.media, media.value)) node.media = media.value;
  if (scenePath) studioState.assignOptional(node, "scene", scenePath);
  if (studioState.primaryEvent(node)) studioState.writeAction(node, studioState.primaryEvent(node), primary);
  if (type === "textField") studioState.writeAction(node, "enter", enter);
  return true;
};

studioState.renameLinks = function(children, oldId, newId) {
  var i;
  if (!children) return;
  for (i = 0; i < children.length; i++) {
    if (children[i] === oldId) children[i] = newId;
    else if (children[i] && typeof children[i] === "object") studioState.renameLinks(children[i].children, oldId, newId);
  }
};

studioState.commitWindow = function(report) {
  var win = studioState.ui.ui.window;
  var text = studioState.trim(dom.getValue("prop-text"));
  var width = studioState.readPositiveInt("prop-width", "Width", report);
  var height = studioState.readPositiveInt("prop-height", "Height", report);
  var bg = studioState.readColor("prop-bg", report);
  var fg = studioState.readColor("prop-fg", report);
  var themeBg = studioState.readColor("prop-theme-bg", report);
  var themeFg = studioState.readColor("prop-theme-fg", report);
  var currentType = win.layout && win.layout.type;
  var layoutType = studioState.layoutChoice(true, currentType);
  var align = studioState.readChoice("prop-align", studioState.alignments, win.layout && win.layout.align);
  var orientation = studioState.readChoice("prop-orientation", studioState.orientations, win.orientation);
  var media = { ok: true, empty: true };
  if (!text) {
    if (report) studioState.message("The window title is required.");
    return false;
  }
  if (!width.ok || !height.ok || !bg.ok || !fg.ok || !themeBg.ok || !themeFg.ok) return false;
  if (width.empty || height.empty) {
    if (report) studioState.message("Window width and height are required.");
    return false;
  }
  if (layoutType !== "center") {
    media = studioState.readLayoutMedia("prop-layout-media", report);
    if (!media.ok) return false;
  }
  win.title = text;
  win.width = width.value;
  win.height = height.value;
  studioState.assignOptional(win, "backgroundColor", bg);
  studioState.assignOptional(win, "foregroundColor", fg);
  if (!win.layout || typeof win.layout !== "object" || Array.isArray(win.layout)) {
    win.layout = { type: "vertical", children: [] };
  }
  studioState.applyLayout(win, layoutType, !!dom.getChecked("prop-spread"), align, media);
  studioState.assignTrue(win, "fullscreen", !!dom.getChecked("prop-fullscreen"));
  studioState.assignDefaultTrue(win, "status", !!dom.getChecked("prop-status"));
  studioState.assignChoice(win, "orientation", orientation);
  studioState.applyTheme(themeBg, themeFg);
  return true;
};

studioState.commitProps = function(report) {
  var id;
  var node;
  var list;
  if (studioState.showingMenuFile && studioState.showingMenuFile()) return false;
  if (!studioState.ui || !studioState.ui.ui || !studioState.ui.ui.window || !studioState.ui.ui.window.layout) {
    if (report) studioState.message("This project has no window layout.");
    return false;
  }
  if (!studioState.selectedPath.length) {
    if (studioState.uiPartState && studioState.uiPartState.fragment) return true;
    return studioState.commitWindow(report);
  }
  node = studioState.nodeAt(studioState.selectedPath);
  if (node === undefined) return false;
  if (typeof node === "string") {
    id = studioState.trim(dom.getValue("prop-id"));
    list = studioState.parentList(studioState.selectedPath);
    if (!id || !list) {
      if (report) studioState.message("A link id is required.");
      return false;
    }
    list[studioState.pathSlot(studioState.selectedPath[studioState.selectedPath.length - 1])] = id;
    return true;
  }
  id = studioState.trim(dom.getValue("prop-id"));
  if (!id) {
    if (report) studioState.message("An id is required.");
    return false;
  }
  if (id !== node.id && studioState.usedIds()[id]) {
    if (report) studioState.message("That id is already used.");
    return false;
  }
  if (!studioState.applyCommon(node, report)) return false;
  if (id !== node.id) {
    studioState.renameLinks(studioState.layoutChildren(), node.id, id);
    studioState.noteUiIdRename(node.id, id);
    node.id = id;
  }
  return true;
};

studioState.fillMenuProperties = function() {
  var node = studioState.menuAt ? studioState.menuAt(studioState.selectedPath) : null;
  var submenu;
  var action = "";
  studioState.quiet++;
  try {
    studioState.clearProps();
    if (!node || typeof node !== "object") return;
    submenu = studioState.menuContainer(node) && studioState.selectedPath.length > 1;
    if (dom.setText) {
      dom.setText("prop-text", "Text");
      dom.setText("prop-clicked", "Message");
    }
    if (studioState.selectedPath.length === 1 && !submenu) {
      dom.setValue("prop-label", typeof node.label === "string" ? node.label : "");
      studioState.showPropFields(["prop-label"]);
      return;
    }
    dom.setValue("prop-text", typeof node.text === "string" ? node.text : "");
    if (submenu) {
      studioState.showPropFields(["prop-text"]);
      return;
    }
    dom.setValue("prop-clicked", typeof node.message === "string" ? node.message : "");
    if (node.action && typeof node.action === "object" && typeof node.action["function"] === "string") {
      action = node.action["function"];
    }
    dom.setValue("prop-action-fn", action);
    studioState.showPropFields(["prop-text", "prop-clicked", "prop-action-fn"]);
  } finally {
    studioState.quiet--;
  }
};

studioState.menuGroupTaken = function(list, group, text, skip) {
  var i;
  var item;
  if (!list || !group) return false;
  for (i = 0; i < list.length; i++) {
    if (i === skip) continue;
    item = list[i];
    if (!item || item.group !== group || item.text !== text) continue;
    return true;
  }
  return false;
};

studioState.commitMenu = function(report) {
  var path = studioState.selectedPath ? studioState.selectedPath.slice() : [];
  var node = studioState.menuAt ? studioState.menuAt(path) : null;
  var list;
  var text;
  var message;
  var label;
  var action;
  var submenu;
  if (!node || typeof node !== "object" || !path.length) return false;
  submenu = studioState.menuContainer(node) && path.length > 1;
  if (path.length === 1 && !submenu) {
    label = studioState.trim(dom.getValue("prop-label"));
    if (!label) {
      if (report) studioState.message("The menu label is required.");
      return false;
    }
    node.label = label;
    return true;
  }
  text = studioState.trim(dom.getValue("prop-text"));
  if (!text) {
    if (report) studioState.message("The item text is required.");
    return false;
  }
  if (submenu) {
    node.text = text;
    return true;
  }
  message = studioState.trim(dom.getValue("prop-clicked"));
  if (!message) {
    if (report) studioState.message("The item message is required.");
    return false;
  }
  action = studioState.readActionFunction("prop-action-fn", report);
  if (!action.ok) return false;
  list = studioState.menuParentList(path);
  if (node.group && studioState.menuGroupTaken(list, node.group, text, path[path.length - 1])) {
    if (report) studioState.message("That choice is already in the group.");
    return false;
  }
  node.text = text;
  node.message = message;
  if (action.empty) delete node.action;
  else {
    if (!node.action || typeof node.action !== "object" || Object.prototype.toString.call(node.action) === "[object Array]") {
      node.action = {};
    }
    node.action["function"] = action.fn;
  }
  return true;
};

studioState.propsEdited = function() {
  var before;
  if (studioState.quiet || studioState.restoring) return;
  studioState.paintColorSwatches();
  studioState.paintIconPreview();
  if (studioState.showingMenuFile && studioState.showingMenuFile()) {
    if (!studioState.selectedPath || !studioState.selectedPath.length) return;
    before = studioState.beginChange();
    if (studioState.commitMenu(false)) studioState.syncMenuBaseline();
    studioState.finishChange(before);
    studioState.refreshOutline();
    return;
  }
  if (!studioState.ui || !studioState.ui.ui || !studioState.ui.ui.window) return;
  if (studioState.uiPartState && studioState.uiPartState.fragment && !studioState.selectedPath.length) return;
  before = studioState.beginChange();
  studioState.commitProps(false);
  studioState.finishChange(before);
  studioState.refreshOutline();
};

studio.propsEdited = studioState.propsEdited;

studio.colorEdited = studioState.propsEdited;

studio.pickSwatch = studioState.pickSwatch;
