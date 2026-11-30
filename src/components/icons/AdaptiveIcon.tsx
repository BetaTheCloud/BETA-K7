/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Çoklu İkon Paketi Adaptörü
 * Desteklenen Paketler:
 * 1. Lucide React (v1.72 - Tree-Shaked Varsayılan)
 * 2. Google Material Symbols (İsteğe Bağlı Dinamik WOFF2 Yükleme)
 * 3. Tabler Icons (v3.51 - İsteğe Bağlı Lazy Chunk)
 * 4. Heroicons (v2.2 - İsteğe Bağlı Lazy Chunk)
 */

import React, { useEffect, useState } from 'react';
import { useIconPack, IconPackId } from '../../lib/iconPackStorage';

// 1. Lucide Icons Import (Explicit Tree-Shaked Named Imports Only)
import {
  Activity as LucideActivity,
  AlertCircle as LucideAlertCircle,
  AlertTriangle as LucideAlertTriangle,
  ArrowLeft as LucideArrowLeft,
  ArrowRight as LucideArrowRight,
  ArrowUpDown as LucideArrowUpDown,
  ArrowUpRight as LucideArrowUpRight,
  Award as LucideAward,
  Bell as LucideBell,
  BellOff as LucideBellOff,
  BellRing as LucideBellRing,
  Bookmark as LucideBookmark,
  BookmarkCheck as LucideBookmarkCheck,
  BookOpen as LucideBookOpen,
  Building as LucideBuilding,
  Building2 as LucideBuilding2,
  Bus as LucideBus,
  Calculator as LucideCalculator,
  Calendar as LucideCalendar,
  CalendarCheck as LucideCalendarCheck,
  CalendarCheck2 as LucideCalendarCheck2,
  CalendarClock as LucideCalendarClock,
  CalendarDays as LucideCalendarDays,
  CalendarPlus as LucideCalendarPlus,
  Check as LucideCheck,
  CheckCheck as LucideCheckCheck,
  CheckCircle2 as LucideCheckCircle2,
  CheckSquare as LucideCheckSquare,
  ChefHat as LucideChefHat,
  ChevronDown as LucideChevronDown,
  ChevronLeft as LucideChevronLeft,
  ChevronRight as LucideChevronRight,
  ChevronsUpDown as LucideChevronsUpDown,
  ChevronUp as LucideChevronUp,
  ClipboardPaste as LucideClipboardPaste,
  Clock as LucideClock,
  Cloud as LucideCloud,
  CloudDrizzle as LucideCloudDrizzle,
  CloudFog as LucideCloudFog,
  CloudLightning as LucideCloudLightning,
  CloudRain as LucideCloudRain,
  CloudSnow as LucideCloudSnow,
  CloudSun as LucideCloudSun,
  Code2 as LucideCode2,
  Compass as LucideCompass,
  Copy as LucideCopy,
  CreditCard as LucideCreditCard,
  Database as LucideDatabase,
  Download as LucideDownload,
  Droplets as LucideDroplets,
  Edit2 as LucideEdit2,
  ExternalLink as LucideExternalLink,
  Eye as LucideEye,
  EyeOff as LucideEyeOff,
  FileCheck as LucideFileCheck,
  FileCode as LucideFileCode,
  FileDown as LucideFileDown,
  FileSpreadsheet as LucideFileSpreadsheet,
  FileText as LucideFileText,
  Filter as LucideFilter,
  Flag as LucideFlag,
  Flame as LucideFlame,
  Gauge as LucideGauge,
  Globe as LucideGlobe,
  GraduationCap as LucideGraduationCap,
  Grid3X3 as LucideGrid3X3,
  HardDrive as LucideHardDrive,
  HeartHandshake as LucideHeartHandshake,
  HelpCircle as LucideHelpCircle,
  History as LucideHistory,
  BedDouble as LucideBedDouble,
  Home as LucideHome,
  Hourglass as LucideHourglass,
  Image as LucideImage,
  ImageDown as LucideImageDown,
  Info as LucideInfo,
  KeyRound as LucideKeyRound,
  Landmark as LucideLandmark,
  Laptop as LucideLaptop,
  Layers as LucideLayers,
  LayoutGrid as LucideLayoutGrid,
  List as LucideList,
  ListFilter as LucideListFilter,
  Loader2 as LucideLoader2,
  Lock as LucideLock,
  Mail as LucideMail,
  MapPin as LucideMapPin,
  Maximize2 as LucideMaximize2,
  Megaphone as LucideMegaphone,
  Minus as LucideMinus,
  Monitor as LucideMonitor,
  Moon as LucideMoon,
  MoonStar as LucideMoonStar,
  Music as LucideMusic,
  Newspaper as LucideNewspaper,
  Palette as LucidePalette,
  Paperclip as LucidePaperclip,
  Phone as LucidePhone,
  PhoneCall as LucidePhoneCall,
  Plus as LucidePlus,
  Printer as LucidePrinter,
  QrCode as LucideQrCode,
  Radio as LucideRadio,
  RefreshCw as LucideRefreshCw,
  RotateCcw as LucideRotateCcw,
  Save as LucideSave,
  School as LucideSchool,
  Search as LucideSearch,
  Send as LucideSend,
  Server as LucideServer,
  Settings as LucideSettings,
  Share2 as LucideShare2,
  ShieldAlert as LucideShieldAlert,
  ShieldCheck as LucideShieldCheck,
  SlidersHorizontal as LucideSlidersHorizontal,
  Smartphone as LucideSmartphone,
  Square as LucideSquare,
  Star as LucideStar,
  Sun as LucideSun,
  SunMedium as LucideSunMedium,
  SunMoon as LucideSunMoon,
  Sunrise as LucideSunrise,
  Sunset as LucideSunset,
  TabletSmartphone as LucideTabletSmartphone,
  Target as LucideTarget,
  Thermometer as LucideThermometer,
  Trash2 as LucideTrash2,
  TrendingUp as LucideTrendingUp,
  Trophy as LucideTrophy,
  Type as LucideType,
  Umbrella as LucideUmbrella,
  Unlock as LucideUnlock,
  Upload as LucideUpload,
  User as LucideUser,
  UserCheck as LucideUserCheck,
  Users as LucideUsers,
  Utensils as LucideUtensils,
  Volume2 as LucideVolume2,
  VolumeX as LucideVolumeX,
  Wallet as LucideWallet,
  Wifi as LucideWifi,
  WifiOff as LucideWifiOff,
  Wind as LucideWind,
  X as LucideX,
  ZoomIn as LucideZoomIn,
  ZoomOut as LucideZoomOut
} from 'lucide-react';

