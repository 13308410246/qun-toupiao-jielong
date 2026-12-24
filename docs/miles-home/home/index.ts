/**
 * H01 首屏与回访 / H02 搜索 - the page only wires platform APIs and events.
 *
 * All rules live elsewhere: ordering and filtering in `@youyongya/domain`
 * (`home-first-screen`, `resume-card`, `tool-search`, `invite-route`), render
 * data in `shared/home/home-view.ts`, local state in
 * `shared/home/home-state-store.ts`, the recent list in the M01 library scope.
 * This file never inspects a record, a member name or an amount.
 */
import {
  inviteFromQuery,
  launchTarget,
  resolveHomeTarget,
  type LibraryRecentEntry,
  type ResumeCandidate,
} from '@youyongya/domain';
import { TOOLS } from '../../shared/registry/catalog';
import { isToolOpenable, registryPolicy } from '../../shared/registry/registry';
import { loadClientConfig } from '../../shared/config/config-client';
import { wxConfigTransport } from '../../shared/config/wx-config-transport';
import { wxStorage } from '../../shared/storage/platform-storage';
import { UserStorage } from '../../shared/storage/user-storage';
import { cacheContentSection } from '../../shared/content/date-card-content';
import {
  buildHomeView,
  nextExpandedCategory,
  type HomeCategoryCard,
  type HomeView,
  type SearchState,
  type ToolTile,
} from '../../shared/home/home-view';
import { openRoute, wxRouteApi } from '../../shared/home/tab-navigation';
import {
  cardTargets,
  dismissCard,
  loadHomeState,
  pendingCandidates,
} from '../../shared/home/home-state-store';
import { RECORD_CARD_PREFIX } from '../../shared/home/resume-candidates';
import { resolveToolRoute, NOT_AVAILABLE_NOTICE } from '../../shared/home/tool-routes';
import { LibraryStore } from '../../shared/library/library-store';
import {
  openTool,
  INITIAL_LIBRARY_VIEW,
  type LibraryViewState,
} from '../../shared/library/library-controller';
import type { RecentDisplayRow } from '@youyongya/domain';
import { LOCAL_RECORD_USER, loadRecords, recordsStore } from '../../shared/records/records-storage';
import { homeRecordHint } from '@youyongya/domain';

const LOCAL_USER = 'local';
const SUBJECT_KEY = 'ydyy:session:subject';
const CONFIG_RETRY_DELAY_MS = 400;
const NO_TEXT = '';
const SEARCH_PLACEHOLDER = '搜 AA、约饭、头像';
/** Duplicate-tap window for one tool entry; a later tap always reopens it. */
const TOOL_TAP_DEBOUNCE_MS = 1000;

/**
 * What the template actually renders. `categories` (every tool, grouped)
 * is the 工具 hub's shape — the home template never reads it — and a
 * collapsed accordion card renders only its head, so neither belongs in
 * page data: render() runs on every search keystroke, and setData would
 * otherwise ship ~160 tool tiles to the view layer each time.
 */
type HomeRenderView = Omit<HomeView, 'categories'>;

interface HomePageData extends HomeRenderView {
  /**
   * `loading` until local data is read; `empty` only when the policy hides
   * every tool or the search has no match - never on first paint.
   */
  readonly phase: 'loading' | 'ready' | 'empty' | 'error';
  readonly offline: boolean;
  readonly errorText: string;
  readonly searchPlaceholder: string;
  /** Catalog category of the one expanded accordion card; '' = all collapsed. */
  readonly expandedCategory: string;
  /**
   * Favorited tool ids as a lookup for the star badge on expanded tool
   * cards and recent chips. Personal data, so it stays empty until the
   * account is authorized - the same gate as the recent list.
   */
  readonly favoriteIds: Readonly<Record<string, boolean>>;
}

interface HomePageMethods {
  onLoad(query: Readonly<Record<string, string | undefined>>): void;
  onShow(): void;
  onUnload(): void;
  render(): void;
  refreshConfig(): void;
  refreshPersonal(): void;
  onSearchInput(event: { detail: { value: string } }): void;
  onSearchConfirm(): void;
  onClearSearch(): void;
  onActionTouchStart(event: { currentTarget: { dataset: { action: string } } }): void;
  onActionTap(event: { currentTarget: { dataset: { action: string } } }): void;
  onCardTap(): void;
  onCategoryTap(event: { currentTarget: { dataset: { category: string } } }): void;
  onCardDismiss(): void;
  onOpenHub(): void;
  onToolTap(event: { currentTarget: { dataset: { tool: string } } }): void;
  onRecentTap(event: { currentTarget: { dataset: { tool: string } } }): void;
  consumeOldLink(): void;
  onRetryConfig(): void;
}

