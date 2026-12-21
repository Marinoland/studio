studioState.scenePath = "";

studioState.sceneText = "";

studioState.sceneDoc = null;

studioState.sceneIndex = -1;

studioState.sceneNumberKeys = [
  "x", "y", "z", "rotation", "rotationX", "rotationY", "rotationZ",
  "scaleX", "scaleY", "scaleZ",
  "width", "height", "depth", "anchorX", "anchorY",
  "targetX", "targetY", "targetZ", "fov"
];

studioState.sceneOverrideKeys = [
  "x", "y", "z", "rotation", "rotationX", "rotationY", "rotationZ",
  "scaleX", "scaleY", "scaleZ",
  "width", "height", "depth", "color", "circle", "image"
];

studioState.cameraKeys = ["x", "y", "z", "targetX", "targetY", "targetZ", "fov"];

studioState.isObject = function(value) {
  return !!value && Object.prototype.toString.call(value) === "[object Object]";
};

studioState.isArray = function(value) {
  return Object.prototype.toString.call(value) === "[object Array]";
};

studioState.normalizeResource = function(relativePath) {
  var slashPath;
  var parts = [];
  var segments;
  var i;
  var segment;
  if (typeof relativePath !== "string" || relativePath === "") {
    return { error: "Resource path must be a non-empty relative path." };
  }
  slashPath = relativePath.replace(/\\/g, "/");
  if (slashPath.charAt(0) === "/" || /^[A-Za-z]:/.test(slashPath)) {
    return { error: "Resource path '" + relativePath + "' must stay inside the project." };
  }
  segments = slashPath.split("/");
  for (i = 0; i < segments.length; i++) {
    segment = segments[i];
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      if (!parts.length) {
        return { error: "Resource path '" + relativePath + "' must stay inside the project." };
      }
      parts.pop();
      continue;
    }
    parts.push(segment);
  }
  if (!parts.length) return { error: "Resource path must be a non-empty relative path." };
  return { path: parts.join("/") };
};

studioState.resolveResource = function(currentResource, relativePath) {
  var current = studioState.normalizeResource(currentResource);
  var slash;
  var parent;
  var combined;
  if (current.error) return current;
  slash = current.path.lastIndexOf("/");
  parent = slash === -1 ? "" : current.path.substring(0, slash);
  combined = parent === "" ? relativePath : parent + "/" + relativePath;
  return studioState.normalizeResource(combined);
};

studioState.componentPathError = function(path) {
  if (typeof path !== "string" || path === "") return "A component file is required.";
  if (path.charAt(0) === "/" || path.charAt(0) === "\\" || /^[A-Za-z]:/.test(path)) {
    return "The component path must stay inside the project.";
  }
  if (path.indexOf("\\") !== -1) return "The component path must use /.";
  return "";
};

studioState.graphicsValueError = function(key, value) {
  var i;
  for (i = 0; i < studioState.sceneNumberKeys.length; i++) {
    if (studioState.sceneNumberKeys[i] === key) {
      if (typeof value !== "number" || !isFinite(value)) return key + " must be a finite number.";
      return "";
    }
  }
  if (key === "color") {
    if (typeof value !== "string" || !/^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/.test(value)) {
      return "color must be #RRGGBB or #RRGGBBAA.";
    }
    return "";
  }
  if (key === "circle") {
    if (typeof value !== "boolean") return "circle must be a boolean.";
    return "";
  }
  if (key === "image" || key === "shape") {
    if (typeof value !== "string") return key + " must be a string.";
    return "";
  }
  return "";
};

studioState.copyGraphicsFields = function(target, source, keys) {
  var i;
  var key;
  var error;
  for (i = 0; i < keys.length; i++) {
    key = keys[i];
    if (!Object.prototype.hasOwnProperty.call(source, key)) continue;
    error = studioState.graphicsValueError(key, source[key]);
    if (error) return error;
    if (key === "shape" && source[key] !== "box") return "shape must be \"box\".";
    target[key] = source[key];
  }
  return "";
};