const LUCIDE_MAP: Record<string, React.ComponentType<any>> = {
  Activity: LucideActivity,
  AlertCircle: LucideAlertCircle,
  AlertTriangle: LucideAlertTriangle,
  ArrowLeft: LucideArrowLeft,
  ArrowRight: LucideArrowRight,
  ArrowUpDown: LucideArrowUpDown,
  ArrowUpRight: LucideArrowUpRight,
  Award: LucideAward,
  Bell: LucideBell,
  BellOff: LucideBellOff,
  BellRing: LucideBellRing,
  Bookmark: LucideBookmark,
  BookmarkCheck: LucideBookmarkCheck,
  BookOpen: LucideBookOpen,
  Building: LucideBuilding,
  Building2: LucideBuilding2,
  Bus: LucideBus,
  Calculator: LucideCalculator,
  Calendar: LucideCalendar,
  CalendarCheck: LucideCalendarCheck,
  CalendarCheck2: LucideCalendarCheck2,
  CalendarClock: LucideCalendarClock,
  CalendarDays: LucideCalendarDays,
  CalendarPlus: LucideCalendarPlus,
  Check: LucideCheck,
  CheckCheck: LucideCheckCheck,
  CheckCircle2: LucideCheckCircle2,
  CheckSquare: LucideCheckSquare,
  ChefHat: LucideChefHat,
  ChevronDown: LucideChevronDown,
  ChevronLeft: LucideChevronLeft,
  ChevronRight: LucideChevronRight,
  ChevronsUpDown: LucideChevronsUpDown,
  ChevronUp: LucideChevronUp,
  ClipboardPaste: LucideClipboardPaste,
  Clock: LucideClock,
  Cloud: LucideCloud,
  CloudDrizzle: LucideCloudDrizzle,
  CloudFog: LucideCloudFog,
  CloudLightning: LucideCloudLightning,
  CloudRain: LucideCloudRain,
  CloudSnow: LucideCloudSnow,
  CloudSun: LucideCloudSun,
  Code2: LucideCode2,
  Compass: LucideCompass,
  Copy: LucideCopy,
  CreditCard: LucideCreditCard,
  Database: LucideDatabase,
  Download: LucideDownload,
  Droplets: LucideDroplets,
  Edit2: LucideEdit2,
  ExternalLink: LucideExternalLink,
  Eye: LucideEye,
  EyeOff: LucideEyeOff,
  FileCheck: LucideFileCheck,
  FileCode: LucideFileCode,
  FileDown: LucideFileDown,
  FileSpreadsheet: LucideFileSpreadsheet,
  FileText: LucideFileText,
  Filter: LucideFilter,
  Flag: LucideFlag,
  Flame: LucideFlame,
  Gauge: LucideGauge,
  Globe: LucideGlobe,
  GraduationCap: LucideGraduationCap,
  Grid3X3: LucideGrid3X3,
  HardDrive: LucideHardDrive,
  HeartHandshake: LucideHeartHandshake,
  HelpCircle: LucideHelpCircle,
  History: LucideHistory,
  Home: LucideHome,
  Hotel: LucideBedDouble,
  Hourglass: LucideHourglass,
  Image: LucideImage,
  ImageDown: LucideImageDown,
  Info: LucideInfo,
  KeyRound: LucideKeyRound,
  Landmark: LucideLandmark,
  Laptop: LucideLaptop,
  Layers: LucideLayers,
  LayoutGrid: LucideLayoutGrid,
  List: LucideList,
  ListFilter: LucideListFilter,
  Loader2: LucideLoader2,
  Lock: LucideLock,
  Mail: LucideMail,
  MapPin: LucideMapPin,
  Maximize2: LucideMaximize2,
  Megaphone: LucideMegaphone,
  Minus: LucideMinus,
  Monitor: LucideMonitor,
  Moon: LucideMoon,
  MoonStar: LucideMoonStar,
  Music: LucideMusic,
  Newspaper: LucideNewspaper,
  Palette: LucidePalette,
  Paperclip: LucidePaperclip,
  Phone: LucidePhone,
  PhoneCall: LucidePhoneCall,
  Plus: LucidePlus,
  Printer: LucidePrinter,
  QrCode: LucideQrCode,
  Radio: LucideRadio,
  RefreshCw: LucideRefreshCw,
  RotateCcw: LucideRotateCcw,
  Save: LucideSave,
  School: LucideSchool,
  Search: LucideSearch,
  Send: LucideSend,
  Server: LucideServer,
  Settings: LucideSettings,
  Share2: LucideShare2,
  ShieldAlert: LucideShieldAlert,
  ShieldCheck: LucideShieldCheck,
  SlidersHorizontal: LucideSlidersHorizontal,
  Smartphone: LucideSmartphone,
  Square: LucideSquare,
  Star: LucideStar,
  Sun: LucideSun,
  SunMedium: LucideSunMedium,
  SunMoon: LucideSunMoon,
  Sunrise: LucideSunrise,
  Sunset: LucideSunset,
  TabletSmartphone: LucideTabletSmartphone,
  Target: LucideTarget,
  Thermometer: LucideThermometer,
  Trash2: LucideTrash2,
  TrendingUp: LucideTrendingUp,
  Trophy: LucideTrophy,
  Type: LucideType,
  Umbrella: LucideUmbrella,
  Unlock: LucideUnlock,
  Upload: LucideUpload,
  User: LucideUser,
  UserCheck: LucideUserCheck,
  Users: LucideUsers,
  Utensils: LucideUtensils,
  Volume2: LucideVolume2,
  VolumeX: LucideVolumeX,
  Wallet: LucideWallet,
  Wifi: LucideWifi,
  WifiOff: LucideWifiOff,
  Wind: LucideWind,
  X: LucideX,
  ZoomIn: LucideZoomIn,
  ZoomOut: LucideZoomOut
};

