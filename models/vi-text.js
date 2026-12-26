function StudioViText() {
  function viBreakLen(text, index) {
    if (index < 0 || index >= text.length) return 0;
    if (text.charAt(index) === "\r") {
      if (index + 1 < text.length && text.charAt(index + 1) === "\n") return 2;
      return 1;
    }
    if (text.charAt(index) === "\n") return 1;
    return 0;
  }

  function viLineStart(text, index) {
    var i = index;
    if (i > text.length) i = text.length;
    if (i < 0) i = 0;
    if (i === text.length && i > 0 && (text.charAt(i - 1) === "\n" || text.charAt(i - 1) === "\r")) {
      i--;
      if (i > 0 && text.charAt(i) === "\n" && text.charAt(i - 1) === "\r") i--;
    }
    while (i > 0 && text.charAt(i - 1) !== "\n" && text.charAt(i - 1) !== "\r") i--;
    return i;
  }

  function viLineEnd(text, index) {
    var i = viLineStart(text, index);
    while (i < text.length && text.charAt(i) !== "\n" && text.charAt(i) !== "\r") i++;
    return i;
  }

  function viNormalPlace(text, index) {
    var start;
    var end;
    if (text.length === 0) return 0;
    if (index < 0) index = 0;
    if (index > text.length) index = text.length;
    start = viLineStart(text, index);
    end = viLineEnd(text, index);
    if (end <= start) return start;
    if (index >= end) return end - 1;
    return index;
  }

  function viIsCursor(text, index) {
    if (index < 0) return false;
    if (text.length === 0) return index === 0;
    return viNormalPlace(text, index) === index;
  }

  function viNextLine(text, index) {
    var end = viLineEnd(text, index);
    var br = viBreakLen(text, end);
    if (br === 0) return -1;
    if (end + br >= text.length) return -1;
    return end + br;
  }

  function viPrevLine(text, index) {
    var start = viLineStart(text, index);
    if (start === 0) return -1;
    return viLineStart(text, start - 1);
  }

  function viLineCount(text) {
    var n = 1;
    var i = 0;
    var b;
    if (text.length === 0) return 1;
    while (i < text.length) {
      b = viBreakLen(text, i);
      if (b > 0) {
        if (i + b < text.length) n++;
        i += b;
      } else {
        i++;
      }
    }
    return n;
  }

  function viLineStartAt(text, number) {
    var n = 1;
    var i = 0;
    var b;
    var last = viLineCount(text);
    if (number < 1) number = 1;
    if (number > last) number = last;
    if (text.length === 0 || number === 1) return 0;
    while (i < text.length && n < number) {
      b = viBreakLen(text, i);
      if (b > 0) {
        i += b;
        n++;
      } else {
        i++;
      }
    }
    if (i > text.length) return text.length;
    return i;
  }

  function viFirstNonBlank(text, index) {
    var i = viLineStart(text, index);
    var end = viLineEnd(text, index);
    while (i < end && (text.charAt(i) === " " || text.charAt(i) === "\t")) i++;
    return viNormalPlace(text, i);
  }

  function viPlaceColumn(text, line, column) {
    var start = viLineStart(text, line);
    var end = viLineEnd(text, line);
    var at;
    if (end <= start) return start;
    at = start + column;
    if (at >= end) at = end - 1;
    if (at < start) at = start;
    return at;
  }

  function viFileNewline(text) {
    if (text.indexOf("\r\n") !== -1) return "\r\n";
    return "\n";
  }

  function viIsWord(ch) {
    return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") ||
      (ch >= "0" && ch <= "9") || ch === "_";
  }

  function viIsBlank(ch) {
    return ch === " " || ch === "\t";
  }

  function viSkipSpace(text, index) {
    var i = index;
    var b;
    while (i < text.length) {
      b = viBreakLen(text, i);
      if (b > 0) {
        if (i + b >= text.length) return text.length;
        i += b;
      } else if (viIsBlank(text.charAt(i))) {
        i++;
      } else {
        break;
      }
    }
    return i;
  }

  function viWordForward(text, caret) {
    var i = caret;
    var ch;
    if (i >= text.length) return -1;
    if (viBreakLen(text, i) > 0) return viSkipSpace(text, i);
    ch = text.charAt(i);
    if (viIsBlank(ch)) return viSkipSpace(text, i);
    if (viIsWord(ch)) {
      while (i < text.length && viIsWord(text.charAt(i))) i++;
    } else {
      while (i < text.length && viBreakLen(text, i) === 0 &&
          !viIsBlank(text.charAt(i)) && !viIsWord(text.charAt(i))) {
        i++;
      }
    }
    return viSkipSpace(text, i);
  }

  function viWordEnd(text, caret) {
    var i = caret;
    var ch;
    if (text.length === 0 || caret >= text.length) return -1;
    if (viBreakLen(text, i) > 0) i += viBreakLen(text, i);
    else i++;
    i = viSkipSpace(text, i);
    if (i >= text.length) return -1;
    ch = text.charAt(i);
    if (viIsWord(ch)) {
      while (i + 1 < text.length && viIsWord(text.charAt(i + 1))) i++;
    } else if (!viIsBlank(ch) && viBreakLen(text, i) === 0) {
      while (i + 1 < text.length && viBreakLen(text, i + 1) === 0 &&
          !viIsBlank(text.charAt(i + 1)) && !viIsWord(text.charAt(i + 1))) {
        i++;
      }
    } else {
      return -1;
    }
    return i;
  }

  function viWordBack(text, caret) {
    var i = caret;
    if (i <= 0) return -1;
    i--;
    while (i > 0 && (viIsBlank(text.charAt(i)) || viBreakLen(text, i) > 0)) i--;
    if (i < 0 || viBreakLen(text, i) > 0) return -1;
    if (viIsWord(text.charAt(i))) {
      while (i > 0 && viIsWord(text.charAt(i - 1))) i--;
    } else if (!viIsBlank(text.charAt(i))) {
      while (i > 0 && viBreakLen(text, i - 1) === 0 &&
          !viIsBlank(text.charAt(i - 1)) && !viIsWord(text.charAt(i - 1))) {
        i--;
      }
    }
    return i;
  }

  function viRepeatStep(text, caret, count, step) {
    var at = caret;
    var i;
    var next;
    for (i = 0; i < count; i++) {
      next = step(text, at);
      if (next < 0 || next === at) break;
      at = next;
    }
    return at;
  }

  function viFindHit(text, caret, ch, dir, count) {
    var start = viLineStart(text, caret);
    var end = viLineEnd(text, caret);
    var i;
    var seen = 0;
    if (!ch || count < 1) return -1;
    if (dir >= 0) {
      for (i = caret + 1; i < end; i++) {
        if (text.charAt(i) === ch) {
          seen++;
          if (seen === count) return i;
        }
      }
    } else {
      for (i = caret - 1; i >= start; i--) {
        if (text.charAt(i) === ch) {
          seen++;
          if (seen === count) return i;
        }
      }
    }
    return -1;
  }

  this.viBreakLen = viBreakLen;
  this.viLineStart = viLineStart;
  this.viLineEnd = viLineEnd;
  this.viNormalPlace = viNormalPlace;
  this.viIsCursor = viIsCursor;
  this.viNextLine = viNextLine;
  this.viPrevLine = viPrevLine;
  this.viLineCount = viLineCount;
  this.viLineStartAt = viLineStartAt;
  this.viFirstNonBlank = viFirstNonBlank;
  this.viPlaceColumn = viPlaceColumn;
  this.viFileNewline = viFileNewline;
  this.viIsWord = viIsWord;
  this.viIsBlank = viIsBlank;
  this.viSkipSpace = viSkipSpace;
  this.viWordForward = viWordForward;
  this.viWordEnd = viWordEnd;
  this.viWordBack = viWordBack;
  this.viRepeatStep = viRepeatStep;
  this.viFindHit = viFindHit;
}
