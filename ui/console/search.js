studioState.codeSelection = function() {
  var text = "";
  var flat;
  if (!dom.getSelection) return "";
  try {
    text = dom.getSelection("script-body") || "";
  } catch (error) {
    return "";
  }
  text = String(text);
  // The vi command cursor is a one-character selection, not a search query.
  if (studioState.viKeys && (!studioState.vi || studioState.vi.mode !== "insert")) {
    if (text.length === 1) return "";
    if (text.length === 2 && text.charCodeAt(0) >= 0xD800 && text.charCodeAt(0) <= 0xDBFF &&
        text.charCodeAt(1) >= 0xDC00 && text.charCodeAt(1) <= 0xDFFF) {
      return "";
    }
  }
  flat = studioState.trim(text.replace(/[\r\n]+/g, " "));
  if (!flat) return "";
  if (flat.length > 240) flat = flat.substring(0, 240);
  return flat;
};

studio.showFind = function() {
  var selected;
  if (studioState.busy) return;
  selected = studioState.codeSelection();
  studioState.quiet++;
  if (selected) dom.setValue("find-text", selected);
  studioState.quiet--;
  dom.setVisible("find-in-files", true);
};

studio.cancelFind = function() {
  dom.setVisible("find-in-files", false);
};

studioState.escapeRegExp = function(text) {
  return String(text).replace(/[\\^$*+?.()|[\]{}]/g, "\\$&");
};

studioState.searchPattern = function(query, caseSensitive, regex) {
  var source = regex ? query : studioState.escapeRegExp(query);
  try {
    return new RegExp(source, caseSensitive ? "g" : "gi");
  } catch (error) {
    return null;
  }
};

studioState.isSearchWordChar = function(ch) {
  return ch !== "" && /[A-Za-z0-9_]/.test(ch);
};

studioState.isSearchBoundary = function(text, index) {
  var left = index > 0 && studioState.isSearchWordChar(text.charAt(index - 1));
  var right = index < text.length && studioState.isSearchWordChar(text.charAt(index));
  return left !== right;
};

studioState.searchPreview = function(text, start) {
  var lineStart = text.lastIndexOf("\n", start - 1) + 1;
  var lineEnd = text.indexOf("\n", start);
  var line;
  var column;
  var from;
  var to;
  if (lineEnd < 0) lineEnd = text.length;
  line = text.substring(lineStart, lineEnd).replace(/[\u0000-\u001f\u007f]/g, " ");
  if (!studioState.trim(line)) return "(blank line)";
  column = start - lineStart;
  if (line.length > 160) {
    from = column - 40;
    if (from < 0) from = 0;
    to = from + 160;
    if (to > line.length) {
      to = line.length;
      from = to - 160;
      if (from < 0) from = 0;
    }
    line = (from > 0 ? "..." : "") + line.substring(from, to) + (to < line.length ? "..." : "");
  }
  return line;
};

studioState.collectSearchHits = function(path, text, pattern, wholeWord, hits) {
  var guard = 0;
  var match;
  var start;
  var end;
  var at = 0;
  var line = 1;
  var limit = studioState.searchLimit;
  pattern.lastIndex = 0;
  while ((match = pattern.exec(text)) !== null) {
    start = match.index;
    end = start + match[0].length;
    if (!match[0].length) {
      pattern.lastIndex = start + 1;
      if (pattern.lastIndex > text.length) break;
      continue;
    }
    while (at < start) {
      if (text.charAt(at) === "\n") line++;
      at++;
    }
    if (!wholeWord || (studioState.isSearchBoundary(text, start) && studioState.isSearchBoundary(text, end))) {
      hits.push({
        path: path,
        start: start,
        end: end,
        line: line,
        label: path + ":" + line + ": " + studioState.searchPreview(text, start)
      });
      if (hits.length >= limit) return true;
    }
    if (pattern.lastIndex === start) pattern.lastIndex = start + 1;
    guard++;
    if (guard > text.length + 1) break;
  }
  return hits.length >= limit;
};

studioState.showSearchList = function(labels) {
  var rows = labels && labels.length ? labels : ["(no matches)"];
  studioState.quiet++;
  dom.setOptions("search-results", rows, 0);
  studioState.quiet--;
};

studioState.editorText = function() {
  var live;
  if (dom.getValue) {
    try {
      live = dom.getValue("script-body");
    } catch (error) {
      live = null;
    }
    if (typeof live === "string") return live;
  }
  return studioState.scriptText || "";
};