studioState.mergeGraphics = function(component, instance) {
  var description;
  var error;
  var componentKeys;
  if (!studioState.isObject(component)) return { error: "Component file must be an object." };
  if (component.kind !== "sprite" && component.kind !== "mesh") {
    return { error: "Component kind must be \"sprite\" or \"mesh\"." };
  }
  if (!studioState.isObject(instance) || typeof instance.id !== "string" || instance.id === "") {
    return { error: "A scene object requires a non-empty id." };
  }
  if (typeof instance.component !== "string" || instance.component === "") {
    return { error: "A scene object requires a component." };
  }
  description = { kind: component.kind, id: instance.id };
  componentKeys = ["shape"].concat(studioState.sceneOverrideKeys, ["anchorX", "anchorY"]);
  error = studioState.copyGraphicsFields(description, component, componentKeys);
  if (!error) error = studioState.copyGraphicsFields(description, instance, studioState.sceneOverrideKeys);
  if (error) return { error: error };
  return { description: description };
};

studioState.blankScene = function() {
  return { objects: [] };
};

studioState.takeSceneObject = function(item) {
  var clean;
  var error;
  var i;
  var child;
  if (!studioState.isObject(item)) return { error: "A scene object must be an object." };
  if (typeof item.id !== "string" || item.id === "") return { error: "A scene object requires a non-empty id." };
  clean = { id: item.id };
  if (typeof item.component === "string" && item.component !== "") {
    error = studioState.componentPathError(item.component);
    if (error) return { error: error };
    clean.component = item.component;
  } else if (studioState.isArray(item.components)) {
    clean.components = JSON.parse(JSON.stringify(item.components));
  } else {
    return { error: "Scene object '" + item.id + "' requires a component." };
  }
  if (item.parent !== undefined) {
    if (typeof item.parent !== "string") return { error: "parent must be a string." };
    clean.parent = item.parent;
  }
  error = studioState.copyGraphicsFields(clean, item, studioState.sceneOverrideKeys);
  if (error) return { error: error };
  if (item.children !== undefined) {
    if (!studioState.isArray(item.children)) return { error: "children must be an array." };
    clean.children = [];
    for (i = 0; i < item.children.length; i++) {
      child = studioState.takeSceneObject(item.children[i]);
      if (child.error) return child;
      clean.children.push(child.object);
    }
  }
  return { object: clean };
};

studioState.parseScene = function(text) {
  var parsed;
  var doc;
  var camera;
  var i;
  var taken;
  var error;
  try {
    parsed = JSON.parse(text);
  } catch (parseError) {
    return { ok: false, error: "Scene file is not valid JSON." };
  }
  if (!studioState.isObject(parsed)) return { ok: false, error: "Scene file must be an object." };
  doc = { objects: [] };
  if (parsed.camera !== undefined) {
    if (!studioState.isObject(parsed.camera)) return { ok: false, error: "Scene camera must be an object." };
    camera = {};
    error = studioState.copyGraphicsFields(camera, parsed.camera, studioState.cameraKeys);
    if (error) return { ok: false, error: error };
    doc.camera = camera;
  }
  if (parsed.objects !== undefined) {
    if (!studioState.isArray(parsed.objects)) return { ok: false, error: "Scene objects must be an array." };
    for (i = 0; i < parsed.objects.length; i++) {
      taken = studioState.takeSceneObject(parsed.objects[i]);
      if (taken.error) return { ok: false, error: taken.error };
      doc.objects.push(taken.object);
    }
  }
  return { ok: true, doc: doc };
};

studioState.formatSceneObject = function(source) {
  var clean = { id: source.id };
  var j;
  var key;
  var i;
  if (typeof source.component === "string" && source.component !== "") clean.component = source.component;
  if (studioState.isArray(source.components)) clean.components = source.components;
  if (typeof source.parent === "string") clean.parent = source.parent;
  for (j = 0; j < studioState.sceneOverrideKeys.length; j++) {
    key = studioState.sceneOverrideKeys[j];
    if (Object.prototype.hasOwnProperty.call(source, key)) clean[key] = source[key];
  }
  if (studioState.isArray(source.children)) {
    clean.children = [];
    for (i = 0; i < source.children.length; i++) {
      clean.children.push(studioState.formatSceneObject(source.children[i]));
    }
  }
  return clean;
};

