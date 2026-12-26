function StudioUiTreeLinks(utilities) {
  var isArray = function(value) {
    return Object.prototype.toString.call(value) === "[object Array]";
  };

  this.replaceUiLink = function(doc, id, node) {
    var found = false;
    function walk(value) {
      var keys;
      var k;
      var i;
      var child;
      if (found || !value || typeof value !== "object" || isArray(value)) return;
      keys = utilities.keysOf(value);
      for (k = 0; k < keys.length; k++) {
        if (keys[k] === "children" && isArray(value.children)) {
          for (i = 0; i < value.children.length; i++) {
            child = value.children[i];
            if (child === id) {
              value.children[i] = node;
              found = true;
            } else {
              walk(child);
            }
          }
        } else {
          walk(value[keys[k]]);
        }
      }
    }
    walk(doc);
    return found;
  };

  this.detachUiControl = function(doc, id) {
    var found = null;
    function walk(value) {
      var keys;
      var k;
      var i;
      var child;
      var copy;
      if (found || !value || typeof value !== "object" || isArray(value)) return;
      keys = utilities.keysOf(value);
      for (k = 0; k < keys.length; k++) {
        if (keys[k] === "children" && isArray(value.children)) {
          for (i = 0; i < value.children.length; i++) {
            child = value.children[i];
            if (child && typeof child === "object" && child.id === id) {
              copy = JSON.parse(JSON.stringify(child));
              delete copy.id;
              value.children[i] = id;
              found = copy;
              return;
            }
            walk(child);
          }
        } else {
          walk(value[keys[k]]);
        }
      }
    }
    walk(doc);
    return found;
  };

  this.removeUiInclude = function(doc, basePath, filePath) {
    var listed = doc && doc.includes;
    var i;
    var joined;
    if (!isArray(listed)) return;
    for (i = listed.length - 1; i >= 0; i--) {
      if (typeof listed[i] !== "string") continue;
      joined = utilities.joinPath(basePath || "", listed[i]);
      if (joined === filePath) listed.splice(i, 1);
    }
    if (!listed.length) delete doc.includes;
  };
}
