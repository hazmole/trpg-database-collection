/**
 * 搜尋結果關鍵字標示：把 container 內文字命中的關鍵字以 <mark class="search-hit"> 包起
 * （黃底樣式定義於全域 styles.scss——動態插入的節點沒有元件樣式的 _ngcontent scope 屬性，
 * 元件層級樣式命中不了）。
 * 兩函式均冪等：套用時一律先還原先前標記再重新標示，重複呼叫（關鍵字變更、清單重渲染）
 * 不會疊加或殘留；只走文字節點，不改資料本身，純展示層操作。
 */

/** 搜尋命中標記 class（mark.search-hit；樣式在 styles.scss） */
const MARK_CLASS = 'search-hit';

/** 不移動文字節點的容器標籤（內文不是可標示的文字） */
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA']);

/** 還原 container 內所有搜尋命中標記回純文字（合併被拆開的相鄰文字節點）；無標記時無事發生 */
export function clearSearchHighlight(container: HTMLElement): void {
  for (const mark of [...container.querySelectorAll(`mark.${MARK_CLASS}`)]) {
    const parent = mark.parentNode;
    if (!parent) continue;
    parent.replaceChild(document.createTextNode(mark.textContent ?? ''), mark);
    parent.normalize(); // 合併還原後相鄰的文字節點，恢復 Angular 插入前的結構
  }
}

/**
 * 以 <mark> 標出 container 內（不分大小寫）含 query 的文字；query 僅空白時等於只清除舊標記。
 * container 為 null／undefined（如尚未渲染）時直接返回。
 */
export function applySearchHighlight(
  container: HTMLElement | null | undefined,
  query: string,
): void {
  if (!container) return;
  clearSearchHighlight(container);

  const q = query.trim().toLowerCase();
  if (!q) return;

  // 先收集文字節點再逐一修改（遍歷中動 DOM 會使 walker 失效）
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      const tag = node.parentElement?.tagName;
      if (tag && SKIP_TAGS.has(tag)) return NodeFilter.FILTER_REJECT;
      return (node.nodeValue ?? '').toLowerCase().includes(q)
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT;
    },
  });

  const targets: Text[] = [];
  while (walker.nextNode()) targets.push(walker.currentNode as Text);

  for (const node of targets) {
    const text = node.nodeValue ?? '';
    const lower = text.toLowerCase();
    const frag = document.createDocumentFragment();
    let cursor = 0;
    let idx = lower.indexOf(q);
    while (idx !== -1) {
      if (idx > cursor) frag.appendChild(document.createTextNode(text.slice(cursor, idx)));
      const mark = document.createElement('mark');
      mark.className = MARK_CLASS;
      mark.textContent = text.slice(idx, idx + q.length); // 保留原大小寫
      frag.appendChild(mark);
      cursor = idx + q.length;
      idx = lower.indexOf(q, cursor);
    }
    if (cursor < text.length) frag.appendChild(document.createTextNode(text.slice(cursor)));
    node.replaceWith(frag);
  }
}