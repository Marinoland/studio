function StudioUiSearchLocation(stores, services, parser) {
  var self = this;

  this.objectControlId = function(node, parent) {
    var i;
    var prop;
    if (!node || node.type !== "object") return "";
    for (i = 0; i < node.props.length; i++) {
      prop = node.props[i];
      if (prop.key === "id" && prop.value && prop.value.type === "string" && prop.value.value) {
        return prop.value.value;
      }
    }
    if (parent && parent.type === "object" && parent.enteredKey === "controls" && node.enteredKey) {
      return node.enteredKey;
    }
    return "";
  };

  this.placeKeys = function(stack, from) {
    var keys = [];
    var i;
    var node;
    for (i = from; i < stack.length; i++) {
      node = stack[i];
      if (node.type === "key" && node.key) keys.push(node.key);
      else if (node.enteredKey) keys.push(node.enteredKey);
    }
    return keys.join(".");
  };

  this.placeFromStack = function(stack) {
    var i;
    var node;
    var parent;
    var id;
    var ownerId = "";
    var controlAt = -1;
    var menuPath = [];
    var windowAt = -1;
    var splash = false;
    var refId = "";
    var refProp = "";
    var itemAt = -1;
    for (i = 0; i < stack.length; i++) {
      node = stack[i];
      parent = i > 0 ? stack[i - 1] : null;
      if (node.enteredKey === "window") windowAt = i;
      if (node.enteredKey === "splash") splash = true;
      if (parent && parent.type === "array" &&
          (parent.enteredKey === "menus" || parent.enteredKey === "items") &&
          typeof node.enteredIndex === "number") {
        menuPath.push(node.enteredIndex);
        itemAt = i;
      }
      id = self.objectControlId(node, parent);
      if (id) {
        ownerId = id;
        controlAt = i;
      }
      if (node.type === "string" && parent && parent.type === "array" &&
          (parent.enteredKey === "children" || parent.enteredKey === "leading") && node.value) {
        refId = node.value;
        refProp = parent.enteredKey;
      }
      if (node.type === "key" && parent && parent.enteredKey === "controls" && node.key) {
        refId = node.key;
        refProp = "id";
      }
    }
    if (refId) {
      return { id: refId, ownerId: ownerId, prop: refProp, menuPath: menuPath, window: false, splash: splash };
    }
    if (controlAt >= 0) {
      return {
        id: ownerId,
        ownerId: "",
        prop: self.placeKeys(stack, controlAt + 1),
        menuPath: menuPath,
        window: false,
        splash: splash
      };
    }
    if (menuPath.length) {
      return {
        id: "",
        ownerId: "",
        prop: self.placeKeys(stack, itemAt + 1),
        menuPath: menuPath,
        window: false,
        splash: splash
      };
    }
    if (windowAt >= 0) {
      return {
        id: "",
        ownerId: "",
        prop: self.placeKeys(stack, windowAt + 1),
        menuPath: null,
        window: true,
        splash: false
      };
    }
    if (splash) return { id: "", ownerId: "", prop: "splash", menuPath: null, window: false, splash: true };
    return null;
  };

  this.uiPlaceAt = function(text, index) {
    var root;
    var stack = [];
    function visit(node, enteredKey, enteredIndex) {
      var n;
      var prop;
      if (!node || index < node.start || index >= node.end) return false;
      node.enteredKey = enteredKey || "";
      node.enteredIndex = enteredIndex;
      stack.push(node);
      if (node.type === "object") {
        for (n = 0; n < node.props.length; n++) {
          prop = node.props[n];
          if (index >= prop.keyStart && index < prop.keyEnd) {
            stack.push({
              type: "key",
              start: prop.keyStart,
              end: prop.keyEnd,
              key: prop.key,
              enteredKey: "",
              enteredIndex: null
            });
            return true;
          }
          if (visit(prop.value, prop.key, null)) return true;
        }
      } else if (node.type === "array") {
        for (n = 0; n < node.items.length; n++) {
          if (visit(node.items[n], "", n)) return true;
        }
      }
      return true;
    }
    try {
      root = parser.parse(String(text));
    } catch (error) {
      return null;
    }
    if (!root || index < root.start || index >= root.end) return null;
    if (!visit(root, "", null)) return null;
    return self.placeFromStack(stack);
  };

  this.uiPlaceLabel = function(path, hit, place) {
    var text = path + ":" + hit.line;
    if (!place) return text;
    if (place.menuPath && place.menuPath.length && !place.id) text += " · menu";
    else if (place.id) text += " · " + place.id;
    else if (place.window) text += " · window";
    else if (place.splash) text += " · splash";
    if (place.prop) text += " · " + place.prop;
    return text;
  };

  this.takePendingUiPlace = function() {
    var place = stores.designer.pendingUiPlace;
    var located = null;
    var menu;
    if (!place) return;
    menu = services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile();
    if (menu && (place.path === stores.editor.menuPath || place.path === stores.designer.designFile)) {
      if (!stores.editor.previewDoc) return;
      stores.designer.pendingUiPlace = null;
      if (place.menuPath && place.menuPath.length) stores.designer.selectedPath = place.menuPath.slice();
      stores.designer.uiPlaceStatus = place.status || "";
      return;
    }
    if (!stores.editor.ui || !stores.editor.ui.ui || !stores.editor.ui.ui.window) return;
    if (place.path !== stores.workspace.shownPath && place.path !== stores.designer.designFile &&
        place.path !== stores.editor.uiPath) return;
    stores.designer.pendingUiPlace = null;
    if (place.id && services.controlTree.controlPath) located = services.controlTree.controlPath(place.id);
    if (!located && place.ownerId && services.controlTree.controlPath) {
      located = services.controlTree.controlPath(place.ownerId);
    }
    if (located) stores.designer.selectedPath = located.slice();
    else if (place.window && !(stores.editor.uiPartState && stores.editor.uiPartState.fragment)) stores.designer.selectedPath = [];
    stores.designer.uiPlaceStatus = place.status || "";
  };
}
