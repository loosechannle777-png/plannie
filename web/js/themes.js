// Colour themes, background patterns and fonts.

// bg page, card, c2 = soft surface, ink text, ink2 muted, line borders, pri main colour, on = text on pri,
// soft = light tint of pri, acc = accent, sun = Sunday / holiday red, pat = pattern colour
export const THEMES = [
  { id: 'strawberry', name: 'สตรอว์เบอร์รีมิลค์', st: 'f:strawberry', pattern: 'dots',
    c: { bg: '#fff0f5', card: '#ffffff', c2: '#fff6f9', ink: '#5a3a4a', ink2: '#a07788', line: '#f9d3e0', pri: '#ff7fa8', on: '#ffffff', soft: '#ffe2ec', acc: '#ffc56e', sun: '#ff5c7a', pat: '#ffd3e2' } },
  { id: 'matcha', name: 'มัทฉะลาเต้', st: 'f:teacup_without_handle', pattern: 'grid',
    c: { bg: '#f1f7ea', card: '#ffffff', c2: '#f7fbf2', ink: '#3f4a35', ink2: '#7c8c6d', line: '#d6e6c4', pri: '#7cb065', on: '#ffffff', soft: '#e1efd4', acc: '#eeb0bb', sun: '#e0697a', pat: '#d8e9c8' } },
  { id: 'blueberry', name: 'บลูเบอร์รีโซดา', st: 'f:bubbles', pattern: 'dots',
    c: { bg: '#edf4ff', card: '#ffffff', c2: '#f6f9ff', ink: '#34405e', ink2: '#7686a8', line: '#d2e0fa', pri: '#6c9bff', on: '#ffffff', soft: '#dfeaff', acc: '#ffb7d5', sun: '#ff6b8a', pat: '#d4e3ff' } },
  { id: 'lavender', name: 'ลาเวนเดอร์ดรีม', st: 'f:crystal_ball', pattern: 'stars',
    c: { bg: '#f5f0ff', card: '#ffffff', c2: '#faf7ff', ink: '#4a3d66', ink2: '#8d80aa', line: '#e2d7f8', pri: '#a587ea', on: '#ffffff', soft: '#ece3ff', acc: '#ffd27f', sun: '#f2698c', pat: '#e4d9fa' } },
  { id: 'peach', name: 'พีชพาย', st: 'f:peach', pattern: 'gingham',
    c: { bg: '#fff3ea', card: '#ffffff', c2: '#fff9f4', ink: '#5c4033', ink2: '#a3806f', line: '#fbdac6', pri: '#ff9b68', on: '#ffffff', soft: '#ffe5d4', acc: '#8fd3c1', sun: '#f2617a', pat: '#ffdcc6' } },
  { id: 'lemon', name: 'เลมอนโซดา', st: 'f:lemon', pattern: 'stripes',
    c: { bg: '#fffbe6', card: '#ffffff', c2: '#fffdf2', ink: '#55492a', ink2: '#9b8c5f', line: '#f4e5a8', pri: '#f4bf2a', on: '#4a3b12', soft: '#fff2bf', acc: '#7cc7e8', sun: '#f2617a', pat: '#faedb5' } },
  { id: 'mintchoc', name: 'มินต์ช็อกชิป', st: 'f:ice_cream', pattern: 'dots',
    c: { bg: '#e9fbf5', card: '#ffffff', c2: '#f3fdf9', ink: '#4b3a30', ink2: '#806c5e', line: '#c4eddf', pri: '#45c4a7', on: '#ffffff', soft: '#d3f4ea', acc: '#8b6a55', sun: '#e8707e', pat: '#c6efe2' } },
  { id: 'cotton', name: 'สายไหม', st: 'f:cloud', pattern: 'clouds', grad: 'linear-gradient(160deg,#ffe8f4 0%,#f3eaff 50%,#e3f1ff 100%)',
    c: { bg: '#fdeefa', card: '#ffffff', c2: '#fdf6fd', ink: '#5b4570', ink2: '#9c87ae', line: '#f1d6ee', pri: '#ff92c8', on: '#ffffff', soft: '#ffe3f2', acc: '#8ecbff', sun: '#ff6b9a', pat: '#ffffff' } },
  { id: 'boba', name: 'ชานมไข่มุก', st: 'f:bubble_tea', pattern: 'dots',
    c: { bg: '#f7ede1', card: '#fffbf6', c2: '#fbf3ea', ink: '#4e3b2e', ink2: '#97796a', line: '#e8d5bf', pri: '#b8835a', on: '#ffffff', soft: '#f0e0ce', acc: '#e99faf', sun: '#e0697a', pat: '#e9d6c1' } },
  { id: 'sakura', name: 'ซากุระบาน', st: 'f:cherry_blossom', pattern: 'petals',
    c: { bg: '#fff4f7', card: '#ffffff', c2: '#fff9fb', ink: '#5e4350', ink2: '#a2808f', line: '#f7d8e2', pri: '#f28bb0', on: '#ffffff', soft: '#fde3ec', acc: '#a5d6a7', sun: '#f0607e', pat: '#fbd5e1' } },
  { id: 'sky', name: 'ท้องฟ้าใส', st: 'f:sun_behind_small_cloud', pattern: 'clouds', grad: 'linear-gradient(180deg,#dff1ff 0%,#f3f9ff 70%)',
    c: { bg: '#e7f4ff', card: '#ffffff', c2: '#f4faff', ink: '#2f4a63', ink2: '#7090aa', line: '#cde4f7', pri: '#58b0ef', on: '#ffffff', soft: '#dbeefd', acc: '#ffd166', sun: '#f26b7a', pat: '#ffffff' } },
  { id: 'ocean', name: 'ทะเลพาสเทล', st: 'f:tropical_fish', pattern: 'waves',
    c: { bg: '#e7f9f9', card: '#ffffff', c2: '#f3fcfc', ink: '#22505a', ink2: '#628f98', line: '#c2eaea', pri: '#2ebfb2', on: '#ffffff', soft: '#d2f3f0', acc: '#ff9f9f', sun: '#f26b7a', pat: '#c8eeee' } },
  { id: 'watermelon', name: 'แตงโมปั่น', st: 'f:watermelon', pattern: 'seeds',
    c: { bg: '#f0fbee', card: '#ffffff', c2: '#f7fdf6', ink: '#3f4b3a', ink2: '#80907a', line: '#d4eecd', pri: '#ff6b81', on: '#ffffff', soft: '#ffe0e5', acc: '#62c174', sun: '#ff5c74', pat: '#d6efce' } },
  { id: 'mochi', name: 'โมจิครีม', st: 'f:dango', pattern: 'hearts',
    c: { bg: '#fbf6ee', card: '#ffffff', c2: '#fdfaf5', ink: '#4a4038', ink2: '#978a7d', line: '#eee2d2', pri: '#e594a3', on: '#ffffff', soft: '#f9e4e7', acc: '#9cc7a4', sun: '#e5677a', pat: '#efe3d3' } },
  { id: 'sunset', name: 'พระอาทิตย์ตก', st: 'f:sunset', pattern: 'none', grad: 'linear-gradient(170deg,#ffe3d3 0%,#ffe0ec 55%,#efe2ff 100%)',
    c: { bg: '#fff0e8', card: '#ffffff', c2: '#fff8f4', ink: '#5a3b3b', ink2: '#a07a7a', line: '#f9d6c9', pri: '#ff8662', on: '#ffffff', soft: '#ffe2d7', acc: '#b98ad6', sun: '#f2577a', pat: '#ffd9c9' } },
  { id: 'mono', name: 'โมโนชิค', st: 'f:black_cat', pattern: 'grid',
    c: { bg: '#f5f5f5', card: '#ffffff', c2: '#fafafa', ink: '#262626', ink2: '#7a7a7a', line: '#e3e3e3', pri: '#2d2d2d', on: '#ffffff', soft: '#ececec', acc: '#ff8fab', sun: '#e5484d', pat: '#e6e6e6' } },
  { id: 'starry', name: 'คืนดาวพราว', st: 'f:crescent_moon', pattern: 'stars', dark: true,
    c: { bg: '#1c2042', card: '#262b53', c2: '#2d335f', ink: '#f3f0ff', ink2: '#b2b0d8', line: '#394074', pri: '#ffd36e', on: '#3a2e00', soft: '#3a3b63', acc: '#9ad0ff', sun: '#ff8fa3', pat: '#323a70' } },
  { id: 'grape', name: 'องุ่นมิดไนท์', st: 'f:grapes', pattern: 'dots', dark: true,
    c: { bg: '#20192f', card: '#2b223f', c2: '#332849', ink: '#f6eeff', ink2: '#bca9d6', line: '#43375d', pri: '#c39aff', on: '#2a1546', soft: '#3c3157', acc: '#ff9fcf', sun: '#ff8fa3', pat: '#30264a' } },
  { id: 'cocoa', name: 'โกโก้อุ่นๆ', st: 'f:hot_beverage', pattern: 'hearts', dark: true,
    c: { bg: '#2a1f1b', card: '#372923', c2: '#3f3029', ink: '#fbefe6', ink2: '#cdb3a4', line: '#513d33', pri: '#f2a87d', on: '#3a2012', soft: '#4a372e', acc: '#f7c6d9', sun: '#ff8f8f', pat: '#3b2c26' } },
];

