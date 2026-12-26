function StudioPropertyWriters(utilities) {
  function isArray(value) {
    return Object.prototype.toString.call(value) === "[object Array]";
  }

  function assignOptional(node, key, reading) {
    if (!reading || reading.empty) delete node[key];
    else node[key] = reading.value;
  }

  function assignTrue(object, key, checked) {
    if (checked) object[key] = true;
    else if (object[key] === true) delete object[key];
  }

  function assignDefaultTrue(object, key, checked) {
    if (checked) {
      if (object[key] === false) delete object[key];
    } else object[key] = false;
  }

  function assignChoice(object, key, value) {
    if (!value || value === "(default)" || value === "(none)") delete object[key];
    else object[key] = value;
  }

  function sameJson(left, right) {
    return JSON.stringify(left) === JSON.stringify(right);
  }

  this.isArray = isArray;
  this.assignOptional = assignOptional;
  this.assignTrue = assignTrue;
  this.assignDefaultTrue = assignDefaultTrue;
  this.assignChoice = assignChoice;
  this.sameJson = sameJson;

  this.applyLayout = function(owner, type, spreadChecked, align, media) {
    var layout;
    var fresh = !owner.layout || typeof owner.layout !== "object" || isArray(owner.layout);
    if (type === "center") media = { empty: true };
    if (fresh && type === "vertical" && spreadChecked && (!align || align === "(default)") && (!media || media.empty)) {
      return;
    }
    if (fresh) owner.layout = {};
    layout = owner.layout;
    if (layout.type !== type) layout.type = type;
    assignDefaultTrue(layout, "spread", spreadChecked);
    if (!align || align === "(default)") delete layout.align;
    else layout.align = align;
    if (!media || media.empty) delete layout.media;
    else if (!sameJson(layout.media, media.value)) layout.media = media.value;
  };

  this.applyTheme = function(uiRoot, bg, fg) {
    var theme = uiRoot.theme;
    var missing = !theme || typeof theme !== "object" || isArray(theme);
    if (missing) {
      if (bg.empty && fg.empty) return;
      uiRoot.theme = {};
      theme = uiRoot.theme;
    }
    assignOptional(theme, "backgroundColor", bg);
    assignOptional(theme, "foregroundColor", fg);
    if (!utilities.keysOf(theme).length) delete uiRoot.theme;
  };

  this.writeAction = function(node, eventName, reading) {
    var action;
    if (!eventName) return;
    if (reading.empty) {
      if (node.actions && node.actions[eventName]) delete node.actions[eventName];
    } else {
      if (!node.actions || typeof node.actions !== "object" || isArray(node.actions)) node.actions = {};
      action = node.actions[eventName];
      if (!action || typeof action !== "object" || isArray(action)) {
        action = {};
        node.actions[eventName] = action;
      }
      action["function"] = reading.fn;
    }
    if (node.actions && !utilities.keysOf(node.actions).length) delete node.actions;
  };

  this.renameLinks = function(children, oldId, newId) {
    var i;
    if (!children) return;
    for (i = 0; i < children.length; i++) {
      if (children[i] === oldId) children[i] = newId;
      else if (children[i] && typeof children[i] === "object") {
        this.renameLinks(children[i].children, oldId, newId);
      }
    }
  };
}
