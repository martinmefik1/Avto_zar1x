import { mediaRoot, pagesBuild } from './runtime.ts'
import {
  Play,
  Plus,
  CirclePlay,
  ArrowUpRight,
  ScanLine,
  ClipboardCheck,
  UsersRound,
  MapPinned,
} from './BrandIcons.tsx'
import { useApp } from './context.ts'

export const logoPath = 'M10 1h37l-4 8-24 16h20l-4 8H1l4-8L29 9H6zM6 13h13l-9 6H3z'

export function AboutVideo() {
  const { busy, watchIntro } = useApp()
  return (
    <button className="replay-intro" disabled={busy} onClick={watchIntro} aria-haspopup="dialog">
      <CirclePlay size={16} />
      Заставка AutoZar1x
    </button>
  )
}

export function Welcome({ startDemo, cookie }: { startDemo: () => void; cookie: React.ReactNode }) {
  const { newCar, busy, open, go, user } = useApp()
  return (
    <section className="welcome" aria-labelledby="welcome-title">
      <div className="stage">
        <div className="welcome-copy">
          <div className="eyebrow">
            <i />
            {user ? 'Обзор' : 'AutoZar1x'}
          </div>
          {user ? (
            <h1 id="welcome-title">
              Ваш гараж
              <br />
              <span>пока пуст.</span>
            </h1>
          ) : (
            <h1 id="welcome-title">
              Меньше забот.
              <br />
              <span>Больше дороги.</span>
            </h1>
          )}
          <div className="veil" aria-hidden="true">
            <img src={mediaRoot + 'cover.webp'} fetchPriority="high" alt="" />
          </div>
          <p>Помните каждую замену, следите за расходами и узнавайте о ближайшем ТО до поездки.</p>
          <div className="actions">
            <button className="btn primary" onClick={newCar} disabled={busy}>
              <Plus size={19} />
              {user?'Добавить свой автомобиль':'Создать аккаунт'}
            </button>
            {!user&&<button className="btn secondary" onClick={()=>open({type:'auth'})} disabled={busy}>Войти</button>}
            <button className="btn secondary" onClick={startDemo} disabled={busy}>
              <Play size={16} />
              Демо-режим
            </button>
          </div>
          <AboutVideo />
        </div>
      </div>
      {cookie}
      <div className="features">
        <button onClick={() => open({ type: 'pro', tier: 'Pro' })}>
          <ScanLine />
          <span>
            <b>
              Сканер чеков <em>PRO</em>
            </b>
            <small>Покупка попадёт в журнал по QR-коду.</small>
          </span>
          <ArrowUpRight />
        </button>
        <button onClick={() => open({ type: 'pro', tier: 'Pro' })}>
          <ClipboardCheck />
          <span>
            <b>
              Проверка сметы <em>PRO</em>
            </b>
            <small>Сравните цены СТО с историей работ.</small>
          </span>
          <ArrowUpRight />
        </button>
        {pagesBuild ? (
          <button onClick={() => user?go('channel'):open({type:'auth'})}>
            <UsersRound />
            <span>
              <b>Сообщество водителей</b>
              <small>Решения из опыта других владельцев.</small>
            </span>
            <ArrowUpRight />
          </button>
        ) : (
          <button onClick={() => open({ type: 'pro', tier: 'Pro' })}>
            <MapPinned />
            <span>
              <b>План поездки</b>
              <small>Рассчитайте стоимость дороги.</small>
            </span>
            <ArrowUpRight />
          </button>
        )}
      </div>
    </section>
  )
}
