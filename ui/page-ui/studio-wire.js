studioState.viewMode = studioState.viewMode || "outline";

studioState.wireGap = 8;
studioState.wirePad = 8;
studioState.wireCaption = 22;
studioState.wireTitle = 32;
studioState.wireMenu = 28;

studioState.wireArray = function(value) {
  return !!value && Object.prototype.toString.call(value) === "[object Array]";
};

studioState.wireText = function(value) {
  if (typeof value !== "string") return "";
  return studioState.oneLine ? studioState.oneLine(studioState.trim(value), 42) : studioState.trim(value);
};

studioState.wireControls = function(doc) {
  if (doc && doc.ui && doc.ui.controls && typeof doc.ui.controls === "object") return doc.ui.controls;
  return {};
};

studioState.wireResolve = function(node, controls) {
  if (typeof node === "string") {
    if (controls && Object.prototype.hasOwnProperty.call(controls, node) &&
        controls[node] && typeof controls[node] === "object") {
      return { node: controls[node], id: node };
    }
    return { node: { type: "link", id: node, text: node }, id: node };
  }
  if (!node || typeof node !== "object") return null;
  return { node: node, id: typeof node.id === "string" ? node.id : "" };
};

studioState.wireLabel = function(item, id) {
  var type = item.type || "control";
  var name = id || (typeof item.id === "string" ? item.id : "");
  var extra = studioState.wireText(item.text) || studioState.wireText(item.label) ||
    studioState.wireText(item.title) || studioState.wireText(item.placeholder) ||
    studioState.wireText(item.value);
  if (name && extra) return type + "  " + name + "  " + extra;
  if (name) return type + "  " + name;
  if (extra) return type + "  " + extra;
  return type;
};

studioState.wirePrefer = function(item) {
  var type = item.type || "control";
  var options = studioState.wireArray(item.options) ? item.options.length : 1;
  if (type === "label" || type === "link") return { w: 96, h: 22 };
  if (type === "button") return { w: 108, h: 34 };
  if (type === "textField" || type === "comboBox") return { w: 180, h: 48 };
  if (type === "textArea") return { w: 220, h: 96 };
  if (type === "checkbox") return { w: 150, h: 26 };
  if (type === "slider") return { w: 200, h: 40 };
  if (type === "list") return { w: 200, h: 120 };
  if (type === "radioGroup") return { w: 160, h: 24 + options * 22 };
  if (type === "image" || type === "wireframe") return { w: 140, h: 80 };
  if (type === "graphics") return { w: 240, h: 140 };
  if (type === "scrollPanel") return { w: 200, h: 120 };
  return { w: 120, h: 28 };
};

studioState.wirePadOf = function(item) {
  if (typeof item.padding === "number" && isFinite(item.padding) && item.padding >= 0) return item.padding;
  return studioState.wirePad;
};

studioState.wireContainer = function(type) {
  return type === "group" || type === "panel" || type === "scrollPanel" || type === "dialog";
};

studioState.wireDim = function(value, parent) {
  var text;
  var percent;
  if (typeof value === "number" && isFinite(value) && value > 0) return value;
  if (typeof value === "string") {
    text = studioState.trim(value);
    if (text.length > 1 && text.charAt(text.length - 1) === "%") {
      percent = parseFloat(text);
      if (isFinite(percent) && percent > 0) return parent * percent / 100;
    }
  }
  return null;
};

studioState.wireLayoutType = function(layout, width) {
  var type = "vertical";
  var rules;
  var i;
  var rule;
  if (layout && typeof layout.type === "string" && layout.type) type = layout.type;
  rules = layout && layout.media;
  if (!studioState.wireArray(rules)) return type;
  for (i = 0; i < rules.length; i++) {
    rule = rules[i];
    if (!rule || typeof rule.type !== "string") continue;
    if (typeof rule.minWidth === "number" && width < rule.minWidth) continue;
    if (typeof rule.maxWidth === "number" && width > rule.maxWidth) continue;
    type = rule.type;
  }
  return type;
};

studioState.wireHidden = function(item, width) {
  var rules;
  var visible = true;
  var i;
  var rule;
  var matched = false;
  if (!item) return false;
  rules = item.media;
  if (!studioState.wireArray(rules)) return false;
  for (i = 0; i < rules.length; i++) {
    rule = rules[i];
    if (!rule || typeof rule.visible !== "boolean") continue;
    if (typeof rule.minWidth === "number" && width < rule.minWidth) continue;
    if (typeof rule.maxWidth === "number" && width > rule.maxWidth) continue;
    visible = rule.visible;
    matched = true;
  }
  return matched && !visible;
};

