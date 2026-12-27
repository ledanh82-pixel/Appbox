import type { AppLanguage } from '../types';

export interface AppStrings {
  settingsTitle: string;
  exitSettings: string;
  tabGeneral: string;
  tabLibrary: string;
  tabYoutube: string;
  tabAdvanced: string;
  tabRemote: string;
  tabAndroid: string;
  tabExitApp: string;
  deviceId: string;
  appVersion: string;
  updateButton: string;
  visibleFolders: string;
  greetingLabel: string;
  greetingPlaceholder: string;
  lanIp: string;
  wanIp: string;
  diagnoseBtn: string;
  diagnoseOk: string;
  diagnoseErr: string;
  languageLabel: string;
  scoringLabel: string;
  disallowPrioritizeLabel: string;
  qrOnTvLabel: string;
  combinedSearchLabel: string;
  hddMusicLabel: string;
  hddMissing: string;
  addFolderBtn: string;
  folderNamePlaceholder: string;
  ytPremiumLabel: string;
  ytLoginBtn: string;
  webviewLabel: string;
  checkUpdateBtn: string;
  ytQualityLabel: string;
  keyboardLabel: string;
  kbKaraoke: string;
  kbAndroid: string;
  kbGboard: string;
  touchOrientationLabel: string;
  orientLandscape: string;
  orientPortrait: string;
  autoStartLabel: string;
  bootDelayLabel: string;
  defaultVolLabel: string;
  maxVolLabel: string;
  roomIpLabel: string;
  requirePasscodeLabel: string;
  linkModeLabel: string;
  wifiAutoLabel: string;
  wifiAuto: string;
  wifiAlwaysOn: string;
  wifiManual: string;
  deviceNameLabel: string;
  wifiPasswordLabel: string;
  remoteSupportHint: string;
  generateQrRestart: string;
  openAndroidSettings: string;
  standbyBtn: string;
  exitAppBtn: string;
  exitAppHint: string;
  on: string;
  off: string;
  // Main screen labels
  searchPlaceholder: string;
  settingsBtn: string;
  nextUpTitle: string;
  prioritizeBtn: string;
  removeBtn: string;
  playBtn: string;
  pauseBtn: string;
  nextBtn: string;
  replayBtn: string;
  volDownBtn: string;
  volUpBtn: string;
  tabKaraokeLabel: string;
  tabYoutubeLabel: string;
  tabSoundcloudLabel: string;
  tabEffectsLabel: string;
}