interface HomePageMemory {
  policy: ReturnType<typeof registryPolicy>;
  candidates: readonly ResumeCandidate[];
  dismissed: readonly string[];
  targets: Readonly<Record<string, string>>;
  recent: readonly LibraryRecentEntry[];
  library: LibraryViewState;
  query: string;
  composing: boolean;
  confirmed: boolean;
  slotClosed: boolean;
  lastCardId: string;
  heldAction: string | null;
  cardId: string;
  offline: boolean;
  authorized: boolean;
  /** Last tool opened from home, for duplicate-tap debounce only. */
  lastToolTap: { toolId: string; at: number } | null;
  /** Old-link target waiting for the first config load. */
  pendingToolLink: string;
  /** Accordion state; survives render() recomputes (config, recents, search). */
  expandedCategory: string;
}

const memory: HomePageMemory = {
  policy: registryPolicy(null),
  candidates: [],
  dismissed: [],
  targets: {},
  recent: [],
  library: INITIAL_LIBRARY_VIEW,
  query: '',
  composing: false,
  confirmed: false,
  slotClosed: false,
  lastCardId: '',
  heldAction: null,
  cardId: '',
  offline: false,
  authorized: false,
  lastToolTap: null,
  pendingToolLink: '',
  expandedCategory: '',
};

function userStorage(): UserStorage {
  return new UserStorage({ storage: wxStorage(wx), userId: LOCAL_USER });
}