studioState.wireKey = function(path) {
  if (studioState.pathKey) return studioState.pathKey(path);
  return path.join(".");
};

studioState.wireHot = function(path) {
  if (!studioState.wireSelect || !path || !path.length || !studioState.selectedPath) return false;
  return studioState.wireKey(path) === studioState.wireKey(studioState.selectedPath);
};

studioState.wireNatural = function(node, controls, canvasW, depth, stack) {
  var resolved;
  var item;
  var id;
  var type;
  var prefer;
  var pad;
  var kids;
  var layoutType;
  var horizontal;
  var i;
  var child;
  var size;
  var sumMain = 0;
  var maxCross = 0;
  var visible = 0;
  var width;
  var height;
  var held = false;
  if (!node || depth > 16) return { w: 80, h: 24 };
  resolved = studioState.wireResolve(node, controls);
  if (!resolved) return { w: 80, h: 24 };
  item = resolved.node;
  id = resolved.id;
  if (studioState.wireHidden(item, canvasW)) return { w: 0, h: 0, hidden: true };
  if (id && stack[id]) return studioState.wirePrefer({ type: "link" });
  type = item.type || "control";
  prefer = studioState.wirePrefer(item);
  if (!studioState.wireContainer(type) || !studioState.wireArray(item.children)) {
    width = typeof item.width === "number" && isFinite(item.width) && item.width > 0 ? item.width : prefer.w;
    height = typeof item.height === "number" && isFinite(item.height) && item.height > 0 ? item.height : prefer.h;
    return { w: width, h: height };
  }
  if (id) {
    stack[id] = true;
    held = true;
  }
  pad = studioState.wirePadOf(item);
  kids = item.children;
  layoutType = studioState.wireLayoutType(item.layout, canvasW);
  horizontal = layoutType === "horizontal";
  for (i = 0; i < kids.length; i++) {
    child = kids[i];
    size = studioState.wireNatural(child, controls, canvasW, depth + 1, stack);
    if (size.hidden || size.w <= 0 || size.h <= 0) continue;
    if (visible) sumMain += studioState.wireGap;
    if (horizontal) {
      sumMain += size.w;
      if (size.h > maxCross) maxCross = size.h;
    } else {
      sumMain += size.h;
      if (size.w > maxCross) maxCross = size.w;
    }
    visible++;
  }
  if (held) delete stack[id];
  if (!visible) {
    width = pad * 2 + prefer.w;
    height = studioState.wireCaption + pad + prefer.h;
  } else if (horizontal) {
    width = pad * 2 + sumMain;
    height = studioState.wireCaption + pad + maxCross;
  } else {
    width = pad * 2 + maxCross;
    height = studioState.wireCaption + pad + sumMain;
  }
  if (typeof item.width === "number" && isFinite(item.width) && item.width > 0) width = item.width;
  if (typeof item.height === "number" && isFinite(item.height) && item.height > 0) height = item.height;
  if (width < 16) width = 16;
  if (height < 16) height = 16;
  return { w: width, h: height };
};