export const APP_STRINGS: Record<AppLanguage, AppStrings> = {
  vi: {
    settingsTitle: 'Cài đặt',
    exitSettings: 'Thoát cài đặt',
    tabGeneral: 'Cài đặt chung',
    tabLibrary: 'Thư viện nhạc',
    tabYoutube: 'Cài đặt YouTube',
    tabAdvanced: 'Cài đặt nâng cao',
    tabRemote: 'Hỗ trợ từ xa',
    tabAndroid: 'Cài đặt Android',
    tabExitApp: 'Thoát ứng dụng',
    deviceId: 'Mã thiết bị',
    appVersion: 'Phiên bản ứng dụng',
    updateButton: 'Cập nhật ứng dụng KBOX 3.68.8',
    visibleFolders: 'Quản lý tắt/mở thư mục ngoài màn hình',
    greetingLabel: 'Lời chào',
    greetingPlaceholder: 'Nhập nội dung lời chào hiển thị trên TV...',
    lanIp: 'IP LAN',
    wanIp: 'IP WAN',
    diagnoseBtn: 'Chẩn đoán mạng',
    diagnoseOk: 'Không có sự cố',
    diagnoseErr: 'Đang có sự cố về mạng',
    languageLabel: 'Ngôn ngữ trong ứng dụng',
    scoringLabel: 'Chấm điểm sau khi hết bài hát',
    disallowPrioritizeLabel: 'Không cho ưu tiên bài hát',
    qrOnTvLabel: 'Chọn bài bằng mã QR (chỉ hiển thị trên TV)',
    combinedSearchLabel: 'Chế độ tìm kiếm bài hát tổng hợp',
    hddMusicLabel: 'Nhạc ổ cứng (.mp4 → .yt)',
    hddMissing: 'Chưa có thư mục ổ cứng',
    addFolderBtn: 'Thêm thư mục',
    folderNamePlaceholder: 'Đặt tên thư mục ổ cứng (duy nhất 1 mục)...',
    ytPremiumLabel: 'YouTube Premium',
    ytLoginBtn: 'Đăng nhập YouTube',
    webviewLabel: 'Phiên bản WebView',
    checkUpdateBtn: 'Kiểm tra cập nhật',
    ytQualityLabel: 'Chất lượng video YouTube',
    keyboardLabel: 'Bàn phím chọn bài',
    kbKaraoke: 'Bàn phím Karaoke',
    kbAndroid: 'Bàn phím Android',
    kbGboard: 'Bàn phím Gboard',
    touchOrientationLabel: 'Giao diện màn hình cảm ứng',
    orientLandscape: 'Giao diện ngang (Monitor, Tablet)',
    orientPortrait: 'Giao diện đứng (Phone)',
    autoStartLabel: 'Khởi động cùng thiết bị',
    bootDelayLabel: 'Thời gian khởi động (0–60s)',
    defaultVolLabel: 'Âm lượng mặc định (0%–30%)',
    maxVolLabel: 'Âm lượng tối đa (30%–100%)',
    roomIpLabel: 'IP điều khiển phòng (chỉ số)',
    requirePasscodeLabel: 'Yêu cầu passcode khi kết nối',
    linkModeLabel: 'Cho phép kết nối chọn bài',
    wifiAutoLabel: 'Tự động phát WiFi',
    wifiAuto: 'Tự động',
    wifiAlwaysOn: 'Luôn bật',
    wifiManual: 'Thủ công',
    deviceNameLabel: 'Tên thiết bị (điểm phát WiFi)',
    wifiPasswordLabel: 'Mật khẩu WiFi (8 ký tự)',
    remoteSupportHint:
      'Quét mã QR bằng điện thoại / WebView để tùy chỉnh nhanh các hạng mục. Sau khi áp dụng sẽ tự khởi động lại phần mềm.',
    generateQrRestart: 'Tạo mã QR & khởi động lại',
    openAndroidSettings: 'Cài đặt Android',
    standbyBtn: 'Tắt máy (Standby)',
    exitAppBtn: 'Thoát ứng dụng',
    exitAppHint: 'Quay về màn hình Launcher Boot của thiết bị.',
    on: 'Mở',
    off: 'Tắt',
    searchPlaceholder: 'Nhập tên bài hát, ca sĩ hoặc album...',
    settingsBtn: 'Cài đặt',
    nextUpTitle: 'Bài phát tiếp theo',
    prioritizeBtn: 'Ưu tiên',
    removeBtn: 'Xóa',
    playBtn: 'Phát',
    pauseBtn: 'Dừng',
    nextBtn: 'Qua bài',
    replayBtn: 'Phát lại',
    volDownBtn: 'Giảm',
    volUpBtn: 'Tăng',
    tabKaraokeLabel: 'KARAOKE',
    tabYoutubeLabel: 'YOUTUBE',
    tabSoundcloudLabel: 'SOUNDCLOUD',
    tabEffectsLabel: 'HIỆU ỨNG',
  },
  en: {
    settingsTitle: 'Settings',
    exitSettings: 'Exit Settings',
    tabGeneral: 'General',
    tabLibrary: 'Music Library',
    tabYoutube: 'YouTube Settings',
    tabAdvanced: 'Advanced',
    tabRemote: 'Remote Support',
    tabAndroid: 'Android Settings',
    tabExitApp: 'Exit App',
    deviceId: 'Device ID',
    appVersion: 'App Version',
    updateButton: 'Update KBOX 3.68.8',
    visibleFolders: 'Show / Hide Home Folders',
    greetingLabel: 'Greeting',
    greetingPlaceholder: 'Enter welcome text shown on TV...',
    lanIp: 'LAN IP',
    wanIp: 'WAN IP',
    diagnoseBtn: 'Network Diagnostics',
    diagnoseOk: 'No issues detected',
    diagnoseErr: 'Network problem detected',
    languageLabel: 'App Language',
    scoringLabel: 'Random scoring after song ends',
    disallowPrioritizeLabel: 'Disable song priority',
    qrOnTvLabel: 'QR song selection (TV screen only)',
    combinedSearchLabel: 'Combined search (Server + HDD + YouTube)',
    hddMusicLabel: 'HDD Music (.mp4 → .yt)',
    hddMissing: 'No HDD folder detected',
    addFolderBtn: 'Add Folder',
    folderNamePlaceholder: 'Name your single HDD folder...',
    ytPremiumLabel: 'YouTube Premium',
    ytLoginBtn: 'Sign in to YouTube',
    webviewLabel: 'WebView Version',
    checkUpdateBtn: 'Check for updates',
    ytQualityLabel: 'YouTube Video Quality',
    keyboardLabel: 'Search Keyboard',
    kbKaraoke: 'Karaoke Keyboard',
    kbAndroid: 'Android Keyboard',
    kbGboard: 'Gboard',
    touchOrientationLabel: 'Touch Screen Orientation',
    orientLandscape: 'Landscape (Monitor, Tablet)',
    orientPortrait: 'Portrait (Phone)',
    autoStartLabel: 'Auto-start on boot',
    bootDelayLabel: 'Startup delay (0–60s)',
    defaultVolLabel: 'Default volume (0%–30%)',
    maxVolLabel: 'Max volume (30%–100%)',
    roomIpLabel: 'Room control IP (numbers only)',
    requirePasscodeLabel: 'Require passcode on connect',
    linkModeLabel: 'Allowed connection modes',
    wifiAutoLabel: 'Auto WiFi Hotspot',
    wifiAuto: 'Auto',
    wifiAlwaysOn: 'Always On',
    wifiManual: 'Manual',
    deviceNameLabel: 'Device Name (Hotspot SSID)',
    wifiPasswordLabel: 'WiFi Password (8 chars)',
    remoteSupportHint:
      'Scan the QR code with a phone / WebView to configure settings remotely. App restarts automatically after applying.',
    generateQrRestart: 'Generate QR & Restart',
    openAndroidSettings: 'Android Settings',
    standbyBtn: 'Power Off (Standby)',
    exitAppBtn: 'Exit App',
    exitAppHint: 'Return to the device Launcher Boot screen.',
    on: 'On',
    off: 'Off',
    searchPlaceholder: 'Search song title, singer or album...',
    settingsBtn: 'Settings',
    nextUpTitle: 'Up Next',
    prioritizeBtn: 'Priority',
    removeBtn: 'Remove',
    playBtn: 'Play',
    pauseBtn: 'Pause',
    nextBtn: 'Next',
    replayBtn: 'Replay',
    volDownBtn: 'Vol -',
    volUpBtn: 'Vol +',
    tabKaraokeLabel: 'KARAOKE',
    tabYoutubeLabel: 'YOUTUBE',
    tabSoundcloudLabel: 'SOUNDCLOUD',
    tabEffectsLabel: 'EFFECTS',
  },
  zh: {
    settingsTitle: '设置',
    exitSettings: '退出设置',
    tabGeneral: '通用设置',
    tabLibrary: '音乐库',
    tabYoutube: 'YouTube设置',
    tabAdvanced: '高级设置',
    tabRemote: '远程支持',
    tabAndroid: 'Android设置',
    tabExitApp: '退出应用',
    deviceId: '设备编号',
    appVersion: '应用版本',
    updateButton: '更新应用 KBOX 3.68.8',
    visibleFolders: '管理主界面显示/隐藏目录',
    greetingLabel: '欢迎语',
    greetingPlaceholder: '输入在电视上显示的欢迎词...',
    lanIp: '局域网 IP',
    wanIp: '公网 IP',
    diagnoseBtn: '网络诊断',
    diagnoseOk: '没有异常',
    diagnoseErr: '网络连接异常',
    languageLabel: '应用语言',
    scoringLabel: '歌曲结束后随机评分',
    disallowPrioritizeLabel: '禁止置顶优先点歌',
    qrOnTvLabel: '扫码点歌（仅电视显示）',
    combinedSearchLabel: '综合搜索（服务器+硬盘+YouTube）',
    hddMusicLabel: '硬盘歌曲 (.mp4 → .yt)',
    hddMissing: '未检测到硬盘目录',
    addFolderBtn: '添加目录',
    folderNamePlaceholder: '自定义唯一硬盘目录名称...',
    ytPremiumLabel: 'YouTube Premium',
    ytLoginBtn: '登录 YouTube',
    webviewLabel: 'WebView 版本',
    checkUpdateBtn: '检查更新',
    ytQualityLabel: 'YouTube 视频画质',
    keyboardLabel: '点歌键盘',
    kbKaraoke: '卡拉OK键盘',
    kbAndroid: 'Android系统键盘',
    kbGboard: 'Gboard键盘',
    touchOrientationLabel: '触屏界面方向',
    orientLandscape: '横屏（显示器/平板）',
    orientPortrait: '竖屏（手机）',
    autoStartLabel: '开机自启动',
    bootDelayLabel: '启动等待时间 (0–60秒)',
    defaultVolLabel: '默认音量 (0%–30%)',
    maxVolLabel: '最大音量 (30%–100%)',
    roomIpLabel: '包房控制IP（仅数字）',
    requirePasscodeLabel: '连接时需要密码',
    linkModeLabel: '允许连接点歌方式',
    wifiAutoLabel: '自动热点 WiFi',
    wifiAuto: '自动',
    wifiAlwaysOn: '常开',
    wifiManual: '手动',
    deviceNameLabel: '设备名称（热点名称）',
    wifiPasswordLabel: 'WiFi密码（8位）',
    remoteSupportHint: '使用手机/WebView扫描二维码快速设置，应用将在生成后自动重启。',
    generateQrRestart: '生成二维码并重启',
    openAndroidSettings: 'Android设置',
    standbyBtn: '关机（待机）',
    exitAppBtn: '退出应用',
    exitAppHint: '返回设备启动桌面。',
    on: '开',
    off: '关',
    searchPlaceholder: '输入歌名、歌手或专辑...',
    settingsBtn: '设置',
    nextUpTitle: '待播列表',
    prioritizeBtn: '优先',
    removeBtn: '删除',
    playBtn: '播放',
    pauseBtn: '暂停',
    nextBtn: '切歌',
    replayBtn: '重唱',
    volDownBtn: '减音',
    volUpBtn: '加音',
    tabKaraokeLabel: 'KARAOKE',
    tabYoutubeLabel: 'YOUTUBE',
    tabSoundcloudLabel: 'SOUNDCLOUD',
    tabEffectsLabel: '特效',
  },
};

export function getAppStrings(lang: AppLanguage): AppStrings {
  return APP_STRINGS[lang] || APP_STRINGS.vi;
}
