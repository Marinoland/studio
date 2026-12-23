studioState.showConsole = function(text) {
  studioState.consoleText = text.length > 20000 ? text.substring(text.length - 20000) : text;
  dom.setValue("console-log", studioState.consoleText);
};

studioState.applyConsole = function() {
  var open = !!studioState.consoleOpen;
  var search = studioState.bottomTab === "search";
  var showLog = open && !search;
  var showSearch = open && search;
  // Choose the page before showing it, so a closed panel stays closed.
  dom.setSelectedIndex("console-tabs", search ? 1 : 0);
  dom.suspendLayout();
  try {
    dom.setVisible("console-log", showLog);
    dom.setVisible("search-results", showSearch);
  } finally {
    dom.resumeLayout();
  }
  dom.setIcon("console-toggle", open ? "down" : "up");
  dom.setText("console-toggle", open ? "Hide console" : "Show console");
  if (showLog) dom.setValue("console-log", studioState.consoleText || "");
};

studio.bottomTabChanged = function() {
  if (studioState.quiet) return;
  var index = dom.getSelectedIndex("console-tabs");
  studioState.bottomTab = index === 1 ? "search" : "console";
  studioState.consoleOpen = true;
  studioState.applyConsole();
};

studio.showConsoleTab = function() {
  studioState.bottomTab = "console";
  studioState.consoleOpen = true;
  studioState.applyConsole();
};

studio.showSearchTab = function() {
  studioState.bottomTab = "search";
  studioState.consoleOpen = true;
  studioState.applyConsole();
};

studio.toggleConsole = function() {
  studioState.consoleOpen = !studioState.consoleOpen;
  studioState.applyConsole();
  dom.setStatus(studioState.consoleOpen ? "Showing the console." : "Hiding the console.");
};

studioState.beginConsole = function(heading) {
  studioState.consoleStreamed = false;
  studioState.consoleOpen = true;
  studioState.bottomTab = "console";
  studioState.applyConsole();
  studioState.showConsole(heading + "\n");
};

studioState.noteConsole = function(text) {
  var chunk = text == null ? "" : String(text);
  if (!chunk) return;
  studioState.consoleStreamed = true;
  studioState.showConsole(studioState.consoleText + chunk);
};

studioState.finishConsole = function(output) {
  var extra = output == null ? "" : String(output);
  if (studioState.consoleStreamed || !extra) return;
  if (studioState.consoleText && studioState.consoleText.charAt(studioState.consoleText.length - 1) !== "\n" &&
      extra.charAt(0) !== "\n") {
    extra = "\n" + extra;
  }
  if (extra.charAt(extra.length - 1) !== "\n") extra = extra + "\n";
  studioState.showConsole(studioState.consoleText + extra);
};

studioState.consoleProblem = function(error) {
  var text = error && error.message ? error.message : String(error);
  var newline = text.indexOf("\n");
  var first = newline >= 0 ? text.substring(0, newline) : text;
  if (studioState.consoleStreamed) {
    if (first) studioState.showConsole(studioState.consoleText + first + "\n");
  } else if (text) {
    var block = text;
    if (studioState.consoleText && studioState.consoleText.charAt(studioState.consoleText.length - 1) !== "\n") {
      block = "\n" + block;
    }
    if (block.charAt(block.length - 1) !== "\n") block = block + "\n";
    studioState.showConsole(studioState.consoleText + block);
  }
  studioState.problem(error);
};

studioState.refuseConsole = function(text) {
  studioState.beginConsole(text);
  studioState.message(text);
};
