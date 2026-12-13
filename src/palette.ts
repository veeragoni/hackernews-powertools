export const systemTheme = matchMedia('(prefers-color-scheme: dark)');
export const colorRoles = {
  page: 'Page background', surface: 'Content background', header: 'Header accent',
  text: 'Text', muted: 'Muted text', link: 'Links', visited: 'Visited links',
  op: 'OP accent', reply: 'OP reply background', border: 'Borders',
};
export type ColorRole = keyof typeof colorRoles;
export type Palette = Record<ColorRole, string>;
export type Palettes = { light: Palette | null; dark: Palette | null };
export const roles = Object.keys(colorRoles) as ColorRole[];
export const presets: Record<string, string[]> = {
  'Classic HN': ['#ffffff', '#f6f6ef', '#ff6600', '#24211e', '#595959', '#205b97', '#714b84', '#9b4108', '#fff0dd', '#b3a79a'],
  'Warm Dark': ['#141414', '#1c1c1c', '#ff6600', '#e0e0e0', '#ababab', '#9acaff', '#c6b5e3', '#ffb96b', '#342719', '#747474'],
  'Midnight Blue': ['#0d1420', '#152134', '#79b8f6', '#e1ebfa', '#acbdd5', '#91ccff', '#d0b8fa', '#ffc078', '#332a24', '#667991'],
  'High Contrast': ['#000000', '#101010', '#ffb55d', '#ffffff', '#d7d7d7', '#a8dcff', '#e4c6ff', '#ffcc8f', '#362719', '#9c9c9c'],
};

export function accentColor(value: string) {
  if (value === 'orange') return '#ff6600';
  if (value === 'blue') return '#79b8f6';
  return value;
}

export function validPalette(palette: unknown): palette is Palette {
  return roles.every(key =>
    palette !== null && typeof palette === 'object' && /^#[\da-f]{6}$/i.test(String((palette as Partial<Palette>)[key] ?? '')) && typeof (palette as Partial<Palette>)[key] === 'string',
  );
}

export function readPalettes(palettes?: Partial<Palettes>): Palettes {
  return {
    light: validPalette(palettes?.light) ? palettes.light : null,
    dark: validPalette(palettes?.dark) ? palettes.dark : null,
  };
}

export function presetPalette(name: string): Palette {
  return Object.fromEntries(roles.map((key, i) => [key, presets[name][i]])) as Palette;
}

function luminance(hex: string) {
  const channels = hex.slice(1).match(/../g)!.map(pair => parseInt(pair, 16) / 255);
  const [red, green, blue] = channels.map(value =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

export function contrast(a: string, b: string) {
  const levels = [luminance(a), luminance(b)];
  return (Math.max(...levels) + 0.05) / (Math.min(...levels) + 0.05);
}

export function readableText(background: string) {
  return contrast('#000000', background) >= contrast('#ffffff', background) ? '#000000' : '#ffffff';
}

function mixColor(a: string, b: string, amount: number) {
  const first = a.slice(1).match(/../g)!;
  const second = b.slice(1).match(/../g)!;
  return '#' + first.map((pair, i) =>
    Math.round(parseInt(pair, 16) * (1 - amount) + parseInt(second[i], 16) * amount)
      .toString(16).padStart(2, '0'),
  ).join('');
}

export function autoMatch(palette: Palette): Palette {
  const { surface, header } = palette;
  const text = readableText(surface);
  const match = (candidate: string, minimum = 4.5) => {
    for (let step = 0; step <= 20; step++) {
      const color = mixColor(candidate, text, step / 20);
      if (contrast(color, surface) >= minimum) return color;
    }
    return text;
  };
  const op = match('#ff9a48');
  const tint = mixColor(surface, op, 0.1);
  return {
    ...palette, text,
    muted: match(mixColor(surface, text, 0.45)),
    link: match(header),
    visited: match(mixColor(header, '#a786de', 0.65)),
    op,
    reply: contrast(text, tint) >= 4.5 && contrast(op, tint) >= 4.5 ? tint : surface,
    border: match(mixColor(surface, text, 0.3), 3),
  };
}

export function setPalette(node: HTMLElement, palette: Palette | null) {
  for (const key of roles) {
    if (palette) node.style.setProperty(`--hnt-palette-${key}`, palette[key]);
    else node.style.removeProperty(`--hnt-palette-${key}`);
  }
  for (const key of ['header', 'op'] as const) {
    const property = `--hnt-palette-${key}-text`;
    if (palette) node.style.setProperty(property, readableText(palette[key]));
    else node.style.removeProperty(property);
  }
}
