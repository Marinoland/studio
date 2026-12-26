function StudioComponentDocument(graphicsDoc) {
  this.fields = ["shape", "width", "height", "depth", "color", "circle", "image", "anchorX", "anchorY"];
  this.poseKeys = ["x", "y", "z", "rotation", "rotationX", "rotationY", "rotationZ"];
  var self = this;

  this.blank = function() {
    return { kind: "sprite", width: 32, height: 32, color: "#ffffff" };
  };

  this.parse = function(text) {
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
    if (!graphicsDoc.isObject(parsed)) return { ok: false, error: "Component file must be an object." };
    if (graphicsDoc.isArray(parsed.components) && parsed.kind === undefined) {
      return { ok: true, doc: parsed, prefab: true };
    }
    if (parsed.kind !== "sprite" && parsed.kind !== "mesh") {
      return { ok: false, error: "Component kind must be \"sprite\" or \"mesh\"." };
    }
    doc = { kind: parsed.kind };
    keys = self.fields.concat(self.poseKeys);
    error = graphicsDoc.copyGraphicsFields(doc, parsed, keys);
    if (error) return { ok: false, error: error };
    for (i = 0; i < self.poseKeys.length; i++) {
      if (Object.prototype.hasOwnProperty.call(parsed, self.poseKeys[i])) {
        doc[self.poseKeys[i]] = parsed[self.poseKeys[i]];
      }
    }
    return { ok: true, doc: doc };
  };

  this.format = function(doc) {
    var out;
    var keys;
    var i;
    var key;
    if (doc && graphicsDoc.isArray(doc.components)) {
      return JSON.stringify(doc, null, 2) + "\n";
    }
    out = { kind: doc && doc.kind === "mesh" ? "mesh" : "sprite" };
    keys = self.fields.concat(self.poseKeys);
    for (i = 0; i < keys.length; i++) {
      key = keys[i];
      if (doc && Object.prototype.hasOwnProperty.call(doc, key)) out[key] = doc[key];
    }
    return JSON.stringify(out, null, 2) + "\n";
  };

  this.fieldsFor = function(kind) {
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
}