export interface AdaptiveIconProps extends React.SVGProps<SVGSVGElement> {
  name: string;
  size?: number | string;
  strokeWidth?: number | string;
  className?: string;
  style?: React.CSSProperties;
  pack?: IconPackId;
}

// Google Material Symbols İsim Eşleştirmesi
export const MATERIAL_SYMBOLS_MAP: Record<string, string> = {
  Activity: 'vital_signs',
  AlertCircle: 'error',
  AlertTriangle: 'warning',
  ArrowLeft: 'arrow_back',
  ArrowRight: 'arrow_forward',
  ArrowUpDown: 'swap_vert',
  ArrowUpRight: 'north_east',
  Award: 'workspace_premium',
  Bell: 'notifications',
  BellOff: 'notifications_off',
  BellRing: 'notifications_active',
  Bookmark: 'bookmark',
  BookmarkCheck: 'bookmark_added',
  BookOpen: 'menu_book',
  Building: 'apartment',
  Building2: 'domain',
  Bus: 'directions_bus',
  Calculator: 'calculate',
  Calendar: 'calendar_month',
  CalendarCheck: 'event_available',
  CalendarCheck2: 'event_available',
  CalendarClock: 'event_upcoming',
  CalendarDays: 'calendar_today',
  CalendarPlus: 'edit_calendar',
  Check: 'check',
  CheckCheck: 'done_all',
  CheckCircle2: 'check_circle',
  CheckSquare: 'check_box',
  ChefHat: 'restaurant',
  ChevronDown: 'keyboard_arrow_down',
  ChevronLeft: 'chevron_left',
  ChevronRight: 'chevron_right',
  ChevronsUpDown: 'unfold_more',
  ChevronUp: 'keyboard_arrow_up',
  ClipboardPaste: 'content_paste',
  Clock: 'schedule',
  Cloud: 'cloud',
  CloudDrizzle: 'grain',
  CloudFog: 'foggy',
  CloudLightning: 'thunderstorm',
  CloudRain: 'rainy',
  CloudSnow: 'weather_snowy',
  CloudSun: 'partly_cloudy_day',
  Code2: 'code',
  Compass: 'explore',
  Copy: 'content_copy',
  CreditCard: 'credit_card',
  Database: 'database',
  Download: 'download',
  Droplets: 'water_drop',
  Edit2: 'edit',
  ExternalLink: 'open_in_new',
  Eye: 'visibility',
  EyeOff: 'visibility_off',
  FileCheck: 'task',
  FileCode: 'code_blocks',
  FileDown: 'file_save',
  FileSpreadsheet: 'table_chart',
  FileText: 'description',
  Filter: 'filter_alt',
  Flag: 'flag',
  Flame: 'local_fire_department',
  Gauge: 'speed',
  Globe: 'language',
  GraduationCap: 'school',
  Grid3X3: 'grid_on',
  HardDrive: 'hard_drive',
  HeartHandshake: 'handshake',
  HelpCircle: 'help',
  History: 'history',
  Home: 'home',
  Hotel: 'king_bed',
  Hourglass: 'hourglass_empty',
  Image: 'image',
  ImageDown: 'download',
  Info: 'info',
  KeyRound: 'key',
  Landmark: 'account_balance',
  Laptop: 'laptop_mac',
  Layers: 'layers',
  LayoutGrid: 'grid_view',
  List: 'format_list_bulleted',
  ListFilter: 'filter_list',
  Loader2: 'progress_activity',
  Lock: 'lock',
  Mail: 'mail',
  MapPin: 'location_on',
  Maximize2: 'open_in_full',
  Megaphone: 'campaign',
  Minus: 'remove',
  Monitor: 'monitor',
  Moon: 'bedtime',
  MoonStar: 'bedtime',
  Music: 'music_note',
  Newspaper: 'newspaper',
  Palette: 'palette',
  Paperclip: 'attach_file',
  Phone: 'call',
  PhoneCall: 'phone_in_talk',
  Plus: 'add',
  Printer: 'print',
  QrCode: 'qr_code_2',
  Radio: 'radio',
  RefreshCw: 'refresh',
  RotateCcw: 'restart_alt',
  Save: 'save',
  School: 'school',
  Search: 'search',
  Send: 'send',
  Server: 'dns',
  Settings: 'settings',
  Share2: 'share',
  ShieldAlert: 'gpp_maybe',
  ShieldCheck: 'verified_user',
  SlidersHorizontal: 'tune',
  Smartphone: 'mobile',
  Square: 'check_box_outline_blank',
  Star: 'star',
  Sun: 'light_mode',
  SunMedium: 'wb_sunny',
  SunMoon: 'dark_mode',
  Sunrise: 'wb_twilight',
  Sunset: 'wb_twilight',
  TabletSmartphone: 'devices',
  Target: 'target',
  Thermometer: 'thermostat',
  Trash2: 'delete',
  TrendingUp: 'trending_up',
  Trophy: 'trophy',
  Type: 'text_fields',
  Umbrella: 'umbrella',
  Unlock: 'lock_open',
  Upload: 'upload',
  User: 'person',
  UserCheck: 'how_to_reg',
  Users: 'group',
  Utensils: 'restaurant',
  Volume2: 'volume_up',
  VolumeX: 'volume_off',
  Wallet: 'account_balance_wallet',
  Wifi: 'wifi',
  WifiOff: 'wifi_off',
  Wind: 'air',
  X: 'close',
  ZoomIn: 'zoom_in',
  ZoomOut: 'zoom_out'
};

