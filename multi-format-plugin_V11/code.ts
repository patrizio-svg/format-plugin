// ==================================================
// Multi-Format Visuals Generator — MASTER-BASED, SAFE
// Layout di output: TUTTI AFFIANCATI ORIZZONTALMENTE
// ==================================================

type Category = 'horizontal' | 'square' | 'vertical';

const SIZES: Record<string, { w: number; h: number; category: Category }> = {
  // Verticali
  "1080x1920": { w: 1080, h: 1920, category: "vertical" },
  "920x1000":  { w: 920,  h: 1000, category: "vertical" },
  "850x1134":  { w: 850,  h: 1134, category: "vertical" },
  "500x856":   { w: 500,  h: 856,  category: "vertical" },

  // Quadrati
  "1080x1080": { w: 1080, h: 1080, category: "square" },

  // Orizzontali
  "1200x630":  { w: 1200, h: 630,  category: "horizontal" },
  "1920x1080": { w: 1920, h: 1080, category: "horizontal" },
  "828x315":   { w: 828,  h: 315,  category: "horizontal" },
  "1200x628":  { w: 1200, h: 628,  category: "horizontal" },
  "1200x600":  { w: 1200, h: 600,  category: "horizontal" },
  "1920x560":  { w: 1920, h: 560,  category: "horizontal" },
  "2800x800":  { w: 2800, h: 800,  category: "horizontal" },
  "2800x1200": { w: 2800, h: 1200, category: "horizontal" },
  "1730x722":  { w: 1730, h: 722,  category: "horizontal" },
  "1805x1200": { w: 1805, h: 1200, category: "horizontal" },
  "1900x1000": { w: 1900, h: 1000, category: "horizontal" },
  "2560x856":  { w: 2560, h: 856,  category: "horizontal" }
};

const MASTER_NAMES = {
  vertical: "Master_Verticale",
  square: "Master_Quadrato",
  horizontal: "Master_Orizzontale"
};

const OUTPUT_PAGE_NAME = "Output Visuals";
const MARGIN_RATIO = 0.05; // 5%
const GAP_BETWEEN = 200;   // spazio orizzontale tra i frame generati

// ---------- helpers ----------
function findMaster(category: Category): FrameNode | null {
  const name = MASTER_NAMES[category];
  const nodes = figma.root.findAll(n => n.type === "FRAME" && (n as FrameNode).name === name) as FrameNode[];
  return nodes[0] || null;
}

function ensureOutputPage(): PageNode {
  let page = figma.root.children.find(p => p.type === "PAGE" && (p as PageNode).name === OUTPUT_PAGE_NAME) as PageNode;
  if (!page) { page = figma.createPage(); page.name = OUTPUT_PAGE_NAME; }
  return page;
}

function renameFrame(frame: FrameNode, key: string, cat: Category) {
  var prefix = cat === "vertical" ? "[Vertical]" : (cat === "square" ? "[Square]" : "[Horizontal]");
  frame.name = prefix + " Design_" + key;
}

// Calcola il punto di partenza per posizionare in orizzontale (alla fine degli eventuali frame esistenti)
function horizontalStartCursor(page: PageNode): number {
  const frames = page.children.filter(n => n.type === 'FRAME') as FrameNode[];
  if (frames.length === 0) return 0;
  let maxRight = 0;
  for (const f of frames) {
    const right = f.x + f.width;
    if (right > maxRight) maxRight = right;
  }
  return Math.round(maxRight + GAP_BETWEEN);
}

function findChildByName<T extends SceneNode = any>(root: SceneNode, name: string): T | null {
  var direct: SceneNode | null = null;
  if ("children" in root) {
    var kids = (root as any).children as SceneNode[];
    for (var i=0;i<kids.length;i++) {
      if ("name" in kids[i] && (kids[i] as any).name === name) { direct = kids[i]; break; }
    }
  }
  if (direct) return direct as any;
  if ("findOne" in root) {
    var found = (root as any).findOne(function(n: SceneNode){ return "name" in n && (n as any).name === name; });
    if (found) return found as any;
  }
  return null;
}

// ---------- scaling (uniforme su tutto il sottoalbero) ----------
async function loadAllFonts(node: SceneNode) {
  const texts = node.findAll(n => n.type === "TEXT") as TextNode[];
  for (var i=0;i<texts.length;i++) {
    try {
      const t = texts[i];
      const s = 0, e = t.characters.length;
      const fn = t.getRangeFontName(s, e);
      if (fn !== figma.mixed) { await figma.loadFontAsync(fn as FontName); }
    } catch {}
  }
}

async function scaleTreeUniform(node: SceneNode, s: number) {
  try {
    if ("resizeWithoutConstraints" in node && "width" in node && "height" in node) {
      (node as any).resizeWithoutConstraints(Math.max(1, (node as any).width * s), Math.max(1, (node as any).height * s));
    }
    if (node.type === "TEXT") {
      await loadAllFonts(node);
      const t = node as TextNode;
      const start = 0, end = t.characters.length;
      const fs = t.getRangeFontSize(start, end);
      if (fs !== figma.mixed && typeof fs === "number") {
        t.setRangeFontSize(start, end, Math.max(1, Math.round(fs * s)));
      }
      t.textAutoResize = "HEIGHT";
      (t as any).resizeWithoutConstraints(Math.max(1, t.width), Math.max(1, t.height));
    }
    if ("x" in node && "y" in node) {
      (node as any).x = (node as any).x * s;
      (node as any).y = (node as any).y * s;
    }
    if ("children" in node) {
      var kids = (node as any).children as SceneNode[];
      for (var i=0;i<kids.length;i++) { await scaleTreeUniform(kids[i], s); }
    }
  } catch {}
}