studioState.wireSlots = function(entries, controls, x, y, w, h, layout, canvasW, depth, stack) {
  var type = studioState.wireLayoutType(layout, canvasW);
  var align = layout && typeof layout.align === "string" ? layout.align : "";
  var spread = !(layout && layout.spread === false);
  var gap = studioState.wireGap;
  var horizontal = type === "horizontal";
  var center = type === "center";
  var specs = [];
  var slots = [];
  var i;
  var entry;
  var item;
  var natural;
  var main;
  var flexCount = 0;
  var fixedSum;
  var leftover;
  var share;
  var flexNatural;
  var factor;
  var cursor;
  var cross;
  var crossPos;
  var mainAvail;
  var crossAvail;
  for (i = 0; i < entries.length; i++) {
    entry = entries[i];
    item = studioState.wireResolve(entry.node, controls);
    if (!item) continue;
    natural = studioState.wireNatural(entry.node, controls, canvasW, depth, stack);
    if (natural.hidden) continue;
    specs.push({ entry: entry, item: item.node, natural: natural, main: 0, flex: false });
  }
  if (!specs.length || w <= 0 || h <= 0) return slots;
  if (center) {
    fixedSum = gap * Math.max(0, specs.length - 1);
    for (i = 0; i < specs.length; i++) fixedSum += specs[i].natural.h;
    factor = fixedSum > h && fixedSum > 0 ? h / fixedSum : 1;
    gap *= factor;
    cursor = y + Math.max(0, (h - fixedSum * factor) / 2);
    for (i = 0; i < specs.length; i++) {
      main = specs[i].natural.h * factor;
      cross = Math.min(w, specs[i].natural.w * factor);
      slots.push({
        entry: specs[i].entry,
        x: x + (w - cross) / 2,
        y: cursor,
        w: cross,
        h: main
      });
      cursor += main + gap;
    }
    return slots;
  }
  mainAvail = horizontal ? w : h;
  crossAvail = horizontal ? h : w;
  fixedSum = gap * Math.max(0, specs.length - 1);
  for (i = 0; i < specs.length; i++) {
    main = studioState.wireDim(horizontal ? specs[i].item.width : specs[i].item.height, mainAvail);
    if (main != null) {
      specs[i].main = main;
      fixedSum += main;
    } else if (horizontal && spread) {
      specs[i].flex = true;
      specs[i].main = specs[i].natural.w;
      flexCount++;
    } else {
      specs[i].main = horizontal ? specs[i].natural.w : specs[i].natural.h;
      fixedSum += specs[i].main;
    }
  }
  if (flexCount) {
    leftover = mainAvail - fixedSum;
    if (leftover >= 0) {
      share = leftover / flexCount;
      for (i = 0; i < specs.length; i++) if (specs[i].flex) specs[i].main = share;
    } else {
      flexNatural = 0;
      for (i = 0; i < specs.length; i++) if (specs[i].flex) flexNatural += specs[i].main;
      factor = (fixedSum + flexNatural) > 0 ? mainAvail / (fixedSum + flexNatural) : 1;
      gap *= factor;
      for (i = 0; i < specs.length; i++) specs[i].main *= factor;
    }
  } else if (fixedSum > mainAvail && fixedSum > 0) {
    factor = mainAvail / fixedSum;
    gap *= factor;
    for (i = 0; i < specs.length; i++) specs[i].main *= factor;
  }
  cursor = horizontal ? x : y;
  for (i = 0; i < specs.length; i++) {
    cross = studioState.wireDim(horizontal ? specs[i].item.height : specs[i].item.width, crossAvail);
    crossPos = 0;
    if (cross == null) {
      if (align === "center" || align === "start" || align === "end") {
        cross = Math.min(crossAvail, horizontal ? specs[i].natural.h : specs[i].natural.w);
      } else {
        cross = crossAvail;
      }
    } else {
      cross = Math.min(crossAvail, cross);
    }
    if (cross < crossAvail) {
      if (align === "end") crossPos = crossAvail - cross;
      else if (align === "start") crossPos = 0;
      else if (align === "center" || cross != crossAvail) crossPos = (crossAvail - cross) / 2;
    }
    if (horizontal) {
      slots.push({ entry: specs[i].entry, x: cursor, y: y + crossPos, w: specs[i].main, h: cross });
    } else {
      slots.push({ entry: specs[i].entry, x: x + crossPos, y: cursor, w: cross, h: specs[i].main });
    }
    cursor += specs[i].main + gap;
  }
  return slots;
};

studioState.wirePut = function(node, path, controls, x, y, w, h, boxes, canvasW, depth, stack) {
  var resolved;
  var item;
  var id;
  var type;
  var box;
  var pad;
  var kids;
  var entries;
  var i;
  var held = false;
  if (!node || boxes.length >= 200 || depth > 16 || w < 2 || h < 2) return;
  resolved = studioState.wireResolve(node, controls);
  if (!resolved) return;
  item = resolved.node;
  id = resolved.id;
  if (studioState.wireHidden(item, canvasW)) return;
  type = item.type || "control";
  box = {
    x: Math.round(x),
    y: Math.round(y),
    w: Math.round(Math.max(1, w)),
    h: Math.round(Math.max(1, h)),
    text: studioState.wireLabel(item, id)
  };
  if (studioState.wireHot(path)) box.hot = true;
  boxes.push(box);
  if (!studioState.wireContainer(type) || !studioState.wireArray(item.children)) return;
  if (id && stack[id]) return;
  if (id) {
    stack[id] = true;
    held = true;
  }
  pad = studioState.wirePadOf(item);
  entries = [];
  kids = item.children;
  for (i = 0; i < kids.length; i++) {
    entries.push({ node: kids[i], path: path.concat([i]) });
  }
  studioState.wirePaint(entries, controls, x + pad, y + studioState.wireCaption,
    Math.max(0, w - pad * 2), Math.max(0, h - studioState.wireCaption - pad),
    item.layout || { type: "vertical" }, boxes, canvasW, depth + 1, stack);
  if (held) delete stack[id];
};

