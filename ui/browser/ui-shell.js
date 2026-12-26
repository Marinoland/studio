function StudioUiShell(stores, services, api, dom, utilities) {
  var workspace = stores.workspace;
  var editor = stores.editor;
  var shell = stores.shell;
  var self = this;

  this.message = function(text) {
    api.messageBox("Studio", text);
    dom.setStatus(text);
  };

  this.problem = function(error) {
    var text = error && error.message ? error.message : String(error);
    self.message(text);
  };

  this.setChoices = function(id, labels, index) {
    shell.quiet++;
    if (!labels || !labels.length) dom.setOptions(id, ["(none)"], 0);
    else dom.setOptions(id, labels, index < 0 || index >= labels.length ? 0 : index);
    shell.quiet--;
  };

  this.showPage = function(next) {
    if (next !== "design") workspace.searchNavPath = "";
    shell.page = next;
    shell.uiSerial++;
    dom.suspendLayout();
    try {
      if (next !== "design") {
        services.designController.hideAddList();
      }
      dom.setVisible("design", next === "design");
      dom.setVisible("project", next === "project");
      dom.setVisible("scene", next === "scene");
      dom.setVisible("component", next === "component");
      dom.setVisible("script", next === "script");
      dom.setVisible("assets", next === "assets");
      if (services.visitHistory) services.visitHistory.trackVisit();
    } finally {
      dom.resumeLayout();
    }
  };

  this.needProject = function() {
    if (!workspace.project) {
      self.message("Open a project first.");
      return false;
    }
    return true;
  };

  this.needUi = function() {
    if (!self.needProject()) return false;
    if (!editor.ui || !editor.ui.ui || !editor.ui.ui.window || !editor.ui.ui.window.layout) {
      self.message("This project has no window layout.");
      return false;
    }
    return true;
  };

  this.applyScriptHighlight = function(path) {
    if (dom.setHighlight) dom.setHighlight("script-body", utilities.scriptLanguage(path));
  };

  this.applyScriptIndent = function() {
    if (dom.setScriptIndent) dom.setScriptIndent(!!editor.indentTabs, editor.indentSpaces);
  };

  this.exit = function() {
    api.quit();
  };

  this.showAbout = function() {
    api.messageBox(
      "About Marino Studio",
      "Marino Studio edits Marino Framework projects. Open a project, change its windows, scripts, and files, and build or run it for Linux, Windows, Android, and Web."
    );
  };
}
