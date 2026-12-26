function StudioSceneEditor(stores, services, api, dom, graphicsDoc, sceneDoc) {
  var controls = dom;
  var self = this;

  this.cameraFields = [
    ["scene-cam-x", "x", "Camera x"],
    ["scene-cam-y", "y", "Camera y"],
    ["scene-cam-z", "z", "Camera z"],
    ["scene-cam-tx", "targetX", "Camera target x"],
    ["scene-cam-ty", "targetY", "Camera target y"],
    ["scene-cam-tz", "targetZ", "Camera target z"],
    ["scene-cam-fov", "fov", "Field of view"]
  ];

  this.objectFields = [
    ["scene-x", "x", "X"],
    ["scene-y", "y", "Y"],
    ["scene-z", "z", "Z"],
    ["scene-rotation", "rotation", "Rotation"]
  ];

  this.readScenePath = function(id, report) {
    var text = services.utilities.trim(controls.getValue(id));
    var normalized;
    if (text === "") return { ok: true, empty: true };
    normalized = graphicsDoc.normalizeResource(text);
    if (normalized.error) {
      if (report) services.uiShell.message(normalized.error);
      return { ok: false };
    }
    return { ok: true, empty: false, value: normalized.path };
  };

  this.readOptionalNumber = function(id, label, report) {
    var text = services.utilities.trim(controls.getValue(id));
    var number;
    if (text === "") return { ok: true, empty: true };
    number = Number(text);
    if (typeof number !== "number" || !isFinite(number)) {
      if (report) services.uiShell.message(label + " must be a finite number.");
      return { ok: false };
    }
    return { ok: true, empty: false, value: number };
  };

  this.clearSceneForm = function() {
    var i;
    for (i = 0; i < self.cameraFields.length; i++) controls.setValue(self.cameraFields[i][0], "");
    controls.setValue("scene-id", "");
    controls.setValue("scene-component", "");
    for (i = 0; i < self.objectFields.length; i++) controls.setValue(self.objectFields[i][0], "");
    services.uiShell.setChoices("scene-objects", [], 0);
  };

  this.paintSceneCamera = function() {
    var camera = stores.editor.sceneDoc && stores.editor.sceneDoc.camera ? stores.editor.sceneDoc.camera : {};
    var i;
    var field;
    for (i = 0; i < self.cameraFields.length; i++) {
      field = self.cameraFields[i];
      controls.setValue(field[0], typeof camera[field[1]] === "number" ? String(camera[field[1]]) : "");
    }
  };

  this.paintSceneList = function() {
    var objects = stores.editor.sceneDoc ? stores.editor.sceneDoc.objects : [];
    var labels = [];
    var i;
    if (!objects.length) {
      services.uiShell.setChoices("scene-objects", [], 0);
      return;
    }
    for (i = 0; i < objects.length; i++) labels.push(objects[i].id || "(unnamed)");
    services.uiShell.setChoices("scene-objects", labels, stores.editor.sceneIndex);
  };

  this.paintSceneObject = function() {
    var object = null;
    var i;
    var field;
    if (stores.editor.sceneDoc && stores.editor.sceneIndex >= 0) object = stores.editor.sceneDoc.objects[stores.editor.sceneIndex];
    controls.setValue("scene-id", object ? object.id : "");
    controls.setValue("scene-component", object ? object.component : "");
    for (i = 0; i < self.objectFields.length; i++) {
      field = self.objectFields[i];
      controls.setValue(field[0], object && typeof object[field[1]] === "number" ? String(object[field[1]]) : "");
    }
  };

  this.paintScene = function() {
    var parsed;
    stores.shell.quiet++;
    try {
      if (!stores.editor.scenePath) {
        stores.editor.sceneDoc = null;
        stores.editor.sceneIndex = -1;
        controls.setText("scene-path", "No scene");
        self.clearSceneForm();
        return;
      }
      controls.setText("scene-path", stores.editor.scenePath);
      parsed = sceneDoc.parseScene(stores.editor.sceneText);
      if (!parsed.ok) {
        stores.editor.sceneDoc = null;
        stores.editor.sceneIndex = -1;
        self.clearSceneForm();
        services.uiShell.message(parsed.error);
        return;
      }
      stores.editor.sceneDoc = parsed.doc;
      if (!parsed.doc.objects.length) stores.editor.sceneIndex = -1;
      else if (stores.editor.sceneIndex < 0 || stores.editor.sceneIndex >= parsed.doc.objects.length) stores.editor.sceneIndex = 0;
      self.paintSceneCamera();
      self.paintSceneList();
      self.paintSceneObject();
    } finally {
      stores.shell.quiet--;
    }
  };

  this.readSceneForm = function(report) {
    var doc = services.historySnapshot.cloneData(stores.editor.sceneDoc);
    var camera = {};
    var i;
    var field;
    var reading;
    var object;
    var clean;
    var id;
    var componentError;
    for (i = 0; i < self.cameraFields.length; i++) {
      field = self.cameraFields[i];
      reading = self.readOptionalNumber(field[0], field[2], report);
      if (!reading.ok) return { ok: false };
      if (!reading.empty) camera[field[1]] = reading.value;
    }
    if (services.utilities.keysOf(camera).length) doc.camera = camera;
    else delete doc.camera;
    if (stores.editor.sceneIndex >= 0 && doc.objects[stores.editor.sceneIndex]) {
      object = doc.objects[stores.editor.sceneIndex];
      id = services.utilities.trim(controls.getValue("scene-id"));
      if (!id) {
        if (report) services.uiShell.message("An id is required.");
        return { ok: false };
      }
      for (i = 0; i < doc.objects.length; i++) {
        if (i !== stores.editor.sceneIndex && doc.objects[i].id === id) {
          if (report) services.uiShell.message("That id is already used.");
          return { ok: false };
        }
      }
      componentError = graphicsDoc.componentPathError(services.utilities.trim(controls.getValue("scene-component")));
      if (componentError) {
        if (report) services.uiShell.message(componentError);
        return { ok: false };
      }
      clean = { id: id, component: services.utilities.trim(controls.getValue("scene-component")) };
      graphicsDoc.copyGraphicsFields(clean, object, ["rotationX", "rotationY", "rotationZ", "width", "height", "depth", "color", "circle", "image"]);
      for (i = 0; i < self.objectFields.length; i++) {
        field = self.objectFields[i];
        reading = self.readOptionalNumber(field[0], field[2], report);
        if (!reading.ok) return { ok: false };
        if (!reading.empty) clean[field[1]] = reading.value;
      }
      doc.objects[stores.editor.sceneIndex] = clean;
    }
    return { ok: true, doc: doc };
  };

  this.loadScene = function(path) {
    if (!services.uiShell.needProject()) return;
    stores.shell.busy = true;
    api.workspace.read(stores.workspace.project, path).then(function(text) {
      stores.shell.busy = false;
      stores.editor.scenePath = path;
      stores.editor.sceneText = text;
      stores.editor.sceneIndex = 0;
      if (typeof stores.editor.backSceneIndex === "number") {
        stores.editor.sceneIndex = stores.editor.backSceneIndex;
        stores.editor.backSceneIndex = null;
      }
      services.uiShell.showPage("scene");
      self.paintScene();
    }, function(error) {
      stores.shell.busy = false;
      stores.editor.backSceneIndex = null;
      stores.editor.backTarget = "";
      services.uiShell.problem(error);
    });
  };

  this.sceneEdited = function() {
    var reading;
    var text;
    var before;
    var previousId = "";
    var nextId = "";
    if (stores.shell.quiet || stores.editor.restoring || !stores.editor.scenePath || !stores.editor.sceneDoc) return;
    if (stores.editor.sceneIndex >= 0 && stores.editor.sceneDoc.objects[stores.editor.sceneIndex]) {
      previousId = stores.editor.sceneDoc.objects[stores.editor.sceneIndex].id;
    }
    reading = self.readSceneForm(true);
    if (!reading.ok) {
      self.paintScene();
      return;
    }
    text = sceneDoc.formatScene(reading.doc);
    if (stores.editor.sceneIndex >= 0 && reading.doc.objects[stores.editor.sceneIndex]) {
      nextId = reading.doc.objects[stores.editor.sceneIndex].id;
    }
    if (text === stores.editor.sceneText) {
      stores.editor.sceneDoc = reading.doc;
      if (previousId !== nextId) self.paintSceneList();
      return;
    }
    before = services.historySnapshot.beginChange();
    stores.editor.sceneDoc = reading.doc;
    stores.editor.sceneText = text;
    services.historyController.finishChange(before);
    if (previousId !== nextId) self.paintSceneList();
  };

  this.sceneObjectChosen = function() {
    var index;
    if (stores.shell.quiet || stores.editor.restoring || !stores.editor.sceneDoc) return;
    if (!stores.editor.sceneDoc.objects.length) {
      stores.editor.sceneIndex = -1;
      if (services.visitHistory && services.visitHistory.noteSceneSelection) services.visitHistory.noteSceneSelection();
      return;
    }
    index = controls.getSelectedIndex("scene-objects");
    if (index < 0 || index >= stores.editor.sceneDoc.objects.length) index = 0;
    stores.editor.sceneIndex = index;
    stores.shell.quiet++;
    try {
      self.paintSceneObject();
    } finally {
      stores.shell.quiet--;
    }
    if (services.visitHistory && services.visitHistory.noteSceneSelection) services.visitHistory.noteSceneSelection();
  };

  this.sceneAddObject = function() {
    var before;
    var used = {};
    var i;
    var number;
    var id;
    if (stores.shell.quiet || stores.editor.restoring || !stores.editor.scenePath || !stores.editor.sceneDoc) return;
    for (i = 0; i < stores.editor.sceneDoc.objects.length; i++) used[stores.editor.sceneDoc.objects[i].id] = true;
    number = stores.editor.sceneDoc.objects.length + 1;
    id = "object" + number;
    while (used[id]) {
      number += 1;
      id = "object" + number;
    }
    before = services.historySnapshot.beginChange();
    stores.editor.sceneDoc.objects.push({ id: id, component: "sprite.component" });
    stores.editor.sceneIndex = stores.editor.sceneDoc.objects.length - 1;
    stores.editor.sceneText = sceneDoc.formatScene(stores.editor.sceneDoc);
    services.historyController.finishChange(before);
    self.paintScene();
  };

  this.sceneRemoveObject = function() {
    var before;
    if (stores.shell.quiet || stores.editor.restoring || !stores.editor.scenePath || !stores.editor.sceneDoc) return;
    if (stores.editor.sceneIndex < 0 || !stores.editor.sceneDoc.objects.length) return;
    before = services.historySnapshot.beginChange();
    stores.editor.sceneDoc.objects.splice(stores.editor.sceneIndex, 1);
    if (!stores.editor.sceneDoc.objects.length) stores.editor.sceneIndex = -1;
    else if (stores.editor.sceneIndex >= stores.editor.sceneDoc.objects.length) {
      stores.editor.sceneIndex = stores.editor.sceneDoc.objects.length - 1;
    }
    stores.editor.sceneText = sceneDoc.formatScene(stores.editor.sceneDoc);
    services.historyController.finishChange(before);
    self.paintScene();
  };
}
