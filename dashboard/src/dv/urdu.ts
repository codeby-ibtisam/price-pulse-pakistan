/**
 * Urdu wording for the plain-language boxes and the "میرا خرچہ" page.
 * Item, city, province, group and unit names in Urdu, plus formatters that
 * turn index numbers into rupee sentences anyone can read.
 */

/** Urdu name per PBS item number (sl_no). */
export const UR_ITEM: Record<number, string> = {
  1: 'آٹا (20 کلو تھیلا)',
  2: 'باسمتی چاول (ٹوٹا)',
  3: 'اری چاول',
  4: 'ڈبل روٹی (چھوٹی)',
  5: 'گائے کا گوشت',
  6: 'بکرے کا گوشت',
  7: 'مرغی (زندہ)',
  8: 'تازہ دودھ',
  9: 'دہی',
  10: 'خشک دودھ (نیڈو 390 گرام)',
  11: 'انڈے (درجن)',
  12: 'سرسوں کا تیل',
  13: 'کوکنگ آئل (5 لیٹر ٹین)',
  14: 'گھی (2.5 کلو ٹین)',
  15: 'گھی (1 کلو پاؤچ)',
  16: 'کیلے (درجن)',
  17: 'دال مسور',
  18: 'دال مونگ',
  19: 'دال ماش',
  20: 'دال چنا',
  21: 'آلو',
  22: 'پیاز',
  23: 'ٹماٹر',
  24: 'چینی',
  25: 'گڑ',
  26: 'نمک (800 گرام)',
  27: 'لال مرچ پاؤڈر (200 گرام)',
  28: 'لہسن',
  29: 'چائے کی پتی (190 گرام)',
  30: 'ہوٹل کا گوشت (پلیٹ)',
  31: 'ہوٹل کی دال (پلیٹ)',
  32: 'چائے (کپ)',
  33: 'سگریٹ (20 کا پیکٹ)',
  34: 'لٹھا (میٹر)',
  35: 'شرٹنگ کا کپڑا (میٹر)',
  36: 'پرنٹڈ لان (میٹر)',
  37: 'جارجٹ (میٹر)',
  38: 'مردانہ سینڈل',
  39: 'مردانہ چپل',
  40: 'زنانہ سینڈل',
  41: 'بجلی (کم استعمال والے گھر)',
  42: 'گیس (کم استعمال والے گھر)',
  43: 'لکڑی (40 کلو)',
  44: 'انرجی سیور بلب',
  45: 'کپڑے دھونے کا صابن',
  46: 'ماچس',
  47: 'پیٹرول',
  48: 'ڈیزل',
  49: 'ایل پی جی سلنڈر (11.67 کلو)',
  50: 'فون کال (منٹ)',
  51: 'نہانے کا صابن',
}

export const UR_CITY: Record<string, string> = {
  Islamabad: 'اسلام آباد',
  Rawalpindi: 'راولپنڈی',
  Gujranwala: 'گوجرانوالہ',
  Sialkot: 'سیالکوٹ',
  Lahore: 'لاہور',
  Faisalabad: 'فیصل آباد',
  Sargodha: 'سرگودھا',
  Multan: 'ملتان',
  Bahawalpur: 'بہاولپور',
  Karachi: 'کراچی',
  Hyderabad: 'حیدرآباد',
  Sukkur: 'سکھر',
  Larkana: 'لاڑکانہ',
  Peshawar: 'پشاور',
  Bannu: 'بنوں',
  Quetta: 'کوئٹہ',
  Khuzdar: 'خضدار',
}

export const UR_PROVINCE: Record<string, string> = {
  Islamabad: 'اسلام آباد',
  Punjab: 'پنجاب',
  Sindh: 'سندھ',
  'Khyber Pakhtunkhwa': 'خیبر پختونخوا',
  Balochistan: 'بلوچستان',
}

export const UR_GROUP: Record<string, string> = {
  food: 'کھانے پینے کی چیزیں',
  'energy and fuel': 'بجلی، گیس اور ایندھن',
  'clothing and footwear': 'کپڑے اور جوتے',
  'household items': 'گھریلو استعمال کی چیزیں',
}

/** PBS unit -> Urdu "per" phrase, e.g. "فی کلو". */
const UR_PER_UNIT: Record<string, string> = {
  '20 Kg': 'فی 20 کلو تھیلا',
  '1 Kg': 'فی کلو',
  Each: 'فی عدد',
  '1 Ltr': 'فی لیٹر',
  '1 Dozen': 'فی درجن',
  'Per Plate': 'فی پلیٹ',
  'Per Cup': 'فی کپ',
  '1 mtr': 'فی میٹر',
  Pair: 'فی جوڑا',
  'Per Unit': 'فی یونٹ',
  MMBTU: 'فی MMBTU',
  '40 Kg': 'فی 40 کلو',
  'Per Litre': 'فی لیٹر',
  'Per Minute': 'فی منٹ',
}

/** PBS unit -> the Urdu word for one unit when counting, e.g. "کلو", "تھیلے". */
const UR_COUNT_UNIT: Record<string, string> = {
  '20 Kg': 'تھیلے',
  '1 Kg': 'کلو',
  Each: 'عدد',
  '1 Ltr': 'لیٹر',
  '1 Dozen': 'درجن',
  'Per Plate': 'پلیٹ',
  'Per Cup': 'کپ',
  '1 mtr': 'میٹر',
  Pair: 'جوڑے',
  'Per Unit': 'یونٹ',
  MMBTU: 'MMBTU',
  '40 Kg': 'من (40 کلو)',
  'Per Litre': 'لیٹر',
  'Per Minute': 'منٹ',
}

const UR_MONTHS = [
  'جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون',
  'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر',
]

/** Rupees an equal-spend basket costs: index 115 -> 1,150 out of 1,000. */
export const BASKET_RS = 1000
export const INDEX_BASE = 100

export function urItem(sl: number, fallback = ''): string {
  return UR_ITEM[sl] ?? fallback
}

export function urCity(city: string): string {
  return UR_CITY[city] ?? city
}

export function urProvince(p: string): string {
  return UR_PROVINCE[p] ?? p
}

export function urGroup(g: string): string {
  return UR_GROUP[g] ?? g
}

export function urPerUnit(unit: string): string {
  return UR_PER_UNIT[unit.trim()] ?? unit
}

export function urCountUnit(unit: string): string {
  return UR_COUNT_UNIT[unit.trim()] ?? unit
}

/** "2026-12-03" -> "3 دسمبر 2026". */
export function urDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${UR_MONTHS[m - 1]} ${y}`
}

/** 1150.4 -> "1,150 روپے". */
export function urRs(v: number | null | undefined, digits = 0): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return 'دستیاب نہیں'
  return `${v.toLocaleString('en-PK', { minimumFractionDigits: digits, maximumFractionDigits: digits })} روپے`
}

/** 12.34 -> "12.3 فیصد" (no sign; say اضافہ / کمی in the sentence). */
export function urPct(v: number, digits = 1): string {
  return `${Math.abs(v).toFixed(digits)} فیصد`
}

/** Index value (base 100) -> rupees an equal-spend 1,000-rupee basket now costs. */
export function indexToRs(index: number): number {
  return (index / INDEX_BASE) * BASKET_RS
}

/** "مہنگا" / "سستا" for a change, with ▲ / ▼ so it reads without colour. */
export function urDirection(change: number): string {
  return change > 0 ? '▲ مہنگا' : change < 0 ? '▼ سستا' : 'برابر'
}