export const PATTERNS = [
  { id: 'none', name: 'เรียบ' }, { id: 'dots', name: 'จุด' }, { id: 'grid', name: 'ตาราง' }, { id: 'gingham', name: 'ลายสก็อต' },
  { id: 'stripes', name: 'ทาง' }, { id: 'hearts', name: 'หัวใจ' }, { id: 'stars', name: 'ดาว' }, { id: 'clouds', name: 'เมฆ' },
  { id: 'petals', name: 'ดอกไม้' }, { id: 'waves', name: 'คลื่น' }, { id: 'seeds', name: 'เมล็ด' }, { id: 'checker', name: 'หมากรุก' },
];

export const FONTS = [
  { id: 'Mali', name: 'มะลิ (น่ารัก)' }, { id: 'Itim', name: 'อิทิม (ลายมือ)' }, { id: 'Sriracha', name: 'ศรีราชา (เขียนเล่น)' },
  { id: 'Kodchasan', name: 'กชสันต์ (กลมมน)' }, { id: 'Mitr', name: 'มิตร (หนาชัด)' },
];

// pastel colours for items (bg + readable text colour)
export const COLORS = [
  { id: 'rose', bg: '#ffc2d4', ink: '#962a52', name: 'ชมพู' },
  { id: 'peach', bg: '#ffd2b3', ink: '#94461a', name: 'พีช' },
  { id: 'lemon', bg: '#ffea94', ink: '#735700', name: 'เหลือง' },
  { id: 'mint', bg: '#bdefd6', ink: '#1d6a4a', name: 'มินต์' },
  { id: 'sky', bg: '#bfe2ff', ink: '#1d5a8a', name: 'ฟ้า' },
  { id: 'lavender', bg: '#d9c8ff', ink: '#4f33a1', name: 'ม่วง' },
  { id: 'lilac', bg: '#f6c8f0', ink: '#86297c', name: 'ไลแลค' },
  { id: 'coral', bg: '#ffb2a9', ink: '#9c362b', name: 'ส้มแดง' },
  { id: 'matcha', bg: '#d4e8ad', ink: '#4a6716', name: 'มัทฉะ' },
  { id: 'sand', bg: '#ebdbc4', ink: '#6b5131', name: 'ครีม' },
  { id: 'teal', bg: '#a6e5e0', ink: '#0f5f59', name: 'เขียวน้ำทะเล' },
  { id: 'cloud', bg: '#e2e3ee', ink: '#474a61', name: 'เทา' },
];
export const colorOf = id => COLORS.find(c => c.id === id) || COLORS[0];

