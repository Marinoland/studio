function StudioTextSearchEngine(getLimit) {
  var self = this;

  function escapeRegExp(text) {
    return String(text).replace(/[\\^$*+?.()|[\]{}]/g, "\\$&");
  }

  this.escapeRegExp = escapeRegExp;

  this.pattern = function(query, caseSensitive, regex) {
    var source = regex ? query : escapeRegExp(query);
    try {
      return new RegExp(source, caseSensitive ? "g" : "gi");
    } catch (error) {
      return null;
    }
  };

  function isWordChar(ch) {
    return ch !== "" && /[A-Za-z0-9_]/.test(ch);
  }

  this.isWordChar = isWordChar;

  this.isBoundary = function(text, index) {
    var left = index > 0 && isWordChar(text.charAt(index - 1));
    var right = index < text.length && isWordChar(text.charAt(index));
    return left !== right;
  };

  this.preview = function(text, start) {
    var lineStart = text.lastIndexOf("\n", start - 1) + 1;
    var lineEnd = text.indexOf("\n", start);
    var line;
    var column;
    var from;
    var to;
    if (lineEnd < 0) lineEnd = text.length;
    line = text.substring(lineStart, lineEnd).replace(/[\u0000-\u001f\u007f]/g, " ");
    if (!line.replace(/^\s+|\s+$/g, "")) return "(blank line)";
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

  this.collectHits = function(path, text, pattern, wholeWord, hits) {
    var guard = 0;
    var match;
    var start;
    var end;
    var at = 0;
    var line = 1;
    var limit = getLimit();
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
      if (!wholeWord || (self.isBoundary(text, start) && self.isBoundary(text, end))) {
        hits.push({
          path: path,
          start: start,
          end: end,
          line: line,
          label: path + ":" + line + ": " + self.preview(text, start)
        });
        if (hits.length >= limit) return true;
      }
      if (pattern.lastIndex === start) pattern.lastIndex = start + 1;
      guard++;
      if (guard > text.length + 1) break;
    }
    return hits.length >= limit;
  };
}