// Lazy-loaded optional icon packs cache
let tablerMapCache: Record<string, React.ComponentType<any>> | null = null;
let heroMapCache: Record<string, React.ComponentType<any>> | null = null;
let materialCssLoaded = false;

let tablerPromise: Promise<void> | null = null;
let heroPromise: Promise<void> | null = null;
let materialPromise: Promise<void> | null = null;

const packLoadListeners = new Set<() => void>();

function notifyPackLoaded() {
  packLoadListeners.forEach((cb) => cb());
}

export function ensureIconPackLoaded(pack: IconPackId): void {
  if (pack === 'tabler' && !tablerMapCache && !tablerPromise) {
    tablerPromise = import('./tablerPack')
      .then((mod) => {
        tablerMapCache = mod.TABLER_MAP;
        notifyPackLoaded();
      })
      .catch((err) => {
        console.warn('Tabler icon pack failed to load:', err);
        tablerPromise = null;
      });
  } else if (pack === 'heroicons' && !heroMapCache && !heroPromise) {
    heroPromise = import('./heroiconsPack')
      .then((mod) => {
        heroMapCache = mod.HERO_MAP;
        notifyPackLoaded();
      })
      .catch((err) => {
        console.warn('Heroicons pack failed to load:', err);
        heroPromise = null;
      });
  } else if (pack === 'material' && !materialCssLoaded && !materialPromise) {
    materialPromise = import('material-symbols/outlined.css')
      .then(() => {
        materialCssLoaded = true;
        notifyPackLoaded();
      })
      .catch((err) => {
        console.warn('Material Symbols CSS failed to load:', err);
        materialPromise = null;
      });
  }
}