const enc = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
function patternCSS(id, col) {
  switch (id) {
    case 'dots': return [`radial-gradient(${col} 2.2px, transparent 2.8px)`, '22px 22px'];
    case 'grid': return [`linear-gradient(${col} 1.2px, transparent 1.2px), linear-gradient(90deg, ${col} 1.2px, transparent 1.2px)`, '26px 26px'];
    case 'gingham': return [`linear-gradient(90deg, ${col}aa 50%, transparent 50%), linear-gradient(${col}aa 50%, transparent 50%)`, '30px 30px'];
    case 'stripes': return [`repeating-linear-gradient(135deg, ${col} 0 9px, transparent 9px 22px)`, 'auto'];
    case 'checker': return [`conic-gradient(${col} 25%, transparent 0 50%, ${col} 0 75%, transparent 0)`, '36px 36px'];
    case 'hearts': return [enc(`<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56"><path fill="${col}" d="M14 22c-3-3-8-4-8-9 0-3 2-5 4.5-5 1.6 0 2.8.9 3.5 2 .7-1.1 1.9-2 3.5-2C20 8 22 10 22 13c0 5-5 6-8 9z"/><path fill="${col}" d="M42 50c-2.4-2.4-6-3.2-6-7 0-2.4 1.6-4 3.6-4 1.3 0 2.2.7 2.4 1.6.5-.9 1.4-1.6 2.6-1.6 2 0 3.4 1.6 3.4 4 0 3.8-3.6 4.6-6 7z"/></svg>`), '56px 56px'];
    case 'stars': return [enc(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><path fill="${col}" d="M16 6l2.6 5.6 6 .7-4.5 4 1.3 6-5.4-3.1-5.4 3.1 1.3-6-4.5-4 6-.7z"/><circle cx="48" cy="44" r="2.6" fill="${col}"/><path fill="${col}" d="M46 12l1.2 2.8 2.8 1.2-2.8 1.2L46 20l-1.2-2.8L42 16l2.8-1.2z"/><circle cx="20" cy="52" r="1.8" fill="${col}"/></svg>`), '64px 64px'];
    case 'clouds': return [enc(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="90"><path fill="${col}" d="M22 34a9 9 0 0 1 17-4 7 7 0 0 1 11 6 6 6 0 0 1-1 12H22a7 7 0 0 1 0-14z" opacity=".9"/><path fill="${col}" d="M80 70a7 7 0 0 1 13-3 5.5 5.5 0 0 1 8.5 4.6A4.6 4.6 0 0 1 101 81H80a5.5 5.5 0 0 1 0-11z" opacity=".75"/></svg>`), '120px 90px'];
    case 'petals': return [enc(`<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72"><g fill="${col}" transform="translate(18 18)"><circle cx="0" cy="-6" r="4.6"/><circle cx="5.7" cy="-1.9" r="4.6"/><circle cx="3.5" cy="4.9" r="4.6"/><circle cx="-3.5" cy="4.9" r="4.6"/><circle cx="-5.7" cy="-1.9" r="4.6"/></g><circle cx="18" cy="18" r="2.2" fill="#ffffff" opacity=".8"/><g fill="${col}" opacity=".7" transform="translate(54 54) scale(.6)"><circle cx="0" cy="-6" r="4.6"/><circle cx="5.7" cy="-1.9" r="4.6"/><circle cx="3.5" cy="4.9" r="4.6"/><circle cx="-3.5" cy="4.9" r="4.6"/><circle cx="-5.7" cy="-1.9" r="4.6"/></g></svg>`), '72px 72px'];
    case 'waves': return [enc(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="36"><path d="M0 18q10-10 20 0t20 0 20 0 20 0" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round"/></svg>`), '80px 36px'];
    case 'seeds': return [enc(`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><ellipse cx="12" cy="12" rx="2.4" ry="4" fill="${col}" transform="rotate(-20 12 12)"/><ellipse cx="36" cy="34" rx="2.4" ry="4" fill="${col}" transform="rotate(25 36 34)"/></svg>`), '48px 48px'];
    default: return ['none', 'auto'];
  }
}
export const patternPreview = (id, col) => patternCSS(id, col);

export function applyTheme(set) {
  const t = THEMES.find(x => x.id === set.theme) || THEMES[0];
  const r = document.documentElement.style;
  for (const [k, v] of Object.entries(t.c)) r.setProperty('--' + k, v);
  const [img, size] = patternCSS(set.pattern || t.pattern, t.c.pat);
  r.setProperty('--pattern', img);
  r.setProperty('--pattern-size', size);
  r.setProperty('--grad', t.grad || 'none');
  const f = set.font || 'Mali';
  r.setProperty('--font', `'${f}', 'Mali', 'Noto Sans Thai', system-ui, sans-serif`);
  document.documentElement.classList.toggle('dark', !!t.dark);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.c.bg);
  return t;
}
export const themeOf = id => THEMES.find(x => x.id === id) || THEMES[0];
