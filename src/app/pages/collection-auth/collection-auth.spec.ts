import { TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  ActivatedRouteSnapshot,
  convertToParamMap,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
  withHashLocation,
} from '@angular/router';
import { ComponentFixture } from '@angular/core/testing';
import { CollectionAuth } from './collection-auth';
import {
  authorizeCollection,
  collectionAuthGuard,
  isCollectionAuthorized,
} from './collection-auth.guard';

/** 測試用 index.json：kamigakari 需密碼、open 設定 nopass */
const INDEX = [
  { name: 'kamigakari', title: '神我狩', originalTitle: 'カミガカリ', accent: '#4a593d' },
  { name: 'open', title: '開放合集', originalTitle: 'OPEN', accent: '#0f766e', nopass: true },
];

/** mock fetch：任何請求都回 index.json 清單（CollectionsService.load 用） */
function stubIndex(): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, json: async (): Promise<unknown> => INDEX })),
  );
}

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('collectionAuthGuard', () => {
  beforeEach(() => {
    stubIndex();
    TestBed.configureTestingModule({ providers: [provideRouter([], withHashLocation())] });
  });

  const route = (name: string) =>
    ({ paramMap: convertToParamMap({ name }) }) as ActivatedRouteSnapshot;
  const state = (url: string) => ({ url }) as RouterStateSnapshot;
  /** 守衛使用 inject()，需在 injection context 內呼叫 */
  const invokeGuard = async (name: string, url: string): Promise<boolean | UrlTree> =>
    (await TestBed.runInInjectionContext(() =>
      collectionAuthGuard(route(name), state(url)),
   )) as boolean | UrlTree;

  it('passes when the auth status is already stored', async () => {
    authorizeCollection('kamigakari');
    expect(isCollectionAuthorized('kamigakari')).toBe(true);
    expect(await invokeGuard('kamigakari', '/kamigakari')).toBe(true);
  });

  it('passes collections marked nopass in index.json', async () => {
    expect(await invokeGuard('open', '/open/docs/x')).toBe(true);
  });

  it('passes unknown collections through to the NotFound fallback', async () => {
    expect(await invokeGuard('ghost', '/ghost')).toBe(true);
  });

  it('redirects to /auth/{name} with the original url when not authorized', async () => {
    const result = await invokeGuard('kamigakari', '/kamigakari/docs/basic');

    expect(result).toBeInstanceOf(UrlTree);
    const tree = result as UrlTree;
    expect(tree.queryParamMap.get('redirect')).toBe('/kamigakari/docs/basic');
    expect(tree.toString()).toContain('/auth/kamigakari');
  });

  it('does not authorize other collections with one password', async () => {
    authorizeCollection('kamigakari');
    expect(isCollectionAuthorized('shinobigami')).toBe(false);
  });
});

describe('CollectionAuth', () => {
  /** 建立驗證頁元件（redirect query 參數以 mock ActivatedRoute 注入） */
  async function setupPage(name = 'kamigakari', query: Record<string, string> = {}) {
    stubIndex();
    TestBed.configureTestingModule({
      imports: [CollectionAuth],
      providers: [
        provideRouter([], withHashLocation()),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } },
      ],
    });
    const fixture = TestBed.createComponent(CollectionAuth);
    fixture.componentRef.setInput('name', name);
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve)); // 等 index.json 載入（標題以顯示名更新）
    fixture.detectChanges();
    return fixture;
  }

  /** 填入密碼並送出表單 */
  function submitForm(fixture: ComponentFixture<CollectionAuth>, value: string): void {
    const root = fixture.nativeElement as HTMLElement;
    const input = root.querySelector<HTMLInputElement>('input[type="password"]');
    const form = root.querySelector('form');
    if (!input || !form) throw new Error('找不到密碼輸入框或表單');
    input.value = value;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }

  it('shows the collection display name in the prompt', async () => {
    const fixture = await setupPage();

    expect((fixture.nativeElement as HTMLElement).querySelector('.hint')?.textContent).toContain(
      '神我狩',
    );
  });

  it('authorizes and navigates to the redirect target on correct password', async () => {
    const fixture = await setupPage('kamigakari', { redirect: '/kamigakari/docs/basic' });
    const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    submitForm(fixture, 'kamigakari');

    expect(localStorage.getItem('kamigakari-auth-status')).toBe('true');
    expect(nav).toHaveBeenCalledWith('/kamigakari/docs/basic');
  });

  it('shows an error and does not authorize on wrong password', async () => {
    const fixture = await setupPage();
    const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    submitForm(fixture, 'wrong-password');

    expect(localStorage.getItem('kamigakari-auth-status')).toBeNull();
    expect(nav).not.toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).querySelector('.error')?.textContent).toContain(
      '密碼不正確',
    );
  });

  it('falls back to the collection home for redirects outside the collection', async () => {
    const fixture = await setupPage('kamigakari', { redirect: '/other/docs' });
    const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    submitForm(fixture, 'kamigakari');

    expect(nav).toHaveBeenCalledWith('/kamigakari');
  });
});