function resolveTailwindIconSize(className?: string): string | undefined {
  if (!className) return undefined;
  const tokens = className.trim().split(/\s+/);
  let resolved: string | undefined;

  for (const token of tokens) {
    // Only inspect unprefixed base size utilities so responsive/state prefixes don't override mobile base sizing
    if (token.includes(':')) continue;
    const match = token.match(/^(?:size|w|h)-(?:\[([^\]]+)\]|(\d+(?:\.\d+)?))$/);
    if (!match) continue;
    if (match[1]) {
      resolved = match[1];
    } else if (match[2]) {
      const scale = parseFloat(match[2]);
      if (!Number.isNaN(scale)) {
        resolved = `${scale * 0.25}rem`;
      }
    }
  }

  return resolved;
}

function hasTailwindDimensionClass(className?: string): boolean {
  if (!className) return false;
  return /(?:^|\s)(?:[a-z0-9-]+:)*(?:w|h|size)-(?:\d+(?:\.\d+)?|\[[^\]]+\])(?:\s|$)/.test(className);
}

export const AdaptiveIcon: React.FC<AdaptiveIconProps> = ({
  name,
  size,
  strokeWidth,
  className = '',
  style,
  pack,
  ...rest
}) => {
  const [activePack] = useIconPack();
  const currentPack = pack || activePack;
  const [, setPackTick] = useState(0);

  useEffect(() => {
    const needsLazyLoad =
      (currentPack === 'tabler' && !tablerMapCache) ||
      (currentPack === 'heroicons' && !heroMapCache) ||
      (currentPack === 'material' && !materialCssLoaded);

    if (!needsLazyLoad) return;

    const onLoaded = () => setPackTick((t) => t + 1);
    packLoadListeners.add(onLoaded);
    ensureIconPackLoaded(currentPack);

    return () => {
      packLoadListeners.delete(onLoaded);
    };
  }, [currentPack]);

  // 1. Google Material Symbols (only once CSS/WOFF2 is loaded, otherwise seamless Lucide fallback)
  if (currentPack === 'material' && materialCssLoaded) {
    const symbol = MATERIAL_SYMBOLS_MAP[name] || name.toLowerCase().replace(/([A-Z])/g, '_$1').toLowerCase().replace(/^_/, '');

    const resolvedSize = size
      ? (typeof size === 'number' ? `${size}px` : size)
      : (resolveTailwindIconSize(className) || '24px');

    return (
      <span
        aria-hidden="true"
        className={`material-symbols-outlined select-none inline-flex items-center justify-center leading-none ${className}`}
        style={{
          fontSize: resolvedSize,
          width: '1em',
          height: '1em',
          ...style
        }}
        {...(rest as any)}
      >
        {symbol}
      </span>
    );
  }

  // 2. Tabler Icons
  if (currentPack === 'tabler' && tablerMapCache) {
    const TablerComponent = tablerMapCache[name];
    if (TablerComponent) {
      return (
        <TablerComponent
          className={className}
          size={size || 24}
          stroke={strokeWidth ? Number(strokeWidth) : 2}
          style={style}
          {...rest}
        />
      );
    }
  }

  // 3. Heroicons
  if (currentPack === 'heroicons' && heroMapCache) {
    const HeroComponent = heroMapCache[name];
    if (HeroComponent) {
      const heroStyle: React.CSSProperties | undefined = size
        ? { width: size, height: size, ...style }
        : !hasTailwindDimensionClass(className)
        ? { width: 24, height: 24, ...style }
        : style;
      return (
        <HeroComponent
          className={className}
          strokeWidth={strokeWidth ? Number(strokeWidth) : 1.75}
          style={heroStyle}
          {...rest}
        />
      );
    }
  }

  // 4. Lucide React (Varsayılan ve anında hazır fallback)
  const LucideComponent = LUCIDE_MAP[name] || LucideHelpCircle;

  return (
    <LucideComponent
      className={className}
      size={size}
      strokeWidth={strokeWidth ? Number(strokeWidth) : 2}
      style={style}
      {...rest}
    />
  );
};

