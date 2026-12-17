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
  const words = by ? ['Засталося зусім крыху…','Амаль гатова…','Загружаем AutoZar1x…'] : ['Осталось совсем чуть-чуть…','Почти готово…','Загружаем AutoZar1x…']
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
    label.style.cssText = 'color:#ffd55a;line-height:1.55;max-width:380px;padding:24px'
    label.textContent = by
      ? '⚠ Калі ласка, перазагрузіце сайт. Магчыма, адбыўся збой.'
      : '⚠ Пожалуйста, перезагрузите сайт. Возможно, произошёл сбой.'
    again.textContent = by ? 'Перазагрузіць сайт' : 'Перезагрузить сайт'
  }
  const timer = setTimeout(lock, 20000)
  again.onclick = (e) => {
    e.preventDefault()
    const url = new URL(location.href)
    url.searchParams.set('_az_reload', String(Date.now()))
    location.replace(url.href)
  }
  window.azBoot = () => {
    done = true
    clearTimeout(timer)
    clearInterval(spin)
    panel.remove()
    return true
  }
})()
