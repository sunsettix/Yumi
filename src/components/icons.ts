/**
 * Иконки через lucide (https://lucide.dev).
 * Каждая функция возвращает готовую SVG-строку для innerHTML.
 */

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  AudioLines,
  Bell,
  BellPlus,
  BellRing,
  Newspaper,
  Moon,
  Bold,
  Bookmark,
  Calendar,
  Check,
  ChevronDown,
  Compass,
  Flame,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsRight,
  ClipboardList,
  Copy,
  Hash,
  CodeXml,
  Download,
  Ban,
  Eye,
  EyeOff,
  FileVideo,
  Folder,
  Film,
  Flag,
  Globe,
  GripVertical,
  Heading,
  Heart,
  Home,
  Image,
  Info,
  Italic,
  LayoutGrid,
  LayoutList,
  Link,
  ExternalLink,
  List,
  ListChecks,
  ListOrdered,
  Lock,
  Mail,
  ShieldCheck,
  KeyRound,
  UserX,
  Smile,
  AtSign,
  LogOut,
  MessageCircle,
  MessageSquareX,
  Mic,
  Minus,
  MoreHorizontal,
  MoreVertical,
  Palette,
  Paperclip,
  Pencil,
  Pause,
  Pin,
  Play,
  Plus,
  BookOpen,
  Quote,
  Radio,
  RefreshCw,
  Repeat2,
  Reply,
  Tags,
  Tv,
  RotateCcw,
  RotateCw,
  ScanSearch,
  Search,
  Settings,
  Share2,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Clock,
  CircleCheck,
  TriangleAlert,
  Type,
  User,
  UserPlus,
  Users,
  Vote,
  Volume2,
  Volume1,
  Volume,
  VolumeX,
  Maximize2,
  Minimize2,
  PictureInPicture2,
  ThumbsDown,
  ThumbsUp,
  X,
  Gift,
  Award,
  PanelTop,
  CircleUser,
  SkipBack,
  SkipForward,
  LockOpen,
  Gauge,
  ListVideo,
  Sun,
  QrCode,
} from 'lucide';

type IconNode = [string, Record<string, string | number | undefined>][];

function toSvg(icon: IconNode[], size: number, extraAttrs: Record<string, string> = {}): string {
  const base: Record<string, string> = {
    xmlns: 'http://www.w3.org/2000/svg',
    width: String(size),
    height: String(size),
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    ...extraAttrs,
  };

  const attrs = Object.entries(base)
    .map(([k, v]) => `${k}="${v}"`)
    .join(' ');

  const children = icon
    .map(([tag, a]) => {
      const aStr = Object.entries(a)
        .map(([k, v]) => `${k}="${v}"`)
        .join(' ');
      return `<${tag} ${aStr}/>`;
    })
    .join('');

  return `<svg ${attrs}>${children}</svg>`;
}

/** Галочка (выбрано) */
export function iconCheck(size = 18): string {
  return toSvg(Check, size);
}

/** Пятиконечная звезда (рейтинг); filled — заливка */
export function iconStar(size = 18, filled = true): string {
  return toSvg(Star, size, filled ? { fill: 'currentColor', stroke: 'none' } : {});
}

/** Сердечко (избранное); filled — в избранном */
export function iconHeart(size = 18, filled = false): string {
  return toSvg(Heart, size, filled ? { fill: 'currentColor', stroke: 'none' } : {});
}

/** Комментарий (счётчик на карточке коллекции) */
export function iconMessageCircle(size = 16): string {
  return toSvg(MessageCircle, size);
}

/** Ответить (меню комментария) */
export function iconReply(size = 16): string {
  return toSvg(Reply, size);
}

/** Флажок / закладка (для избранного); filled — активна */
export function iconFlag(size = 18, filled = false): string {
  return toSvg(Bookmark, size, filled ? { fill: 'currentColor', stroke: 'none' } : {});
}

/** Три точки по горизонтали (меню) */
export function iconMoreHorizontal(size = 20): string {
  return toSvg(MoreHorizontal, size);
}

/** Три точки по вертикали (меню) */
export function iconMoreVertical(size = 20): string {
  return toSvg(MoreVertical, size);
}

/** Стрелка вниз (селект) */
export function iconChevronDown(size = 20): string {
  return toSvg(ChevronDown, size);
}

/** Стрелка вправо */
export function iconChevronLeft(size = 20): string {
  return toSvg(ChevronLeft, size);
}

export function iconChevronRight(size = 20): string {
  return toSvg(ChevronRight, size);
}

/** Шеврон вверх */
export function iconChevronUp(size = 20): string {
  return toSvg(ChevronUp, size);
}