export default AdaptiveIcon;

/**
 * Kolay Import için Hazır İkon Bileşenleri
 */
export const createAdaptive = (iconName: string) => {
  const Component: React.FC<Omit<AdaptiveIconProps, 'name'>> = (props) => (
    <AdaptiveIcon name={iconName} {...props} />
  );
  Component.displayName = `Adaptive(${iconName})`;
  return Component;
};

// Uygulama genelinde kullanılan tüm adaptif ikon bileşenleri
export const Activity = createAdaptive('Activity');
export const AlertCircle = createAdaptive('AlertCircle');
export const AlertTriangle = createAdaptive('AlertTriangle');
export const ArrowLeft = createAdaptive('ArrowLeft');
export const ArrowRight = createAdaptive('ArrowRight');
export const ArrowUpDown = createAdaptive('ArrowUpDown');
export const ArrowUpRight = createAdaptive('ArrowUpRight');
export const Award = createAdaptive('Award');
export const Bell = createAdaptive('Bell');
export const BellOff = createAdaptive('BellOff');
export const BellRing = createAdaptive('BellRing');
export const Bookmark = createAdaptive('Bookmark');
export const BookmarkCheck = createAdaptive('BookmarkCheck');
export const BookOpen = createAdaptive('BookOpen');
export const Building = createAdaptive('Building');
export const Building2 = createAdaptive('Building2');
export const Bus = createAdaptive('Bus');
export const Calculator = createAdaptive('Calculator');
export const Calendar = createAdaptive('Calendar');
export const CalendarCheck = createAdaptive('CalendarCheck');
export const CalendarCheck2 = createAdaptive('CalendarCheck2');
export const CalendarClock = createAdaptive('CalendarClock');
export const CalendarDays = createAdaptive('CalendarDays');
export const CalendarPlus = createAdaptive('CalendarPlus');
export const Check = createAdaptive('Check');
export const CheckCheck = createAdaptive('CheckCheck');
export const CheckCircle2 = createAdaptive('CheckCircle2');
export const CheckSquare = createAdaptive('CheckSquare');
export const ChefHat = createAdaptive('ChefHat');
export const ChevronDown = createAdaptive('ChevronDown');
export const ChevronLeft = createAdaptive('ChevronLeft');
export const ChevronRight = createAdaptive('ChevronRight');
export const ChevronsUpDown = createAdaptive('ChevronsUpDown');
export const ChevronUp = createAdaptive('ChevronUp');
export const ClipboardPaste = createAdaptive('ClipboardPaste');
export const Clock = createAdaptive('Clock');
export const Cloud = createAdaptive('Cloud');
export const CloudDrizzle = createAdaptive('CloudDrizzle');
export const CloudFog = createAdaptive('CloudFog');
export const CloudLightning = createAdaptive('CloudLightning');
export const CloudRain = createAdaptive('CloudRain');
export const CloudSnow = createAdaptive('CloudSnow');
export const CloudSun = createAdaptive('CloudSun');
export const Code2 = createAdaptive('Code2');
export const Compass = createAdaptive('Compass');
export const Copy = createAdaptive('Copy');
export const CreditCard = createAdaptive('CreditCard');
export const Database = createAdaptive('Database');
export const Download = createAdaptive('Download');
export const Droplets = createAdaptive('Droplets');
export const Edit2 = createAdaptive('Edit2');
export const ExternalLink = createAdaptive('ExternalLink');
export const Eye = createAdaptive('Eye');
export const EyeOff = createAdaptive('EyeOff');
export const FileCheck = createAdaptive('FileCheck');
export const FileCode = createAdaptive('FileCode');
export const FileDown = createAdaptive('FileDown');
export const FileSpreadsheet = createAdaptive('FileSpreadsheet');
export const FileText = createAdaptive('FileText');
export const Filter = createAdaptive('Filter');
export const Flag = createAdaptive('Flag');
export const Flame = createAdaptive('Flame');
export const Gauge = createAdaptive('Gauge');
export const Globe = createAdaptive('Globe');
export const GraduationCap = createAdaptive('GraduationCap');
export const Grid3X3 = createAdaptive('Grid3X3');
export const HardDrive = createAdaptive('HardDrive');
export const HeartHandshake = createAdaptive('HeartHandshake');
export const HelpCircle = createAdaptive('HelpCircle');
export const History = createAdaptive('History');
export const Home = createAdaptive('Home');
export const Hotel = createAdaptive('Hotel');
export const Hourglass = createAdaptive('Hourglass');
export const Image = createAdaptive('Image');
export const ImageDown = createAdaptive('ImageDown');
export const Info = createAdaptive('Info');
export const KeyRound = createAdaptive('KeyRound');
export const Landmark = createAdaptive('Landmark');
export const Laptop = createAdaptive('Laptop');
export const Layers = createAdaptive('Layers');
export const LayoutGrid = createAdaptive('LayoutGrid');
export const List = createAdaptive('List');
export const ListFilter = createAdaptive('ListFilter');
export const Loader2 = createAdaptive('Loader2');
export const Lock = createAdaptive('Lock');
export const Mail = createAdaptive('Mail');
export const MapPin = createAdaptive('MapPin');
export const Maximize2 = createAdaptive('Maximize2');
export const Megaphone = createAdaptive('Megaphone');
export const Minus = createAdaptive('Minus');
export const Monitor = createAdaptive('Monitor');
export const Moon = createAdaptive('Moon');
export const MoonStar = createAdaptive('MoonStar');
export const Music = createAdaptive('Music');
export const Newspaper = createAdaptive('Newspaper');
export const Palette = createAdaptive('Palette');
export const Paperclip = createAdaptive('Paperclip');
export const Phone = createAdaptive('Phone');
export const PhoneCall = createAdaptive('PhoneCall');
export const Plus = createAdaptive('Plus');
export const Printer = createAdaptive('Printer');
export const QrCode = createAdaptive('QrCode');
export const Radio = createAdaptive('Radio');
export const RefreshCw = createAdaptive('RefreshCw');
export const RotateCcw = createAdaptive('RotateCcw');
export const Save = createAdaptive('Save');
export const School = createAdaptive('School');
export const Search = createAdaptive('Search');
export const Send = createAdaptive('Send');
export const Server = createAdaptive('Server');
export const Settings = createAdaptive('Settings');
export const Share2 = createAdaptive('Share2');
export const ShieldAlert = createAdaptive('ShieldAlert');
export const ShieldCheck = createAdaptive('ShieldCheck');
export const SlidersHorizontal = createAdaptive('SlidersHorizontal');
export const Smartphone = createAdaptive('Smartphone');
export const Square = createAdaptive('Square');
export const Star = createAdaptive('Star');
export const Sun = createAdaptive('Sun');
export const SunMedium = createAdaptive('SunMedium');
export const SunMoon = createAdaptive('SunMoon');
export const Sunrise = createAdaptive('Sunrise');
export const Sunset = createAdaptive('Sunset');
export const TabletSmartphone = createAdaptive('TabletSmartphone');
export const Target = createAdaptive('Target');
export const Thermometer = createAdaptive('Thermometer');
export const Trash2 = createAdaptive('Trash2');
export const TrendingUp = createAdaptive('TrendingUp');
export const Trophy = createAdaptive('Trophy');
export const Type = createAdaptive('Type');
export const Umbrella = createAdaptive('Umbrella');
export const Unlock = createAdaptive('Unlock');
export const Upload = createAdaptive('Upload');
export const User = createAdaptive('User');
export const UserCheck = createAdaptive('UserCheck');
export const Users = createAdaptive('Users');
export const Utensils = createAdaptive('Utensils');
export const Volume2 = createAdaptive('Volume2');
export const VolumeX = createAdaptive('VolumeX');
export const Wallet = createAdaptive('Wallet');
export const Wifi = createAdaptive('Wifi');
export const WifiOff = createAdaptive('WifiOff');
export const Wind = createAdaptive('Wind');
export const X = createAdaptive('X');
export const ZoomIn = createAdaptive('ZoomIn');
export const ZoomOut = createAdaptive('ZoomOut');
