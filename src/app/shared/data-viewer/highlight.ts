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
 * 以 <mark> 標出 container 內含各 keywords 的文字（逐一命中、逐一包起）；
 * 詞清單為空或全為空白時等於只清除舊標記。caseSensitive 改用大小寫敏感比對。
 * 多詞的重疊命中區間依「起點在前、同起點長者在前」排序後合併，標記不巢套不重疊。
 * container 為 null／undefined（如尚未渲染）時直接返回。
 */
export function applySearchHighlight(
  container: HTMLElement | null | undefined,
  keywords: readonly string[],
  caseSensitive = false,
): void {
  if (!container) return;
  clearSearchHighlight(container);

  // 空白詞忽略；大小寫不敏感時摺疊並去重（'AB' 與 'ab' 視為同詞）
  const needles = [
    ...new Set(
      keywords
        .map((word) => (caseSensitive ? word : word.toLowerCase()))
        .filter((word) => word.trim() !== ''),
    ),
  ];
  if (needles.length === 0) return;

  // 先收集文字節點再逐一修改（遍歷中動 DOM 會使 walker 失效）
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      const tag = node.parentElement?.tagName;
      if (tag && SKIP_TAGS.has(tag)) return NodeFilter.FILTER_REJECT;
      const text = caseSensitive ? (node.nodeValue ?? '') : (node.nodeValue ?? '').toLowerCase();
      return needles.some((needle) => text.includes(needle))
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT;
    },
  });

  const targets: Text[] = [];
  while (walker.nextNode()) targets.push(walker.currentNode as Text);

  for (const node of targets) {
    const text = node.nodeValue ?? '';
    const lower = caseSensitive ? text : text.toLowerCase();

    // 收集所有詞的命中區間，按「起點先者、同起點長者」排序後依次取用、跳過重疊
    const ranges: { start: number; end: number }[] = [];
    for (const needle of needles) {
      let idx = lower.indexOf(needle);
      while (idx !== -1) {
        ranges.push({ start: idx, end: idx + needle.length });
        idx = lower.indexOf(needle, idx + needle.length);
      }
    }
    ranges.sort((a, b) => a.start - b.start || b.end - a.end);

    const frag = document.createDocumentFragment();
    let cursor = 0;
    for (const range of ranges) {
      if (range.start < cursor) continue; // 與已標區間重疊，跳過
      if (range.start > cursor) {
        frag.appendChild(document.createTextNode(text.slice(cursor, range.start)));
      }
      const mark = document.createElement('mark');
      mark.className = MARK_CLASS;
      mark.textContent = text.slice(range.start, range.end); // 保留原大小寫
      frag.appendChild(mark);
      cursor = range.end;
    }
    if (cursor < text.length) frag.appendChild(document.createTextNode(text.slice(cursor)));
    node.replaceWith(frag);
  }
}