studioState.mapTextIndex = function(from, to, index) {
  var i = 0;
  var j = 0;
  if (from === to || index <= 0) return index < 0 ? 0 : index;
  while (i < index && i < from.length && j < to.length) {
    if (from.charAt(i) === to.charAt(j)) {
      i++;
      j++;
      continue;
    }
    if (from.charAt(i) === "\r" && from.charAt(i + 1) === "\n") {
      i++;
      continue;
    }
    if (to.charAt(j) === "\r" && to.charAt(j + 1) === "\n") {
      j++;
      continue;
    }
    if (from.charAt(i) === "\n" || from.charAt(i) === "\r" ||
        to.charAt(j) === "\n" || to.charAt(j) === "\r") {
      i++;
      j++;
      continue;
    }
    return index;
  }
  return j;
};

studioState.placeScriptMatch = function(text, start, end) {
  var value;
  var from;
  var to;
  studioState.showPage("script");
  if (!dom.setSelection) return;
  value = dom.getValue("script-body");
  if (typeof value !== "string") value = text;
  from = studioState.mapTextIndex(text, value, start);
  to = studioState.mapTextIndex(text, value, end);
  dom.setSelection("script-body", from, to);
};

studioState.revealScriptMatch = function(path, text, start, end) {
  if (path === studioState.scriptPath) {
    studioState.placeScriptMatch(studioState.editorText(), start, end);
    return;
  }
  studioState.uiSerial++;
  studioState.busy = true;
  studioState.loadScript(path, function(loaded) {
    studioState.placeScriptMatch(loaded, start, end);
  });
};

studioState.searchInEditor = function(path) {
  if (!path || path === studioState.entryPath) return false;
  if (studioState.isUi(path) || studioState.isAsset(path)) return false;
  if (studioState.isScene(path) || studioState.isComponent(path)) return false;
  return true;
};

studioState.parseUiJson = function(text) {
  var i = 0;
  function skip() {
    var c;
    while (i < text.length) {
      c = text.charAt(i);
      if (c === " " || c === "\t" || c === "\n" || c === "\r") i++;
      else break;
    }
  }
  function fail() {
    throw new Error("ui");
  }
  function parseString() {
    var start = i;
    var value = "";
    var c;
    var hex;
    if (text.charAt(i) !== '"') fail();
    i++;
    while (i < text.length) {
      c = text.charAt(i);
      if (c === '"') {
        i++;
        return { type: "string", start: start, end: i, value: value };
      }
      if (c === "\\") {
        i++;
        c = text.charAt(i);
        if (c === "u") {
          hex = text.substring(i + 1, i + 5);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail();
          value += String.fromCharCode(parseInt(hex, 16));
          i += 5;
          continue;
        }
        if (c === "b") value += "\b";
        else if (c === "f") value += "\f";
        else if (c === "n") value += "\n";
        else if (c === "r") value += "\r";
        else if (c === "t") value += "\t";
        else if (c === '"' || c === "\\" || c === "/") value += c;
        else fail();
        i++;
        continue;
      }
      if (c < " ") fail();
      value += c;
      i++;
    }
    fail();
  }
  function parseValue() {
    var c;
    var start;
    skip();
    c = text.charAt(i);
    if (c === "{") return parseObject();
    if (c === "[") return parseArray();
    if (c === '"') return parseString();
    start = i;
    if (c === "-" || (c >= "0" && c <= "9")) {
      while (i < text.length && /[0-9eE+\-.]/.test(text.charAt(i))) i++;
      return { type: "atom", start: start, end: i };
    }
    if (text.substring(i, i + 4) === "true") {
      i += 4;
      return { type: "atom", start: start, end: i };
    }
    if (text.substring(i, i + 5) === "false") {
      i += 5;
      return { type: "atom", start: start, end: i };
    }
    if (text.substring(i, i + 4) === "null") {
      i += 4;
      return { type: "atom", start: start, end: i };
    }
    fail();
  }
  function parseObject() {
    var start = i;
    var props = [];
    var key;
    var value;
    if (text.charAt(i) !== "{") fail();
    i++;
    skip();
    if (text.charAt(i) === "}") {
      i++;
      return { type: "object", start: start, end: i, props: props };
    }
    while (i < text.length) {
      skip();
      key = parseString();
      skip();
      if (text.charAt(i) !== ":") fail();
      i++;
      value = parseValue();
      props.push({ key: key.value, keyStart: key.start, keyEnd: key.end, value: value });
      skip();
      if (text.charAt(i) === ",") {
        i++;
        continue;
      }
      if (text.charAt(i) === "}") {
        i++;
        return { type: "object", start: start, end: i, props: props };
      }
      fail();
    }
    fail();
  }
  function parseArray() {
    var start = i;
    var items = [];
    var value;
    if (text.charAt(i) !== "[") fail();
    i++;
    skip();
    if (text.charAt(i) === "]") {
      i++;
      return { type: "array", start: start, end: i, items: items };
    }
    while (i < text.length) {
      value = parseValue();
      items.push(value);
      skip();
      if (text.charAt(i) === ",") {
        i++;
        continue;
      }
      if (text.charAt(i) === "]") {
        i++;
        return { type: "array", start: start, end: i, items: items };
      }
      fail();
    }
    fail();
  }
  skip();
  return parseValue();
};