studioState.wirePaint = function(entries, controls, x, y, w, h, layout, boxes, canvasW, depth, stack) {
  var slots = studioState.wireSlots(entries, controls, x, y, w, h, layout, canvasW, depth, stack);
  var i;
  for (i = 0; i < slots.length; i++) {
    studioState.wirePut(slots[i].entry.node, slots[i].entry.path, controls,
      slots[i].x, slots[i].y, slots[i].w, slots[i].h, boxes, canvasW, depth, stack);
  }
};

studioState.wireMenus = function(menus, x, y, width, boxes) {
  var i;
  var menu;
  var label;
  var cursor = x;
  var span;
  var gap = studioState.wireGap;
  var sizes = [];
  var sum = 0;
  var factor = 1;
  if (!studioState.wireArray(menus)) return 0;
  for (i = 0; i < menus.length; i++) {
    menu = menus[i];
    if (!menu || typeof menu !== "object") continue;
    label = studioState.wireText(menu.text) || studioState.wireText(menu.label) || "Menu";
    span = Math.max(64, 16 + label.length * 7);
    sizes.push({ label: label, w: span });
    if (sizes.length > 1) sum += gap;
    sum += span;
  }
  if (!sizes.length) return 0;
  if (sum > width && sum > 0) factor = width / sum;
  for (i = 0; i < sizes.length; i++) {
    boxes.push({
      x: Math.round(cursor),
      y: Math.round(y),
      w: Math.round(Math.max(8, sizes[i].w * factor)),
      h: studioState.wireMenu,
      text: sizes[i].label
    });
    cursor += sizes[i].w * factor + gap * factor;
  }
  return studioState.wireMenu;
};

studioState.wireMenuColumns = function(menus, boxes, width, height) {
  var i;
  var j;
  var menu;
  var items;
  var label;
  var cursor = 12;
  var column = 160;
  var top;
  if (!studioState.wireArray(menus)) return;
  for (i = 0; i < menus.length && boxes.length < 200; i++) {
    menu = menus[i];
    if (!menu || typeof menu !== "object") continue;
    if (cursor > width - 40) break;
    label = studioState.wireText(menu.text) || studioState.wireText(menu.label) || "Menu";
    top = 12;
    boxes.push({ x: cursor, y: top, w: Math.min(column, width - cursor - 12), h: studioState.wireMenu, text: label });
    top += studioState.wireMenu + 4;
    items = menu.items;
    if (studioState.wireArray(items)) {
      for (j = 0; j < items.length && boxes.length < 200; j++) {
        label = studioState.wireText(items[j] && items[j].text) || studioState.wireText(items[j] && items[j].label) || "Item";
        boxes.push({ x: cursor, y: top, w: Math.min(column, width - cursor - 12), h: 22, text: label });
        top += 26;
        if (top > height - 24) break;
      }
    }
    cursor += column + 12;
  }
};

