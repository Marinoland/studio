function StudioMenuTree(stores, services) {
  var self = this;

  this.array = function(create) {
    var partState = stores.editor.uiPartState;
    if (partState && partState.menusFile && stores.editor.menuPath === partState.menusFile &&
        stores.editor.ui && stores.editor.ui.ui) {
      if (!stores.editor.ui.ui.menus || Object.prototype.toString.call(stores.editor.ui.ui.menus) !== "[object Array]") {
        if (!create) return null;
        stores.editor.ui.ui.menus = [];
      }
      if (!stores.editor.previewDoc || !stores.editor.previewDoc.ui ||
          stores.editor.previewDoc.ui.menus !== stores.editor.ui.ui.menus) {
        stores.editor.previewDoc = { ui: { menus: stores.editor.ui.ui.menus } };
      }
      return stores.editor.ui.ui.menus;
    }
    if (!stores.editor.previewDoc || typeof stores.editor.previewDoc !== "object") {
      if (!create) return null;
      stores.editor.previewDoc = { ui: { menus: [] } };
    }
    if (!stores.editor.previewDoc.ui || typeof stores.editor.previewDoc.ui !== "object") {
      if (!create) return null;
      stores.editor.previewDoc.ui = {};
    }
    if (!stores.editor.previewDoc.ui.menus ||
        Object.prototype.toString.call(stores.editor.previewDoc.ui.menus) !== "[object Array]") {
      if (!create) return null;
      stores.editor.previewDoc.ui.menus = [];
    }
    return stores.editor.previewDoc.ui.menus;
  };

  this.syncBaseline = function() {
    var partState = stores.editor.uiPartState;
    var menus = self.array(false);
    if (!partState || partState.menusFile !== stores.editor.menuPath || !menus) return;
    partState.menus = JSON.parse(JSON.stringify(menus));
  };

  this.at = function(path) {
    var menus = self.array(false);
    var node;
    var i;
    if (!menus || !path || !path.length || path[0] < 0 || path[0] >= menus.length) return null;
    node = menus[path[0]];
    for (i = 1; i < path.length; i++) {
      if (!node || !node.items || path[i] < 0 || path[i] >= node.items.length) return null;
      node = node.items[path[i]];
    }
    return node;
  };

  this.parentList = function(path) {
    var menus = self.array(false);
    var node;
    var i;
    if (!menus || !path || !path.length) return null;
    if (path.length === 1) return menus;
    node = menus[path[0]];
    for (i = 1; i < path.length - 1; i++) {
      if (!node || !node.items) return null;
      node = node.items[path[i]];
    }
    return node && node.items ? node.items : null;
  };

  this.isContainer = function(node) {
    return !!(node && typeof node === "object" &&
      Object.prototype.toString.call(node.items) === "[object Array]");
  };
}
