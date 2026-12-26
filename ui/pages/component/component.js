function StudioComponentEditor(stores, services, api, dom, componentDoc) {
  var controls = dom;
  var self = this;

  this.numberFields = [
    ["component-width", "width", "Width"],
    ["component-height", "height", "Height"],
    ["component-depth", "depth", "Depth"],
    ["component-anchor-x", "anchorX", "Anchor x"],
    ["component-anchor-y", "anchorY", "Anchor y"]
  ];

  this.fieldIds = [
    "component-shape", "component-width", "component-height", "component-depth",
    "component-color", "component-circle", "component-image",
    "component-anchor-x", "component-anchor-y"
  ];

  this.componentKind = function() {
    return controls.getSelectedIndex("component-kind") === 1 ? "mesh" : "sprite";
  };

  this.showComponentFields = function(kind) {
    var shown = {};
    var ids = componentDoc.fieldsFor(kind);
    var i;
    for (i = 0; i < ids.length; i++) shown[ids[i]] = true;
    controls.suspendLayout();
    try {
      for (i = 0; i < self.fieldIds.length; i++) {
        controls.setVisible(self.fieldIds[i], !!shown[self.fieldIds[i]]);
      }
    } finally {
      controls.resumeLayout();
    }
  };

  this.clearComponentForm = function() {
    var i;
    controls.setOptions("component-kind", ["sprite", "mesh"], 0);
    controls.setValue("component-shape", "");
    for (i = 0; i < self.numberFields.length; i++) {
      controls.setValue(self.numberFields[i][0], "");
    }
    controls.setValue("component-color", "");
    controls.setChecked("component-circle", false);
    controls.setValue("component-image", "");
    self.showComponentFields("sprite");
  };

  this.paintComponent = function() {
    var parsed;
    var doc;
    var i;
    var field;
    stores.shell.quiet++;
    try {
      if (!stores.editor.componentPath) {
        stores.editor.componentDoc = null;
        stores.editor.componentPrefab = false;
        controls.setText("component-path", "No component");
        self.clearComponentForm();
        return;
      }
      controls.setText("component-path", stores.editor.componentPath);
      parsed = componentDoc.parse(stores.editor.componentText);
      if (!parsed.ok) {
        stores.editor.componentDoc = null;
        stores.editor.componentPrefab = false;
        self.clearComponentForm();
        services.uiShell.message(parsed.error);
        return;
      }
      stores.editor.componentDoc = parsed.doc;
      stores.editor.componentPrefab = parsed.prefab === true;
      if (stores.editor.componentPrefab) {
        self.clearComponentForm();
        services.uiShell.message("This component is a prefab. Its parts stay in the file.");
        return;
      }
      doc = parsed.doc;
      controls.setOptions("component-kind", ["sprite", "mesh"], doc.kind === "mesh" ? 1 : 0);
      controls.setValue("component-shape", typeof doc.shape === "string" ? doc.shape : "");
      for (i = 0; i < self.numberFields.length; i++) {
        field = self.numberFields[i];
        controls.setValue(field[0], typeof doc[field[1]] === "number" ? String(doc[field[1]]) : "");
      }
      controls.setValue("component-color", typeof doc.color === "string" ? doc.color : "");
      controls.setChecked("component-circle", doc.circle === true);
      controls.setValue("component-image", typeof doc.image === "string" ? doc.image : "");
      self.showComponentFields(doc.kind);
    } finally {
      stores.shell.quiet--;
    }
  };

  this.readOptionalColor = function(id, report) {
    var text = services.utilities.trim(controls.getValue(id));
    if (text === "") return { ok: true, empty: true };
    if (!/^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/.test(text)) {
      if (report) services.uiShell.message("Color must be #RRGGBB or #RRGGBBAA.");
      return { ok: false };
    }
    return { ok: true, empty: false, value: text };
  };

  this.readComponentForm = function(report) {
    var doc = { kind: self.componentKind() };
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
    for (i = 0; i < componentDoc.poseKeys.length; i++) {
      key = componentDoc.poseKeys[i];
      if (stores.editor.componentDoc && Object.prototype.hasOwnProperty.call(stores.editor.componentDoc, key)) {
        doc[key] = stores.editor.componentDoc[key];
      }
    }
    if (mesh) {
      shape = services.utilities.trim(controls.getValue("component-shape"));
      if (shape) {
        if (shape !== "box") {
          if (report) services.uiShell.message("shape must be \"box\".");
          return { ok: false };
        }
        doc.shape = shape;
      }
    }
    for (i = 0; i < self.numberFields.length; i++) {
      field = self.numberFields[i];
      if (!allowed[field[1]]) continue;
      reading = services.sceneEditor.readOptionalNumber(field[0], field[2], report);
      if (!reading.ok) return { ok: false };
      if (!reading.empty) doc[field[1]] = reading.value;
    }
    reading = self.readOptionalColor("component-color", report);
    if (!reading.ok) return { ok: false };
    if (!reading.empty) doc.color = reading.value;
    if (!mesh && controls.getChecked("component-circle")) doc.circle = true;
    if (!mesh) {
      image = services.utilities.trim(controls.getValue("component-image"));
      if (image) doc.image = image;
    }
    return { ok: true, doc: doc };
  };

  this.loadComponent = function(path) {
    if (!services.uiShell.needProject()) return;
    stores.shell.busy = true;
    api.workspace.read(stores.workspace.project, path).then(function(text) {
      stores.shell.busy = false;
      stores.editor.componentPath = path;
      stores.editor.componentText = text;
      services.uiShell.showPage("component");
      self.paintComponent();
    }, function(error) {
      stores.shell.busy = false;
      stores.editor.backTarget = "";
      services.uiShell.problem(error);
    });
  };

  this.componentEdited = function() {
    var reading;
    var text;
    var before;
    if (stores.shell.quiet || stores.editor.restoring || !stores.editor.componentPath || !stores.editor.componentDoc) return;
    if (stores.editor.componentPrefab) return;
    stores.shell.quiet++;
    self.showComponentFields(self.componentKind());
    stores.shell.quiet--;
    reading = self.readComponentForm(true);
    if (!reading.ok) {
      self.paintComponent();
      return;
    }
    text = componentDoc.format(reading.doc);
    if (text === stores.editor.componentText) {
      stores.editor.componentDoc = reading.doc;
      return;
    }
    before = services.historySnapshot.beginChange();
    stores.editor.componentDoc = reading.doc;
    stores.editor.componentText = text;
    services.historyController.finishChange(before);
  };
}
