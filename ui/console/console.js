function StudioConsoleController(stores, services, dom) {
  var controls = dom;
  var self = this;

  this.showConsole = function(text) {
    stores.shell.consoleText = text.length > 20000 ? text.substring(text.length - 20000) : text;
    controls.setValue("console-log", stores.shell.consoleText);
  };

  this.applyConsole = function() {
    var open = !!stores.shell.consoleOpen;
    var search = stores.shell.bottomTab === "search";
    var showLog = open && !search;
    var showSearch = open && search;
    // Choose the page before showing it, so a closed panel stays closed.
    controls.setSelectedIndex("console-tabs", search ? 1 : 0);
    controls.suspendLayout();
    try {
      controls.setVisible("console-log", showLog);
      controls.setVisible("search-results", showSearch);
    } finally {
      controls.resumeLayout();
    }
    controls.setIcon("console-toggle", open ? "down" : "up");
    controls.setText("console-toggle", open ? "Hide console" : "Show console");
    if (showLog) controls.setValue("console-log", stores.shell.consoleText || "");
  };

  this.bottomTabChanged = function() {
    var index;
    if (stores.shell.quiet) return;
    index = controls.getSelectedIndex("console-tabs");
    stores.shell.bottomTab = index === 1 ? "search" : "console";
    stores.shell.consoleOpen = true;
    self.applyConsole();
  };

  this.showConsoleTab = function() {
    stores.shell.bottomTab = "console";
    stores.shell.consoleOpen = true;
    self.applyConsole();
  };

  this.showSearchTab = function() {
    stores.shell.bottomTab = "search";
    stores.shell.consoleOpen = true;
    self.applyConsole();
  };

  this.toggleConsole = function() {
    stores.shell.consoleOpen = !stores.shell.consoleOpen;
    self.applyConsole();
    controls.setStatus(stores.shell.consoleOpen ? "Showing the console." : "Hiding the console.");
  };

  this.beginConsole = function(heading) {
    stores.shell.consoleStreamed = false;
    stores.shell.consoleOpen = true;
    stores.shell.bottomTab = "console";
    self.applyConsole();
    self.showConsole(heading + "\n");
  };

  this.noteConsole = function(text) {
    var chunk = text == null ? "" : String(text);
    if (!chunk) return;
    stores.shell.consoleStreamed = true;
    self.showConsole(stores.shell.consoleText + chunk);
  };

  this.finishConsole = function(output) {
    var extra = output == null ? "" : String(output);
    if (stores.shell.consoleStreamed || !extra) return;
    if (stores.shell.consoleText && stores.shell.consoleText.charAt(stores.shell.consoleText.length - 1) !== "\n" &&
        extra.charAt(0) !== "\n") {
      extra = "\n" + extra;
    }
    if (extra.charAt(extra.length - 1) !== "\n") extra = extra + "\n";
    self.showConsole(stores.shell.consoleText + extra);
  };

  this.consoleProblem = function(error) {
    var text = error && error.message ? error.message : String(error);
    var newline = text.indexOf("\n");
    var first = newline >= 0 ? text.substring(0, newline) : text;
    var block;
    if (stores.shell.consoleStreamed) {
      if (first) self.showConsole(stores.shell.consoleText + first + "\n");
    } else if (text) {
      block = text;
      if (stores.shell.consoleText && stores.shell.consoleText.charAt(stores.shell.consoleText.length - 1) !== "\n") {
        block = "\n" + block;
      }
      if (block.charAt(block.length - 1) !== "\n") block = block + "\n";
      self.showConsole(stores.shell.consoleText + block);
    }
    services.uiShell.problem(error);
  };

  this.refuseConsole = function(text) {
    self.beginConsole(text);
    services.uiShell.message(text);
  };
}
