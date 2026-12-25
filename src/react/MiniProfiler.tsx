import { CheckIcon, ChevronRightIcon, ClipboardDocumentIcon, EyeIcon, EyeSlashIcon, ListBulletIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { Switch, Transition } from "@headlessui/react";
import clsx from "clsx";
import { Fragment, useCallback, type CSSProperties, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { buildCurlCommand, buildPostmanCollection, splitEntryUrl } from "../core/export";
import { defaultProfilerStore } from "../core/store";
import type { ProfileEntry, ProfilerStore, UrlMatcher } from "../core/types";
import { matchesUrl, stripNestedObjects } from "../core/utils";
import { ProfilerCodeEditor } from "./ProfilerCodeEditor";
import { detectProfilerLocale, isProfilerLocale, PROFILER_MESSAGES, type ProfilerLocale, type ProfilerMessages } from "./i18n";

export type CornerPosition = 'bottom-left' | 'bottom-center' | 'bottom-right' | 'top-left' | 'top-center' | 'top-right';
export type SizePreset = 'sm' | 'md' | 'lg' | 'custom';
export type ProfilerTheme = 'dark' | 'light' | 'system';
export type ProfilerFont = 'mono' | 'sans';

/** Ayarlar panelinde ac/kapa ile gizlenebilen istek grubu (ornek: heartbeat istekleri) */
export interface RequestGroup {
    id: string;
    /** Ayarlarda gosterilecek etiket; dile gore farkli metin icin { tr, en } verilebilir */
    label: string | Partial<Record<ProfilerLocale, string>>;
    match: UrlMatcher | UrlMatcher[];
    /** Varsayilan gorunurluk. Varsayilan: true */
    defaultVisible?: boolean;
}

export interface MiniProfilerProps {
    /** false ise hicbir sey render edilmez. Varsayilan: true */
    enabled?: boolean;
    /** Kayitlarin okunacagi store. Varsayilan: defaultProfilerStore */
    store?: ProfilerStore;
    /** Goreli url'lerin cozulecegi taban adres (kayitta baseUrl yoksa). Varsayilan: window.location.origin */
    baseUrl?: string;
    /** Ayarlardan gizlenip gosterilebilen istek gruplari */
    requestGroups?: RequestGroup[];
    /** Bu genisligin altindaki ekranlarda profiler gizlenir. 0 verilirse hep gosterilir. Varsayilan: 768 */
    hideBelowWidth?: number;
    /** localStorage anahtar oneki. Varsayilan: "miniProfiler_" */
    storageKeyPrefix?: string;
    /** Portal container z-index degeri. Varsayilan: 2147483647 */
    zIndex?: number;
    /** Ilk acilista kose konumu (kullanici degistirirse localStorage'daki kullanilir) */
    defaultCorner?: CornerPosition;
    /** Ilk acilista panel boyutu */
    defaultSize?: Exclude<SizePreset, 'custom'>;
    /** false ise detaylarda Monaco yerine duz metin gosterilir. Varsayilan: true */
    useMonaco?: boolean;
    /** Panel basligi. Varsayilan: "MiniProfiler" */
    title?: string;
    /** Sayfa degisiminde listeyi temizle ayarinin varsayilani. Varsayilan: false */
    defaultClearOnNavigate?: boolean;
    /** Fare panelin uzerinde degilken opaklik (0.1 - 1). Kullanici ayarlardan degistirebilir. Varsayilan: 0.35 */
    defaultIdleOpacity?: number;
    /** Verilirse tema disaridan yonetilir ve ayarlardaki tema secimi gizlenir */
    theme?: ProfilerTheme;
    /** Kullanicinin ayarlardan degistirebildigi baslangic temasi. Varsayilan: "dark" */
    defaultTheme?: ProfilerTheme;
    /** Panel yazi tipi baslangic degeri (kullanici ayarlardan degistirebilir). Varsayilan: "mono" */
    defaultFont?: ProfilerFont;
    /** Mono yazi tipi ailesi; kod alanlari ve Monaco da bunu kullanir */
    monoFontFamily?: string;
    /** Sans yazi tipi ailesi */
    sansFontFamily?: string;
    /** Verilirse dil disaridan yonetilir ve ayarlardaki dil secimi gizlenir */
    locale?: ProfilerLocale;
    /** Kullanicinin ayarlardan degistirebildigi baslangic dili. Varsayilan: tarayici dili (tr degilse en) */
    defaultLocale?: ProfilerLocale;
    /** Secili dilin metinlerini kismen ezmek icin */
    messages?: Partial<ProfilerMessages>;
}

const MINI_PROFILER_CONTAINER_ID = 'mini-profiler-root';

const DEFAULT_MONO_FONT = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
const DEFAULT_SANS_FONT = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

const isProfilerTheme = (value: string | null): value is ProfilerTheme =>
    value === 'dark' || value === 'light' || value === 'system';
const DEFAULT_Z_INDEX = 2147483647;

// Ayri portal container: host uygulamanin modal/dialog overlay'lerinin ustunde kalir
const getMiniProfilerContainer = (zIndex: number) => {
    let container = document.getElementById(MINI_PROFILER_CONTAINER_ID);
    if (!container) {
        container = document.createElement('div');
        container.id = MINI_PROFILER_CONTAINER_ID;
        container.setAttribute('data-headlessui-portal', '');
        document.body.appendChild(container);
    }
    container.classList.add('mpp-root');
    container.style.position = 'relative';
    container.style.zIndex = String(zIndex);
    return container;
};

/** Store'daki kayitlari React'e baglar; kendi panelinizi yazmak icin kullanilabilir */
export const useProfilerEntries = (store: ProfilerStore = defaultProfilerStore) =>
    useSyncExternalStore(store.subscribe, store.getEntries, store.getEntries);

const useProfileStore = useProfilerEntries;

const useMediaQuery = (query: string | null) => {
    const subscribe = useCallback(
        (onChange: () => void) => {
            if (!query || typeof window === 'undefined' || !window.matchMedia) return () => undefined;
            const media = window.matchMedia(query);
            media.addEventListener('change', onChange);
            return () => media.removeEventListener('change', onChange);
        },
        [query],
    );
    const getSnapshot = () =>
        !!query && typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(query).matches;
    return useSyncExternalStore(subscribe, getSnapshot, () => false);
};

const createSettingsStorage = (prefix: string) => ({
    get(key: string): string | null {
        try {
            return window.localStorage.getItem(`${prefix}${key}`);
        } catch {
            return null;
        }
    },
    set(key: string, value: string) {
        try {
            window.localStorage.setItem(`${prefix}${key}`, value);
        } catch {
            // localStorage kullanilamiyor (private mod vb.)
        }
    },
    remove(key: string) {
        try {
            window.localStorage.removeItem(`${prefix}${key}`);
        } catch {
            // localStorage kullanilamiyor
        }
    },
});

// Size presets
const sizeConfig = {
    sm: { width: 420, height: 350, label: 'S' },
    md: { width: 520, height: 400, label: 'M' },
    lg: { width: 650, height: 600, label: 'L' },
    custom: { width: 520, height: 400, label: '⤡' },
};

const HEADER_HEIGHT = 50; // Sadece header gorunur kalmali (expanded modda)
const MARGIN = 16; // Kenar boslugu
const CORNER_MARGIN = 16; // Kose boslugu
const DEFAULT_IDLE_OPACITY = 0.35;
const MIN_IDLE_OPACITY = 0.1;
const MAX_IDLE_OPACITY = 1;

// Pozisyonu sinirlar icinde tut
// panelHeight yerine minVisibleHeight kullan - sadece header gorunmesi yeterli
const clampPosition = (pos: Position, panelWidth: number, minVisibleHeight: number): Position => {
    const maxX = Math.max(0, window.innerWidth - panelWidth);
    const maxY = Math.max(0, window.innerHeight - minVisibleHeight);
    return {
        x: Math.max(0, Math.min(maxX, pos.x)),
        y: Math.max(0, Math.min(maxY, pos.y))
    };
};

interface Position {
    x: number;
    y: number;
}

interface CustomSize {
    width: number;
    height: number;
}

interface SplitStart {
    ratio: number;
    mouseX: number;
    containerWidth: number;
}

interface RequestListResizeStart {
    width: number;
    mouseX: number;
    containerWidth: number;
}

type DetailModalLayout = 'center' | 'fullscreen' | 'left' | 'right';

const clampIdleOpacity = (value: number) => Math.max(MIN_IDLE_OPACITY, Math.min(MAX_IDLE_OPACITY, value));

const DEFAULT_CORNER_POSITION: CornerPosition = 'bottom-right';
const DEFAULT_CUSTOM_SIZE: CustomSize = { width: 420, height: 400 };
const DEFAULT_DETAIL_MODAL_LAYOUT: DetailModalLayout = 'center';
const DEFAULT_DETAIL_MODAL_SIZE: CustomSize = { width: 1080, height: 720 };
const DEFAULT_DETAIL_SPLIT_RATIO = 42;
const DEFAULT_REQUEST_LIST_WIDTH = 260;
const MIN_REQUEST_LIST_WIDTH = 180;
const MIN_DETAIL_CONTENT_WIDTH = 360;
const MINI_PROFILER_STORAGE_KEYS = [
    'clearOnNavigate',
    'cornerPosition',
    'size',
    'customSize',
    'position',
    'detailModalLayout',
    'detailModalSize',
    'detailSplitRatio',
    'requestListWidth',
    'showLeftColumn',
    'showRightColumn',
    'showRequestList',
    'idleOpacity',
    'showFilters',
    'showResponseNavigation',
    'theme',
    'font',
    'locale',
] as const;

const EMPTY_REQUEST_GROUPS: RequestGroup[] = [];

// "api" disindaki kaynaklar (ornek: "graphql", "dremio") listede rozet olarak gosterilir
const isCustomSource = (source: string | undefined): source is string => !!source && source !== 'api';

const getGroupStorageKey = (groupId: string) => `group_${groupId}`;

const readGroupVisibility = (
    groups: RequestGroup[],
    storage: ReturnType<typeof createSettingsStorage>,
): Record<string, boolean> =>
    Object.fromEntries(
        groups.map((group) => {
            const saved = storage.get(getGroupStorageKey(group.id));
            return [group.id, saved === null ? group.defaultVisible !== false : saved === 'true'];
        }),
    );

const isRequestVisible = (
    entry: ProfileEntry,
    groups: RequestGroup[],
    groupVisibility: Record<string, boolean>,
) => {
    if (groups.length === 0) return true;
    return groups.every((group) => {
        if (groupVisibility[group.id] !== false) return true;
        const matchers = Array.isArray(group.match) ? group.match : [group.match];
        return !matchesUrl(entry.url, matchers);
    });
};

/**
 * Sayfadaki HTTP isteklerini listeleyen surukle-birak profiler paneli.
 * SSR'da ve ilk render'da hicbir sey cizmez; istemcide mount olduktan sonra portal acar.
 */
export function MiniProfiler(props: MiniProfilerProps = {}) {
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        setIsMounted(true);
    }, []);

    if (props.enabled === false || !isMounted) return null;
    return <MiniProfilerPanel {...props} />;
}

