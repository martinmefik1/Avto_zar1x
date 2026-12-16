// Match the factory name first, fall back to an approximate colour family for a named swatch.
const shades: [RegExp, string][] = [
  [/black|schwarz|noir|nero|черн/, 'Чёрный'],
  [/white|weiss|weiß|blanc|bianco/, 'Белый'],
  [/silver|silber|argent|plata|chrome/, 'Серебристый'],
  [/gr[ea]y|grau|gris|graphite|gunmetal|charcoal|nardo/, 'Серый'],
  [/blue|blau|bleu|blu\b|sapphire/, 'Синий'],
  [/green|grün|gruen|verde|emerald/, 'Зелёный'],
  [/orange|copper/, 'Оранжевый'],
  [/yellow|gelb|giallo|lemon/, 'Жёлтый'],
  [/burgundy|bordeaux|maroon|wine/, 'Бордовый'],
  [/red|rot\b|rouge|rosso|ruby|crimson/, 'Красный'],
  [/pink|rose/, 'Розовый'],
  [/violet|purple|lilac/, 'Фиолетовый'],
  [/turquoi|aqua|teal/, 'Бирюзовый'],
  [/champagne|beige|ivory|sand|cream/, 'Бежевый'],
  [/bronze/, 'Бронзовый'],
  [/brown|brun|braun|mocha|coffee|cocoa/, 'Коричневый'],
  [/gold/, 'Золотистый'],
]
function family(hex?: string) {
  if (!hex || !/^[a-f\d]{6}$/i.test(hex)) return ''
  const [r, g, b] = hex.match(/../g)!.map((x) => parseInt(x, 16))
  const m = Math.max(r, g, b),
    d = m - Math.min(r, g, b)
  if (m < 40) return 'Чёрный'
  if (d < 18) return m > 226 ? 'Белый' : m > 167 ? 'Серебристый' : m < 88 ? 'Тёмно-серый' : 'Серый'
  const h = ((m === r ? (g - b) / d : m === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360
  return h < 15 || h >= 346
    ? 'Красный'
    : h < 48
      ? m < 161
        ? 'Коричневый'
        : d < 87
          ? 'Бежевый'
          : 'Оранжевый'
      : h < 68
        ? 'Жёлтый'
        : h < 160
          ? 'Зелёный'
          : h < 193
            ? 'Бирюзовый'
            : h < 254
              ? m > 195
                ? 'Голубой'
                : 'Синий'
              : h < 300
                ? 'Фиолетовый'
                : 'Розовый'
}
export function paintLabel(p: { name: string; hex?: string }) {
  if (/[а-яё]/i.test(p.name)) return p.name
  const s = p.name.toLowerCase(),
    title = shades.find(([rx]) => rx.test(s))?.[1] || family(p.hex)
  const finish = /metallic|metalizado/.test(s)
    ? ' металлик'
    : /pearl|nacre|perleffekt/.test(s)
      ? ' перламутр'
      : ''
  return (title ? title + finish + ' · ' : 'Оттенок · ') + p.name
}