studioState.formatScene = function(doc) {
  var out = {};
  var camera = {};
  var objects = [];
  var i;
  var source;
  var key;
  var present;
  if (doc && doc.camera) {
    for (i = 0; i < studioState.cameraKeys.length; i++) {
      key = studioState.cameraKeys[i];
      if (typeof doc.camera[key] === "number" && isFinite(doc.camera[key])) camera[key] = doc.camera[key];
    }
    present = false;
    for (key in camera) {
      if (Object.prototype.hasOwnProperty.call(camera, key)) present = true;
    }
    if (present) out.camera = camera;
  }
  source = doc && doc.objects ? doc.objects : [];
  for (i = 0; i < source.length; i++) {
    objects.push(studioState.formatSceneObject(source[i]));
  }
  out.objects = objects;
  return JSON.stringify(out, null, 2) + "\n";
};

studioState.readScenePath = function(id, report) {
  var text = studioState.trim(dom.getValue(id));
  var normalized;
  if (text === "") return { ok: true, empty: true };
  normalized = studioState.normalizeResource(text);
  if (normalized.error) {
    if (report) studioState.message(normalized.error);
    return { ok: false };
  }
  return { ok: true, empty: false, value: normalized.path };
};

studioState.readOptionalNumber = function(id, label, report) {
  var text = studioState.trim(dom.getValue(id));
  var number;
  if (text === "") return { ok: true, empty: true };
  number = Number(text);
  if (typeof number !== "number" || !isFinite(number)) {
    if (report) studioState.message(label + " must be a finite number.");
    return { ok: false };
  }
  return { ok: true, empty: false, value: number };
};

studioState.sceneCameraFields = [
  ["scene-cam-x", "x", "Camera x"],
  ["scene-cam-y", "y", "Camera y"],
  ["scene-cam-z", "z", "Camera z"],
  ["scene-cam-tx", "targetX", "Camera target x"],
  ["scene-cam-ty", "targetY", "Camera target y"],
  ["scene-cam-tz", "targetZ", "Camera target z"],
  ["scene-cam-fov", "fov", "Field of view"]
];

studioState.sceneObjectFields = [
  ["scene-x", "x", "X"],
  ["scene-y", "y", "Y"],
  ["scene-z", "z", "Z"],
  ["scene-rotation", "rotation", "Rotation"]
];

studioState.clearSceneForm = function() {
  var i;
  for (i = 0; i < studioState.sceneCameraFields.length; i++) dom.setValue(studioState.sceneCameraFields[i][0], "");
  dom.setValue("scene-id", "");
  dom.setValue("scene-component", "");
  for (i = 0; i < studioState.sceneObjectFields.length; i++) dom.setValue(studioState.sceneObjectFields[i][0], "");
  studioState.setChoices("scene-objects", [], 0);
};

studioState.paintSceneCamera = function() {
  var camera = studioState.sceneDoc && studioState.sceneDoc.camera ? studioState.sceneDoc.camera : {};
  var i;
  var field;
  for (i = 0; i < studioState.sceneCameraFields.length; i++) {
    field = studioState.sceneCameraFields[i];
    dom.setValue(field[0], typeof camera[field[1]] === "number" ? String(camera[field[1]]) : "");
  }
};

studioState.paintSceneList = function() {
  var objects = studioState.sceneDoc ? studioState.sceneDoc.objects : [];
  var labels = [];
  var i;
  if (!objects.length) {
    studioState.setChoices("scene-objects", [], 0);
    return;
  }
  for (i = 0; i < objects.length; i++) labels.push(objects[i].id || "(unnamed)");
  studioState.setChoices("scene-objects", labels, studioState.sceneIndex);
};

