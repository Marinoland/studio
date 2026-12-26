function StudioSceneDocument(stores, services) {
  var self = this;

  this.blankScene = function() {
    return { objects: [] };
  };

  this.takeSceneObject = function(item) {
    var clean;
    var error;
    var i;
    var child;
    if (!services.graphicsDocument.isObject(item)) return { error: "A scene object must be an object." };
    if (typeof item.id !== "string" || item.id === "") return { error: "A scene object requires a non-empty id." };
    clean = { id: item.id };
    if (typeof item.component === "string" && item.component !== "") {
      error = services.graphicsDocument.componentPathError(item.component);
      if (error) return { error: error };
      clean.component = item.component;
    } else if (services.graphicsDocument.isArray(item.components)) {
      clean.components = JSON.parse(JSON.stringify(item.components));
    } else {
      return { error: "Scene object '" + item.id + "' requires a component." };
    }
    if (item.parent !== undefined) {
      if (typeof item.parent !== "string") return { error: "parent must be a string." };
      clean.parent = item.parent;
    }
    error = services.graphicsDocument.copyGraphicsFields(clean, item, stores.editor.sceneOverrideKeys);
    if (error) return { error: error };
    if (item.children !== undefined) {
      if (!services.graphicsDocument.isArray(item.children)) return { error: "children must be an array." };
      clean.children = [];
      for (i = 0; i < item.children.length; i++) {
        child = self.takeSceneObject(item.children[i]);
        if (child.error) return child;
        clean.children.push(child.object);
      }
    }
    return { object: clean };
  };

  this.parseScene = function(text) {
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
    if (!services.graphicsDocument.isObject(parsed)) return { ok: false, error: "Scene file must be an object." };
    doc = { objects: [] };
    if (parsed.camera !== undefined) {
      if (!services.graphicsDocument.isObject(parsed.camera)) return { ok: false, error: "Scene camera must be an object." };
      camera = {};
      error = services.graphicsDocument.copyGraphicsFields(camera, parsed.camera, stores.editor.cameraKeys);
      if (error) return { ok: false, error: error };
      doc.camera = camera;
    }
    if (parsed.objects !== undefined) {
      if (!services.graphicsDocument.isArray(parsed.objects)) return { ok: false, error: "Scene objects must be an array." };
      for (i = 0; i < parsed.objects.length; i++) {
        taken = self.takeSceneObject(parsed.objects[i]);
        if (taken.error) return { ok: false, error: taken.error };
        doc.objects.push(taken.object);
      }
    }
    return { ok: true, doc: doc };
  };

  this.formatSceneObject = function(source) {
    var clean = { id: source.id };
    var j;
    var key;
    var i;
    if (typeof source.component === "string" && source.component !== "") clean.component = source.component;
    if (services.graphicsDocument.isArray(source.components)) clean.components = source.components;
    if (typeof source.parent === "string") clean.parent = source.parent;
    for (j = 0; j < stores.editor.sceneOverrideKeys.length; j++) {
      key = stores.editor.sceneOverrideKeys[j];
      if (Object.prototype.hasOwnProperty.call(source, key)) clean[key] = source[key];
    }
    if (services.graphicsDocument.isArray(source.children)) {
      clean.children = [];
      for (i = 0; i < source.children.length; i++) {
        clean.children.push(self.formatSceneObject(source.children[i]));
      }
    }
    return clean;
  };

  this.formatScene = function(doc) {
    var out = {};
    var camera = {};
    var objects = [];
    var i;
    var source;
    var key;
    var present;
    if (doc && doc.camera) {
      for (i = 0; i < stores.editor.cameraKeys.length; i++) {
        key = stores.editor.cameraKeys[i];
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
      objects.push(self.formatSceneObject(source[i]));
    }
    out.objects = objects;
    return JSON.stringify(out, null, 2) + "\n";
  };
}