function MiniProfilerPanel({
    store = defaultProfilerStore,
    baseUrl,
    requestGroups = EMPTY_REQUEST_GROUPS,
    hideBelowWidth = 768,
    storageKeyPrefix = 'miniProfiler_',
    zIndex = DEFAULT_Z_INDEX,
    defaultCorner = DEFAULT_CORNER_POSITION,
    defaultSize = 'md',
    useMonaco = true,
    title = 'MiniProfiler',
    defaultClearOnNavigate = false,
    defaultIdleOpacity = DEFAULT_IDLE_OPACITY,
    theme,
    defaultTheme = 'dark',
    defaultFont = 'mono',
    monoFontFamily,
    sansFontFamily,
    locale,
    defaultLocale,
    messages,
}: MiniProfilerProps = {}) {
    const storage = useMemo(() => createSettingsStorage(storageKeyPrefix), [storageKeyPrefix]);
    const [themePref, setThemePref] = useState<ProfilerTheme>(() => {
        const saved = storage.get('theme');
        return isProfilerTheme(saved) ? saved : defaultTheme;
    });
    const [fontPref, setFontPref] = useState<ProfilerFont>(() => {
        const saved = storage.get('font');
        return saved === 'mono' || saved === 'sans' ? saved : defaultFont;
    });
    const [localePref, setLocalePref] = useState<ProfilerLocale>(() => {
        const saved = storage.get('locale');
        return isProfilerLocale(saved) ? saved : defaultLocale ?? detectProfilerLocale();
    });
    const activeLocale = locale ?? localePref;
    const t = useMemo<ProfilerMessages>(
        () => ({ ...PROFILER_MESSAGES[activeLocale], ...messages }),
        [activeLocale, messages]
    );
    const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
    const activeTheme = theme ?? themePref;
    const resolvedTheme: 'dark' | 'light' = activeTheme === 'system' ? (prefersDark ? 'dark' : 'light') : activeTheme;
    const monoFont = monoFontFamily ?? DEFAULT_MONO_FONT;
    const uiFont = fontPref === 'sans' ? sansFontFamily ?? DEFAULT_SANS_FONT : monoFont;
    const isBelowMinWidth = useMediaQuery(hideBelowWidth > 0 ? `(max-width: ${hideBelowWidth - 0.02}px)` : null);
    const [isExpanded, setIsExpanded] = useState(false);
    const [isVisible, setIsVisible] = useState(true);
    const [isProfilerHovered, setIsProfilerHovered] = useState(false);
    const [idleOpacity, setIdleOpacity] = useState(() => {
        const saved = storage.get('idleOpacity');
        const parsed = saved ? Number(saved) : defaultIdleOpacity;
        return Number.isFinite(parsed) ? clampIdleOpacity(parsed) : clampIdleOpacity(defaultIdleOpacity);
    });
    const [showSettings, setShowSettings] = useState(false);
    const [clearOnNavigate, setClearOnNavigate] = useState(() => {
        // localStorage'dan ayarı oku
        const saved = storage.get('clearOnNavigate');
        return saved === null ? defaultClearOnNavigate : saved === 'true';
    });
    const [cornerPosition, setCornerPosition] = useState<CornerPosition>(() => {
        const saved = storage.get('cornerPosition');
        return (saved as CornerPosition) || defaultCorner;
    });
    const [size, setSize] = useState<SizePreset>(() => {
        const saved = storage.get('size');
        return (saved as SizePreset) || defaultSize;
    });
    const [customSize, setCustomSize] = useState<CustomSize>(() => {
        const saved = storage.get('customSize');
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch {
                return DEFAULT_CUSTOM_SIZE;
            }
        }
        return DEFAULT_CUSTOM_SIZE;
    });
    const [position, setPosition] = useState<Position>(() => {
        const saved = storage.get('position');
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch {
                return { x: window.innerWidth - 440, y: window.innerHeight - 420 };
            }
        }
        return { x: window.innerWidth - 440, y: window.innerHeight - 420 };
    });
    const [isDragging, setIsDragging] = useState(false);
    const [isResizing, setIsResizing] = useState(false);
    const [showFilters, setShowFilters] = useState(() => {
        const saved = storage.get('showFilters');
        return saved === null ? true : saved === 'true';
    });
    const [groupVisibility, setGroupVisibility] = useState<Record<string, boolean>>(() =>
        readGroupVisibility(requestGroups, storage)
    );
    const [methodFilter, setMethodFilter] = useState<string>('ALL');
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedEntry, setSelectedEntry] = useState<ProfileEntry | null>(null);
    const [copiedResponse, setCopiedResponse] = useState(false);
    const [showResponseNavigation, setShowResponseNavigation] = useState(
        () => storage.get('showResponseNavigation') !== 'false'
    );
    const [copiedPostmanCollection, setCopiedPostmanCollection] = useState(false);
    const [copiedCurlCode, setCopiedCurlCode] = useState(false);
    const [copiedRequestBody, setCopiedRequestBody] = useState(false);
    const [copiedRequestParams, setCopiedRequestParams] = useState(false);
    const [copiedUrlPart, setCopiedUrlPart] = useState<'full' | 'base' | 'path' | null>(null);
    const [showRequestMeta, setShowRequestMeta] = useState(false);
    const [showRequestParams, setShowRequestParams] = useState(true);
    const [showRequestBody, setShowRequestBody] = useState(true);
    const [showPostmanCollection, setShowPostmanCollection] = useState(false);
    const [showAuthorizationValue, setShowAuthorizationValue] = useState(false);
    const [postmanViewMode, setPostmanViewMode] = useState<"collection" | "curl">("curl");
    const [detailModalLayout, setDetailModalLayout] = useState<DetailModalLayout>(() => {
        const saved = storage.get('detailModalLayout') as DetailModalLayout | null;
        if (saved === 'center' || saved === 'fullscreen' || saved === 'left' || saved === 'right') {
            return saved;
        }
        return DEFAULT_DETAIL_MODAL_LAYOUT;
    });
    const [detailModalSize, setDetailModalSize] = useState<CustomSize>(() => {
        const saved = storage.get('detailModalSize');
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch {
                return DEFAULT_DETAIL_MODAL_SIZE;
            }
        }
        return DEFAULT_DETAIL_MODAL_SIZE;
    });
    const [detailSplitRatio, setDetailSplitRatio] = useState(() => {
        const saved = storage.get('detailSplitRatio');
        const parsed = saved ? Number(saved) : DEFAULT_DETAIL_SPLIT_RATIO;
        return Number.isFinite(parsed) ? Math.max(25, Math.min(75, parsed)) : DEFAULT_DETAIL_SPLIT_RATIO;
    });
    const [requestListWidth, setRequestListWidth] = useState(() => {
        const saved = storage.get('requestListWidth');
        const parsed = saved ? Number(saved) : DEFAULT_REQUEST_LIST_WIDTH;
        return Number.isFinite(parsed)
            ? Math.max(MIN_REQUEST_LIST_WIDTH, Math.min(560, parsed))
            : DEFAULT_REQUEST_LIST_WIDTH;
    });
    const [showLeftColumn, setShowLeftColumn] = useState(() => {
        const saved = storage.get('showLeftColumn');
        return saved === null ? true : saved === 'true';
    });
    const [showRightColumn, setShowRightColumn] = useState(() => {
        const saved = storage.get('showRightColumn');
        return saved === null ? true : saved === 'true';
    });
    const [showRequestList, setShowRequestList] = useState(() => {
        const saved = storage.get('showRequestList');
        return saved === null ? true : saved === 'true';
    });
    const [showDetailSettings, setShowDetailSettings] = useState(false);
    const [isResizingDetailModal, setIsResizingDetailModal] = useState(false);
    const [isResizingDetailSplit, setIsResizingDetailSplit] = useState(false);
    const [isResizingRequestList, setIsResizingRequestList] = useState(false);
    const dragOffset = useRef<Position>({ x: 0, y: 0 });
    const resizeStart = useRef<{ width: number; height: number; mouseX: number; mouseY: number }>({ width: 0, height: 0, mouseX: 0, mouseY: 0 });
    const detailModalResizeStart = useRef<{ width: number; height: number; mouseX: number; mouseY: number }>({ width: 0, height: 0, mouseX: 0, mouseY: 0 });
    const detailModalResizeCorner = useRef<'se' | 'sw'>('se');
    const detailSplitStart = useRef<SplitStart>({ ratio: 42, mouseX: 0, containerWidth: 0 });
    const requestListResizeStart = useRef<RequestListResizeStart>({
        width: DEFAULT_REQUEST_LIST_WIDTH,
        mouseX: 0,
        containerWidth: 0,
    });
    const detailContentRef = useRef<HTMLDivElement | null>(null);
    const detailRowRef = useRef<HTMLDivElement | null>(null);
    const mainSettingsPanelRef = useRef<HTMLDivElement | null>(null);
    const collapsedSettingsButtonRef = useRef<HTMLButtonElement | null>(null);
    const expandedSettingsButtonRef = useRef<HTMLButtonElement | null>(null);
    const detailSettingsPanelRef = useRef<HTMLDivElement | null>(null);
    const detailSettingsButtonRef = useRef<HTMLButtonElement | null>(null);
    const wasAtBottomRef = useRef(false); // Alt kenarda olup olmadığını takip et
    const entries = useProfileStore(store);
    const lastPathRef = useRef(window.location.pathname);
    const visibleEntries = entries.filter((entry) => isRequestVisible(entry, requestGroups, groupVisibility));
    const methodOptions = Array.from(new Set(visibleEntries.map((entry) => entry.method))).sort();

    const filteredEntries = visibleEntries.filter((entry) => {
        const methodMatch = methodFilter === 'ALL' || entry.method === methodFilter;

        const normalizedSearch = searchTerm.trim().toLowerCase();
        if (!normalizedSearch) return methodMatch;

        const searchable = `${entry.source ?? ''} ${entry.method} ${entry.url} ${entry.status}`.toLowerCase();
        const searchMatch = searchable.includes(normalizedSearch);

        return methodMatch && searchMatch;
    });

    const selectedEntryUrlParts = selectedEntry
        ? splitEntryUrl(selectedEntry, baseUrl)
        : null;

    // Sayfa değiştiğinde temizle (eğer ayar açıksa) - Router context'i olmadan çalışır
    useEffect(() => {
        if (!clearOnNavigate) return;

        const handleNavigation = () => {
            const currentPath = window.location.pathname;
            if (lastPathRef.current !== currentPath) {
                lastPathRef.current = currentPath;
                store.clear();
            }
        };

        // Popstate (back/forward) için
        window.addEventListener('popstate', handleNavigation);

        // pushState/replaceState için monkey-patch
        const originalPushState = history.pushState.bind(history);
        const originalReplaceState = history.replaceState.bind(history);

        history.pushState = (...args) => {
            originalPushState(...args);
            handleNavigation();
        };

        history.replaceState = (...args) => {
            originalReplaceState(...args);
            handleNavigation();
        };

        return () => {
            window.removeEventListener('popstate', handleNavigation);
            history.pushState = originalPushState;
            history.replaceState = originalReplaceState;
        };
    }, [clearOnNavigate, store]);

    // Window resize olduğunda expanded pozisyonu viewport içinde tut
    useEffect(() => {
        const handleResize = () => {
            const currentWidth = size === 'custom' ? customSize.width : sizeConfig[size].width;

            // Expanded pozisyonu düzelt - sadece header görünmesi yeterli
            setPosition(prev => clampPosition(prev, currentWidth, HEADER_HEIGHT));

            setDetailModalSize(prev => ({
                width: Math.max(780, Math.min(window.innerWidth - 24, prev.width)),
                height: Math.max(480, Math.min(window.innerHeight - 24, prev.height))
            }));
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [size, customSize]);

    // Ayar değiştiğinde localStorage'a kaydet
    useEffect(() => {
        storage.set('clearOnNavigate', String(clearOnNavigate));
    }, [clearOnNavigate]);

    // Size değiştiğinde localStorage'a kaydet
    useEffect(() => {
        storage.set('size', size);
    }, [size]);

    // Custom size değiştiğinde localStorage'a kaydet
    useEffect(() => {
        storage.set('customSize', JSON.stringify(customSize));
    }, [customSize]);

    // Position (expanded) değiştiğinde localStorage'a kaydet
    useEffect(() => {
        storage.set('position', JSON.stringify(position));
    }, [position]);

    // Corner position değiştiğinde localStorage'a kaydet
    useEffect(() => {
        storage.set('cornerPosition', cornerPosition);
    }, [cornerPosition]);

    useEffect(() => {
        storage.set('detailModalSize', JSON.stringify(detailModalSize));
    }, [detailModalSize]);

    useEffect(() => {
        storage.set('detailSplitRatio', String(detailSplitRatio));
    }, [detailSplitRatio]);

    useEffect(() => {
        storage.set('requestListWidth', String(requestListWidth));
    }, [requestListWidth]);

    useEffect(() => {
        storage.set('detailModalLayout', detailModalLayout);
    }, [detailModalLayout]);

    useEffect(() => {
        storage.set('showLeftColumn', String(showLeftColumn));
    }, [showLeftColumn]);

    useEffect(() => {
        storage.set('showRightColumn', String(showRightColumn));
    }, [showRightColumn]);

    useEffect(() => {
        storage.set('showRequestList', String(showRequestList));
    }, [showRequestList]);

    useEffect(() => {
        storage.set('idleOpacity', String(idleOpacity));
    }, [idleOpacity]);

    useEffect(() => {
        storage.set('showFilters', String(showFilters));
    }, [showFilters]);

    useEffect(() => {
        storage.set('theme', themePref);
    }, [themePref]);

    useEffect(() => {
        storage.set('font', fontPref);
    }, [fontPref]);

    useEffect(() => {
        storage.set('locale', localePref);
    }, [localePref]);

    // Grup listesi prop'tan degisirse gorunurlukler yeniden okunur
    const requestGroupsKey = requestGroups.map((group) => group.id).join('|');
    useEffect(() => {
        setGroupVisibility(readGroupVisibility(requestGroups, storage));
    }, [requestGroupsKey, storage]);

    const setRequestGroupVisible = (groupId: string, visible: boolean) => {
        setGroupVisibility((prev) => ({ ...prev, [groupId]: visible }));
        storage.set(getGroupStorageKey(groupId), String(visible));
        window.dispatchEvent(new CustomEvent('mini-profiler-settings-updated'));
    };

    // Baska sekme veya host uygulama ayarlari degistirirse senkronize et
    useEffect(() => {
        const syncRequestVisibility = () => {
            setGroupVisibility(readGroupVisibility(requestGroups, storage));
        };

        window.addEventListener('storage', syncRequestVisibility);
        window.addEventListener('mini-profiler-settings-updated', syncRequestVisibility);

        return () => {
            window.removeEventListener('storage', syncRequestVisibility);
            window.removeEventListener('mini-profiler-settings-updated', syncRequestVisibility);
        };
    }, [requestGroupsKey, storage]);

    useEffect(() => {
        if (!showSettings && !showDetailSettings) return;

        const handleOutsideClick = (event: MouseEvent) => {
            const target = event.target as Node;

            if (showSettings) {
                const clickedMainSettings = mainSettingsPanelRef.current?.contains(target);
                const clickedCollapsedSettingsButton = collapsedSettingsButtonRef.current?.contains(target);
                const clickedExpandedSettingsButton = expandedSettingsButtonRef.current?.contains(target);

                if (!clickedMainSettings && !clickedCollapsedSettingsButton && !clickedExpandedSettingsButton) {
                    setShowSettings(false);
                }
            }

            if (showDetailSettings) {
                const clickedDetailSettings = detailSettingsPanelRef.current?.contains(target);
                const clickedDetailSettingsButton = detailSettingsButtonRef.current?.contains(target);

                if (!clickedDetailSettings && !clickedDetailSettingsButton) {
                    setShowDetailSettings(false);
                }
            }
        };

        // Capture: MiniProfiler stopPropagation/stopImmediatePropagation ile
        // bubble asamasini kestigi icin dis tiklama ancak capture ile calisir
        document.addEventListener('mousedown', handleOutsideClick, true);
        return () => document.removeEventListener('mousedown', handleOutsideClick, true);
    }, [showSettings, showDetailSettings]);

    // Mevcut pozisyonu al (expanded/collapsed durumuna göre)
    const currentPosition = isExpanded ? position : { x: 0, y: 0 }; // Collapsed modda CSS ile pozisyon belirlenir

    // Collapsed/hidden için köşe pozisyonu style'ı
    const getCornerStyle = (): React.CSSProperties => {
        switch (cornerPosition) {
            case 'bottom-left':
                return { left: CORNER_MARGIN, bottom: CORNER_MARGIN, right: 'auto', top: 'auto' };
            case 'bottom-center':
                return { left: '50%', transform: 'translateX(-50%)', bottom: CORNER_MARGIN, right: 'auto', top: 'auto' };
            case 'bottom-right':
                return { right: CORNER_MARGIN, bottom: CORNER_MARGIN, left: 'auto', top: 'auto' };
            case 'top-left':
                return { left: CORNER_MARGIN, top: CORNER_MARGIN, right: 'auto', bottom: 'auto' };
            case 'top-center':
                return { left: '50%', transform: 'translateX(-50%)', top: CORNER_MARGIN, right: 'auto', bottom: 'auto' };
            case 'top-right':
                return { right: CORNER_MARGIN, top: CORNER_MARGIN, left: 'auto', bottom: 'auto' };
            default:
                return { right: CORNER_MARGIN, bottom: CORNER_MARGIN, left: 'auto', top: 'auto' };
        }
    };

    // Drag handlers
    const handleDragStart = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
        dragOffset.current = {
            x: e.clientX - currentPosition.x,
            y: e.clientY - currentPosition.y
        };
    };

    useEffect(() => {
        if (!isDragging) return;

        const handleMouseMove = (e: MouseEvent) => {
            // Sadece expanded modda sürükleme aktif
            if (!isExpanded) return;

            const currentWidth = size === 'custom' ? customSize.width : sizeConfig[size].width;
            const currentHeight = size === 'custom' ? customSize.height : sizeConfig[size].height;
            const panelWidth = currentWidth;
            const minVisibleHeight = HEADER_HEIGHT;

            const rawX = e.clientX - dragOffset.current.x;
            const rawY = e.clientY - dragOffset.current.y;
            const clamped = clampPosition({ x: rawX, y: rawY }, panelWidth, minVisibleHeight);

            // Panel alt kenarı ekranın altına ulaştığında logla (sadece ilk ulaştığında)
            const panelBottom = clamped.y + currentHeight;
            const viewportBottom = window.innerHeight;
            const isAtBottom = panelBottom >= viewportBottom - MARGIN;

            if (isAtBottom && !wasAtBottomRef.current) {
                console.log('[MiniProfiler] Panel alt kenara ulaştı:', {
                    panelY: clamped.y,
                    panelHeight: currentHeight,
                    panelBottom,
                    viewportBottom,
                    distanceFromBottom: viewportBottom - panelBottom
                });
            }
            wasAtBottomRef.current = isAtBottom;

            setPosition(clamped);
        };

        const handleMouseUp = () => {
            setIsDragging(false);
        };

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging, isExpanded, size, customSize]);

    // Resize handlers
    const handleResizeStart = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsResizing(true);
        const currentWidth = size === 'custom' ? customSize.width : sizeConfig[size].width;
        const currentHeight = size === 'custom' ? customSize.height : sizeConfig[size].height;
        resizeStart.current = {
            width: currentWidth,
            height: currentHeight,
            mouseX: e.clientX,
            mouseY: e.clientY
        };
    };

    useEffect(() => {
        if (!isResizing) return;

        const handleMouseMove = (e: MouseEvent) => {
            const deltaX = e.clientX - resizeStart.current.mouseX;
            const deltaY = e.clientY - resizeStart.current.mouseY;

            // Resize sadece expanded modda yapılır, position kullan
            const currentPos = position;

            // Maksimum boyut: viewport sınırlarını aşmamalı
            const maxWidth = window.innerWidth - currentPos.x - MARGIN;
            const maxHeight = window.innerHeight - currentPos.y - MARGIN;

            // Yeni boyutları hesapla ve sınırla
            const newWidth = Math.max(280, Math.min(maxWidth, resizeStart.current.width + deltaX));
            const newHeight = Math.max(200, Math.min(maxHeight, resizeStart.current.height + deltaY));

            setCustomSize({ width: newWidth, height: newHeight });
            if (size !== 'custom') setSize('custom');
        };

        const handleMouseUp = () => {
            setIsResizing(false);
        };

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isResizing, size, position]);

    // Boyut döngüsü
    const cycleSize = () => {
        const sizes: SizePreset[] = ['sm', 'md', 'lg'];
        const currentIndex = sizes.indexOf(size);
        const newSize = currentIndex === -1 ? 'sm' : sizes[(currentIndex + 1) % sizes.length];
        setSize(newSize);

        // Yeni boyuta göre pozisyonu düzelt - sadece header görünmesi yeterli
        const newConfig = sizeConfig[newSize];
        setPosition(prev => clampPosition(prev, newConfig.width, HEADER_HEIGHT));
    };

    // Mevcut boyutu hesapla
    const getCurrentSize = () => {
        if (size === 'custom') return customSize;
        return { width: sizeConfig[size].width, height: sizeConfig[size].height };
    };

    const lastEntry = visibleEntries[0];
    const completedEntries = visibleEntries.filter(e => e.status !== 'pending');
    const avgDuration = completedEntries.length > 0
        ? Math.round(completedEntries.reduce((sum, e) => sum + e.duration, 0) / completedEntries.length)
        : 0;
    const pendingCount = visibleEntries.filter(e => e.status === 'pending').length;

    // Auto-refresh for pending requests elapsed time
    const [, setTick] = useState(0);
    useEffect(() => {
        if (pendingCount === 0) return;
        const interval = setInterval(() => setTick(t => t + 1), 100);
        return () => clearInterval(interval);
    }, [pendingCount]);

    useEffect(() => {
        setCopiedResponse(false);
        setCopiedRequestBody(false);
        setCopiedRequestParams(false);
        setCopiedUrlPart(null);
        setShowRequestMeta(false);
        // Request Params ve Body acik, Postman kapali gelsin
        setShowRequestParams(true);
        setShowRequestBody(true);
        setShowPostmanCollection(false);
        setShowAuthorizationValue(false);
        setShowDetailSettings(false);
    }, [selectedEntry?.id]);

    useEffect(() => {
        if (selectedEntry && !isRequestVisible(selectedEntry, requestGroups, groupVisibility)) {
            setSelectedEntry(null);
        }
    }, [selectedEntry, requestGroups, groupVisibility]);

    // Secili request store'da guncellenince (pending -> completed vb.) detayi canli tut
    useEffect(() => {
        if (!selectedEntry) return;
        const latest = entries.find((entry) => entry.id === selectedEntry.id);
        if (latest && latest !== selectedEntry) {
            setSelectedEntry(latest);
        }
    }, [entries, selectedEntry]);

    useEffect(() => {
        if (!isResizingDetailModal) return;

        const handleMouseMove = (e: MouseEvent) => {
            const deltaX = e.clientX - detailModalResizeStart.current.mouseX;
            const deltaY = e.clientY - detailModalResizeStart.current.mouseY;
            // Sol alt: sola cekince genislesin; sag alt: saga cekince genislesin
            const widthDelta = detailModalResizeCorner.current === 'sw' ? -deltaX : deltaX;

            const maxWidth = window.innerWidth - 24;
            const maxHeight = window.innerHeight - 24;
            const nextWidth = Math.max(780, Math.min(maxWidth, detailModalResizeStart.current.width + widthDelta));
            const nextHeight = Math.max(480, Math.min(maxHeight, detailModalResizeStart.current.height + deltaY));

            setDetailModalSize({ width: nextWidth, height: nextHeight });
        };

        const handleMouseUp = () => {
            setIsResizingDetailModal(false);
        };

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isResizingDetailModal]);

    useEffect(() => {
        if (!isResizingDetailSplit) return;

        const handleMouseMove = (e: MouseEvent) => {
            const { ratio, mouseX, containerWidth } = detailSplitStart.current;
            if (!containerWidth) return;

            const deltaX = e.clientX - mouseX;
            const ratioDelta = (deltaX / containerWidth) * 100;
            const nextRatio = Math.max(25, Math.min(75, ratio + ratioDelta));
            setDetailSplitRatio(nextRatio);
        };

        const handleMouseUp = () => {
            setIsResizingDetailSplit(false);
        };

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isResizingDetailSplit]);

    useEffect(() => {
        if (!isResizingRequestList) return;

        const handleMouseMove = (e: MouseEvent) => {
            const { width, mouseX, containerWidth } = requestListResizeStart.current;
            if (!containerWidth) return;

            const deltaX = e.clientX - mouseX;
            const maxWidth = Math.max(
                MIN_REQUEST_LIST_WIDTH,
                containerWidth - MIN_DETAIL_CONTENT_WIDTH
            );
            const nextWidth = Math.max(
                MIN_REQUEST_LIST_WIDTH,
                Math.min(maxWidth, width + deltaX)
            );
            setRequestListWidth(nextWidth);
        };

        const handleMouseUp = () => {
            setIsResizingRequestList(false);
            document.body.style.cursor = "";
            document.body.style.userSelect = "";
        };

        document.body.style.cursor = "col-resize";
        document.body.style.userSelect = "none";
        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
            document.body.style.cursor = "";
            document.body.style.userSelect = "";
        };
    }, [isResizingRequestList]);

    const closeRequestDetailModal = () => {
        setShowDetailSettings(false);
        setSelectedEntry(null);
    };

    const applyDetailModalLayout = (layout: DetailModalLayout) => {
        setDetailModalLayout(layout);

        if (layout === 'left' || layout === 'right') {
            setDetailModalSize((prev) => ({
                width: Math.max(780, Math.min(window.innerWidth - 24, prev.width)),
                height: Math.max(480, window.innerHeight - 24),
            }));
        }
    };

    const resetMiniProfilerConfig = () => {
        MINI_PROFILER_STORAGE_KEYS.forEach((key) => storage.remove(key));
        requestGroups.forEach((group) => storage.remove(getGroupStorageKey(group.id)));

        setClearOnNavigate(defaultClearOnNavigate);
        setCornerPosition(defaultCorner);
        setSize(defaultSize);
        setCustomSize(DEFAULT_CUSTOM_SIZE);
        setPosition({ x: window.innerWidth - 440, y: window.innerHeight - 420 });

        setShowRequestMeta(false);
        setShowRequestParams(false);
        setShowRequestBody(false);

        setDetailModalLayout(DEFAULT_DETAIL_MODAL_LAYOUT);
        setDetailModalSize({
            width: Math.max(780, Math.min(window.innerWidth - 24, DEFAULT_DETAIL_MODAL_SIZE.width)),
            height: Math.max(480, Math.min(window.innerHeight - 24, DEFAULT_DETAIL_MODAL_SIZE.height)),
        });
        setDetailSplitRatio(DEFAULT_DETAIL_SPLIT_RATIO);
        setRequestListWidth(DEFAULT_REQUEST_LIST_WIDTH);
        setShowLeftColumn(true);
        setShowRightColumn(true);
        setShowRequestList(true);
        setIdleOpacity(clampIdleOpacity(defaultIdleOpacity));
        setShowFilters(true);
        setShowResponseNavigation(true);
        setThemePref(defaultTheme);
        setFontPref(defaultFont);
        setLocalePref(defaultLocale ?? detectProfilerLocale());
        setGroupVisibility(readGroupVisibility(requestGroups, storage));
    };

    const handleDetailModalResizeStart = (e: React.MouseEvent, corner: 'se' | 'sw' = 'se') => {
        e.preventDefault();
        e.stopPropagation();
        if (detailModalLayout === 'fullscreen') return;

        setIsResizingDetailModal(true);
        detailModalResizeCorner.current = corner;
        detailModalResizeStart.current = {
            width: detailModalSize.width,
            height: detailModalSize.height,
            mouseX: e.clientX,
            mouseY: e.clientY,
        };
    };

    const handleDetailSplitResizeStart = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (!showLeftColumn || !showRightColumn) return;
        const containerWidth = detailContentRef.current?.clientWidth ?? 0;
        if (!containerWidth) return;

        setIsResizingDetailSplit(true);
        detailSplitStart.current = {
            ratio: detailSplitRatio,
            mouseX: e.clientX,
            containerWidth,
        };
    };

    const handleRequestListResizeStart = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (!showRequestList) return;
        const containerWidth = detailRowRef.current?.clientWidth ?? 0;
        if (!containerWidth) return;

        setIsResizingRequestList(true);
        requestListResizeStart.current = {
            width: requestListWidth,
            mouseX: e.clientX,
            containerWidth,
        };
    };

    const toggleLeftColumn = () => {
        setShowLeftColumn((prev) => {
            if (prev && !showRightColumn) return prev;
            return !prev;
        });
    };

    const toggleRightColumn = () => {
        setShowRightColumn((prev) => {
            if (prev && !showLeftColumn) return prev;
            return !prev;
        });
    };

    const getDetailGridTemplateColumns = () => {
        if (showLeftColumn && showRightColumn) {
            return `${detailSplitRatio}% 10px ${100 - detailSplitRatio}%`;
        }

        if (showLeftColumn || showRightColumn) {
            return '100%';
        }

        return '100%';
    };

    /** Detail modal icindeki request listesi satiri */
    const renderDetailRequestListItem = (entry: ProfileEntry) => {
        const elapsed = getElapsedTime(entry);
        const isPending = entry.status === 'pending';
        const isSelected = selectedEntry?.id === entry.id;

        return (
            <button
                key={entry.id}
                type="button"
                onClick={() => setSelectedEntry(entry)}
                className={clsx(
                    "w-full px-2.5 py-2 text-left transition-colors border-b border-gray-800",
                    isSelected
                        ? "bg-indigo-600/30 border-l-2 border-l-indigo-400"
                        : "hover:bg-gray-800/60 border-l-2 border-l-transparent",
                    isPending && !isSelected && "bg-blue-900/20"
                )}
            >
                <div className="flex items-center gap-1.5">
                    {isCustomSource(entry.source) ? (
                        <span
                            className="px-1 py-0.5 rounded text-[9px] font-bold shrink-0 bg-cyan-700 text-cyan-50"
                            title={t.sourceRequest(entry.source)}
                        >
                            {entry.source?.toUpperCase()}
                        </span>
                    ) : null}
                    <span className={clsx(
                        "px-1 py-0.5 rounded text-[9px] font-bold shrink-0",
                        entry.method === 'GET' && "bg-blue-600",
                        entry.method === 'POST' && "bg-green-600",
                        entry.method === 'PUT' && "bg-yellow-600",
                        entry.method === 'DELETE' && "bg-red-600",
                        !['GET', 'POST', 'PUT', 'DELETE'].includes(entry.method) && "bg-gray-600"
                    )}>
                        {entry.method}
                    </span>
                    <span
                        className={clsx("w-1.5 h-1.5 rounded-full shrink-0", getStatusColor(entry.status))}
                        title={isPending ? t.pending : t.statusTitle(entry.status)}
                    />
                    <span className="text-gray-300 truncate flex-1 text-[11px]" title={entry.url}>
                        {formatUrl(entry.url)}
                    </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                    <div className="h-1 flex-1 bg-gray-800 rounded-full overflow-hidden">
                        <div
                            className={clsx(
                                "h-full rounded-full transition-all",
                                isPending && "bg-blue-500 animate-pulse",
                                !isPending && elapsed < 200 && "bg-green-500",
                                !isPending && elapsed >= 200 && elapsed < 500 && "bg-yellow-500",
                                !isPending && elapsed >= 500 && elapsed < 1000 && "bg-orange-500",
                                !isPending && elapsed >= 1000 && "bg-red-500"
                            )}
                            style={{ width: isPending ? '100%' : `${Math.min((elapsed / 2000) * 100, 100)}%` }}
                        />
                    </div>
                    <span className={clsx(
                        "tabular-nums text-[10px] shrink-0",
                        isPending ? "text-blue-400 animate-pulse" : getDurationColor(elapsed)
                    )}>
                        {elapsed}ms{isPending && '...'}
                    </span>
                </div>
            </button>
        );
    };

    const getElapsedTime = (entry: ProfileEntry) => {
        if (entry.status !== 'pending' || !entry.startTime) return entry.duration;
        return Math.round(performance.now() - entry.startTime);
    };

    const getDurationColor = (duration: number) => {
        if (duration < 200) return "text-green-400";
        if (duration < 500) return "text-yellow-400";
        if (duration < 1000) return "text-orange-400";
        return "text-red-400";
    };

    const getStatusColor = (status: number | 'pending') => {
        if (status === 'pending') return "bg-blue-400 animate-pulse";
        if (status >= 200 && status < 300) return "bg-green-500";
        if (status >= 300 && status < 400) return "bg-blue-500";
        if (status >= 400 && status < 500) return "bg-yellow-500";
        return "bg-red-500";
    };

    const formatUrl = (url: string) => {
        try {
            const urlObj = new URL(url, window.location.origin);
            return urlObj.pathname.length > 40
                ? '...' + urlObj.pathname.slice(-37)
                : urlObj.pathname;
        } catch {
            return url.length > 40 ? '...' + url.slice(-37) : url;
        }
    };

    const formatPayload = (payload: unknown) => {
        if (payload === undefined || payload === null) return "-";
        if (typeof payload === "string") return payload;

        try {
            return JSON.stringify(payload, null, 2);
        } catch {
            return String(payload);
        }
    };

    const hasProfilerPayload = (payload: unknown) => {
        if (payload === undefined || payload === null) return false;
        if (typeof payload === "string") return payload.trim() !== "";
        if (Array.isArray(payload)) return payload.length > 0;
        if (typeof payload === "object") return Object.keys(payload as object).length > 0;
        return true;
    };

    const getPayloadEditorValue = (payload: unknown) => {
        if (payload === undefined || payload === null) return "-";

        if (typeof payload === "string") {
            try {
                return JSON.stringify(JSON.parse(payload), null, 2);
            } catch {
                return payload;
            }
        }

        try {
            return JSON.stringify(payload, null, 2);
        } catch {
            return String(payload);
        }
    };

    const getPayloadEditorLanguage = (payload: unknown) => {
        if (payload !== null && typeof payload === "object") return "json";
        if (typeof payload === "string") {
            try {
                JSON.parse(payload);
                return "json";
            } catch {
                return "plaintext";
            }
        }
        return "plaintext";
    };

    // Ic ice objeler gizliyse JSON response sadelestirilir (ORM navigation alanlari vb.)
    const getResponsePayload = (entry: ProfileEntry) => {
        const payload = entry.responseData;
        if (showResponseNavigation || payload === undefined || payload === null) return payload;
        if (typeof payload === "string") {
            try {
                return stripNestedObjects(JSON.parse(payload));
            } catch {
                return payload;
            }
        }
        return typeof payload === "object" ? stripNestedObjects(payload) : payload;
    };

    const getResponseText = (entry: ProfileEntry | null) => {
        if (!entry) return "-";
        return formatPayload(getResponsePayload(entry));
    };

    const getResponseEditorValue = (entry: ProfileEntry | null) => {
        if (!entry) return "-";
        return getPayloadEditorValue(getResponsePayload(entry));
    };

    const toggleResponseNavigation = () => {
        setShowResponseNavigation((prev) => {
            storage.set('showResponseNavigation', String(!prev));
            return !prev;
        });
    };

    const postmanCollectionJson = useMemo(
        () => (selectedEntry ? buildPostmanCollection(selectedEntry, baseUrl) : ""),
        [selectedEntry, baseUrl]
    );

    const curlCode = useMemo(
        () => (selectedEntry ? buildCurlCommand(selectedEntry, baseUrl) : ""),
        [selectedEntry, baseUrl]
    );

    const clearListFilters = () => {
        setMethodFilter('ALL');
        setSearchTerm('');
    };

    const copyTextToClipboard = async (text: string, onSuccess: () => void) => {
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(text);
            } else {
                const textArea = document.createElement("textarea");
                textArea.value = text;
                textArea.style.position = "fixed";
                textArea.style.opacity = "0";
                document.body.appendChild(textArea);
                textArea.focus();
                textArea.select();
                document.execCommand("copy");
                document.body.removeChild(textArea);
            }
            onSuccess();
        } catch {
            // ignore
        }
    };

    const copyResponseToClipboard = async () => {
        if (!selectedEntry) return;
        const responseText = getResponseText(selectedEntry);
        await copyTextToClipboard(responseText, () => {
            setCopiedResponse(true);
            window.setTimeout(() => setCopiedResponse(false), 1500);
        });
    };

    const copyPostmanCollectionToClipboard = async () => {
        if (!postmanCollectionJson) return;
        await copyTextToClipboard(postmanCollectionJson, () => {
            setCopiedPostmanCollection(true);
            window.setTimeout(() => setCopiedPostmanCollection(false), 1500);
        });
    };

    const copyCurlCodeToClipboard = async () => {
        if (!curlCode) return;
        await copyTextToClipboard(curlCode, () => {
            setCopiedCurlCode(true);
            window.setTimeout(() => setCopiedCurlCode(false), 1500);
        });
    };

    const copyRequestBodyToClipboard = async () => {
        if (!selectedEntry) return;
        await copyTextToClipboard(formatPayload(selectedEntry.requestData), () => {
            setCopiedRequestBody(true);
            window.setTimeout(() => setCopiedRequestBody(false), 1500);
        });
    };

    const copyRequestParamsToClipboard = async () => {
        if (!selectedEntry) return;
        await copyTextToClipboard(formatPayload(selectedEntry.requestParams), () => {
            setCopiedRequestParams(true);
            window.setTimeout(() => setCopiedRequestParams(false), 1500);
        });
    };

    // Metne tiklayinca tam adres, ikonlara tiklayinca sadece ilgili parca kopyalanir
    const copyUrlPartToClipboard = async (part: 'full' | 'base' | 'path') => {
        if (!selectedEntryUrlParts) return;
        const text =
            part === 'base'
                ? selectedEntryUrlParts.baseUrl
                : part === 'path'
                  ? selectedEntryUrlParts.path
                  : selectedEntryUrlParts.absoluteUrl;
        if (!text) return;
        await copyTextToClipboard(text, () => {
            setCopiedUrlPart(part);
            window.setTimeout(() => setCopiedUrlPart((current) => (current === part ? null : current)), 1500);
        });
    };

    // Tüm event'leri durdur - modal kapatmayı engelle
    const stopAllEvents = (e: React.SyntheticEvent) => {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
    };

    const currentSize = getCurrentSize();
    const cornerStyle = getCornerStyle();
    const settingsAbove = isExpanded && currentPosition.y > window.innerHeight / 2;

    const content = !isVisible ? (
        <button
            onClick={() => setIsVisible(true)}
            onPointerDown={stopAllEvents}
            onMouseEnter={() => setIsProfilerHovered(true)}
            onMouseLeave={() => setIsProfilerHovered(false)}
            className="fixed z-[9999] bg-gray-900/90 text-white px-2 py-1 rounded text-xs font-(family-name:--mpp-font-ui) hover:bg-gray-800 cursor-pointer transition-opacity duration-150"
            style={{
                ...cornerStyle,
                opacity: isProfilerHovered ? 1 : idleOpacity,
            }}
        >
            📊
        </button>
    ) : (
        <>
        <div
            className={clsx(
                "fixed z-[9999] font-(family-name:--mpp-font-ui) text-xs transition-opacity duration-150",
                isDragging && "select-none"
            )}
            style={{
                ...(isExpanded ? { left: currentPosition.x, top: currentPosition.y } : cornerStyle),
                opacity: isProfilerHovered ? 1 : idleOpacity,
            }}
            onClick={stopAllEvents}
            onMouseDown={stopAllEvents}
            onPointerDown={stopAllEvents}
            onMouseEnter={() => setIsProfilerHovered(true)}
            onMouseLeave={() => setIsProfilerHovered(false)}
        >
            {/* Settings Panel */}
            <Transition
                show={showSettings}
                as={Fragment}
                enter="transition ease-out duration-200"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="transition ease-in duration-150"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
            >
                <div
                    ref={mainSettingsPanelRef}
                    style={{ maxHeight: !isExpanded ? 'calc(100dvh - 5rem)' : settingsAbove
                        ? currentPosition.y - MARGIN
                        : window.innerHeight - currentPosition.y - HEADER_HEIGHT - MARGIN }}
                    className={clsx(
                        "absolute overflow-y-auto bg-gray-900/95 backdrop-blur-sm text-white rounded-lg shadow-2xl border border-gray-700 p-4 w-64 z-10",
                        isExpanded ? (settingsAbove ? "right-0 -top-2 -translate-y-full" : "right-0 top-12") : (
                            cornerPosition.includes('right') ? "right-0" :
                                cornerPosition.includes('center') ? "left-1/2 -translate-x-1/2" : "left-0"
                        ),
                        !isExpanded && (cornerPosition.includes('bottom') ? "bottom-full mb-2" : "top-full mt-2")
                    )}
                >
                    <div className="flex items-center justify-between mb-3">
                        <h3 className="font-semibold text-sm">⚙️ {t.settings}</h3>
                        <button
                            onClick={() => setShowSettings(false)}
                            className="text-gray-400 hover:text-white"
                        >
                            ✕
                        </button>
                    </div>

                    {/* Pozisyon Ayarı */}
                    <div className="mb-3">
                        <label className="text-[10px] text-gray-400 block mb-1.5">{t.position}</label>
                        <div className="grid grid-cols-3 gap-1">
                            {/* Üst satır */}
                            <button
                                onClick={() => setCornerPosition('top-left')}
                                className={clsx(
                                    "px-2 py-1.5 rounded text-[10px] transition-colors",
                                    cornerPosition === 'top-left'
                                        ? "bg-blue-600 text-white"
                                        : "bg-gray-700 text-gray-300 hover:bg-gray-600"
                                )}
                            >
                                ↖️
                            </button>
                            <button
                                onClick={() => setCornerPosition('top-center')}
                                className={clsx(
                                    "px-2 py-1.5 rounded text-[10px] transition-colors",
                                    cornerPosition === 'top-center'
                                        ? "bg-blue-600 text-white"
                                        : "bg-gray-700 text-gray-300 hover:bg-gray-600"
                                )}
                            >
                                ⬆️
                            </button>
                            <button
                                onClick={() => setCornerPosition('top-right')}
                                className={clsx(
                                    "px-2 py-1.5 rounded text-[10px] transition-colors",
                                    cornerPosition === 'top-right'
                                        ? "bg-blue-600 text-white"
                                        : "bg-gray-700 text-gray-300 hover:bg-gray-600"
                                )}
                            >
                                ↗️
                            </button>
                            {/* Alt satır */}
                            <button
                                onClick={() => setCornerPosition('bottom-left')}
                                className={clsx(
                                    "px-2 py-1.5 rounded text-[10px] transition-colors",
                                    cornerPosition === 'bottom-left'
                                        ? "bg-blue-600 text-white"
                                        : "bg-gray-700 text-gray-300 hover:bg-gray-600"
                                )}
                            >
                                ↙️
                            </button>
                            <button
                                onClick={() => setCornerPosition('bottom-center')}
                                className={clsx(
                                    "px-2 py-1.5 rounded text-[10px] transition-colors",
                                    cornerPosition === 'bottom-center'
                                        ? "bg-blue-600 text-white"
                                        : "bg-gray-700 text-gray-300 hover:bg-gray-600"
                                )}
                            >
                                ⬇️
                            </button>
                            <button
                                onClick={() => setCornerPosition('bottom-right')}
                                className={clsx(
                                    "px-2 py-1.5 rounded text-[10px] transition-colors",
                                    cornerPosition === 'bottom-right'
                                        ? "bg-blue-600 text-white"
                                        : "bg-gray-700 text-gray-300 hover:bg-gray-600"
                                )}
                            >
                                ↘️
                            </button>
                        </div>
                    </div>

                    {/* Boyut Ayarı */}
                    <div className="mb-3">
                        <label className="text-[10px] text-gray-400 block mb-1.5">{t.panelSize}</label>
                        <div className="flex gap-2">
                            {(['sm', 'md', 'lg'] as SizePreset[]).map((s) => (
                                <button
                                    key={s}
                                    onClick={() => setSize(s)}
                                    className={clsx(
                                        "flex-1 px-2 py-1.5 rounded text-[10px] transition-colors",
                                        size === s
                                            ? "bg-blue-600 text-white"
                                            : "bg-gray-700 text-gray-300 hover:bg-gray-600"
                                    )}
                                >
                                    {sizeConfig[s].label}
                                </button>
                            ))}
                        </div>
                        {/* Custom Boyut */}
                        <div className="mt-2 flex gap-2 items-center">
                            <div className="flex-1">
                                <label className="text-[9px] text-gray-500 block mb-0.5">{t.width}</label>
                                <input
                                    type="number"
                                    value={size === 'custom' ? customSize.width : sizeConfig[size].width}
                                    onChange={(e) => {
                                        const newWidth = Math.max(280, Math.min(1200, Number(e.target.value) || 280));
                                        setCustomSize(prev => ({ ...prev, width: newWidth }));
                                        if (size !== 'custom') setSize('custom');
                                    }}
                                    onMouseDown={(e) => e.stopPropagation()}
                                    className="w-full bg-gray-700 border border-gray-600 rounded px-2 py-1 text-[10px] text-white focus:outline-none focus:border-blue-500"
                                    min={280}
                                    max={1200}
                                />
                            </div>
                            <span className="text-gray-500 mt-4">×</span>
                            <div className="flex-1">
                                <label className="text-[9px] text-gray-500 block mb-0.5">{t.height}</label>
                                <input
                                    type="number"
                                    value={size === 'custom' ? customSize.height : sizeConfig[size].height}
                                    onChange={(e) => {
                                        const newHeight = Math.max(200, Math.min(900, Number(e.target.value) || 200));
                                        setCustomSize(prev => ({ ...prev, height: newHeight }));
                                        if (size !== 'custom') setSize('custom');
                                    }}
                                    onMouseDown={(e) => e.stopPropagation()}
                                    className="w-full bg-gray-700 border border-gray-600 rounded px-2 py-1 text-[10px] text-white focus:outline-none focus:border-blue-500"
                                    min={200}
                                    max={900}
                                />
                            </div>
                        </div>
                        {size === 'custom' && (
                            <div className="mt-1 text-[9px] text-gray-500 text-center">
                                {t.customSizeActive}
                            </div>
                        )}
                    </div>

                    {/* Tema */}
                    {theme === undefined && (
                        <div className="mb-3">
                            <label className="text-[10px] text-gray-400 block mb-1.5">{t.theme}</label>
                            <div className="flex gap-2">
                                {([
                                    ['system', t.themeSystem],
                                    ['light', t.themeLight],
                                    ['dark', t.themeDark],
                                ] as Array<[ProfilerTheme, string]>).map(([value, label]) => (
                                    <button
                                        key={value}
                                        type="button"
                                        onClick={() => setThemePref(value)}
                                        className={clsx(
                                            "flex-1 px-2 py-1.5 rounded text-[10px] transition-colors",
                                            themePref === value
                                                ? "bg-blue-600 text-white"
                                                : "bg-gray-700 text-gray-300 hover:bg-gray-600"
                                        )}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Yazi tipi */}
                    <div className="mb-3">
                        <label className="text-[10px] text-gray-400 block mb-1.5">{t.font}</label>
                        <div className="flex gap-2">
                            {([
                                ['mono', 'Mono', monoFont],
                                ['sans', 'Sans', sansFontFamily ?? DEFAULT_SANS_FONT],
                            ] as Array<[ProfilerFont, string, string]>).map(([value, label, family]) => (
                                <button
                                    key={value}
                                    type="button"
                                    onClick={() => setFontPref(value)}
                                    style={{ fontFamily: family }}
                                    className={clsx(
                                        "flex-1 px-2 py-1.5 rounded text-[10px] transition-colors",
                                        fontPref === value
                                            ? "bg-blue-600 text-white"
                                            : "bg-gray-700 text-gray-300 hover:bg-gray-600"
                                    )}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Dil */}
                    {locale === undefined && (
                        <div className="mb-3">
                            <label className="text-[10px] text-gray-400 block mb-1.5">{t.language}</label>
                            <div className="flex gap-2">
                                {([
                                    ['tr', 'Türkçe'],
                                    ['en', 'English'],
                                ] as Array<[ProfilerLocale, string]>).map(([value, label]) => (
                                    <button
                                        key={value}
                                        type="button"
                                        onClick={() => setLocalePref(value)}
                                        className={clsx(
                                            "flex-1 px-2 py-1.5 rounded text-[10px] transition-colors",
                                            localePref === value
                                                ? "bg-blue-600 text-white"
                                                : "bg-gray-700 text-gray-300 hover:bg-gray-600"
                                        )}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Sayfa Geçişinde Temizle */}
                    <div className="flex items-center justify-between">
                        <label className="text-[10px] text-gray-400">{t.clearOnNavigate}</label>
                        <Switch
                            checked={clearOnNavigate}
                            onChange={setClearOnNavigate}
                            className={clsx(
                                "relative inline-flex h-5 w-9 items-center rounded-full transition-colors",
                                clearOnNavigate ? "bg-blue-600" : "bg-gray-600"
                            )}
                        >
                            <span
                                className={clsx(
                                    "inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform",
                                    clearOnNavigate ? "translate-x-4" : "translate-x-1"
                                )}
                            />
                        </Switch>
                    </div>

                    {/* Opacity Ayarı */}
                    <div className="mt-3">
                        <div className="mb-1.5 flex items-center justify-between">
                            <label className="text-[10px] text-gray-400">{t.idleOpacity}</label>
                            <span className="text-[10px] text-gray-300">{Math.round(idleOpacity * 100)}%</span>
                        </div>
                        <input
                            type="range"
                            min={MIN_IDLE_OPACITY}
                            max={MAX_IDLE_OPACITY}
                            step={0.05}
                            value={idleOpacity}
                            onChange={(e) => setIdleOpacity(clampIdleOpacity(Number(e.target.value)))}
                            onMouseDown={(e) => e.stopPropagation()}
                            className="w-full accent-blue-500"
                        />
                    </div>

                    {requestGroups.map((group) => ({
                        id: group.id,
                        label: typeof group.label === 'string'
                            ? group.label
                            : group.label[activeLocale] ?? Object.values(group.label)[0] ?? group.id,
                        checked: groupVisibility[group.id] !== false,
                        onChange: (value: boolean) => setRequestGroupVisible(group.id, value),
                    })).map(({ id, label, checked, onChange }) => (
                        <div key={id} className="mt-3 flex items-center justify-between">
                            <span className="text-[10px] text-gray-400">{label}</span>
                            <Switch
                                aria-label={label}
                                checked={checked}
                                onChange={onChange}
                                className={clsx(
                                    "relative inline-flex h-5 w-9 items-center rounded-full transition-colors",
                                    checked ? "bg-blue-600" : "bg-gray-600"
                                )}
                            >
                                <span
                                    className={clsx(
                                        "inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform",
                                        checked ? "translate-x-4" : "translate-x-1"
                                    )}
                                />
                            </Switch>
                        </div>
                    ))}
                </div>
            </Transition>

            {/* Collapsed View - Summary Badge */}
            <Transition
                show={!isExpanded}
                as={Fragment}
                enter="transition ease-out duration-200"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="transition ease-in duration-150"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
            >
                <div className={clsx("flex items-center gap-1", (cornerPosition === 'bottom-right' || cornerPosition === 'top-right') && "flex-row-reverse")}>
                    {/* Settings Button */}
                    <button
                        ref={collapsedSettingsButtonRef}
                        onClick={(e) => { e.stopPropagation(); setShowSettings(!showSettings); }}
                        onMouseDown={(e) => e.stopPropagation()}
                        className="bg-gray-900/95 backdrop-blur-sm text-white px-2 py-2 border border-gray-700 hover:bg-gray-800/95 transition-colors rounded-l-lg border-r-0"
                        title={t.settings}
                    >
                        <span className="text-[10px]">⚙️</span>
                    </button>
                    {/* Main Badge */}
                    <button
                        onClick={() => setIsExpanded(true)}
                        className="flex items-center gap-2 bg-gray-900/95 backdrop-blur-sm text-white px-3 py-2 shadow-lg hover:bg-gray-800/95 transition-colors border-y border-gray-700"
                    >
                        <span className="text-gray-400">⚡</span>
                        {lastEntry ? (
                            <>
                                <span className={clsx(
                                    lastEntry.status === 'pending' ? "text-blue-400 animate-pulse" : getDurationColor(getElapsedTime(lastEntry))
                                )}>
                                    {getElapsedTime(lastEntry)}ms{lastEntry.status === 'pending' && '...'}
                                </span>
                                <span className="text-gray-500">|</span>
                                <span className="text-gray-400">{t.avgShort}: {avgDuration}ms</span>
                                <span className="text-gray-500">|</span>
                                <span className="text-gray-400">{t.requestCountShort(visibleEntries.length)}</span>
                                {pendingCount > 0 && (
                                    <>
                                        <span className="text-gray-500">|</span>
                                        <span className="text-blue-400 animate-pulse">{pendingCount} ⏳</span>
                                    </>
                                )}
                            </>
                        ) : (
                            <span className="text-gray-400">{t.noRequests}</span>
                        )}
                    </button>
                    {/* Son istegin Request Detayi */}
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            if (lastEntry) setSelectedEntry(lastEntry);
                        }}
                        onMouseDown={(e) => e.stopPropagation()}
                        disabled={!lastEntry}
                        className="bg-gray-900/95 backdrop-blur-sm text-white px-2 py-2 border-y border-gray-700 hover:bg-gray-800/95 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                        title={t.openLastRequest}
                    >
                        <ListBulletIcon className="size-3.5 text-gray-400" />
                    </button>
                    {/* Size Cycle Button */}
                    <button
                        onClick={(e) => { e.stopPropagation(); cycleSize(); }}
                        onMouseDown={(e) => e.stopPropagation()}
                        className="bg-gray-900/95 backdrop-blur-sm text-white px-2 py-2 border border-gray-700 hover:bg-gray-800/95 transition-colors rounded-r-lg border-l-0"
                        title={t.sizeCycle(sizeConfig[size].label)}
                    >
                        <span className="text-[10px] font-bold text-gray-400">{sizeConfig[size].label}</span>
                    </button>
                </div>
            </Transition>

            {/* Expanded View - Full Panel */}
            <Transition
                show={isExpanded}
                as={Fragment}
                enter="transition ease-out duration-200"
                enterFrom="opacity-0 scale-95 translate-y-4"
                enterTo="opacity-100 scale-100 translate-y-0"
                leave="transition ease-in duration-150"
                leaveFrom="opacity-100 scale-100 translate-y-0"
                leaveTo="opacity-0 scale-95 translate-y-4"
            >
                <div
                    className={clsx(
                        "bg-gray-900/95 backdrop-blur-sm text-white rounded-lg shadow-2xl border border-gray-700 flex flex-col relative",
                        (isDragging || isResizing) && "select-none"
                    )}
                    style={{
                        width: currentSize.width,
                        maxHeight: currentSize.height,
                        transition: isResizing ? 'none' : 'width 0.2s, max-height 0.2s'
                    }}
                >
                    {/* Header - Draggable */}
                    <div
                        className={clsx(
                            "flex items-center justify-between px-3 py-2 border-b border-gray-700 bg-gray-800/50 rounded-t-lg cursor-move",
                            isDragging && "cursor-grabbing"
                        )}
                        onMouseDown={handleDragStart}
                    >
                        <div className="flex items-center gap-2">
                            <span>⚡</span>
                            <span className="font-semibold">{title}</span>
                            <span className="text-gray-400 text-[10px]">
                                {t.requestCount(visibleEntries.length)}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            {/* Settings Button */}
                            <button
                                ref={expandedSettingsButtonRef}
                                onClick={(e) => { e.stopPropagation(); setShowSettings(!showSettings); }}
                                onMouseDown={(e) => e.stopPropagation()}
                                className={clsx(
                                    "text-gray-400 hover:text-white px-1.5 py-0.5 rounded hover:bg-gray-700 text-[10px]",
                                    showSettings && "bg-gray-700 text-white"
                                )}
                                title={t.settings}
                            >
                                ⚙️
                            </button>
                            <button
                                onClick={(e) => { e.stopPropagation(); setShowFilters(prev => !prev); }}
                                onMouseDown={(e) => e.stopPropagation()}
                                className={clsx(
                                    "text-gray-400 hover:text-white px-1.5 py-0.5 rounded hover:bg-gray-700 text-[10px]",
                                    showFilters && "bg-gray-700 text-white"
                                )}
                                title={showFilters ? t.hideFilters : t.showFilters}
                            >
                                🔍
                            </button>
                            <button
                                onClick={(e) => { e.stopPropagation(); store.clear(); }}
                                onMouseDown={(e) => e.stopPropagation()}
                                className="text-gray-400 hover:text-white px-2 py-0.5 rounded hover:bg-gray-700"
                                title={t.clear}
                            >
                                🗑️
                            </button>
                            <button
                                onClick={(e) => { e.stopPropagation(); setIsVisible(false); }}
                                onMouseDown={(e) => e.stopPropagation()}
                                className="text-gray-400 hover:text-white px-2 py-0.5 rounded hover:bg-gray-700"
                                title={t.hide}
                            >
                                👁️
                            </button>
                            <button
                                onClick={(e) => { e.stopPropagation(); setIsExpanded(false); }}
                                onMouseDown={(e) => e.stopPropagation()}
                                className="text-gray-400 hover:text-white px-2 py-0.5 rounded hover:bg-gray-700"
                                title={t.collapse}
                            >
                                ✕
                            </button>
                        </div>
                    </div>

                    {/* Stats Bar */}
                    <div className="flex items-center gap-4 px-3 py-2 border-b border-gray-700 bg-gray-800/30 text-[10px]">
                        <div>
                            <span className="text-gray-400">{t.last}: </span>
                            <span className={lastEntry ? getDurationColor(lastEntry.duration) : "text-gray-500"}>
                                {lastEntry ? `${lastEntry.duration}ms` : '-'}
                            </span>
                        </div>
                        <div>
                            <span className="text-gray-400">{t.avg}: </span>
                            <span className={getDurationColor(avgDuration)}>{avgDuration}ms</span>
                        </div>
                        <div>
                            <span className="text-gray-400">{t.min}: </span>
                            <span className="text-green-400">
                                {visibleEntries.length > 0 ? Math.min(...visibleEntries.map(e => e.duration)) : 0}ms
                            </span>
                        </div>
                        <div>
                            <span className="text-gray-400">{t.max}: </span>
                            <span className="text-red-400">
                                {visibleEntries.length > 0 ? Math.max(...visibleEntries.map(e => e.duration)) : 0}ms
                            </span>
                        </div>
                    </div>

                    {/* Filters */}
                    {showFilters && (
                        <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-700 bg-gray-800/20 text-[11px]">
                            <select
                                value={methodFilter}
                                onChange={(e) => setMethodFilter(e.target.value)}
                                className="rounded bg-gray-700 px-2 py-1 text-gray-100 border border-gray-600 focus:outline-none focus:border-blue-500"
                            >
                                <option value="ALL">{t.allMethods}</option>
                                {methodOptions.map((method) => (
                                    <option key={method} value={method}>
                                        {method}
                                    </option>
                                ))}
                            </select>

                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder={t.searchPlaceholder}
                                className="flex-1 rounded bg-gray-700 px-2 py-1 text-gray-100 border border-gray-600 focus:outline-none focus:border-blue-500"
                            />

                            <button
                                onClick={clearListFilters}
                                disabled={methodFilter === 'ALL' && searchTerm.trim() === ''}
                                className={clsx(
                                    "rounded px-2 py-1 text-xs text-white",
                                    methodFilter === 'ALL' && searchTerm.trim() === ''
                                        ? "bg-gray-700/60 text-gray-400 cursor-not-allowed"
                                        : "bg-gray-700 hover:bg-gray-600"
                                )}
                            >
                                {t.clearFilters}
                            </button>

                            <span className="text-gray-400 tabular-nums">
                                {filteredEntries.length}/{visibleEntries.length}
                            </span>
                        </div>
                    )}

                    {/* Request List */}
                    <div className="flex-1 overflow-y-auto min-h-0">
                        {visibleEntries.length === 0 ? (
                            <div className="flex items-center justify-center h-20 text-gray-500">
                                {t.noRequestsYet}
                            </div>
                        ) : filteredEntries.length === 0 ? (
                            <div className="flex items-center justify-center h-20 text-gray-500">
                                {t.noMatches}
                            </div>
                        ) : (
                            <div className="divide-y divide-gray-800">
                                {filteredEntries.map((entry) => {
                                    const elapsed = getElapsedTime(entry);
                                    const isPending = entry.status === 'pending';
                                    return (
                                        <div
                                            key={entry.id}
                                            className={clsx(
                                                "px-3 py-2 hover:bg-gray-800/50 transition-colors cursor-pointer",
                                                isPending && "bg-blue-900/20"
                                            )}
                                            onClick={() => setSelectedEntry(entry)}
                                        >
                                            <div className="flex items-center gap-2">
                                                {isCustomSource(entry.source) ? (
                                                    <span
                                                        className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 bg-cyan-700 text-cyan-50"
                                                        title={t.sourceRequest(entry.source)}
                                                    >
                                                        {entry.source?.toUpperCase()}
                                                    </span>
                                                ) : null}
                                                <span className={clsx(
                                                    "px-1.5 py-0.5 rounded text-[10px] font-bold",
                                                    entry.method === 'GET' && "bg-blue-600",
                                                    entry.method === 'POST' && "bg-green-600",
                                                    entry.method === 'PUT' && "bg-yellow-600",
                                                    entry.method === 'DELETE' && "bg-red-600",
                                                    !['GET', 'POST', 'PUT', 'DELETE'].includes(entry.method) && "bg-gray-600"
                                                )}>
                                                    {entry.method}
                                                </span>
                                                <span className={clsx(
                                                    "w-2 h-2 rounded-full",
                                                    getStatusColor(entry.status)
                                                )} title={isPending ? t.pending : t.statusTitle(entry.status)} />
                                                <span className="text-gray-300 truncate flex-1" title={entry.url}>
                                                    {formatUrl(entry.url)}
                                                </span>
                                                <span className={clsx(
                                                    "font-bold tabular-nums",
                                                    isPending ? "text-blue-400 animate-pulse" : getDurationColor(elapsed)
                                                )}>
                                                    {elapsed}ms{isPending && '...'}
                                                </span>
                                            </div>
                                            {/* Duration Bar */}
                                            <div className="mt-1 h-1 bg-gray-800 rounded-full overflow-hidden">
                                                <div
                                                    className={clsx(
                                                        "h-full rounded-full transition-all",
                                                        isPending && "bg-blue-500 animate-pulse",
                                                        !isPending && elapsed < 200 && "bg-green-500",
                                                        !isPending && elapsed >= 200 && elapsed < 500 && "bg-yellow-500",
                                                        !isPending && elapsed >= 500 && elapsed < 1000 && "bg-orange-500",
                                                        !isPending && elapsed >= 1000 && "bg-red-500"
                                                    )}
                                                    style={{ width: isPending ? '100%' : `${Math.min((elapsed / 2000) * 100, 100)}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Resize Handle */}
                    <div
                        className={clsx(
                            "absolute bottom-0 right-0 w-4 h-4 cursor-se-resize",
                            isResizing && "cursor-grabbing"
                        )}
                        onMouseDown={handleResizeStart}
                        title={t.resize}
                    >
                        <svg
                            className="w-4 h-4 text-gray-500 hover:text-gray-300 transition-colors"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                        >
                            <path d="M22 22H20V20H22V22ZM22 18H20V16H22V18ZM18 22H16V20H18V22ZM22 14H20V12H22V14ZM18 18H16V16H18V18ZM14 22H12V20H14V22ZM18 14H16V12H18V14ZM14 18H12V16H14V18ZM14 14H12V12H14V14Z" />
                        </svg>
                    </div>
                </div>
            </Transition>
        </div>

            {/* Request Detail Modal - kose sarmalayicisinin disinda, viewport modal */}
            <Transition
                show={!!selectedEntry}
                as={Fragment}
                enter="transition ease-out duration-200"
                enterFrom="opacity-0"
                enterTo="opacity-100"
                leave="transition ease-in duration-150"
                leaveFrom="opacity-100"
                leaveTo="opacity-0"
            >
                <div
                    className={clsx(
                        "fixed inset-0 z-[10000] flex font-(family-name:--mpp-font-ui) text-xs",
                        detailModalLayout === 'center' && "items-center justify-center p-4",
                        detailModalLayout === 'fullscreen' && "items-stretch justify-stretch p-0",
                        detailModalLayout === 'left' && "items-stretch justify-start p-2",
                        detailModalLayout === 'right' && "items-stretch justify-end p-2"
                    )}
                    onClick={closeRequestDetailModal}
                    onMouseDown={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                >
                    <div className="absolute inset-0 bg-black/60" />
                    <div
                        className={clsx(
                            "relative z-[10001] overflow-hidden border border-gray-700 bg-gray-900 text-white shadow-2xl",
                            detailModalLayout !== 'fullscreen' && "rounded-lg",
                            detailModalLayout === 'fullscreen' && "h-full w-full rounded-none",
                            detailModalLayout !== 'fullscreen' && "max-w-none"
                        )}
                        style={detailModalLayout !== 'fullscreen' ? {
                            width: `${Math.max(780, Math.min(window.innerWidth - 24, detailModalSize.width))}px`,
                            height: `${Math.max(480, Math.min(window.innerHeight - 24, detailModalSize.height))}px`,
                        } : undefined}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b border-gray-700 px-4 py-3">
                            <h3 className="text-sm font-semibold">{t.requestDetail}</h3>
                            <div className="flex items-center gap-2">
                                <button
                                    ref={detailSettingsButtonRef}
                                    onClick={() => setShowDetailSettings((prev) => !prev)}
                                    className={clsx(
                                        "rounded px-3 py-1 text-xs text-white",
                                        showDetailSettings ? "bg-gray-600" : "bg-gray-700 hover:bg-gray-600"
                                    )}
                                    title={t.detailSettings}
                                >
                                    ⚙️
                                </button>
                                <button
                                    onClick={copyResponseToClipboard}
                                    className="rounded bg-blue-600 px-3 py-1 text-xs text-white hover:bg-blue-500"
                                >
                                    {copiedResponse ? t.copied : t.copyResponse}
                                </button>
                                <button
                                    onClick={closeRequestDetailModal}
                                    className="rounded px-2 py-1 text-gray-400 hover:bg-gray-800 hover:text-white"
                                >
                                    ✕
                                </button>
                            </div>
                        </div>

                        <Transition
                            show={showDetailSettings}
                            as={Fragment}
                            enter="transition ease-out duration-150"
                            enterFrom="opacity-0 scale-95"
                            enterTo="opacity-100 scale-100"
                            leave="transition ease-in duration-100"
                            leaveFrom="opacity-100 scale-100"
                            leaveTo="opacity-0 scale-95"
                        >
                            <div
                                ref={detailSettingsPanelRef}
                                className="absolute right-4 top-14 z-[10003] w-72 rounded-lg border border-gray-700 bg-gray-900/95 p-3 shadow-2xl backdrop-blur-sm"
                            >
                                <div className="mb-3">
                                    <p className="mb-2 text-[11px] font-semibold text-gray-300">{t.modalLayout}</p>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            onClick={() => applyDetailModalLayout('center')}
                                            className={clsx(
                                                "rounded px-2 py-1 text-xs text-white",
                                                detailModalLayout === 'center' ? "bg-indigo-500" : "bg-gray-700 hover:bg-gray-600"
                                            )}
                                        >
                                            {t.layoutCenter}
                                        </button>
                                        <button
                                            onClick={() => applyDetailModalLayout('fullscreen')}
                                            className={clsx(
                                                "rounded px-2 py-1 text-xs text-white",
                                                detailModalLayout === 'fullscreen' ? "bg-indigo-500" : "bg-gray-700 hover:bg-gray-600"
                                            )}
                                        >
                                            {t.layoutFullscreen}
                                        </button>
                                        <button
                                            onClick={() => applyDetailModalLayout('left')}
                                            className={clsx(
                                                "rounded px-2 py-1 text-xs text-white",
                                                detailModalLayout === 'left' ? "bg-indigo-500" : "bg-gray-700 hover:bg-gray-600"
                                            )}
                                        >
                                            {t.layoutLeft}
                                        </button>
                                        <button
                                            onClick={() => applyDetailModalLayout('right')}
                                            className={clsx(
                                                "rounded px-2 py-1 text-xs text-white",
                                                detailModalLayout === 'right' ? "bg-indigo-500" : "bg-gray-700 hover:bg-gray-600"
                                            )}
                                        >
                                            {t.layoutRight}
                                        </button>
                                    </div>
                                </div>

                                <div className="mb-3">
                                    <p className="mb-2 text-[11px] font-semibold text-gray-300">{t.columns}</p>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            onClick={() => setShowRequestList((prev) => !prev)}
                                            className={clsx(
                                                "rounded px-2 py-1 text-xs text-white",
                                                showRequestList ? "bg-emerald-600 hover:bg-emerald-500" : "bg-gray-700 hover:bg-gray-600"
                                            )}
                                        >
                                            {t.requestList}
                                        </button>
                                        <button
                                            onClick={toggleLeftColumn}
                                            className={clsx(
                                                "rounded px-2 py-1 text-xs text-white",
                                                showLeftColumn ? "bg-emerald-600 hover:bg-emerald-500" : "bg-gray-700 hover:bg-gray-600"
                                            )}
                                        >
                                            {t.leftPanel}
                                        </button>
                                        <button
                                            onClick={toggleRightColumn}
                                            className={clsx(
                                                "rounded px-2 py-1 text-xs text-white",
                                                showRightColumn ? "bg-emerald-600 hover:bg-emerald-500" : "bg-gray-700 hover:bg-gray-600"
                                            )}
                                        >
                                            {t.rightPanel}
                                        </button>
                                    </div>
                                </div>

                                <button
                                    onClick={resetMiniProfilerConfig}
                                    className="w-full rounded bg-rose-600 px-3 py-1.5 text-xs text-white hover:bg-rose-500"
                                    title={t.resetSettingsTitle}
                                >
                                    {t.resetSettings}
                                </button>
                            </div>
                        </Transition>

                        {selectedEntry && (
                            <div
                                className="grid grid-rows-[minmax(0,1fr)_auto] gap-3 p-4 h-[calc(100%-3.5rem)] min-h-0"
                            >
                                <div
                                    ref={detailRowRef}
                                    className={clsx(
                                        "flex h-full min-h-0 gap-0 overflow-hidden",
                                        isResizingRequestList && "select-none"
                                    )}
                                >
                                    {/* Kapaliyken dikey sekme (BuilderSplitLayout Kolon Ayarlari gibi) */}
                                    {!showRequestList && (
                                        <button
                                            type="button"
                                            onClick={() => setShowRequestList(true)}
                                            title={t.showRequestList}
                                            className="mr-3 flex w-7 shrink-0 flex-col items-center justify-center gap-1 rounded border border-gray-700 bg-gray-800/80 text-gray-400 transition-colors hover:bg-gray-700 hover:text-emerald-400"
                                        >
                                            <ChevronRightIcon className="size-3" />
                                            <span className="text-[10px] font-medium [writing-mode:vertical-rl]">
                                                {t.requests}
                                            </span>
                                        </button>
                                    )}

                                    {/* 1. kolon: Request listesi */}
                                    {showRequestList && (
                                        <div
                                            className="flex min-h-0 shrink-0 flex-col overflow-hidden rounded border border-gray-700 bg-gray-900/80"
                                            style={{ width: requestListWidth }}
                                        >
                                            <div className="flex items-center justify-between border-b border-gray-700 bg-gray-800/80 px-3 py-2 shrink-0">
                                                <p className="text-xs font-semibold text-gray-300">{t.requestList}</p>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[10px] text-gray-500 tabular-nums">
                                                        {filteredEntries.length}/{visibleEntries.length}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowRequestList(false)}
                                                        title={t.hideRequestList}
                                                        className="rounded p-0.5 text-gray-400 transition-colors hover:bg-gray-700 hover:text-gray-200"
                                                    >
                                                        <XMarkIcon className="size-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                            <div className="min-h-0 flex-1 overflow-y-auto">
                                                {visibleEntries.length === 0 ? (
                                                    <div className="flex items-center justify-center h-20 text-gray-500 text-[11px]">
                                                        {t.noRequestsYet}
                                                    </div>
                                                ) : filteredEntries.length === 0 ? (
                                                    <div className="flex items-center justify-center h-20 text-gray-500 text-[11px] px-3 text-center">
                                                        {t.noMatches}
                                                    </div>
                                                ) : (
                                                    filteredEntries.map(renderDetailRequestListItem)
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {showRequestList && (
                                        <div
                                            role="separator"
                                            aria-orientation="vertical"
                                            aria-label={t.resizeRequestList}
                                            title={t.resizeRequestList}
                                            onMouseDown={handleRequestListResizeStart}
                                            className={clsx(
                                                "mx-1 h-full w-1.5 shrink-0 cursor-col-resize rounded transition-colors",
                                                isResizingRequestList
                                                    ? "bg-indigo-500/50"
                                                    : "bg-gray-700/40 hover:bg-indigo-500/40"
                                            )}
                                        />
                                    )}

                                    {/* 2-3. kolon: Request detay + Response */}
                                    <div
                                        ref={detailContentRef}
                                        className={clsx(
                                            "grid h-full min-h-0 min-w-0 flex-1",
                                            isResizingDetailSplit && "select-none"
                                        )}
                                        style={{
                                            gridTemplateColumns: getDetailGridTemplateColumns(),
                                        }}
                                    >
                                    {showLeftColumn && (
                                        <div className={clsx("min-h-0 h-full flex flex-col gap-3 overflow-hidden", showRightColumn ? "pr-1" : "pr-0")}>
                                            <div className="rounded border border-gray-700 bg-gray-800/60 overflow-hidden shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => setShowRequestMeta((prev) => !prev)}
                                                    className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-gray-700/50"
                                                >
                                                    <p className="text-xs font-semibold text-gray-300">{t.requestMeta}</p>
                                                    <span className="text-gray-400 text-xs">{showRequestMeta ? "▾" : "▸"}</span>
                                                </button>
                                                {showRequestMeta && (
                                                    <div className="border-t border-gray-700 p-3 text-xs space-y-1">
                                                        {isCustomSource(selectedEntry.source) ? (
                                                            <div>
                                                                <span className="text-gray-400">{t.source}:</span>{' '}
                                                                <span className="inline-flex items-center rounded px-1 py-0.5 text-[10px] font-bold bg-cyan-700 text-cyan-50">
                                                                    {selectedEntry.source?.toUpperCase()}
                                                                </span>
                                                            </div>
                                                        ) : null}
                                                        <div><span className="text-gray-400">{t.method}:</span> {selectedEntry.method}</div>
                                                        <div><span className="text-gray-400">{t.status}:</span> {selectedEntry.status}</div>
                                                        <div><span className="text-gray-400">{t.duration}:</span> {selectedEntry.duration}ms</div>
                                                        <div className="flex items-start gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => void copyUrlPartToClipboard('full')}
                                                                className="min-w-0 flex-1 break-all text-left hover:text-white"
                                                                title={copiedUrlPart === 'full' ? t.copied : t.copyFullUrl}
                                                            >
                                                                <span className="text-gray-400">{t.baseUrl}:</span>{" "}
                                                                {selectedEntryUrlParts?.baseUrl}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => void copyUrlPartToClipboard('base')}
                                                                className="shrink-0 rounded p-1 text-gray-300 hover:bg-gray-700 hover:text-white"
                                                                title={copiedUrlPart === 'base' ? t.copied : t.copyBaseUrl}
                                                            >
                                                                {copiedUrlPart === 'base' || copiedUrlPart === 'full' ? (
                                                                    <CheckIcon className="size-3.5 text-emerald-400" />
                                                                ) : (
                                                                    <ClipboardDocumentIcon className="size-3.5" />
                                                                )}
                                                            </button>
                                                        </div>
                                                        <div className="flex items-start gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => void copyUrlPartToClipboard('full')}
                                                                className="min-w-0 flex-1 break-all text-left hover:text-white"
                                                                title={copiedUrlPart === 'full' ? t.copied : t.copyFullUrl}
                                                            >
                                                                <span className="text-gray-400">{t.path}:</span>{" "}
                                                                {selectedEntryUrlParts?.path}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => void copyUrlPartToClipboard('path')}
                                                                className="shrink-0 rounded p-1 text-gray-300 hover:bg-gray-700 hover:text-white"
                                                                title={copiedUrlPart === 'path' ? t.copied : t.copyPath}
                                                            >
                                                                {copiedUrlPart === 'path' || copiedUrlPart === 'full' ? (
                                                                    <CheckIcon className="size-3.5 text-emerald-400" />
                                                                ) : (
                                                                    <ClipboardDocumentIcon className="size-3.5" />
                                                                )}
                                                            </button>
                                                        </div>
                                                        {(selectedEntry.requestHeaders?.Authorization ||
                                                            selectedEntry.requestHeaders?.authorization) && (
                                                            <div className="break-all">
                                                                <span className="text-gray-400">{t.authorization}:</span>{" "}
                                                                {showAuthorizationValue ? (
                                                                    <span>
                                                                        {selectedEntry.requestHeaders.Authorization ||
                                                                            selectedEntry.requestHeaders.authorization}
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-gray-500">••••••••</span>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setShowAuthorizationValue((prev) => !prev)
                                                                    }
                                                                    className="ml-2 inline-flex rounded bg-gray-700 px-2 py-0.5 text-[10px] text-white hover:bg-gray-600"
                                                                >
                                                                    {showAuthorizationValue
                                                                        ? t.hideValue
                                                                        : t.showValue}
                                                                </button>
                                                            </div>
                                                        )}
                                                        {selectedEntry.errorMessage && (
                                                            <div className="text-red-300"><span className="text-gray-400">{t.error}:</span> {selectedEntry.errorMessage}</div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>

                                            {hasProfilerPayload(selectedEntry.requestParams) && (
                                            <div className="rounded border border-gray-700 bg-gray-800/60 overflow-hidden shrink-0">
                                                <div className="flex w-full items-center gap-1.5 px-3 py-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowRequestParams((prev) => !prev)}
                                                        className="min-w-0 flex-1 text-left hover:opacity-90"
                                                    >
                                                        <p className="text-xs font-semibold text-gray-300">{t.requestParams}</p>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            void copyRequestParamsToClipboard();
                                                        }}
                                                        className="shrink-0 rounded p-1 text-gray-300 hover:bg-gray-700 hover:text-white"
                                                        title={copiedRequestParams ? t.copied : t.copy}
                                                    >
                                                        {copiedRequestParams ? (
                                                            <CheckIcon className="size-3.5 text-emerald-400" />
                                                        ) : (
                                                            <ClipboardDocumentIcon className="size-3.5" />
                                                        )}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowRequestParams((prev) => !prev)}
                                                        className="shrink-0 px-0.5 text-gray-400 text-xs hover:text-white"
                                                        title={showRequestParams ? t.collapseSection : t.expand}
                                                    >
                                                        {showRequestParams ? "▾" : "▸"}
                                                    </button>
                                                </div>
                                                {showRequestParams && (
                                                    <div className="border-t border-gray-700 p-3">
                                                        <pre className="max-h-64 overflow-auto text-[11px] leading-5 text-gray-100 whitespace-pre-wrap break-all">{formatPayload(selectedEntry.requestParams)}</pre>
                                                    </div>
                                                )}
                                            </div>
                                            )}

                                            {hasProfilerPayload(selectedEntry.requestData) ? (
                                            <div className={clsx(
                                                "overflow-hidden rounded border border-(--mpp-editor-border) bg-(--mpp-editor-bg) flex flex-col min-h-0",
                                                showRequestBody ? "flex-1" : "shrink-0"
                                            )}>
                                                <div className={clsx(
                                                    "flex w-full items-center gap-1.5 bg-(--mpp-editor-header) px-3 py-2 shrink-0",
                                                    showRequestBody && "border-b border-(--mpp-editor-border)"
                                                )}>
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowRequestBody((prev) => !prev)}
                                                        className="min-w-0 flex-1 text-left hover:opacity-90"
                                                    >
                                                        <p className="text-xs font-semibold text-(--mpp-editor-text)">{t.requestBody}</p>
                                                    </button>
                                                    <span className="text-[10px] text-(--mpp-editor-muted)">
                                                        {getPayloadEditorLanguage(selectedEntry.requestData) === "json"
                                                            ? "request.json (read-only)"
                                                            : "request.txt (read-only)"}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            void copyRequestBodyToClipboard();
                                                        }}
                                                        className="shrink-0 rounded p-1 text-gray-300 hover:bg-gray-700 hover:text-white"
                                                        title={copiedRequestBody ? t.copied : t.copy}
                                                    >
                                                        {copiedRequestBody ? (
                                                            <CheckIcon className="size-3.5 text-emerald-400" />
                                                        ) : (
                                                            <ClipboardDocumentIcon className="size-3.5" />
                                                        )}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowRequestBody((prev) => !prev)}
                                                        className="shrink-0 px-0.5 text-gray-400 text-xs hover:text-white"
                                                        title={showRequestBody ? t.collapseSection : t.expand}
                                                    >
                                                        {showRequestBody ? "▾" : "▸"}
                                                    </button>
                                                </div>
                                                {showRequestBody && (
                                                    <div className="min-h-0 flex-1 overflow-hidden">
                                                        <ProfilerCodeEditor useMonaco={useMonaco} theme={resolvedTheme} fontFamily={monoFontFamily}
                                                            value={getPayloadEditorValue(selectedEntry.requestData)}
                                                            language={getPayloadEditorLanguage(selectedEntry.requestData)}
                                                            path={`miniprof-body-${selectedEntry.id}`}
                                                            heightClass="h-full"
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                            ) : (
                                                <div className="flex-1 min-h-0" />
                                            )}
                                        </div>
                                    )}

                                    {showLeftColumn && showRightColumn && (
                                        <div
                                            className={clsx(
                                                "h-full cursor-col-resize flex items-center justify-center",
                                                isResizingDetailSplit ? "bg-indigo-500/35" : "bg-gray-700/25 hover:bg-indigo-500/25"
                                            )}
                                            onMouseDown={handleDetailSplitResizeStart}
                                            title={t.resizeColumns}
                                        >
                                            <span className="h-10 w-[2px] rounded bg-gray-300/60" />
                                        </div>
                                    )}

                                    {showRightColumn && (
                                        <div className={clsx("min-h-0 overflow-hidden rounded border border-(--mpp-editor-border) bg-(--mpp-editor-bg)", showLeftColumn ? "pl-1" : "pl-0")}>
                                            <div className="flex items-center justify-between border-b border-(--mpp-editor-border) bg-(--mpp-editor-header) px-3 py-2">
                                                <p className="text-xs font-semibold text-(--mpp-editor-text)">{t.response}</p>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[10px] text-(--mpp-editor-muted)">response.json (read-only)</span>
                                                    <button
                                                        type="button"
                                                        onClick={toggleResponseNavigation}
                                                        className={clsx(
                                                            "flex size-6 items-center justify-center rounded transition-colors hover:bg-(--mpp-editor-border)",
                                                            showResponseNavigation ? "text-(--mpp-editor-text)" : "text-(--mpp-editor-accent)"
                                                        )}
                                                        title={showResponseNavigation ? t.hideNested : t.showNested}
                                                        aria-label={showResponseNavigation ? t.hideNested : t.showNested}
                                                    >
                                                        {showResponseNavigation ? (
                                                            <EyeIcon className="size-3.5" />
                                                        ) : (
                                                            <EyeSlashIcon className="size-3.5" />
                                                        )}
                                                    </button>
                                                </div>
                                            </div>
                                            <div className="h-[calc(100%-2.25rem)] overflow-hidden">
                                                <ProfilerCodeEditor useMonaco={useMonaco} theme={resolvedTheme} fontFamily={monoFontFamily}
                                                    value={getResponseEditorValue(selectedEntry)}
                                                    language="json"
                                                    path={selectedEntry ? `miniprof-response-${selectedEntry.id}` : "miniprof-response"}
                                                    heightClass="h-full"
                                                />
                                            </div>
                                        </div>
                                    )}
                                    </div>
                                </div>

                                {/* Postman / Kod - modalin en altinda tam genislik */}
                                <div className="overflow-hidden rounded border border-(--mpp-editor-border) bg-(--mpp-editor-bg) shrink-0">
                                    <div className={clsx(
                                        "flex w-full items-center gap-1.5 bg-(--mpp-editor-header) px-3 py-2",
                                        showPostmanCollection && "border-b border-(--mpp-editor-border)"
                                    )}>
                                        <button
                                            type="button"
                                            onClick={() => setShowPostmanCollection((prev) => !prev)}
                                            className="min-w-0 flex-1 text-left hover:opacity-90"
                                        >
                                            <p className="text-xs font-semibold text-(--mpp-editor-text)">{t.postmanCode}</p>
                                        </button>
                                        <span className="text-[10px] text-(--mpp-editor-muted)">
                                            {postmanViewMode === "curl"
                                                ? "request.sh (read-only)"
                                                : "collection.json (read-only)"}
                                        </span>
                                        <div className="flex shrink-0 items-center gap-1">
                                            <button
                                                type="button"
                                                onClick={() => setPostmanViewMode("curl")}
                                                className={clsx(
                                                    "rounded px-2 py-0.5 text-[10px] text-white",
                                                    postmanViewMode === "curl" ? "bg-indigo-500" : "bg-gray-700 hover:bg-gray-600"
                                                )}
                                            >
                                                cURL
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setPostmanViewMode("collection")}
                                                className={clsx(
                                                    "rounded px-2 py-0.5 text-[10px] text-white",
                                                    postmanViewMode === "collection" ? "bg-indigo-500" : "bg-gray-700 hover:bg-gray-600"
                                                )}
                                            >
                                                Collection
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (postmanViewMode === "curl") {
                                                        void copyCurlCodeToClipboard();
                                                    } else {
                                                        void copyPostmanCollectionToClipboard();
                                                    }
                                                }}
                                                className="rounded p-1 text-gray-300 hover:bg-gray-700 hover:text-white"
                                                title={(postmanViewMode === "curl" ? copiedCurlCode : copiedPostmanCollection)
                                                    ? t.copied
                                                    : t.copy}
                                            >
                                                {(postmanViewMode === "curl" ? copiedCurlCode : copiedPostmanCollection) ? (
                                                    <CheckIcon className="size-3.5 text-emerald-400" />
                                                ) : (
                                                    <ClipboardDocumentIcon className="size-3.5" />
                                                )}
                                            </button>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setShowPostmanCollection((prev) => !prev)}
                                            className="shrink-0 px-0.5 text-gray-400 text-xs hover:text-white"
                                            title={showPostmanCollection ? t.collapseSection : t.expand}
                                        >
                                            {showPostmanCollection ? "▾" : "▸"}
                                        </button>
                                    </div>
                                    {showPostmanCollection && (
                                        <ProfilerCodeEditor useMonaco={useMonaco} theme={resolvedTheme} fontFamily={monoFontFamily}
                                            value={(postmanViewMode === "curl" ? curlCode : postmanCollectionJson) || "-"}
                                            language={postmanViewMode === "curl" ? "shell" : "json"}
                                            path={`miniprof-postman-${selectedEntry.id}-${postmanViewMode}`}
                                            heightClass="h-72"
                                        />
                                    )}
                                </div>
                            </div>
                        )}

                        {detailModalLayout !== 'fullscreen' && (
                            <>
                                <div
                                    className={clsx(
                                        "absolute bottom-0 left-0 z-[10002] h-6 w-6 cursor-sw-resize flex items-end justify-start pl-1 pb-1",
                                        isResizingDetailModal && "cursor-grabbing"
                                    )}
                                    onMouseDown={(e) => handleDetailModalResizeStart(e, 'sw')}
                                    title={t.resizeModalBottomLeft}
                                >
                                    <svg
                                        className="h-4 w-4 text-gray-400 hover:text-gray-200 transition-colors -scale-x-100"
                                        viewBox="0 0 24 24"
                                        fill="currentColor"
                                    >
                                        <path d="M22 22H20V20H22V22ZM22 18H20V16H22V18ZM18 22H16V20H18V22ZM22 14H20V12H22V14ZM18 18H16V16H18V18ZM14 22H12V20H14V22Z" />
                                    </svg>
                                </div>
                                <div
                                    className={clsx(
                                        "absolute bottom-0 right-0 z-[10002] h-6 w-6 cursor-se-resize flex items-end justify-end pr-1 pb-1",
                                        isResizingDetailModal && "cursor-grabbing"
                                    )}
                                    onMouseDown={(e) => handleDetailModalResizeStart(e, 'se')}
                                    title={t.resizeModalBottomRight}
                                >
                                    <svg
                                        className="h-4 w-4 text-gray-400 hover:text-gray-200 transition-colors"
                                        viewBox="0 0 24 24"
                                        fill="currentColor"
                                    >
                                        <path d="M22 22H20V20H22V22ZM22 18H20V16H22V18ZM18 22H16V20H18V22ZM22 14H20V12H22V14ZM18 18H16V16H18V18ZM14 22H12V20H14V22Z" />
                                    </svg>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </Transition>
        </>
    );

    // Dar ekranlarda gosterme
    if (isBelowMinWidth) return null;

    return createPortal(
        <div
            className={resolvedTheme === 'light' ? 'mpp-light' : 'mpp-dark'}
            data-mpp-theme={resolvedTheme}
            style={{ '--mpp-font-ui': uiFont, '--mpp-font-code': monoFont } as CSSProperties}
        >
            {content}
        </div>,
        getMiniProfilerContainer(zIndex)
    );
}
