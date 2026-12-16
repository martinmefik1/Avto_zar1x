import { parseSync } from 'rolldown/utils'
import type { Plugin } from 'vite'
import { readFileSync } from 'node:fs'

type Node = { type: string; start: number; end: number; value?: string; name?: { name: string } }
export function phrases(
  file: string,
  source: string,
  visit: (key: string, line: (value: string) => string, node: Node) => void,
) {
  const { program } = parseSync(file, source)
  function walk(node: Node, parent?: Node) {
    if (!node || typeof node !== 'object') return
    const txt = node.type === 'JSXText',
      attr = parent?.type === 'JSXAttribute'
    if (
      (txt || node.type === 'Literal') &&
      typeof node.value === 'string' &&
      parent?.type !== 'TSLiteralType' &&
      (!attr ||
        [
          'title',
          'alt',
          'placeholder',
          'aria-label',
          'label',
          'hint',
          'description',
          'progress',
          'positive',
        ].includes(parent?.name?.name || ''))
    ) {
      const val = txt
        ? node.value
            .split('\n')
            .map(
              (x, i, a) =>
                (i > 0 ? x.trimStart() : x).trimEnd() +
                (i === a.length - 1 && /\s$/.test(x) && x.trim() ? ' ' : ''),
            )
            .filter(Boolean)
            .join(' ')
        : node.value
      const key = val.trim()
      if (!/[а-яё]/i.test(key) && key !== 'ru-RU') return
      visit(
        key,
        (newValue) => {
          const replacement = val.replace(key, () => newValue)
          const expression = '(__azBe?' + JSON.stringify(replacement) + ':' + JSON.stringify(val) + ')'
          return txt || attr ? '{' + expression + '}' : expression
        },
        node,
      )
      return
    }
    for (const v of Object.values(node))
      if (Array.isArray(v)) v.forEach((n) => walk(n, node))
      else if (v && typeof v === 'object') walk(v as unknown as Node, node)
  }
  walk(program as unknown as Node)
}
// Translate developer-authored literals only. Never send text, vehicle data or posts to translation APIs.
export function belarusian(): Plugin {
  const dictionary = JSON.parse(
    readFileSync(new URL('../src/be.json', import.meta.url), 'utf8'),
  ) as Record<string, string>
  return {
    name: 'az-belarusian',
    enforce: 'pre',
    transform(code, id) {
      if (!/\/(src|shared)\/[^/]+\.tsx?$/.test(id) || id.endsWith('/demo.ts')) return
      const changes: { a: number; b: number; txt: string }[] = []
      phrases(id, code, (key, line, node) => {
        if (dictionary[key] && dictionary[key] !== key)
          changes.push({ a: node.start, b: node.end, txt: line(dictionary[key]) })
      })
      if (!changes.length) return
      let next = code
      for (const { a, b, txt } of changes.sort((a, b) => b.a - a.a))
        next = next.slice(0, a) + txt + next.slice(b)
      return {
        code:
          'const __azBe=typeof document!=="undefined"&&document.documentElement.lang==="be";\n' + next,
        map: null,
      }
    },
  }
}
