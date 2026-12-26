function StudioMenuProperties(stores, services, dom) {
  var controls = dom;

  function groupTaken(list, group, text, skip) {
    var i;
    var item;
    if (!list || !group) return false;
    for (i = 0; i < list.length; i++) {
      if (i === skip) continue;
      item = list[i];
      if (!item || item.group !== group || item.text !== text) continue;
      return true;
    }
    return false;
  }

  this.fill = function() {
    var node = services.menuTree.at ? services.menuTree.at(stores.designer.selectedPath) : null;
    var submenu;
    var action = "";
    stores.shell.quiet++;
    try {
      services.propertyPanel.clearProps();
      if (!node || typeof node !== "object") return;
      submenu = services.menuTree.isContainer(node) && stores.designer.selectedPath.length > 1;
      if (controls.setText) {
        controls.setText("prop-text", "Text");
        controls.setText("prop-clicked", "Message");
      }
      if (stores.designer.selectedPath.length === 1 && !submenu) {
        controls.setValue("prop-label", typeof node.label === "string" ? node.label : "");
        services.propertyFormHelpers.showPropFields(["prop-label"]);
        return;
      }
      controls.setValue("prop-text", typeof node.text === "string" ? node.text : "");
      if (submenu) {
        services.propertyFormHelpers.showPropFields(["prop-text"]);
        return;
      }
      controls.setValue("prop-clicked", typeof node.message === "string" ? node.message : "");
      if (node.action && typeof node.action === "object" && typeof node.action["function"] === "string") {
        action = node.action["function"];
      }
      controls.setValue("prop-action-fn", action);
      services.propertyFormHelpers.showPropFields(["prop-text", "prop-clicked", "prop-action-fn"]);
    } finally {
      stores.shell.quiet--;
    }
  };

  this.commit = function(report) {
    var path = stores.designer.selectedPath ? stores.designer.selectedPath.slice() : [];
    var node = services.menuTree.at ? services.menuTree.at(path) : null;
    var list;
    var text;
    var message;
    var label;
    var action;
    var submenu;
    if (!node || typeof node !== "object" || !path.length) return false;
    submenu = services.menuTree.isContainer(node) && path.length > 1;
    if (path.length === 1 && !submenu) {
      label = services.utilities.trim(controls.getValue("prop-label"));
      if (!label) {
        if (report) services.uiShell.message("The menu label is required.");
        return false;
      }
      node.label = label;
      return true;
    }
    text = services.utilities.trim(controls.getValue("prop-text"));
    if (!text) {
      if (report) services.uiShell.message("The item text is required.");
      return false;
    }
    if (submenu) {
      node.text = text;
      return true;
    }
    message = services.utilities.trim(controls.getValue("prop-clicked"));
    if (!message) {
      if (report) services.uiShell.message("The item message is required.");
      return false;
    }
    action = services.propertyValueReader.readActionFunction("prop-action-fn", report);
    if (!action.ok) return false;
    list = services.menuTree.parentList(path);
    if (node.group && groupTaken(list, node.group, text, path[path.length - 1])) {
      if (report) services.uiShell.message("That choice is already in the group.");
      return false;
    }
    node.text = text;
    node.message = message;
    if (action.empty) delete node.action;
    else {
      if (!node.action || typeof node.action !== "object" || Object.prototype.toString.call(node.action) === "[object Array]") {
        node.action = {};
      }
      node.action["function"] = action.fn;
    }
    return true;
  };
}
