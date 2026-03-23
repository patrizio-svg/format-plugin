(() => {
  // code.ts
  var SIZES = {
    // Verticali
    "1080x1920": { w: 1080, h: 1920, category: "vertical" },
    "920x1000": { w: 920, h: 1e3, category: "vertical" },
    "850x1134": { w: 850, h: 1134, category: "vertical" },
    "500x856": { w: 500, h: 856, category: "vertical" },
    // Quadrati
    "1080x1080": { w: 1080, h: 1080, category: "square" },
    // Orizzontali
    "1200x630": { w: 1200, h: 630, category: "horizontal" },
    "1920x1080": { w: 1920, h: 1080, category: "horizontal" },
    "828x315": { w: 828, h: 315, category: "horizontal" },
    "1200x628": { w: 1200, h: 628, category: "horizontal" },
    "1200x600": { w: 1200, h: 600, category: "horizontal" },
    "1920x560": { w: 1920, h: 560, category: "horizontal" },
    "2800x800": { w: 2800, h: 800, category: "horizontal" },
    "2800x1200": { w: 2800, h: 1200, category: "horizontal" },
    "1730x722": { w: 1730, h: 722, category: "horizontal" },
    "1805x1200": { w: 1805, h: 1200, category: "horizontal" },
    "1900x1000": { w: 1900, h: 1e3, category: "horizontal" },
    "2560x856": { w: 2560, h: 856, category: "horizontal" }
  };
  var MASTER_NAMES = {
    vertical: "Master_Verticale",
    square: "Master_Quadrato",
    horizontal: "Master_Orizzontale"
  };
  var OUTPUT_PAGE_NAME = "Output Visuals";
  var MARGIN_RATIO = 0.05;
  var GAP_BETWEEN = 200;
  function findMaster(category) {
    const name = MASTER_NAMES[category];
    const nodes = figma.root.findAll((n) => n.type === "FRAME" && n.name === name);
    return nodes[0] || null;
  }
  function ensureOutputPage() {
    let page = figma.root.children.find((p) => p.type === "PAGE" && p.name === OUTPUT_PAGE_NAME);
    if (!page) {
      page = figma.createPage();
      page.name = OUTPUT_PAGE_NAME;
    }
    return page;
  }
  function renameFrame(frame, key, cat) {
    var prefix = cat === "vertical" ? "[Vertical]" : cat === "square" ? "[Square]" : "[Horizontal]";
    frame.name = prefix + " Design_" + key;
  }
  function horizontalStartCursor(page) {
    const frames = page.children.filter((n) => n.type === "FRAME");
    if (frames.length === 0) return 0;
    let maxRight = 0;
    for (const f of frames) {
      const right = f.x + f.width;
      if (right > maxRight) maxRight = right;
    }
    return Math.round(maxRight + GAP_BETWEEN);
  }
  function findChildByName(root, name) {
    var direct = null;
    if ("children" in root) {
      var kids = root.children;
      for (var i = 0; i < kids.length; i++) {
        if ("name" in kids[i] && kids[i].name === name) {
          direct = kids[i];
          break;
        }
      }
    }
    if (direct) return direct;
    if ("findOne" in root) {
      var found = root.findOne(function(n) {
        return "name" in n && n.name === name;
      });
      if (found) return found;
    }
    return null;
  }
  async function loadAllFonts(node) {
    const texts = node.findAll((n) => n.type === "TEXT");
    for (var i = 0; i < texts.length; i++) {
      try {
        const t = texts[i];
        const s = 0, e = t.characters.length;
        const fn = t.getRangeFontName(s, e);
        if (fn !== figma.mixed) {
          await figma.loadFontAsync(fn);
        }
      } catch (e) {
      }
    }
  }
  async function scaleTreeUniform(node, s) {
    try {
      if ("resizeWithoutConstraints" in node && "width" in node && "height" in node) {
        node.resizeWithoutConstraints(Math.max(1, node.width * s), Math.max(1, node.height * s));
      }
      if (node.type === "TEXT") {
        await loadAllFonts(node);
        const t = node;
        const start = 0, end = t.characters.length;
        const fs = t.getRangeFontSize(start, end);
        if (fs !== figma.mixed && typeof fs === "number") {
          t.setRangeFontSize(start, end, Math.max(1, Math.round(fs * s)));
        }
        t.textAutoResize = "HEIGHT";
        t.resizeWithoutConstraints(Math.max(1, t.width), Math.max(1, t.height));
      }
      if ("x" in node && "y" in node) {
        node.x = node.x * s;
        node.y = node.y * s;
      }
      if ("children" in node) {
        var kids = node.children;
        for (var i = 0; i < kids.length; i++) {
          await scaleTreeUniform(kids[i], s);
        }
      }
    } catch (e) {
    }
  }
  function ensureImageFillStretch(node, frame) {
    if (!("fills" in node)) return;
    try {
      var fills = node.fills;
      if (fills && fills.length) {
        var newFills = [];
        for (var i = 0; i < fills.length; i++) {
          var p = fills[i];
          if (p.type === "IMAGE") {
            var q = JSON.parse(JSON.stringify(p));
            q.scaleMode = "FILL";
            newFills.push(q);
          } else {
            newFills.push(p);
          }
        }
        node.fills = newFills;
      }
    } catch (e) {
    }
    if ("resizeWithoutConstraints" in node) {
      try {
        node.resizeWithoutConstraints(frame.width, frame.height);
      } catch (e) {
      }
    }
    if ("x" in node && "y" in node) {
      try {
        node.x = 0;
        node.y = 0;
      } catch (e) {
      }
    }
  }
  function positionContent(content, frame, category, margin) {
    var w = content.width;
    var h = content.height;
    var x = margin;
    var y = Math.round((frame.height - h) / 2);
    if (category === "vertical") {
      x = Math.round((frame.width - w) / 2);
      y = Math.round(frame.height - margin - h);
    } else if (category === "square") {
      x = margin;
      y = Math.round((frame.height - h) / 2);
    } else {
      x = margin;
      y = Math.round((frame.height - h) / 2);
    }
    x = Math.max(margin, Math.min(x, frame.width - margin - w));
    y = Math.max(margin, Math.min(y, frame.height - margin - h));
    try {
      content.x = x;
      content.y = y;
    } catch (e) {
    }
  }
  async function adaptFromMasterStructure(frame, masterSize, category) {
    var content = findChildByName(frame, "Content");
    var bg = findChildByName(frame, "Background IMG");
    if (bg) ensureImageFillStretch(bg, frame);
    if (content) {
      var sx = frame.width / masterSize.w;
      var sy = frame.height / masterSize.h;
      var s = Math.min(sx, sy);
      await scaleTreeUniform(content, s);
      var margin = Math.round(frame.width * MARGIN_RATIO);
      var w = content.width;
      var h = content.height;
      if (w > frame.width - margin * 2 || h > frame.height - margin * 2) {
        var s2 = Math.min(
          (frame.width - margin * 2) / Math.max(1, w),
          (frame.height - margin * 2) / Math.max(1, h)
        );
        await scaleTreeUniform(content, s2);
      }
      positionContent(content, frame, category, margin);
    }
  }
  function normalizeKeys(input) {
    if (Array.isArray(input)) {
      var out = [];
      for (var i = 0; i < input.length; i++) if (input[i]) out.push(String(input[i]));
      var set = {};
      var uniq = [];
      for (var j = 0; j < out.length; j++) {
        if (!set[out[j]]) {
          set[out[j]] = true;
          uniq.push(out[j]);
        }
      }
      return uniq;
    }
    var all = [];
    for (var k in SIZES) if (SIZES.hasOwnProperty(k)) all.push(k);
    return all;
  }
  async function buildOne(master, spec) {
    const clone = master.clone();
    clone.resizeWithoutConstraints(spec.w, spec.h);
    await adaptFromMasterStructure(clone, { w: master.width, h: master.height }, spec.category);
    return clone;
  }
  async function processOne(key) {
    var spec = SIZES[key];
    if (!spec) return null;
    var master = findMaster(spec.category);
    if (!master) {
      figma.notify("Master mancante: " + MASTER_NAMES[spec.category]);
      return null;
    }
    const frame = await buildOne(master, spec);
    renameFrame(frame, key, spec.category);
    return frame;
  }
  async function generateFor(sizeKeys) {
    var keys = normalizeKeys(sizeKeys);
    var page = ensureOutputPage();
    const built = [];
    for (var i = 0; i < keys.length; i++) {
      try {
        const f = await processOne(keys[i]);
        if (f) built.push(f);
      } catch (e) {
      }
    }
    let cursorX = horizontalStartCursor(page);
    const baselineY = 0;
    for (const f of built) {
      page.appendChild(f);
      f.x = cursorX;
      f.y = baselineY;
      cursorX += f.width + GAP_BETWEEN;
    }
    figma.currentPage = page;
    figma.notify("Generated " + built.length + "/" + keys.length + " formats");
    if (built.length) figma.viewport.scrollAndZoomIntoView(built);
  }
  figma.showUI(__html__, { width: 380, height: 700 });
  figma.ui.onmessage = async (msg) => {
    if (msg && msg.type === "generate") {
      await generateFor(msg.sizes);
      figma.ui.postMessage({ done: true });
    }
  };
})();
