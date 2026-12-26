function StudioUiSearchParser() {
  this.parse = function(text) {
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
}
