/* ===== Gematria engine · Text helpers: accent folding ===== */
const cap1 = t => t.charAt(0).toUpperCase() + t.slice(1);
const FOLD = { 'ø': 'o', 'Ø': 'O', 'æ': 'ae', 'Æ': 'Ae', 'ß': 'ss', 'đ': 'd', 'Đ': 'D', 'ł': 'l', 'Ł': 'L', 'ı': 'i', 'œ': 'oe', 'Œ': 'Oe' };
const fold = p => String(p).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[øØæÆßđĐłŁıœŒ]/g, c => FOLD[c]);
const lc1 = t => t.charAt(0).toLowerCase() + t.slice(1);