// ---------- background: stretch "FILL" senza spread ----------
function ensureImageFillStretch(node: SceneNode, frame: FrameNode) {
  if (!("fills" in node)) return;
  try {
    var fills = (node as any).fills as readonly Paint[];
    if (fills && fills.length) {
      var newFills: Paint[] = [];
      for (var i=0;i<fills.length;i++) {
        var p = fills[i];
        if (p.type === "IMAGE") {
          var q = JSON.parse(JSON.stringify(p)) as ImagePaint;
          q.scaleMode = "FILL";
          newFills.push(q as Paint);
        } else {
          newFills.push(p);
        }
      }
      (node as any).fills = newFills;
    }
  } catch {}
  if ("resizeWithoutConstraints" in node) {
    try { (node as any).resizeWithoutConstraints(frame.width, frame.height); } catch {}
  }
  if ("x" in node && "y" in node) {
    try { (node as any).x = 0; (node as any).y = 0; } catch {}
  }
}

// ---------- posizionamento del blocco Content ----------
function positionContent(content: SceneNode, frame: FrameNode, category: Category, margin: number) {
  var w = (content as any).width as number;
  var h = (content as any).height as number;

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

  x = Math.max(margin, Math.min(x, frame.width  - margin - w));
  y = Math.max(margin, Math.min(y, frame.height - margin - h));

  try {
    (content as any).x = x;
    (content as any).y = y;
  } catch {}
}

// ---------- adattamento layout dal master ----------
async function adaptFromMasterStructure(frame: FrameNode, masterSize: {w:number; h:number}, category: Category) {
  var content = findChildByName<SceneNode>(frame, "Content");
  var bg = findChildByName<SceneNode>(frame, "Background IMG");

  if (bg) ensureImageFillStretch(bg, frame);

  if (content) {
    var sx = frame.width / masterSize.w;
    var sy = frame.height / masterSize.h;
    var s = Math.min(sx, sy);
    await scaleTreeUniform(content, s);

    var margin = Math.round(frame.width * MARGIN_RATIO);
    var w = (content as any).width as number;
    var h = (content as any).height as number;
    if (w > frame.width - margin*2 || h > frame.height - margin*2) {
      var s2 = Math.min(
        (frame.width  - margin*2) / Math.max(1, w),
        (frame.height - margin*2) / Math.max(1, h)
      );
      await scaleTreeUniform(content, s2);
    }

    positionContent(content, frame, category, margin);
  }
}

// ---------- generazione ----------
function normalizeKeys(input: any): string[] {
  if (Array.isArray(input)) {
    var out: string[] = [];
    for (var i=0;i<input.length;i++) if (input[i]) out.push(String(input[i]));
    var set: {[k:string]: true} = {};
    var uniq: string[] = [];
    for (var j=0;j<out.length;j++) { if (!set[out[j]]) { set[out[j]] = true; uniq.push(out[j]); } }
    return uniq;
  }
  var all: string[] = [];
  for (var k in SIZES) if (SIZES.hasOwnProperty(k)) all.push(k);
  return all;
}

// crea il frame adattato ma NON lo posiziona: lo restituisce
async function buildOne(master: FrameNode, spec: {w:number; h:number; category: Category}): Promise<FrameNode> {
  const clone = master.clone();
  clone.resizeWithoutConstraints(spec.w, spec.h);
  await adaptFromMasterStructure(clone, { w: master.width, h: master.height }, spec.category);
  return clone;
}

async function processOne(key: string): Promise<FrameNode | null> {
  var spec = SIZES[key];
  if (!spec) return null;

  var master = findMaster(spec.category);
  if (!master) { figma.notify("Master mancante: " + MASTER_NAMES[spec.category]); return null; }

  const frame = await buildOne(master, spec);
  renameFrame(frame, key, spec.category);
  return frame;
}

async function generateFor(sizeKeys: any) {
  var keys = normalizeKeys(sizeKeys);
  var page = ensureOutputPage();

  // 1) costruisci tutti i frame
  const built: FrameNode[] = [];
  for (var i=0;i<keys.length;i++) {
    try {
      const f = await processOne(keys[i]);
      if (f) built.push(f);
    } catch(e) { /* continua */ }
  }

  // 2) posiziona TUTTO IN FILA (affiancati)
  let cursorX = horizontalStartCursor(page);
  const baselineY = 0; // tutti allineati in alto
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

// ---------- UI bridge ----------
figma.showUI(__html__, { width: 380, height: 700 });
figma.ui.onmessage = async (msg) => {
  if (msg && msg.type === "generate") {
    await generateFor(msg.sizes);
    figma.ui.postMessage({ done: true });
  }
};