studioState.wireFilePicture = function(doc) {
  var width = 800;
  var height = 600;
  var boxes = [];
  var controls = studioState.wireControls(doc);
  var win = doc && doc.ui ? doc.ui.window : null;
  var entries = [];
  var children;
  var i;
  var contentY;
  var ids;
  var stack = {};
  if (!doc || !doc.ui) return { width: width, height: height, boxes: boxes };
  if (win && typeof win === "object") {
    if (typeof win.width === "number" && isFinite(win.width) && win.width > 0) width = win.width;
    if (typeof win.height === "number" && isFinite(win.height) && win.height > 0) height = win.height;
    boxes.push({
      x: 0,
      y: 0,
      w: Math.round(width),
      h: studioState.wireTitle,
      text: studioState.wireText(win.title) || "Window"
    });
    contentY = studioState.wireTitle;
    if (studioState.wireMenus(doc.ui.menus, 0, contentY, width, boxes)) contentY += studioState.wireMenu;
    children = win.layout && win.layout.children;
    if (studioState.wireArray(children)) {
      for (i = 0; i < children.length; i++) entries.push({ node: children[i], path: [i] });
    }
    studioState.wirePaint(entries, controls, studioState.wirePad, contentY + studioState.wirePad,
      Math.max(0, width - studioState.wirePad * 2),
      Math.max(0, height - contentY - studioState.wirePad * 2),
      win.layout || { type: "vertical" }, boxes, width, 0, stack);
    return { width: Math.round(width), height: Math.round(height), boxes: boxes };
  }
  if (studioState.wireArray(doc.ui.menus) && doc.ui.menus.length) {
    studioState.wireMenuColumns(doc.ui.menus, boxes, width, height);
    return { width: width, height: height, boxes: boxes };
  }
  ids = studioState.keysOf(controls);
  ids.sort();
  for (i = 0; i < ids.length; i++) entries.push({ node: ids[i], path: [i] });
  if (entries.length) {
    studioState.wirePaint(entries, controls, studioState.wirePad, studioState.wirePad,
      width - studioState.wirePad * 2, height - studioState.wirePad * 2,
      { type: "vertical" }, boxes, width, 0, stack);
  }
  if (!boxes.length && doc.ui.splash && typeof doc.ui.splash.image === "string") {
    boxes.push({
      x: 24,
      y: 24,
      w: width - 48,
      h: 80,
      text: "splash  " + studioState.wireText(doc.ui.splash.image)
    });
  }
  return { width: width, height: height, boxes: boxes };
};

studioState.wirePartPicture = function(doc) {
  var width = 800;
  var height = 600;
  var boxes = [];
  var controls = studioState.wireControls(doc);
  var roots = studioState.designRootList ? studioState.designRootList() : [];
  var entries = [];
  var i;
  var id;
  var path;
  var node;
  var stack = {};
  for (i = 0; i < roots.length; i++) {
    id = roots[i];
    path = studioState.controlPath ? studioState.controlPath(id) : null;
    node = path && studioState.nodeAt ? studioState.nodeAt(path) : null;
    if (node == null) node = controls[id] || id;
    entries.push({ node: node, path: path || [i] });
  }
  if (!entries.length && doc && doc.ui && doc.ui.window && doc.ui.window.layout &&
      studioState.wireArray(doc.ui.window.layout.children)) {
    return studioState.wireFilePicture(doc);
  }
  studioState.wirePaint(entries, controls, studioState.wirePad, studioState.wirePad,
    width - studioState.wirePad * 2, height - studioState.wirePad * 2,
    { type: "vertical" }, boxes, width, 0, stack);
  return { width: width, height: height, boxes: boxes };
};

studioState.wirePicture = function(doc, part) {
  if (!doc || typeof doc !== "object" || !doc.ui || typeof doc.ui !== "object") {
    return { width: 800, height: 600, boxes: [] };
  }
  if (part) return studioState.wirePartPicture(doc);
  return studioState.wireFilePicture(doc);
};

studioState.paintDesignWire = function() {
  var picture;
  if (!dom.setWireframe) return;
  studioState.wireSelect = true;
  picture = studioState.wirePicture(studioState.ui, !!studioState.designFile);
  studioState.wireSelect = false;
  dom.setWireframe("design-wire", JSON.stringify(picture));
};

studioState.paintPreviewWire = function() {
  if (!dom.setWireframe) return;
  studioState.wireSelect = false;
  dom.setWireframe("ui-wire", JSON.stringify(studioState.wirePicture(studioState.previewDoc, false)));
};

studioState.applyViewMode = function() {
  var wire = studioState.viewMode === "wire";
  dom.setVisible("outline", !wire);
  dom.setVisible("design-wire", wire);
  dom.setVisible("ui-preview", !wire);
  dom.setVisible("ui-wire", wire);
};

studioState.showOutline = function() {
  studioState.viewMode = "outline";
  studioState.applyViewMode();
  dom.setStatus("Showing the outline.");
};

studioState.showWireframe = function() {
  studioState.viewMode = "wire";
  studioState.applyViewMode();
  studioState.paintDesignWire();
  studioState.paintPreviewWire();
  dom.setStatus("Showing the wireframe.");
};

studio.showOutline = studioState.showOutline;
studio.showWireframe = studioState.showWireframe;
