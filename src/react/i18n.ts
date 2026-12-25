export type ProfilerLocale = "tr" | "en";

export interface ProfilerMessages {
  settings: string;
  position: string;
  panelSize: string;
  width: string;
  height: string;
  customSizeActive: string;
  theme: string;
  themeSystem: string;
  themeLight: string;
  themeDark: string;
  font: string;
  language: string;
  clearOnNavigate: string;
  idleOpacity: string;
  noRequests: string;
  noRequestsYet: string;
  noMatches: string;
  openLastRequest: string;
  sizeCycle: (label: string) => string;
  requestCount: (count: number) => string;
  requestCountShort: (count: number) => string;
  avgShort: string;
  showFilters: string;
  hideFilters: string;
  clear: string;
  hide: string;
  collapse: string;
  last: string;
  avg: string;
  min: string;
  max: string;
  allMethods: string;
  searchPlaceholder: string;
  clearFilters: string;
  resize: string;
  sourceRequest: (source: string) => string;
  pending: string;
  statusTitle: (status: string | number) => string;
  requestDetail: string;
  detailSettings: string;
  copied: string;
  copy: string;
  copyResponse: string;
  modalLayout: string;
  layoutCenter: string;
  layoutFullscreen: string;
  layoutLeft: string;
  layoutRight: string;
  columns: string;
  requestList: string;
  leftPanel: string;
  rightPanel: string;
  resetSettings: string;
  resetSettingsTitle: string;
  showRequestList: string;
  hideRequestList: string;
  requests: string;
  resizeRequestList: string;
  requestMeta: string;
  source: string;
  method: string;
  status: string;
  duration: string;
  baseUrl: string;
  path: string;
  authorization: string;
  error: string;
  copyFullUrl: string;
  copyBaseUrl: string;
  copyPath: string;
  showValue: string;
  hideValue: string;
  requestParams: string;
  requestBody: string;
  response: string;
  expand: string;
  collapseSection: string;
  resizeColumns: string;
  hideNested: string;
  showNested: string;
  postmanCode: string;
  resizeModalBottomLeft: string;
  resizeModalBottomRight: string;
}

