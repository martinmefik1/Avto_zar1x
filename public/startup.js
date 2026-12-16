// Independent of the application bundle so an incomplete download can time out.
;(() => {
  const installed = window.matchMedia('(display-mode: standalone)')
  const syncInstalled = () => {
    document.documentElement.dataset.installed = String(installed.matches || navigator.standalone === true)
  }
  syncInstalled()
  installed.addEventListener?.('change', syncInstalled)
  window.addEventListener('pageshow', syncInstalled)
  const panel = document.getElementById('startup')
  const label = panel.querySelector('strong')
  const again = panel.querySelector('a')
  let by = /az_lang=be/.test(document.cookie)
  try {
    by = by || sessionStorage.getItem('az_lang') === 'be'
  } catch {}
  document.documentElement.lang = by ? 'be' : 'ru'
  const words = by
    ? [
        'Падганяем механікаў…',
        'Правяраем ціск у шынах…',
        'Шукаем ключ на 10…',
        'Разаграваем рухавік…',
        'Адчыняем гараж…',
      ]
    : [
        'Подгоняем механиков…',
        'Проверяем давление в шинах…',
        'Ищем ключ на 10…',
        'Прогреваем двигатель…',
        'Открываем гараж…',
        'Протираем фары…',
      ]
  let locked = false,
    done = false
  label.textContent = words[0]
  if (by) again.textContent = 'Перазагрузіць сайт'
  panel.style.cssText = 'position:fixed;inset:0;z-index:2147483647'
  const spin = setInterval(
    () => (label.textContent = words[Math.floor(performance.now() / 3200) % words.length]),
    3200,
  )
  function lock() {
    if (done || locked) return
    locked = true
    clearInterval(spin)
    const root = document.getElementById('root')
    root.hidden = true
    root.inert = true
    label.style.cssText = 'color:#ffd55a;line-height:1.55;max-width:380px;padding:24px'
    label.textContent = by
      ? '⚠ Калі ласка, перазагрузіце сайт. Магчыма, адбыўся збой.'
      : '⚠ Пожалуйста, перезагрузите сайт. Возможно, произошёл сбой.'
    again.textContent = by ? 'Перазагрузіць сайт' : 'Перезагрузить сайт'
  }
  const timer = setTimeout(lock, Math.max(0, 60000 - performance.now()))
  again.onclick = (e) => {
    e.preventDefault()
    location.reload()
  }
  window.azBoot = () => {
    if (!done && performance.now() >= 60000) lock()
    if (locked) return false
    done = true
    clearTimeout(timer)
    clearInterval(spin)
    panel.remove()
    return true
  }
})()