studioState.objectControlId = function(node, parent) {
  var i;
  var prop;
  if (!node || node.type !== "object") return "";
  for (i = 0; i < node.props.length; i++) {
    prop = node.props[i];
    if (prop.key === "id" && prop.value && prop.value.type === "string" && prop.value.value) return prop.value.value;
  }
  if (parent && parent.type === "object" && parent.enteredKey === "controls" && node.enteredKey) return node.enteredKey;
  return "";
};

studioState.placeKeys = function(stack, from) {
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

studioState.placeFromStack = function(stack) {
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
    id = studioState.objectControlId(node, parent);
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
      prop: studioState.placeKeys(stack, controlAt + 1),
      menuPath: menuPath,
      window: false,
      splash: splash
    };
  }
  if (menuPath.length) {
    return {
      id: "",
      ownerId: "",
      prop: studioState.placeKeys(stack, itemAt + 1),
      menuPath: menuPath,
      window: false,
      splash: splash
    };
  }
  if (windowAt >= 0) {
    return {
      id: "",
      ownerId: "",
      prop: studioState.placeKeys(stack, windowAt + 1),
      menuPath: null,
      window: true,
      splash: false
    };
  }
  if (splash) return { id: "", ownerId: "", prop: "splash", menuPath: null, window: false, splash: true };
  return null;
};

studioState.uiPlaceAt = function(text, index) {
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
    root = studioState.parseUiJson(String(text));
  } catch (error) {
    return null;
  }
  if (!root || index < root.start || index >= root.end) return null;
  if (!visit(root, "", null)) return null;
  return studioState.placeFromStack(stack);
};

studioState.uiPlaceLabel = function(path, hit, place) {
  var text = path + ":" + hit.line;
  if (!place) return text;
  if (place.menuPath && place.menuPath.length && !place.id) text += " · menu";
  else if (place.id) text += " · " + place.id;
  else if (place.window) text += " · window";
  else if (place.splash) text += " · splash";
  if (place.prop) text += " · " + place.prop;
  return text;
};

studioState.takePendingUiPlace = function() {
  var place = studioState.pendingUiPlace;
  var located = null;
  var menu;
  if (!place) return;
  menu = studioState.showingMenuFile && studioState.showingMenuFile();
  if (menu && (place.path === studioState.menuPath || place.path === studioState.designFile)) {
    if (!studioState.previewDoc) return;
    studioState.pendingUiPlace = null;
    if (place.menuPath && place.menuPath.length) studioState.selectedPath = place.menuPath.slice();
    studioState.uiPlaceStatus = place.status || "";
    return;
  }
  if (!studioState.ui || !studioState.ui.ui || !studioState.ui.ui.window) return;
  if (place.path !== studioState.shownPath && place.path !== studioState.designFile &&
      place.path !== studioState.uiPath) return;
  studioState.pendingUiPlace = null;
  if (place.id && studioState.controlPath) located = studioState.controlPath(place.id);
  if (!located && place.ownerId && studioState.controlPath) located = studioState.controlPath(place.ownerId);
  if (located) studioState.selectedPath = located.slice();
  else if (place.window && !(studioState.uiPartState && studioState.uiPartState.fragment)) studioState.selectedPath = [];
  studioState.uiPlaceStatus = place.status || "";
};

studioState.revealUiMatch = function(path, hit) {
  var serial = studioState.uiPlaceSerial;
  function finish(text) {
    var place;
    if (serial !== studioState.uiPlaceSerial) return;
    place = studioState.uiPlaceAt(text, hit.start) || {};
    place.path = path;
    place.status = studioState.uiPlaceLabel(path, hit, place);
    studioState.pendingUiPlace = place;
    if (!studioState.busy) studioState.openFile(path);
  }
  if (!studioState.project || !api.workspace || !api.workspace.read) {
    dom.setStatus(path + ":" + hit.line);
    studioState.openFile(path);
    return;
  }
  api.workspace.read(studioState.project, path).then(function(body) {
    finish(body == null ? "" : String(body));
  }, function() {
    if (serial !== studioState.uiPlaceSerial) return;
    dom.setStatus(path + ":" + hit.line);
    if (!studioState.busy) studioState.openFile(path);
  });
};