studioState.paintSceneObject = function() {
  var object = null;
  var i;
  var field;
  if (studioState.sceneDoc && studioState.sceneIndex >= 0) object = studioState.sceneDoc.objects[studioState.sceneIndex];
  dom.setValue("scene-id", object ? object.id : "");
  dom.setValue("scene-component", object ? object.component : "");
  for (i = 0; i < studioState.sceneObjectFields.length; i++) {
    field = studioState.sceneObjectFields[i];
    dom.setValue(field[0], object && typeof object[field[1]] === "number" ? String(object[field[1]]) : "");
  }
};

studioState.paintScene = function() {
  var parsed;
  studioState.quiet++;
  try {
    if (!studioState.scenePath) {
      studioState.sceneDoc = null;
      studioState.sceneIndex = -1;
      dom.setText("scene-path", "No scene");
      studioState.clearSceneForm();
      return;
    }
    dom.setText("scene-path", studioState.scenePath);
    parsed = studioState.parseScene(studioState.sceneText);
    if (!parsed.ok) {
      studioState.sceneDoc = null;
      studioState.sceneIndex = -1;
      studioState.clearSceneForm();
      studioState.message(parsed.error);
      return;
    }
    studioState.sceneDoc = parsed.doc;
    if (!parsed.doc.objects.length) studioState.sceneIndex = -1;
    else if (studioState.sceneIndex < 0 || studioState.sceneIndex >= parsed.doc.objects.length) studioState.sceneIndex = 0;
    studioState.paintSceneCamera();
    studioState.paintSceneList();
    studioState.paintSceneObject();
  } finally {
    studioState.quiet--;
  }
};

studioState.readSceneForm = function(report) {
  var doc = studioState.cloneData(studioState.sceneDoc);
  var camera = {};
  var i;
  var field;
  var reading;
  var object;
  var clean;
  var id;
  var componentError;
  for (i = 0; i < studioState.sceneCameraFields.length; i++) {
    field = studioState.sceneCameraFields[i];
    reading = studioState.readOptionalNumber(field[0], field[2], report);
    if (!reading.ok) return { ok: false };
    if (!reading.empty) camera[field[1]] = reading.value;
  }
  if (studioState.keysOf(camera).length) doc.camera = camera;
  else delete doc.camera;
  if (studioState.sceneIndex >= 0 && doc.objects[studioState.sceneIndex]) {
    object = doc.objects[studioState.sceneIndex];
    id = studioState.trim(dom.getValue("scene-id"));
    if (!id) {
      if (report) studioState.message("An id is required.");
      return { ok: false };
    }
    for (i = 0; i < doc.objects.length; i++) {
      if (i !== studioState.sceneIndex && doc.objects[i].id === id) {
        if (report) studioState.message("That id is already used.");
        return { ok: false };
      }
    }
    componentError = studioState.componentPathError(studioState.trim(dom.getValue("scene-component")));
    if (componentError) {
      if (report) studioState.message(componentError);
      return { ok: false };
    }
    clean = { id: id, component: studioState.trim(dom.getValue("scene-component")) };
    studioState.copyGraphicsFields(clean, object, ["rotationX", "rotationY", "rotationZ", "width", "height", "depth", "color", "circle", "image"]);
    for (i = 0; i < studioState.sceneObjectFields.length; i++) {
      field = studioState.sceneObjectFields[i];
      reading = studioState.readOptionalNumber(field[0], field[2], report);
      if (!reading.ok) return { ok: false };
      if (!reading.empty) clean[field[1]] = reading.value;
    }
    doc.objects[studioState.sceneIndex] = clean;
  }
  return { ok: true, doc: doc };
};

