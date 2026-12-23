studioState.componentPath = "";

studioState.componentText = "";

studioState.componentDoc = null;

studioState.componentFields = ["shape", "width", "height", "depth", "color", "circle", "image", "anchorX", "anchorY"];
studioState.componentPoseKeys = ["x", "y", "z", "rotation", "rotationX", "rotationY", "rotationZ"];

studioState.blankComponent = function() {
  return { kind: "sprite", width: 32, height: 32, color: "#ffffff" };
};

studioState.parseComponent = function(text) {
  var parsed;
  var doc;
  var error;
  var keys;
  var i;
  try {
    parsed = JSON.parse(text);
  } catch (parseError) {
    return { ok: false, error: "Component file is not valid JSON." };
  }
  if (!studioState.isObject(parsed)) return { ok: false, error: "Component file must be an object." };
  if (studioState.isArray(parsed.components) && parsed.kind === undefined) {
    return { ok: true, doc: parsed, prefab: true };
  }
  if (parsed.kind !== "sprite" && parsed.kind !== "mesh") {
    return { ok: false, error: "Component kind must be \"sprite\" or \"mesh\"." };
  }
  doc = { kind: parsed.kind };
  keys = studioState.componentFields.concat(studioState.componentPoseKeys);
  error = studioState.copyGraphicsFields(doc, parsed, keys);
  if (error) return { ok: false, error: error };
  for (i = 0; i < studioState.componentPoseKeys.length; i++) {
    if (Object.prototype.hasOwnProperty.call(parsed, studioState.componentPoseKeys[i])) {
      doc[studioState.componentPoseKeys[i]] = parsed[studioState.componentPoseKeys[i]];
    }
  }
  return { ok: true, doc: doc };
};

studioState.formatComponent = function(doc) {
  var out;
  if (doc && studioState.isArray(doc.components)) {
    return JSON.stringify(doc, null, 2) + "\n";
  }
  out = { kind: doc && doc.kind === "mesh" ? "mesh" : "sprite" };
  var keys = ["shape", "width", "height", "depth", "color", "circle", "image", "anchorX", "anchorY"];
  var i;
  var key;
  keys = keys.concat(studioState.componentPoseKeys);
  for (i = 0; i < keys.length; i++) {
    key = keys[i];
    if (doc && Object.prototype.hasOwnProperty.call(doc, key)) out[key] = doc[key];
  }
  return JSON.stringify(out, null, 2) + "\n";
};

studioState.componentNumberFields = [
  ["component-width", "width", "Width"],
  ["component-height", "height", "Height"],
  ["component-depth", "depth", "Depth"],
  ["component-anchor-x", "anchorX", "Anchor x"],
  ["component-anchor-y", "anchorY", "Anchor y"]
];

studioState.componentFieldIds = [
  "component-shape", "component-width", "component-height", "component-depth",
  "component-color", "component-circle", "component-image",
  "component-anchor-x", "component-anchor-y"
];

studioState.componentKind = function() {
  return dom.getSelectedIndex("component-kind") === 1 ? "mesh" : "sprite";
};

studioState.componentFieldsFor = function(kind) {
  if (kind === "mesh") {
    return [
      "component-shape", "component-width", "component-height",
      "component-depth", "component-color"
    ];
  }
  return [
    "component-width", "component-height", "component-color",
    "component-circle", "component-image",
    "component-anchor-x", "component-anchor-y"
  ];
};

studioState.showComponentFields = function(kind) {
  var shown = {};
  var ids = studioState.componentFieldsFor(kind);
  var i;
  for (i = 0; i < ids.length; i++) shown[ids[i]] = true;
  dom.suspendLayout();
  try {
    for (i = 0; i < studioState.componentFieldIds.length; i++) {
      dom.setVisible(studioState.componentFieldIds[i], !!shown[studioState.componentFieldIds[i]]);
    }
  } finally {
    dom.resumeLayout();
  }
};

studioState.clearComponentForm = function() {
  var i;
  dom.setOptions("component-kind", ["sprite", "mesh"], 0);
  dom.setValue("component-shape", "");
  for (i = 0; i < studioState.componentNumberFields.length; i++) {
    dom.setValue(studioState.componentNumberFields[i][0], "");
  }
  dom.setValue("component-color", "");
  dom.setChecked("component-circle", false);
  dom.setValue("component-image", "");
  studioState.showComponentFields("sprite");
};