/** Глаз (спойлер) */
export function iconEye(size = 18): string {
  return toSvg(Eye, size);
}

export function iconEyeOff(size = 18): string {
  return toSvg(EyeOff, size);
}

export function iconBan(size = 18): string {
  return toSvg(Ban, size);
}

/** Сообщение с крестиком (бан / mute) */
export function iconMessageSquareX(size = 18): string {
  return toSvg(MessageSquareX, size);
}

export function iconLoginHistory(size = 18): string {
  return toSvg(ScanSearch, size);
}

/** Буфер обмена / правила */
export function iconClipboardList(size = 18): string {
  return toSvg(ClipboardList, size);
}

/** Копировать */
export function iconCopy(size = 16): string {
  return toSvg(Copy, size);
}

/** Стрелка вверх (отправить) */
export function iconArrowUp(size = 20): string {
  return toSvg(ArrowUp, size);
}

/** Инфо (подсказка) */
export function iconInfo(size = 16): string {
  return toSvg(Info, size);
}

/** Воспроизведение */
export function iconPlay(size = 20): string {
  return toSvg(Play, size, { fill: 'currentColor', stroke: 'none' });
}

/** Пауза */
export function iconPause(size = 20): string {
  return toSvg(Pause, size, { fill: 'currentColor', stroke: 'none' });
}

/** Ручка перетаскивания */
export function iconGripVertical(size = 18): string {
  return toSvg(GripVertical, size);
}

/** Плёнка */
export function iconFilm(size = 20): string {
  return toSvg(Film, size);
}

/** Глобус */
export function iconGlobe(size = 16): string {
  return toSvg(Globe, size);
}

/** Телевизор */
export function iconTv(size = 16): string {
  return toSvg(Tv, size);
}

/** Палитра */
export function iconPalette(size = 16): string {
  return toSvg(Palette, size);
}

export function iconMoon(size = 16): string {
  return toSvg(Moon, size);
}

/** Окно с шапкой — «Лента» в таб-баре телефона (как в Anixart) */
export function iconPanelTop(size = 16): string {
  return toSvg(PanelTop, size);
}

export function iconCircleUser(size = 16): string {
  return toSvg(CircleUser, size);
}

export function iconSkipBack(size = 20): string {
  return toSvg(SkipBack, size);
}

export function iconSkipForward(size = 20): string {
  return toSvg(SkipForward, size);
}

export function iconLockOpen(size = 18): string {
  return toSvg(LockOpen, size);
}

export function iconGauge(size = 18): string {
  return toSvg(Gauge, size);
}

export function iconListVideo(size = 18): string {
  return toSvg(ListVideo, size);
}

export function iconSun(size = 18): string {
  return toSvg(Sun, size);
}

/** Книга */
export function iconBookOpen(size = 16): string {
  return toSvg(BookOpen, size);
}

/** Теги */
export function iconTags(size = 16): string {
  return toSvg(Tags, size);
}

/** Дом (вкладка «Главная») */
export function iconHome(size = 20): string {
  return toSvg(Home, size);
}

/**
 * Дом для мобильной навигации: дверь идёт после контура, чтобы у активного раздела
 * залитый дом не перекрывал её (в lucide дверь нарисована первой).
 */
export function iconHomeNav(size = 24): string {
  return toSvg([...Home].reverse(), size);
}

/** Сетка/обзор */
export function iconLayoutGrid(size = 20): string {
  return toSvg(LayoutGrid, size);
}

/** Список */
export function iconLayoutList(size = 20): string {
  return toSvg(LayoutList, size);
}

/** Компас (вкладка «Обзор») */
export function iconCompass(size = 20): string {
  return toSvg(Compass, size);
}

/** Популярное */
export function iconFlame(size = 18): string {
  return toSvg(Flame, size);
}

/** Залитый огонёк ленты (Android ic_popular_orange) — «популярно за». */
export function iconPopular(size = 24): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.9,20.875Q6.15,19.825 5.075,18.012Q4,16.2 4,14Q4,11.175 5.675,8.575Q7.35,5.975 10.275,4.025Q10.825,3.65 11.413,3.987Q12,4.325 12,5V6.3Q12,7.15 12.588,7.725Q13.175,8.3 14.025,8.3Q14.45,8.3 14.838,8.113Q15.225,7.925 15.525,7.575Q15.725,7.325 16.038,7.262Q16.35,7.2 16.625,7.4Q18.2,8.525 19.1,10.275Q20,12.025 20,14Q20,16.2 18.925,18.012Q17.85,19.825 16.1,20.875Q16.525,20.275 16.763,19.562Q17,18.85 17,18.05Q17,17.05 16.625,16.163Q16.25,15.275 15.55,14.575L12,11.1L8.475,14.575Q7.75,15.3 7.375,16.175Q7,17.05 7,18.05Q7,18.85 7.238,19.562Q7.475,20.275 7.9,20.875ZM12,21Q10.75,21 9.875,20.137Q9,19.275 9,18.05Q9,17.475 9.225,16.938Q9.45,16.4 9.875,15.975L12,13.9L14.125,15.975Q14.55,16.4 14.775,16.925Q15,17.45 15,18.05Q15,19.275 14.125,20.137Q13.25,21 12,21Z"/></svg>`;
}

