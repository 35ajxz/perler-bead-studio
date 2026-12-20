// 36 色唯美拼豆调色板（id, 名称, hex, type, 图纸符号）
export const PALETTE = [
  { id: 'W01', name: '雪白', hex: '#F7F7F2', type: 'solid', symbol: '1' },
  { id: 'W02', name: '奶油', hex: '#F3E6C4', type: 'solid', symbol: '2' },
  { id: 'Y01', name: '柠檬黄', hex: '#F7DC4A', type: 'solid', symbol: '3' },
  { id: 'Y02', name: '向日葵', hex: '#F5B82E', type: 'solid', symbol: '4' },
  { id: 'O01', name: '橘子', hex: '#F08A3A', type: 'solid', symbol: '5' },
  { id: 'O02', name: '蜜桃', hex: '#F7B49A', type: 'solid', symbol: '6' },
  { id: 'R01', name: '番茄红', hex: '#D9373B', type: 'solid', symbol: '7' },
  { id: 'R02', name: '樱桃', hex: '#B5203A', type: 'solid', symbol: '8' },
  { id: 'P01', name: '樱花粉', hex: '#F6B8C8', type: 'solid', symbol: '9' },
  { id: 'P02', name: '草莓牛奶', hex: '#EE8FAE', type: 'solid', symbol: 'A' },
  { id: 'P03', name: '玫红', hex: '#D94A8C', type: 'solid', symbol: 'B' },
  { id: 'V01', name: '薰衣草', hex: '#B9A3DD', type: 'solid', symbol: 'C' },
  { id: 'V02', name: '葡萄紫', hex: '#7C4DA8', type: 'solid', symbol: 'D' },
  { id: 'B01', name: '天空蓝', hex: '#8CCBEF', type: 'solid', symbol: 'E' },
  { id: 'B02', name: '湖水蓝', hex: '#3F9AD6', type: 'solid', symbol: 'F' },
  { id: 'B03', name: '海军蓝', hex: '#24427A', type: 'solid', symbol: 'G' },
  { id: 'C01', name: '薄荷', hex: '#A7E3CF', type: 'solid', symbol: 'H' },
  { id: 'C02', name: '蒂芙尼', hex: '#4FC1B5', type: 'solid', symbol: 'J' },
  { id: 'G01', name: '抹茶', hex: '#B5D67A', type: 'solid', symbol: 'K' },
  { id: 'G02', name: '草绿', hex: '#6DBB4A', type: 'solid', symbol: 'L' },
  { id: 'G03', name: '森林绿', hex: '#2E7D46', type: 'solid', symbol: 'M' },
  { id: 'G04', name: '橄榄', hex: '#7D8B3A', type: 'solid', symbol: 'N' },
  { id: 'N01', name: '奶茶', hex: '#D9B48F', type: 'solid', symbol: 'P' },
  { id: 'N02', name: '焦糖', hex: '#B5733D', type: 'solid', symbol: 'Q' },
  { id: 'N03', name: '巧克力', hex: '#6B3F2A', type: 'solid', symbol: 'R' },
  { id: 'N04', name: '肤色', hex: '#F5D3B8', type: 'solid', symbol: 'S' },
  { id: 'K01', name: '浅灰', hex: '#C9C9C9', type: 'solid', symbol: 'T' },
  { id: 'K02', name: '灰', hex: '#8C8C8C', type: 'solid', symbol: 'U' },
  { id: 'K03', name: '深灰', hex: '#4A4A4E', type: 'solid', symbol: 'V' },
  { id: 'K04', name: '黑', hex: '#1E1E22', type: 'solid', symbol: 'W' },
  { id: 'S01', name: '珊瑚', hex: '#F2766B', type: 'solid', symbol: 'X' },
  { id: 'S02', name: '杏色', hex: '#F8CFA0', type: 'solid', symbol: 'Y' },
  { id: 'S03', name: '雾霾蓝', hex: '#9FB3C8', type: 'solid', symbol: 'Z' },
  { id: 'S04', name: '豆沙', hex: '#C98A8A', type: 'solid', symbol: '★' },
  { id: 'M01', name: '珠光金', hex: '#D4AF37', type: 'pearl', symbol: '✦' },
  { id: 'M02', name: '珍珠白', hex: '#EDEAF2', type: 'pearl', symbol: '○' },
];

export const PALETTE_BY_ID = new Map();
export const PALETTE_INDEX_BY_ID = new Map();
PALETTE.forEach((c, i) => {
  PALETTE_BY_ID.set(c.id, c);
  PALETTE_INDEX_BY_ID.set(c.id, i);
});

export function getColorByIndex(idx) {
  return PALETTE[idx] || PALETTE[0];
}

export function getColorIndex(id) {
  return PALETTE_INDEX_BY_ID.has(id) ? PALETTE_INDEX_BY_ID.get(id) : -1;
}