studioState.loadScene = function(path) {
  if (!studioState.needProject()) return;
  studioState.busy = true;
  api.workspace.read(studioState.project, path).then(function(text) {
    studioState.busy = false;
    studioState.scenePath = path;
    studioState.sceneText = text;
    studioState.sceneIndex = 0;
    if (typeof studioState.backSceneIndex === "number") {
      studioState.sceneIndex = studioState.backSceneIndex;
      studioState.backSceneIndex = null;
    }
    studioState.showPage("scene");
    studioState.paintScene();
  }, function(error) {
    studioState.busy = false;
    studioState.backSceneIndex = null;
    studioState.backTarget = "";
    studioState.problem(error);
  });
};

studio.sceneEdited = function() {
  var reading;
  var text;
  var before;
  var previousId = "";
  var nextId = "";
  if (studioState.quiet || studioState.restoring || !studioState.scenePath || !studioState.sceneDoc) return;
  if (studioState.sceneIndex >= 0 && studioState.sceneDoc.objects[studioState.sceneIndex]) {
    previousId = studioState.sceneDoc.objects[studioState.sceneIndex].id;
  }
  reading = studioState.readSceneForm(true);
  if (!reading.ok) {
    studioState.paintScene();
    return;
  }
  text = studioState.formatScene(reading.doc);
  if (studioState.sceneIndex >= 0 && reading.doc.objects[studioState.sceneIndex]) {
    nextId = reading.doc.objects[studioState.sceneIndex].id;
  }
  if (text === studioState.sceneText) {
    studioState.sceneDoc = reading.doc;
    if (previousId !== nextId) studioState.paintSceneList();
    return;
  }
  before = studioState.beginChange();
  studioState.sceneDoc = reading.doc;
  studioState.sceneText = text;
  studioState.finishChange(before);
  if (previousId !== nextId) studioState.paintSceneList();
};

studio.sceneObjectChosen = function() {
  var index;
  if (studioState.quiet || studioState.restoring || !studioState.sceneDoc) return;
  if (!studioState.sceneDoc.objects.length) {
    studioState.sceneIndex = -1;
    if (studioState.noteSceneSelection) studioState.noteSceneSelection();
    return;
  }
  index = dom.getSelectedIndex("scene-objects");
  if (index < 0 || index >= studioState.sceneDoc.objects.length) index = 0;
  studioState.sceneIndex = index;
  studioState.quiet++;
  try {
    studioState.paintSceneObject();
  } finally {
    studioState.quiet--;
  }
  if (studioState.noteSceneSelection) studioState.noteSceneSelection();
};

studio.sceneAddObject = function() {
  var before;
  var used = {};
  var i;
  var number;
  var id;
  if (studioState.quiet || studioState.restoring || !studioState.scenePath || !studioState.sceneDoc) return;
  for (i = 0; i < studioState.sceneDoc.objects.length; i++) used[studioState.sceneDoc.objects[i].id] = true;
  number = studioState.sceneDoc.objects.length + 1;
  id = "object" + number;
  while (used[id]) {
    number += 1;
    id = "object" + number;
  }
  before = studioState.beginChange();
  studioState.sceneDoc.objects.push({ id: id, component: "sprite.component" });
  studioState.sceneIndex = studioState.sceneDoc.objects.length - 1;
  studioState.sceneText = studioState.formatScene(studioState.sceneDoc);
  studioState.finishChange(before);
  studioState.paintScene();
};

studio.sceneRemoveObject = function() {
  var before;
  if (studioState.quiet || studioState.restoring || !studioState.scenePath || !studioState.sceneDoc) return;
  if (studioState.sceneIndex < 0 || !studioState.sceneDoc.objects.length) return;
  before = studioState.beginChange();
  studioState.sceneDoc.objects.splice(studioState.sceneIndex, 1);
  if (!studioState.sceneDoc.objects.length) studioState.sceneIndex = -1;
  else if (studioState.sceneIndex >= studioState.sceneDoc.objects.length) {
    studioState.sceneIndex = studioState.sceneDoc.objects.length - 1;
  }
  studioState.sceneText = studioState.formatScene(studioState.sceneDoc);
  studioState.finishChange(before);
  studioState.paintScene();
};