/** Расписание */
export function iconCalendar(size = 18): string {
  return toSvg(Calendar, size);
}

/** Закладка */
export function iconBookmark(size = 20): string {
  return toSvg(Bookmark, size);
}

/** Колокол (уведомления) */
export function iconBell(size = 20): string {
  return toSvg(Bell, size);
}

/** Колокол с плюсом — уведомления выключены */
export function iconBellPlus(size = 20): string {
  return toSvg(BellPlus, size);
}

/** Колокол звонит — уведомления включены */
export function iconBellRing(size = 20, accent = false): string {
  return toSvg(BellRing, size, accent ? { color: '#f59e0b', stroke: '#f59e0b' } : {});
}

export function iconListChecks(size = 20): string {
  return toSvg(ListChecks, size);
}

/** Лента / статьи */
export function iconNewspaper(size = 18): string {
  return toSvg(Newspaper, size);
}

export function iconSignal(size = 18): string {
  return toSvg(Radio, size);
}

export function iconVote(size = 16): string {
  return toSvg(Vote, size);
}

/** Пользователь (профиль) */
export function iconUser(size = 20, filled = false): string {
  return toSvg(User, size, filled ? { fill: 'currentColor', stroke: 'none' } : {});
}

/** Люди / совместный просмотр (лобби) */
export function iconUsers(size = 20): string {
  return toSvg(Users, size);
}

/** Шестерёнка (настройки) */
export function iconSettings(size = 20): string {
  return toSvg(Settings, size);
}

/** Подарок (значок подарен другим пользователем) */
export function iconGift(size = 18): string {
  return toSvg(Gift, size);
}

/** Медаль (значок получен / выдан) */
export function iconAward(size = 18): string {
  return toSvg(Award, size);
}

/** Искры (Anime4K / апскейл) */
export function iconSparkles(size = 18): string {
  return toSvg(Sparkles, size);
}

/** Ползунки (фильтр / настройки вкладки) */
export function iconSlidersHorizontal(size = 18): string {
  return toSvg(SlidersHorizontal, size);
}

/** Карандаш (переименовать) */
export function iconPencil(size = 18): string {
  return toSvg(Pencil, size);
}

/** Канцелярская кнопка (закреплённая озвучка) */
export function iconPin(size = 16): string {
  return toSvg(Pin, size);
}

export function iconShare(size = 18): string {
  return toSvg(Share2, size);
}

/** Репост / поделиться (изогнутая стрелка, как на сайте). */
export function iconRepost(size = 18): string {
  return toSvg(Repeat2, size);
}

export function iconThumbsUp(size = 18): string {
  return toSvg(ThumbsUp, size);
}

export function iconThumbsDown(size = 18): string {
  return toSvg(ThumbsDown, size);
}

/** Замок (приватная коллекция) */
export function iconLock(size = 18): string {
  return toSvg(Lock, size);
}

/** Корзина (удалить) */
export function iconTrash2(size = 18): string {
  return toSvg(Trash2, size);
}

/** Выход */
export function iconLogOut(size = 20): string {
  return toSvg(LogOut, size);
}

/** Стрелка назад */
export function iconArrowLeft(size = 20): string {
  return toSvg(ArrowLeft, size);
}

/** Стрелка вперёд */
export function iconArrowRight(size = 20): string {
  return toSvg(ArrowRight, size);
}

/** Поиск (лупа) */
export function iconSearch(size = 20): string {
  return toSvg(Search, size);
}

/** Загрузка / обновление */
export function iconDownload(size = 20): string {
  return toSvg(Download, size);
}

/** QR-код (вход с телефона) */
export function iconQrCode(size = 20): string {
  return toSvg(QrCode, size);
}

/** Изображение / обложка */
export function iconImage(size = 18): string {
  return toSvg(Image, size);
}

/** Папка */
export function iconFolder(size = 18): string {
  return toSvg(Folder, size);
}

/** Видеофайл */
export function iconFileVideo(size = 18): string {
  return toSvg(FileVideo, size);
}