/** A real account session exists; without it no personal card or recent row shows. */
function hasSession(): boolean {
  const value = wxStorage(wx).get(SUBJECT_KEY);
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * Candidates read from this device only: registered pending tasks and a
 * pinned record. The record hint is generic - never its title or date.
 */
function localCandidates(): readonly ResumeCandidate[] {
  const pending = loadHomeState(userStorage()).pending;
  const fromPending = pendingCandidates(pending, memory.authorized);
  const records = loadRecords(recordsStore(wxStorage(wx), LOCAL_RECORD_USER));
  const hint = homeRecordHint(records.items);
  const firstPinned = records.items.find(
    (item) => item.pinned === true && item.archiveStatus === 'active',
  );
  if (!hint.visible || firstPinned === undefined) return fromPending;
  return [
    ...fromPending,
    {
      kind: 'pinned',
      id: `${RECORD_CARD_PREFIX}${firstPinned.id}`,
      updatedAt: firstPinned.manualOrder,
      waitingFor: 'me',
      status: 'open',
      actionLabel: '查看我的纪念日',
    },
  ];
}

/** Drops the hub-only grouping and collapsed cards' tool tiles (see above). */
function renderView(view: HomeView): HomeRenderView {
  return {
    actions: view.actions,
    categoryCards: view.categoryCards.map((card) =>
      card.expanded ? card : { ...card, tools: [] },
    ),
    hasCategories: view.hasCategories,
    search: view.search,
    resume: view.resume,
    recent: view.recent,
    hasRecent: view.hasRecent,
  };
}

function initialData(): HomePageData {
  const view = buildHomeView({
    entries: TOOLS,
    policy: memory.policy,
    expandedCategory: memory.expandedCategory,
    recent: [],
    dismissed: [],
    candidates: [],
    authorized: false,
    offline: false,
    query: '',
    composing: false,
    confirmed: false,
    slotClosed: false,
    lastCardId: '',
  });
  return {
    ...renderView(view),
    phase: 'loading',
    offline: false,
    errorText: NO_TEXT,
    searchPlaceholder: SEARCH_PLACEHOLDER,
    expandedCategory: memory.expandedCategory,
    favoriteIds: {},
  };
}

function recordTargets(pinnedRecordId: string | null): Readonly<Record<string, string>> {
  return {
    'aa-saved': 'S02',
    ...(pinnedRecordId === null ? {} : { [`${RECORD_CARD_PREFIX}${pinnedRecordId}`]: 'R01' }),
  };
}

// typings 里 off 的回调参数写成了 GeneralCallbackResult，与 on 不一致，
// 取交集才能把同一个函数对象同时传给 on/off。
type NetworkStatusHandler = (
  result:
    WechatMiniprogram.OnNetworkStatusChangeListenerResult | WechatMiniprogram.GeneralCallbackResult,
) => void;
let networkHandler: NetworkStatusHandler | null = null;
let configRetryTimer: ReturnType<typeof setTimeout> | null = null;
function removeNetworkHandler(): void {
  if (networkHandler !== null && typeof wx.offNetworkStatusChange === 'function') {
    wx.offNetworkStatusChange(networkHandler);
  }
}

Page<HomePageData, HomePageMethods>({
  data: initialData(),

  onLoad(query): void {
    // 邀请链接优先于首页：直接进入对应活动，不展示首页。
    const invite = inviteFromQuery(query);
    const target = launchTarget(invite);
    if (invite !== null && target.method !== 'none') {
      // The domain path is `pages/activity/activity?id=…`: wx.redirectTo
      // needs an absolute path, and the activity page reads `invite`.
      void wx.redirectTo({
        url: `/pages/activity/activity?invite=${encodeURIComponent(invite.activityId)}`,
        fail: () => void wx.showToast({ title: '页面暂时打不开，请稍后重试', icon: 'none' }),
      });
      return;
    }
    this.render();
    this.refreshConfig();
    this.refreshPersonal();
    // 旧链接：?tool=ID 在配置加载后再判定，模块已收起时留在板块首页并说明原因。
    const toolId = query['tool'];
    if (toolId !== undefined) memory.pendingToolLink = toolId;
    void wx.getNetworkType({
      success: (result) => {
        memory.offline = result.networkType === 'none';
        this.render();
      },
    });
    removeNetworkHandler();
    networkHandler = (result) => {
      if (!('isConnected' in result)) return;
      memory.offline = !result.isConnected;
      this.render();
    };
    wx.onNetworkStatusChange(networkHandler);
  },

  /** Tab pages stay alive: recents recorded on 工具页/我的 show up on return. */
  onShow(): void {
    this.refreshPersonal();
  },

  onUnload(): void {
    memory.heldAction = null;
    if (configRetryTimer !== null) clearTimeout(configRetryTimer);
    configRetryTimer = null;
    removeNetworkHandler();
    networkHandler = null;
  },

  /** Recomputes the view from memory; the four tools never move. */
  render(): void {
    const view = buildHomeView({
      entries: TOOLS,
      policy: memory.policy,
      expandedCategory: memory.expandedCategory,
      recent: memory.recent,
      dismissed: memory.dismissed,
      candidates: memory.candidates,
      authorized: memory.authorized,
      offline: memory.offline,
      query: memory.query,
      composing: memory.composing,
      confirmed: memory.confirmed,
      slotClosed: memory.slotClosed,
      lastCardId: memory.lastCardId,
    });
    // A category hidden by a fresh config cannot stay expanded invisibly.
    if (
      memory.expandedCategory !== '' &&
      !view.categoryCards.some((card) => card.name === memory.expandedCategory)
    ) {
      memory.expandedCategory = '';
    }
    if (view.resume.visible) memory.lastCardId = view.resume.cardId;
    memory.cardId = view.resume.cardId;
    // `empty` is a real state, never the first paint: it means the policy
    // hides every tool (or the search matched nothing, which the search block
    // already explains). Local data has been read by now.
    const phase = !view.hasCategories && !view.search.active ? 'empty' : 'ready';
    this.setData({
      ...renderView(view),
      phase,
      offline: memory.offline,
      errorText: NO_TEXT,
      searchPlaceholder: SEARCH_PLACEHOLDER,
      expandedCategory: memory.expandedCategory,
      favoriteIds: memory.authorized
        ? Object.fromEntries(memory.library.library.favorites.map((entry) => [entry.toolId, true]))
        : {},
    });
  },

  refreshConfig(): void {
    loadClientConfig(wxConfigTransport(wx), getApp<IAppOption>().globalData.apiBaseUrl)
      .then((result) => {
        memory.policy = registryPolicy(result.config);
        cacheContentSection(wxStorage(wx), result.config.contents);
        this.render();
        this.consumeOldLink();
      })
      .catch(() => {
        // Offline: local tools stay usable; the banner offers a retry.
        this.setData({ phase: 'error', errorText: '暂时连不上，其他工具仍可用' });
        this.consumeOldLink();
      });
  },

  /**
   * An old deep link (`?tool=ID`) waits here until the first config load, so a
   * module hidden by remote config is treated like a removed one: the link
   * falls back to the section home instead of opening an unpublished page.
   */

  consumeOldLink(): void {
    const toolId = memory.pendingToolLink;
    if (toolId === '') return;
    memory.pendingToolLink = '';
    const target = resolveToolRoute(toolId, (id) => isToolOpenable(id, memory.policy));
    if (target.path !== null) {
      // An old link may point at a page that is now a tab: switchTab replaces
      // the entry the same way redirectTo did.
      openRoute(target.path, wxRouteApi(wx), () => {
        void wx.showToast({ title: '页面暂时打不开，请稍后重试', icon: 'none' });
      });
      return;
    }
    // Stays on the home page (section home) and explains why, without content.
    void wx.showToast({ title: target.notice, icon: 'none' });
  },

  refreshPersonal(): void {
    memory.authorized = hasSession();
    const store = new LibraryStore(userStorage());
    const loaded = store.load();
    memory.library = { ...INITIAL_LIBRARY_VIEW, phase: 'ready', library: loaded.state };
    memory.recent = loaded.state.recent;
    memory.candidates = memory.authorized ? localCandidates() : [];
    const pinned = memory.candidates.find((candidate) =>
      candidate.id.startsWith(RECORD_CARD_PREFIX),
    );
    memory.targets = {
      ...recordTargets(pinned === undefined ? null : pinned.id.slice(RECORD_CARD_PREFIX.length)),
      ...cardTargets(loadHomeState(userStorage()).pending),
    };
    this.render();
  },

  onSearchInput(event): void {
    memory.query = event.detail.value;
    memory.confirmed = false;
    this.render();
  },

  onSearchConfirm(): void {
    memory.confirmed = true;
    this.render();
    const first = this.data.search.rows[0];
    if (first !== undefined) {
      this.onToolTap({ currentTarget: { dataset: { tool: first.id } } });
    }
  },

  onClearSearch(): void {
    memory.query = '';
    memory.confirmed = false;
    this.render();
  },

  /** Captured on touch-start: a card that arrives later cannot steal the release. */
  onActionTouchStart(event): void {
    memory.heldAction = event.currentTarget.dataset.action;
  },

  onActionTap(event): void {
    const target = resolveHomeTarget({
      heldAction: memory.heldAction,
      releasedAction: event.currentTarget.dataset.action,
      cardAction: null,
    });
    memory.heldAction = null;
    if (target === null) return;
    const action = this.data.actions.find((item) => item.id === target);
    if (action === undefined) return;
    this.onToolTap({ currentTarget: { dataset: { tool: action.id } } });
  },

  onCardTap(): void {
    if (!this.data.resume.visible) return;
    // A card without a page target is inert: never fall back to a navigation
    // entry (首页 has no route of its own) and toast a dead end.
    const toolId = memory.targets[this.data.resume.cardId];
    if (toolId === undefined) return;
    this.onToolTap({ currentTarget: { dataset: { tool: toolId } } });
  },

  onCardDismiss(): void {
    if (memory.cardId === '') return;
    memory.dismissed = dismissCard(userStorage(), memory.cardId);
    memory.slotClosed = true;
    this.render();
  },

  /** Accordion: one category open at a time; tapping it again collapses all. */
  onCategoryTap(event): void {
    memory.expandedCategory = nextExpandedCategory(
      memory.expandedCategory,
      event.currentTarget.dataset.category,
    );
    this.render();
  },

  /**
   * Opens a tool; a missing page keeps the entry with a notice. Only a
   * duplicate tap inside the debounce window is ignored - the same tool
   * must reopen every time the user comes back to it. (A once-ever guard
   * keyed by a gesture counter that only quick actions incremented made
   * every category/search/recent entry dead after its first open.)
   */
  onToolTap(event): void {
    const toolId = event.currentTarget.dataset.tool;
    const target = resolveToolRoute(toolId, (id) => isToolOpenable(id, memory.policy));
    if (target.path === null) {
      void wx.showToast({ title: target.notice, icon: 'none' });
      return;
    }
    const now = Date.now();
    const last = memory.lastToolTap;
    if (last !== null && last.toolId === toolId && now - last.at < TOOL_TAP_DEBOUNCE_MS) return;
    memory.lastToolTap = { toolId, at: now };
    memory.library = openTool(memory.library, toolId, target.path, now);
    new LibraryStore(userStorage()).save(memory.library.library);
    // A tool that is also a tab (记录/我的) must be opened with switchTab.
    openRoute(target.path, wxRouteApi(wx), () => {
      // A failed open must not debounce the retry.
      memory.lastToolTap = null;
      void wx.showToast({ title: '页面暂时打不开，请稍后重试', icon: 'none' });
    });
  },

  /** The full catalog (with favorites) lives on the 工具 tab; secondary entry. */
  onOpenHub(): void {
    openRoute('/pages/category/category', wxRouteApi(wx), () => {
      void wx.showToast({ title: '页面暂时打不开，请稍后重试', icon: 'none' });
    });
  },

  /** A recent row opens like a tool chip, but only while its module is open. */
  onRecentTap(event): void {
    const toolId = event.currentTarget.dataset.tool;
    if (!isToolOpenable(toolId, memory.policy)) {
      void wx.showToast({ title: NOT_AVAILABLE_NOTICE, icon: 'none' });
      return;
    }
    this.onToolTap(event);
  },

  onRetryConfig(): void {
    this.setData({ phase: 'loading' });
    if (configRetryTimer !== null) clearTimeout(configRetryTimer);
    configRetryTimer = setTimeout(() => {
      configRetryTimer = null;
      this.refreshConfig();
    }, CONFIG_RETRY_DELAY_MS);
  },
});

// The template's data shape, kept exported for the type checker.
export type HomeTemplateData = HomePageData & {
  actions: readonly ToolTile[];
  categoryCards: readonly HomeCategoryCard[];
  search: SearchState;
  recent: readonly RecentDisplayRow[];
};
