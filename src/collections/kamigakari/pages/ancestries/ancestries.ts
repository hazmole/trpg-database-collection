import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap, Router } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { DataItem } from '../../../../app/shared/renderers/data-renderer';
import { SelectTab, SelectTabItem } from '../../../../app/shared/select-tab/select-tab';

/** dat/ancestries.json 列（欄位寬容：缺檔缺欄位不致崩潰） */
interface Ancestry {
  name?: string | null;
  states?: Record<string, Record<string, number | null | undefined> | null | undefined> | null;
  feat?: { name?: string | null; effect?: (string | null)[] | null } | null;
  desc?: (string | null)[] | null;
}

/** 種族資料的呈現模型（模板直接消費，免再做索引存取） */
interface AncestryDetail {
  name: string;
  /** ［能力值類型］逐列 × ［主能力值］5 欄；null＝該項資料缺失 */
  stateRows: { label: string; cells: (number | null)[] }[];
  featName: string;
  featEffects: string[];
  /** 描述段落（已剔除空白行） */
  lore: string[];
}

/**
 * Kamigakari 種族頁：以 dat/ancestries.json 為主項目，每個種族一個分頁；
 * 當前分頁以 URL query 參數 `t`（種族名）記錄，無參數或找不到時回第一分頁。
 * 分頁下方顯示該種族的能力值／種族特性／描述，並列出 dat/talents-ancestry.json
 * 中 type 為 `ancestry-{種族名}` 的《種族天賦》（清單交 app-data-viewer 渲染）。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer, SelectTab],
  selector: 'app-custom-kamigakari-ancestries',
  styleUrl: './ancestries.scss',
  templateUrl: './ancestries.html',
})
export class KamigakariAncestriesPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；t 欄位決定當前種族分頁） */
  readonly queryMap = input<ParamMap | null>(null);

  /** ［能力值類型］列標籤（文檔《能力值類型》：戰士／通用／魔法） */
  protected readonly stateTypes = [
    { key: 'phy', label: '戰士' },
    { key: 'gen', label: '通用' },
    { key: 'mgc', label: '魔法' },
  ];

  /** ［主能力值］欄標籤（【體力】【敏捷】【知性】【精神】【幸運】） */
  protected readonly abilityCols = [
    { key: 'con', label: '體力' },
    { key: 'dex', label: '敏捷' },
    { key: 'int', label: '知性' },
    { key: 'wil', label: '精神' },
    { key: 'luc', label: '幸運' },
  ];

  private readonly router = inject(Router);

  private readonly dataFiles = inject(DataFilesService);

  private loadFile(file: string) {
    return resource({
      params: () => ({ name: this.name(), file }),
      loader: ({ params, abortSignal }) =>
        this.dataFiles.load(`collections/${params.name}/${params.file}`, abortSignal),
    });
  }

  /** 主項目（種族）與種族天賦兩份資料各自讀取、各自管理 loading／error */
  protected readonly ancestries = this.loadFile('dat/ancestries.json');
  protected readonly talents = this.loadFile('dat/talents-ancestry.json');

  protected readonly ancestriesError = computed(() => describeDataError(this.ancestries.error()));
  protected readonly talentsLoading = computed(() => this.talents.isLoading());
  protected readonly talentsError = computed(() => describeDataError(this.talents.error()));

  /** 分頁清單：依資料出現的種族逐一產生（種族名同時是分頁 key 與標籤） */
  protected readonly tabs = computed<SelectTabItem[]>(() =>
    (this.ancestries.value() ?? [])
      .map((item) => this.nameOf(item))
      .filter((n) => n !== '')
      .map((n) => ({ key: n, label: n })),
  );

  /** 當前分頁：query 參數 t 對應之種族名；無參數或找不到對應分頁 → 第一個 */
  protected readonly activeTab = computed(() => {
    const t = this.queryMap()?.get('t');
    const tabs = this.tabs();
    return t != null && tabs.some((tab) => tab.key === t) ? t : (tabs[0]?.key ?? '');
  });

  /** 當前種族完整資料（資料未抵／查無 → null，模板據此隱藏詳情區塊） */
  protected readonly detail = computed<AncestryDetail | null>(() => {
    const key = this.activeTab();
    const row = (this.ancestries.value() ?? []).find((item) => this.nameOf(item) === key);
    if (!row) return null;
    const a = row as unknown as Ancestry;
    return {
      name: key,
      stateRows: this.stateTypes.map(({ key: typeKey, label }) => ({
        label,
        cells: this.abilityCols.map(({ key: colKey }) => {
          const raw = a.states?.[typeKey]?.[colKey];
          return typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
        }),
      })),
      featName: a.feat?.name?.toString() ?? '',
      featEffects: (a.feat?.effect ?? []).filter((s): s is string => typeof s === 'string' && s.trim() !== ''),
      lore: (a.desc ?? []).filter((s): s is string => typeof s === 'string' && s.trim() !== ''),
    };
  });

  /** 符合當前種族的《種族天賦》：type ＝ ancestry-{種族名} */
  protected readonly visibleTalents = computed(() => {
    const type = `ancestry-${this.activeTab()}`;
    return (this.talents.value() ?? []).filter((item) =>
      item['type'] == null ? false : String(item['type']) === type,
    );
  });

  /** 選擇分頁 → 更新 URL 參數 t={種族名}（合併保留其他參數；瀏覽器前进／后退同步） */
  protected selectTab(key: string): void {
    if (key === this.activeTab()) return;
    void this.router.navigate([], { queryParams: { t: key }, queryParamsHandling: 'merge' });
  }

  private nameOf(item: DataItem): string {
    return item['name'] == null ? '' : String(item['name']);
  }

  protected readonly sortCfg: DataSort = {
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'phase', label: '時機' },
    ],
    default: { key: 'isLimit', order: 'desc' },
    hidden: true,
  };
}