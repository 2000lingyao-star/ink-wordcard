// 词库解析 + 错词本/进度持久化
// 手环 storage 单键容量有限，错词本按 700 字节分块存放
import storage from "@system.storage";

// 词库只在 app.ux 里 import 一次（打进 app.js），各页面从 global 取，
// 否则每页会各内联一份 184KB 词库，rpk 和三份内存都翻倍。
let LINES = null;

function lines() {
  if (!LINES) {
    const deck = (typeof global !== "undefined" && global.__deck) || "";
    LINES = deck.split("\n");
  }
  return LINES;
}

export function total() { return lines().length; }
export function tierStart() { return [0, 0, global.__hi || 0, (global.__hi || 0) + (global.__mid || 0)]; }
export function tierCount() { return [total(), global.__hi || 0, global.__mid || 0, global.__lo || 0]; }
export const TIER_NAME = ["全部", "高频", "中频", "低频"];

const cache = {};

// 单行 "word TAB 词性 释义|词性 释义 TAB 同根词"
export function parse(idx) {
  if (cache[idx]) return cache[idx];
  const line = lines()[idx] || "";
  const p = line.split("\t");
  const gloss = p[1] || "";
  const groups = [];
  const seg = gloss.split("|");
  for (let i = 0; i < seg.length; i++) {
    const g = seg[i];
    if (!g) continue;
    const sp = g.indexOf(" ");
    groups.push(sp > 0
      ? { pos: g.slice(0, sp) + ". ", body: g.slice(sp + 1) }
      : { pos: "", body: g });
  }
  const item = { w: p[0] || "", gloss: gloss, fam: p[2] || "", groups: groups };
  cache[idx] = item;
  return item;
}

export function tierOf(idx) {
  const hi = global.__hi || 0, mid = global.__mid || 0;
  return idx < hi ? "高频" : (idx < hi + mid ? "中频" : "低频");
}

// 错词本存的是小写单词，反查全局下标
export function findIndex(key) {
  const k = String(key).toLowerCase();
  const L = lines();
  for (let i = 0; i < L.length; i++) {
    if (L[i].toLowerCase().indexOf(k + "\t") === 0) return i;
  }
  return -1;
}

function splitChunks(keys) {
  const out = [];
  let cur = "";
  for (let i = 0; i < keys.length; i++) {
    if (cur.length + keys[i].length + 1 > 700) {
      out.push(cur.replace(/\s+$/, ""));
      cur = "";
    }
    cur += keys[i] + " ";
  }
  const last = cur.replace(/\s+$/, "");
  if (last) out.push(last);
  // 存储只留最后 8 块（约 600 词），保新不保旧
  return out.length > 8 ? out.slice(out.length - 8) : out;
}

export function loadWrong(cb) {
  storage.get({
    key: "wrn",
    default: "0",
    success: (d) => {
      const n = Math.min(parseInt(d, 10) || 0, 8);
      if (n === 0) { cb([]); return; }
      const parts = [];
      let done = 0;
      const finish = () => {
        done++;
        if (done === n) {
          cb(parts.join(" ").split(" ").filter((s) => s.length > 0));
        }
      };
      for (let i = 0; i < n; i++) {
        storage.get({
          key: "wr" + i,
          default: "",
          success: (s) => { parts[i] = s || ""; finish(); },
          fail: () => { parts[i] = ""; finish(); },
        });
      }
    },
    fail: () => cb([]),
  });
}

export function saveWrong(keys, cb) {
  const chunks = splitChunks(keys);
  const list = [{ key: "wrn", value: String(chunks.length) }];
  for (let i = 0; i < chunks.length; i++) {
    list.push({ key: "wr" + i, value: chunks[i] });
  }
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    if (cb) cb(keys.length);
  };
  let p = 0;
  const step = () => {
    if (p >= list.length) { finish(); return; }
    const it = list[p];
    p++;
    storage.set({ key: it.key, value: it.value, success: step, fail: step });
  };
  step();
  setTimeout(finish, 1500); // 兜底：某个 set 不回调时别把界面卡住
}

// 一次遍历批量反查，供错词本列表用
export function resolve(keys) {
  const want = {};
  for (let i = 0; i < keys.length; i++) want[keys[i]] = -1;
  let left = keys.length;
  const L = lines();
  for (let i = 0; i < L.length && left > 0; i++) {
    const tab = L[i].indexOf("\t");
    const k = L[i].slice(0, tab).toLowerCase();
    if (want[k] !== undefined && want[k] < 0) { want[k] = i; left--; }
  }
  const out = [];
  for (let i = 0; i < keys.length; i++) {
    out.push({ key: keys[i], idx: want[keys[i]] });
  }
  return out;
}

export function getNum(key, cb) {
  storage.get({
    key: key,
    default: "0",
    success: (d) => cb(parseInt(d, 10) || 0),
    fail: () => cb(0),
  });
}

// 当前选中词：页面间交接用（storage 已验证可用，不依赖模块单例）
export function setSel(w) {
  storage.set({ key: "selw", value: String(w || "") });
}

export function getSel(cb) {
  storage.get({
    key: "selw",
    default: "",
    success: (d) => cb(d || ""),
    fail: () => cb(""),
  });
}

// 长单词自适应字号：预算宽度(DP) / 每个字符约 0.58 字号，夹在 11~30 之间
export function fitFont(word, budget) {
  const len = String(word || "").length || 1;
  const f = Math.floor((budget || 148) / (len * 0.58));
  return Math.min(30, Math.max(11, f));
}

export function setNum(key, v) {
  storage.set({ key: key, value: String(v) });
}