studioState.openSearchHit = function(hit) {
  var path = hit && hit.path;
  if (!path || studioState.busy) return;
  studioState.uiPlaceSerial = (studioState.uiPlaceSerial || 0) + 1;
  studioState.pendingUiPlace = null;
  // showFileTree selects the row, and that selection arrives after the hit has
  // already opened the file. A second open would replace the matched control.
  studioState.searchNavPath = path;
  studioState.revealFile(path);
  studioState.shownPath = path;
  studioState.showFileTree(path);
  if (studioState.searchInEditor(path)) {
    dom.setStatus(path + ":" + hit.line);
    studioState.revealScriptMatch(path, "", hit.start, hit.end);
    return;
  }
  if (studioState.isUi(path)) {
    studioState.revealUiMatch(path, hit);
    return;
  }
  dom.setStatus(path + ":" + hit.line);
  studioState.openFile(path);
};

studio.searchHit = function() {
  var index;
  var hit;
  if (studioState.quiet || studioState.busy) return;
  index = dom.getSelectedIndex("search-results");
  if (index < 0 || !studioState.searchHits || index >= studioState.searchHits.length) return;
  hit = studioState.searchHits[index];
  studioState.openSearchHit(hit);
};

studioState.finishSearch = function(serial, hits, more) {
  var labels = [];
  var i;
  var text;
  if (serial !== studioState.searchSerial) return;
  studioState.searchHits = hits;
  for (i = 0; i < hits.length; i++) labels.push(hits[i].label);
  studioState.showSearchList(labels);
  studio.showSearchTab();
  if (!hits.length) text = "No matches.";
  else if (hits.length === 1) text = more ? "1 match. There are more." : "1 match.";
  else text = hits.length + " matches" + (more ? ". There are more." : ".");
  dom.setStatus(text);
};

studioState.runSearch = function(serial, project, pattern, wholeWord) {
  var files = studioState.filePaths ? studioState.filePaths.slice() : [];
  function scan(list) {
    var hits = [];
    var index = 0;
    function step() {
      var path;
      var text;
      if (serial !== studioState.searchSerial || studioState.project !== project) return;
      while (index < list.length && hits.length < studioState.searchLimit) {
        path = list[index];
        index++;
        if (!path || !studioState.isProjectText(path)) continue;
        if (path === studioState.scriptPath) {
          text = studioState.editorText();
          if (studioState.collectSearchHits(path, text, pattern, wholeWord, hits)) {
            studioState.finishSearch(serial, hits, true);
            return;
          }
          continue;
        }
        api.workspace.read(project, path).then(function(body) {
          var capped;
          if (serial !== studioState.searchSerial || studioState.project !== project) return;
          capped = studioState.collectSearchHits(path, body == null ? "" : String(body), pattern, wholeWord, hits);
          if (capped) studioState.finishSearch(serial, hits, true);
          else step();
        }, function() {
          if (serial !== studioState.searchSerial) return;
          step();
        });
        return;
      }
      studioState.finishSearch(serial, hits, false);
    }
    step();
  }
  if (files.length) {
    scan(files);
    return;
  }
  files = [];
  studioState.collectFiles("", 0, [], files, function() {
    if (serial !== studioState.searchSerial || studioState.project !== project) return;
    scan(files);
  });
};

studio.confirmFind = function() {
  var query;
  var caseSensitive;
  var wholeWord;
  var regex;
  var pattern;
  if (studioState.quiet) return;
  query = studioState.trim(dom.getValue("find-text"));
  caseSensitive = !!dom.getChecked("find-case");
  wholeWord = !!dom.getChecked("find-word");
  regex = !!dom.getChecked("find-regex");
  if (!query) {
    studioState.message("Enter text to find.");
    return;
  }
  pattern = studioState.searchPattern(query, caseSensitive, regex);
  if (!pattern) {
    studioState.message("That regular expression is not valid.");
    return;
  }
  if (!studioState.needProject()) return;
  dom.setVisible("find-in-files", false);
  studioState.searchSerial++;
  studioState.searchHits = [];
  studioState.showSearchList(["Searching..."]);
  studio.showSearchTab();
  dom.setStatus("Searching...");
  studioState.runSearch(studioState.searchSerial, studioState.project, pattern, wholeWord);
};