/** Предупреждение (треугольник с восклицательным знаком) */
export function iconTriangleAlert(size = 16): string {
  return toSvg(TriangleAlert, size);
}

/** Закрыть */
export function iconX(size = 18): string {
  return toSvg(X, size);
}

/** Плюс */
export function iconPlus(size = 18): string {
  return toSvg(Plus, size);
}

/** Перемешать / случайный выбор */
export function iconShuffle(size = 18): string {
  return toSvg(Shuffle, size);
}

/** Сортировка (стрелки вверх-вниз) */
export function iconArrowUpDown(size = 18): string {
  return toSvg(ArrowUpDown, size);
}

/** Сброс / очистить выбор */
export function iconRotateCcw(size = 16): string {
  return toSvg(RotateCcw, size);
}

/** Перемотка вперёд */
export function iconRotateCw(size = 16): string {
  return toSvg(RotateCw, size);
}

/** Быстрая перемотка на заданное время (двойной шеврон, как в Anixart) */
export function iconFastRewindTime(size = 18): string {
  return toSvg(ChevronsRight, size);
}

/** Добавить человека (лобби) */
export function iconUserPlus(size = 20): string {
  return toSvg(UserPlus, size);
}

export function iconAudioLines(size = 18): string {
  return toSvg(AudioLines, size);
}

export function iconVolume2(size = 20): string {
  return toSvg(Volume2, size);
}

export function iconVolume1(size = 20): string {
  return toSvg(Volume1, size);
}

export function iconVolume(size = 20): string {
  return toSvg(Volume, size);
}

export function iconVolumeX(size = 20): string {
  return toSvg(VolumeX, size);
}

export function iconMaximize2(size = 20): string {
  return toSvg(Maximize2, size);
}

export function iconMinimize2(size = 20): string {
  return toSvg(Minimize2, size);
}

export function iconPictureInPicture(size = 20): string {
  return toSvg(PictureInPicture2, size);
}

/** Часы (время просмотра / сортировка по активности) */
export function iconClock(size = 14): string {
  return toSvg(Clock, size);
}

/** Буква A (сортировка по никнейму) */
export function iconType(size = 16): string {
  return toSvg(Type, size);
}

export function iconBold(size = 16): string {
  return toSvg(Bold, size);
}

export function iconItalic(size = 16): string {
  return toSvg(Italic, size);
}

export function iconLink(size = 16): string {
  return toSvg(Link, size);
}

export function iconExternalLink(size = 16): string {
  return toSvg(ExternalLink, size);
}

export function iconHeading(size = 16): string {
  return toSvg(Heading, size);
}

export function iconList(size = 16): string {
  return toSvg(List, size);
}

export function iconListOrdered(size = 16): string {
  return toSvg(ListOrdered, size);
}

export function iconMinus(size = 16): string {
  return toSvg(Minus, size);
}

export function iconPaperclip(size = 16): string {
  return toSvg(Paperclip, size);
}

export function iconQuote(size = 16): string {
  return toSvg(Quote, size);
}

export function iconArrowDown(size = 20): string {
  return toSvg(ArrowDown, size);
}

/** Галочка в круге (просмотренная серия) */
export function iconCircleCheck(size = 14): string {
  return toSvg(CircleCheck, size);
}

/** Микрофон (озвучка без иконки) */
export function iconMic(size = 18): string {
  return toSvg(Mic, size);
}

/** Обновить (по часовой стрелке) */
export function iconRefreshCw(size = 18): string {
  return toSvg(RefreshCw, size);
}

function filledPath(d: string, size: number, viewBox = '0 0 20 20'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox}" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`;
}

/** Решётка (ID) */
export function iconHash(size = 16): string {
  return toSvg(Hash, size);
}

/** Код (API-запрос) */
export function iconCodeXml(size = 16): string {
  return toSvg(CodeXml, size);
}

/** Почта (Email учётной записи) */
export function iconMail(size = 18): string {
  return toSvg(Mail, size);
}

/** Щит с галочкой (здоровье аккаунта) */
export function iconShieldCheck(size = 18): string {
  return toSvg(ShieldCheck, size);
}

/** Ключ (пароль) */
export function iconKeyRound(size = 18): string {
  return toSvg(KeyRound, size);
}

/** Пользователь с крестиком (блоклист, удаление аккаунта) */
export function iconUserX(size = 18): string {
  return toSvg(UserX, size);
}

/** Смайлик (статус профиля) */
export function iconSmile(size = 18): string {
  return toSvg(Smile, size);
}

/** @ (никнейм) */
export function iconAtSign(size = 18): string {
  return toSvg(AtSign, size);
}
