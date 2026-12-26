function StudioGraphicsDocument() {
  var numberKeys = [
    "x", "y", "z", "rotation", "rotationX", "rotationY", "rotationZ",
    "scaleX", "scaleY", "scaleZ", "width", "height", "depth",
    "anchorX", "anchorY", "targetX", "targetY", "targetZ", "fov"
  ];
  var self = this;

  this.isObject = function(value) {
    return !!value && Object.prototype.toString.call(value) === "[object Object]";
  };

  this.isArray = function(value) {
    return Object.prototype.toString.call(value) === "[object Array]";
  };

  this.normalizeResource = function(relativePath) {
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

  this.resolveResource = function(currentResource, relativePath) {
    var current = self.normalizeResource(currentResource);
    var slash;
    var parent;
    var combined;
    if (current.error) return current;
    slash = current.path.lastIndexOf("/");
    parent = slash === -1 ? "" : current.path.substring(0, slash);
    combined = parent === "" ? relativePath : parent + "/" + relativePath;
    return self.normalizeResource(combined);
  };

  this.componentPathError = function(path) {
    if (typeof path !== "string" || path === "") return "A component file is required.";
    if (path.charAt(0) === "/" || path.charAt(0) === "\\" || /^[A-Za-z]:/.test(path)) {
      return "The component path must stay inside the project.";
    }
    if (path.indexOf("\\") !== -1) return "The component path must use /.";
    return "";
  };

  this.graphicsValueError = function(key, value) {
    var i;
    for (i = 0; i < numberKeys.length; i++) {
      if (numberKeys[i] === key) {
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

  this.copyGraphicsFields = function(target, source, keys) {
    var i;
    var key;
    var error;
    for (i = 0; i < keys.length; i++) {
      key = keys[i];
      if (!Object.prototype.hasOwnProperty.call(source, key)) continue;
      error = self.graphicsValueError(key, source[key]);
      if (error) return error;
      if (key === "shape" && source[key] !== "box") return "shape must be \"box\".";
      target[key] = source[key];
    }
    return "";
  };

  this.mergeGraphics = function(component, instance, overrideKeys) {
    var description;
    var error;
    var componentKeys;
    if (!self.isObject(component)) return { error: "Component file must be an object." };
    if (component.kind !== "sprite" && component.kind !== "mesh") {
      return { error: "Component kind must be \"sprite\" or \"mesh\"." };
    }
    if (!self.isObject(instance) || typeof instance.id !== "string" || instance.id === "") {
      return { error: "A scene object requires a non-empty id." };
    }
    if (typeof instance.component !== "string" || instance.component === "") {
      return { error: "A scene object requires a component." };
    }
    description = { kind: component.kind, id: instance.id };
    componentKeys = ["shape"].concat(overrideKeys, ["anchorX", "anchorY"]);
    error = self.copyGraphicsFields(description, component, componentKeys);
    if (!error) error = self.copyGraphicsFields(description, instance, overrideKeys);
    if (error) return { error: error };
    return { description: description };
  };
}