studioState.paintComponent = function() {
  var parsed;
  var doc;
  var i;
  var field;
  studioState.quiet++;
  try {
    if (!studioState.componentPath) {
      studioState.componentDoc = null;
      studioState.componentPrefab = false;
      dom.setText("component-path", "No component");
      studioState.clearComponentForm();
      return;
    }
    dom.setText("component-path", studioState.componentPath);
    parsed = studioState.parseComponent(studioState.componentText);
    if (!parsed.ok) {
      studioState.componentDoc = null;
      studioState.componentPrefab = false;
      studioState.clearComponentForm();
      studioState.message(parsed.error);
      return;
    }
    studioState.componentDoc = parsed.doc;
    studioState.componentPrefab = parsed.prefab === true;
    if (studioState.componentPrefab) {
      studioState.clearComponentForm();
      studioState.message("This component is a prefab. Its parts stay in the file.");
      return;
    }
    doc = parsed.doc;
    dom.setOptions("component-kind", ["sprite", "mesh"], doc.kind === "mesh" ? 1 : 0);
    dom.setValue("component-shape", typeof doc.shape === "string" ? doc.shape : "");
    for (i = 0; i < studioState.componentNumberFields.length; i++) {
      field = studioState.componentNumberFields[i];
      dom.setValue(field[0], typeof doc[field[1]] === "number" ? String(doc[field[1]]) : "");
    }
    dom.setValue("component-color", typeof doc.color === "string" ? doc.color : "");
    dom.setChecked("component-circle", doc.circle === true);
    dom.setValue("component-image", typeof doc.image === "string" ? doc.image : "");
    studioState.showComponentFields(doc.kind);
  } finally {
    studioState.quiet--;
  }
};

studioState.readOptionalColor = function(id, report) {
  var text = studioState.trim(dom.getValue(id));
  if (text === "") return { ok: true, empty: true };
  if (!/^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/.test(text)) {
    if (report) studioState.message("Color must be #RRGGBB or #RRGGBBAA.");
    return { ok: false };
  }
  return { ok: true, empty: false, value: text };
};

studioState.readComponentForm = function(report) {
  var doc = { kind: studioState.componentKind() };
  var mesh = doc.kind === "mesh";
  var allowed = mesh
    ? { width: true, height: true, depth: true }
    : { width: true, height: true, anchorX: true, anchorY: true };
  var i;
  var field;
  var reading;
  var shape;
  var image;
  var key;
  for (i = 0; i < studioState.componentPoseKeys.length; i++) {
    key = studioState.componentPoseKeys[i];
    if (studioState.componentDoc && Object.prototype.hasOwnProperty.call(studioState.componentDoc, key)) {
      doc[key] = studioState.componentDoc[key];
    }
  }
  if (mesh) {
    shape = studioState.trim(dom.getValue("component-shape"));
    if (shape) {
      if (shape !== "box") {
        if (report) studioState.message("shape must be \"box\".");
        return { ok: false };
      }
      doc.shape = shape;
    }
  }
  for (i = 0; i < studioState.componentNumberFields.length; i++) {
    field = studioState.componentNumberFields[i];
    if (!allowed[field[1]]) continue;
    reading = studioState.readOptionalNumber(field[0], field[2], report);
    if (!reading.ok) return { ok: false };
    if (!reading.empty) doc[field[1]] = reading.value;
  }
  reading = studioState.readOptionalColor("component-color", report);
  if (!reading.ok) return { ok: false };
  if (!reading.empty) doc.color = reading.value;
  if (!mesh && dom.getChecked("component-circle")) doc.circle = true;
  if (!mesh) {
    image = studioState.trim(dom.getValue("component-image"));
    if (image) doc.image = image;
  }
  return { ok: true, doc: doc };
};

studioState.loadComponent = function(path) {
  if (!studioState.needProject()) return;
  studioState.busy = true;
  api.workspace.read(studioState.project, path).then(function(text) {
    studioState.busy = false;
    studioState.componentPath = path;
    studioState.componentText = text;
    studioState.showPage("component");
    studioState.paintComponent();
  }, function(error) {
    studioState.busy = false;
    studioState.backTarget = "";
    studioState.problem(error);
  });
};

studio.componentEdited = function() {
  var reading;
  var text;
  var before;
  if (studioState.quiet || studioState.restoring || !studioState.componentPath || !studioState.componentDoc) return;
  if (studioState.componentPrefab) return;
  studioState.quiet++;
  studioState.showComponentFields(studioState.componentKind());
  studioState.quiet--;
  reading = studioState.readComponentForm(true);
  if (!reading.ok) {
    studioState.paintComponent();
    return;
  }
  text = studioState.formatComponent(reading.doc);
  if (text === studioState.componentText) {
    studioState.componentDoc = reading.doc;
    return;
  }
  before = studioState.beginChange();
  studioState.componentDoc = reading.doc;
  studioState.componentText = text;
  studioState.finishChange(before);
};