export const PROFILER_MESSAGES: Record<ProfilerLocale, ProfilerMessages> = {
  tr: {
    settings: "Ayarlar",
    position: "Konum",
    panelSize: "Panel Boyutu",
    width: "Genişlik",
    height: "Yükseklik",
    customSizeActive: "Özel boyut aktif",
    theme: "Tema",
    themeSystem: "Sistem",
    themeLight: "Açık",
    themeDark: "Koyu",
    font: "Yazı Tipi",
    language: "Dil",
    clearOnNavigate: "Sayfa geçişinde temizle",
    idleOpacity: "Boştayken Opaklık",
    noRequests: "İstek yok",
    noRequestsYet: "Henüz istek yok",
    noMatches: "Filtreye uygun kayıt bulunamadı",
    openLastRequest: "Son isteğin detayını aç",
    sizeCycle: (label) => `Boyut: ${label} (değiştirmek için tıkla)`,
    requestCount: (count) => `(${count} istek)`,
    requestCountShort: (count) => `${count} istek`,
    avgShort: "ort",
    showFilters: "Filtreleri göster",
    hideFilters: "Filtreleri gizle",
    clear: "Temizle",
    hide: "Gizle",
    collapse: "Küçült",
    last: "Son",
    avg: "Ort",
    min: "Min",
    max: "Maks",
    allMethods: "Tüm metotlar",
    searchPlaceholder: "URL / metot / durum ara...",
    clearFilters: "Filtreleri kaldır",
    resize: "Boyutlandır",
    sourceRequest: (source) => `${source} isteği`,
    pending: "Bekliyor...",
    statusTitle: (status) => `Durum: ${status}`,
    requestDetail: "İstek Detayı",
    detailSettings: "Detay ayarları",
    copied: "Kopyalandı",
    copy: "Kopyala",
    copyResponse: "Yanıtı Kopyala",
    modalLayout: "Modal Yerleşimi",
    layoutCenter: "Merkez",
    layoutFullscreen: "Tam Ekran",
    layoutLeft: "Sol",
    layoutRight: "Sağ",
    columns: "Kolonlar",
    requestList: "İstek Listesi",
    leftPanel: "Sol Panel",
    rightPanel: "Sağ Panel",
    resetSettings: "Ayarları Sıfırla",
    resetSettingsTitle: "Tüm profiler ayarlarını sıfırla",
    showRequestList: "İstek listesini göster",
    hideRequestList: "İstek listesini gizle",
    requests: "İstekler",
    resizeRequestList: "İstek listesi genişliğini ayarla",
    requestMeta: "Metot, Durum, Süre, URL",
    source: "Kaynak",
    method: "Metot",
    status: "Durum",
    duration: "Süre",
    baseUrl: "Base URL",
    path: "Yol",
    authorization: "Authorization",
    error: "Hata",
    copyFullUrl: "Tam adresi kopyala",
    copyBaseUrl: "Base URL'i kopyala",
    copyPath: "Yolu kopyala",
    showValue: "Değeri göster",
    hideValue: "Gizle",
    requestParams: "İstek Parametreleri",
    requestBody: "İstek Gövdesi",
    response: "Yanıt",
    expand: "Aç",
    collapseSection: "Kapat",
    resizeColumns: "Kolon oranını değiştir",
    hideNested: "İç içe objeleri gizle",
    showNested: "İç içe objeleri göster",
    postmanCode: "Postman / Kod",
    resizeModalBottomLeft: "Modalı boyutlandır (sol alt)",
    resizeModalBottomRight: "Modalı boyutlandır (sağ alt)",
  },
  en: {
    settings: "Settings",
    position: "Position",
    panelSize: "Panel Size",
    width: "Width",
    height: "Height",
    customSizeActive: "Custom size active",
    theme: "Theme",
    themeSystem: "System",
    themeLight: "Light",
    themeDark: "Dark",
    font: "Font",
    language: "Language",
    clearOnNavigate: "Clear on navigation",
    idleOpacity: "Idle Opacity",
    noRequests: "No requests",
    noRequestsYet: "No requests yet",
    noMatches: "No requests match the filters",
    openLastRequest: "Open last request details",
    sizeCycle: (label) => `Size: ${label} (click to change)`,
    requestCount: (count) => `(${count} ${count === 1 ? "request" : "requests"})`,
    requestCountShort: (count) => `${count} req`,
    avgShort: "avg",
    showFilters: "Show filters",
    hideFilters: "Hide filters",
    clear: "Clear",
    hide: "Hide",
    collapse: "Collapse",
    last: "Last",
    avg: "Avg",
    min: "Min",
    max: "Max",
    allMethods: "All methods",
    searchPlaceholder: "Search URL / method / status...",
    clearFilters: "Clear filters",
    resize: "Resize",
    sourceRequest: (source) => `${source} request`,
    pending: "Pending...",
    statusTitle: (status) => `Status: ${status}`,
    requestDetail: "Request Details",
    detailSettings: "Detail settings",
    copied: "Copied",
    copy: "Copy",
    copyResponse: "Copy Response",
    modalLayout: "Modal Layout",
    layoutCenter: "Center",
    layoutFullscreen: "Fullscreen",
    layoutLeft: "Left",
    layoutRight: "Right",
    columns: "Columns",
    requestList: "Request List",
    leftPanel: "Left Panel",
    rightPanel: "Right Panel",
    resetSettings: "Reset Settings",
    resetSettingsTitle: "Reset all profiler settings",
    showRequestList: "Show request list",
    hideRequestList: "Hide request list",
    requests: "Requests",
    resizeRequestList: "Resize request list",
    requestMeta: "Method, Status, Duration, URL",
    source: "Source",
    method: "Method",
    status: "Status",
    duration: "Duration",
    baseUrl: "Base URL",
    path: "Path",
    authorization: "Authorization",
    error: "Error",
    copyFullUrl: "Copy full URL",
    copyBaseUrl: "Copy base URL",
    copyPath: "Copy path",
    showValue: "Show value",
    hideValue: "Hide",
    requestParams: "Request Params",
    requestBody: "Request Body",
    response: "Response",
    expand: "Expand",
    collapseSection: "Collapse",
    resizeColumns: "Adjust column ratio",
    hideNested: "Hide nested objects",
    showNested: "Show nested objects",
    postmanCode: "Postman / Code",
    resizeModalBottomLeft: "Resize modal (bottom left)",
    resizeModalBottomRight: "Resize modal (bottom right)",
  },
};

export const isProfilerLocale = (value: unknown): value is ProfilerLocale => value === "tr" || value === "en";

/** Tarayici dilinden varsayilan locale; Turkce degilse Ingilizce */
export const detectProfilerLocale = (): ProfilerLocale => {
  if (typeof navigator === "undefined") return "en";
  return navigator.language?.toLowerCase().startsWith("tr") ? "tr" : "en";
};
