import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  CarFront,
  MessageCircle,
  Search,
  Plus,
  UsersRound,
  ArrowRight,
  Pencil,
  Trash2,
} from 'lucide-react'
import { useApp } from './context.ts'
import { demoId } from '../shared/model.ts'
import { Actions, Field, read } from './EntryForm.tsx'
import { Chat, Identity, type Person } from './Chat.tsx'
import { legal } from './Preferences.tsx'
import { quota } from './Tier.tsx'
import { useSignal } from './signals.ts'
type Profile = Person & { bio: string; cars: { name: string; past: boolean }[] }
type Post = Person & {
  id: number
  title: string
  problem: string
  solution: string
  state: string
  reason: string | null
  comments: number
  created_at: string
}
type Feed = { mine: string | null; profile: Profile | null; posts: Post[] }
type Comment = Person & {
  id: number
  content: string
  created_at: string
  slug: string
  removable: boolean
}
async function call<T>(op: string, args: Record<string, unknown> = {}) {
  return (await import('./cloud.ts')).social<T>(op, args)
}
const stamp = (time: string) =>
  new Date(time).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })
function Thread({
  post,
  visit,
  setup,
}: {
  post: Post
  visit: (s: string) => void
  setup: () => boolean
}) {
  const { run, busy, toast } = useApp()
  const [items, set] = useState<Comment[]>()
  const [more, setMore] = useState(false)
  const [count, total] = useState(post.comments)
  async function load(before?: number) {
    const { comments } = await call<{ comments: Comment[] }>('comments', { id: post.id, before })
    setMore(comments.length === 50)
    set((old) => (before ? [...(old || []), ...comments] : comments))
  }
  useEffect(() => total(post.comments), [post.comments])
  useSignal('feed', () => {
    if (items) void load().catch(() => {})
  })
  return (
    <div className="thread">
      <button className="text-button" onClick={() => (items ? set(undefined) : run(() => load()))}>
        <MessageCircle size={16} />
        Комментарии · {count}
      </button>
      {items && (
        <>
          <form
            className="line-form"
            onSubmit={(e) => {
              e.preventDefault()
              if (!setup()) return
              const el = e.currentTarget,
                text = read(new FormData(el), 'text')
              if (!text) return
              void run(async () => {
                await call('comment', { id: post.id, text })
                el.reset()
                total(count + 1)
                await load()
              })
            }}
          >
            <input
              aria-label="Комментарий"
              name="text"
              required
              maxLength={500}
              placeholder="Оставить комментарий"
            />
            <button className="btn secondary" disabled={busy} aria-label="Отправить комментарий">
              <ArrowRight size={17} />
            </button>
          </form>
          {items.map((c) => (
            <div key={c.id} className="reply">
              <button className="slug" onClick={() => visit(c.slug)}>
                <Identity person={c} compact />
              </button>{' '}
              <small>{stamp(c.created_at)}</small>
              {c.removable && (
                <button
                  aria-label="Удалить комментарий"
                  className="remove"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await call('removeComment', { id: c.id })
                      total(Math.max(0, count - 1))
                      await load()
                      toast('Комментарий удалён')
                    })
                  }
                >
                  <Trash2 size={15} />
                </button>
              )}
              <p translate="no">{c.content}</p>
            </div>
          ))}
          {more && (
            <button className="text-button" onClick={() => run(() => load(items.at(-1)?.id))}>
              Ещё комментарии
            </button>
          )}
        </>
      )}
    </div>
  )
}
function Editor({ initial, done }: { initial?: Profile | null; done: (s: string) => void }) {
  const { garage, run, open, toast } = useApp()
  const [picture, share] = useState(!!initial?.avatar)
  const [cars, set] = useState(initial?.cars || [])
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget),
      slug = read(fd, 'slug').toLowerCase()
    void run(async () => {
      await call('save', {
        slug,
        nickname: read(fd, 'nickname'),
        bio: read(fd, 'bio'),
        cars,
        agree: 'yes',
      })
      if (garage.profile?.avatar || initial?.avatar)
        await call('picture', {
          photo: picture ? garage.profile?.avatar || initial?.avatar : null,
          share: 'yes',
        })
      done(slug)
      toast('Профиль водителя опубликован')
    })
  }
  return (
    <form className="stack community-form" onSubmit={submit}>
      <h3>{initial ? 'Редактировать профиль' : 'Профиль водителя'}</h3>
      <p className="hint">
        Эти данные увидят участники сообщества. В личном гараже останутся пробег, история, фотографии и
        номера. Не указывайте их в описании.
      </p>
      <Field title="Уникальный ID">
        <input
          name="slug"
          required
          minLength={3}
          maxLength={24}
          pattern="[a-zA-Z0-9_]{3,24}"
          autoCapitalize="none"
          placeholder="Например, motorist_77"
          defaultValue={initial?.slug}
        />
        <small>Латинские буквы, цифры и _. Регистр не учитывается. ID можно менять только один раз в год.</small>
      </Field>
      <Field title="Имя или псевдоним">
        <input
          name="nickname"
          required
          maxLength={42}
          defaultValue={initial?.nickname || garage.profile?.name}
        />
      </Field>
      <Field title="О себе">
        <textarea name="bio" maxLength={300} defaultValue={initial?.bio} />
      </Field>
      <h3>Мои автомобили</h3>
      {cars.map((c, i) => (
        <div className="fleet-line" key={i}>
          <input
            required
            aria-label="Марка, модель и год"
            maxLength={72}
            placeholder="Audi A4 · 2012"
            value={c.name}
            onChange={(e) => set(cars.map((v, j) => (i === j ? { ...v, name: e.target.value } : v)))}
          />
          <select
            aria-label="Период владения"
            value={c.past ? 'past' : 'now'}
            onChange={(e) =>
              set(cars.map((v, j) => (i === j ? { ...v, past: e.target.value === 'past' } : v)))
            }
          >
            <option value="now">Сейчас</option>
            <option value="past">Раньше</option>
          </select>
          <button
            type="button"
            aria-label="Убрать автомобиль"
            onClick={() => set(cars.filter((_, j) => i !== j))}
          >
            <Trash2 size={18} />
          </button>
        </div>
      ))}
      {cars.length < 30 && (
        <>
          <button
            className="text-button"
            type="button"
            onClick={() => set([...cars, { name: '', past: true }])}
          >
            <Plus size={16} />
            Добавить вручную
          </button>
          {garage.cars
            .filter((c) => c.id !== demoId)
            .map((c) => (
              <button
                type="button"
                className="text-button"
                key={c.id}
                onClick={() =>
                  set([
                    ...cars,
                    { name: [c.name, c.year].filter(Boolean).join(' · ').slice(0, 72), past: false },
                  ])
                }
              >
                <CarFront size={17} />
                Добавить {c.name}
              </button>
            ))}
        </>
      )}
      {(garage.profile?.avatar || initial?.avatar) && (
        <label className="share-check">
          <input type="checkbox" checked={picture} onChange={(e) => share(e.target.checked)} />
          Показывать фото всем участникам
        </label>
      )}
      <label className="share-check">
        <input type="checkbox" required />
        <span>
          Разрешаю публиковать выбранные данные по{' '}
          <a href={legal('sharing')} target="_blank" rel="noreferrer">
            условиям сообщества
          </a>
        </span>
      </label>
      <Actions label="Опубликовать профиль" />
      {initial && (
        <button
          className="text-button red"
          type="button"
          onClick={() =>
            open({
              type: 'confirm',
              title: 'Удалить публичный профиль?',
              description: 'Все ваши посты и комментарии будут удалены. Личный гараж сохранится.',
              action: () =>
                run(async () => {
                  await call('hide')
                  location.assign(location.pathname + '#community')
                  location.reload()
                  toast('Публичный профиль удалён')
                }),
            })
          }
        >
          Удалить публичный профиль
        </button>
      )}
    </form>
  )
}
export function Community({ feedOnly = false }: { feedOnly?: boolean } = {}) {
  const { user, plan, open, run, busy, toast, go } = useApp()
  const [feed, set] = useState<Feed>()
  const [mode, show] = useState<'feed' | 'edit' | 'post' | 'search' | 'chat'>(
    feedOnly ? 'feed' : 'search',
  )
  const [chat, talk] = useState<Person>()
  const [people, found] = useState<Person[]>()
  const [more, setMore] = useState(false)
  const [qty, used] = useState(0)
  const [failure, setError] = useState('')
  const seq = useRef(0)
  const root = useRef<HTMLDivElement>(null)
  function top() {
    if (root.current?.closest('dialog')) root.current.closest('dialog')?.scrollTo(0, 0)
    else window.scrollTo(0, 0)
  }
  async function visit(slug?: string, before?: number, refresh = false) {
    const n = ++seq.current
    setError('')
    try {
      const next = await call<Feed>('feed', { slug, before })
      if (n !== seq.current) return
      const same = feed?.profile?.slug === next.profile?.slug
      const keep =
        refresh &&
        same &&
        feed &&
        feed.posts.length > 10 &&
        feed.posts.some((p) => next.posts.at(-1)?.id === p.id)
      if (!keep) setMore(next.posts.length === 10)
      set((old) => {
        if (before && old) return { ...next, posts: [...old.posts, ...next.posts] }
        if (keep && old)
          return {
            ...next,
            posts: [...next.posts, ...old.posts.filter((p) => p.id < next.posts.at(-1)!.id)],
          }
        return next
      })
      if (!refresh) {
        show('feed')
        if (!before) top()
      }
    } catch (e) {
      if (n === seq.current) setError(e instanceof Error ? e.message : 'Лента недоступна')
    }
  }
  useEffect(() => {
    const driver = location.hash.match(/^#community\/([a-z0-9_]{3,24})$/i)?.[1]
    if (user && location.hash === '#community/!create') {
      void visit(undefined, undefined, true)
      show('edit')
    } else if (user) void visit(driver, undefined, !driver)
    return () => {
      seq.current++
    }
  }, [user?.id])
  useSignal('feed', () => {
    if (!user) return
    if (mode === 'feed') void visit(feed?.profile?.slug, undefined, true)
    if (mode === 'search' && people?.length) {
      const q = root.current?.querySelector<HTMLInputElement>('[name=q]')?.value.replace(/^@/, '')
      if (q)
        void call<{ users: Person[] }>('search', { slug: q })
          .then((r) => found(r.users))
          .catch(() => {})
    }
  })
  if (!user)
    return (
      <div className="stack blank join-hub">
        <UsersRound size={32} className="lime" />
        <h3>
          {location.hash === '#community/zar1x' ? 'Zar1x · Диагностика VAG' : 'Опыт других водителей'}
        </h3>
        <p>
          Находите владельцев по ID, читайте, как они решали проблемы с машиной, и задавайте вопросы в
          комментариях.
        </p>
        <button className="btn primary" onClick={() => open({ type: 'auth' })}>
          Войти в сообщество
        </button>
        <button className="btn secondary" onClick={() => open({ type: 'auth', register: true })}>
          Создать аккаунт
        </button>
      </div>
    )
  const mine = feed?.mine,
    profile = feed?.profile
  function setup() {
    if (!feed) {
      void visit(undefined, undefined, true)
      return false
    }
    if (mine) return true
    show('edit')
    top()
    return false
  }
  function write() {
    if (!setup()) return
    void run(async () => {
      const q = await call<{ count: number; tier: string }>('quota')
      used(q.count)
      if (q.count >= quota[q.tier as keyof typeof quota]) {
        toast('Лимит публикаций исчерпан. Дождитесь начала месяца по Москве или смените тариф.')
        return
      }
      show('post')
      top()
    })
  }
  function post(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    void run(async () => {
      await call('post', {
        title: read(fd, 'title'),
        problem: read(fd, 'problem'),
        solution: read(fd, 'solution'),
      })
      await visit(mine!)
      toast('Пост отправлен на модерацию. Решение придёт в уведомления.')
    })
  }
  return (
    <div className="community stack" ref={root}>
      {!feedOnly && (
        <div className="auth-tabs social-tabs">
          <button
            aria-pressed={mode === 'search' || (mode === 'feed' && profile?.slug !== mine)}
            onClick={() => {
              if (feed) seq.current++
              show('search')
              setError('')
            }}
          >
            Поиск
          </button>
          <button
            aria-pressed={mode === 'chat'}
            onClick={() => {
              seq.current++
              setError('')
              talk(undefined)
              show('chat')
              top()
            }}
          >
            Сообщения
          </button>
          <button
            disabled={!feed && !failure}
            aria-pressed={mode === 'edit' || (mode === 'feed' && !!mine && mine === profile?.slug)}
            onClick={() => {
              if (setup()) void visit(mine!)
            }}
          >
            Мой профиль
          </button>
        </div>
      )}
      {feedOnly && (mode !== 'feed' || profile) && (
        <button className="text-button" onClick={() => visit()}>
          ← Вернуться в ленту
        </button>
      )}
      {failure && (
        <p role="alert">
          {failure}{' '}
          <button className="text-button" onClick={() => visit(feed?.profile?.slug, undefined, true)}>
            Повторить
          </button>
        </p>
      )}
      {!feed && !failure && mode !== 'chat' && <small role="status">Загружаем профиль…</small>}
      {mode === 'chat' ? (
        <Chat to={chat} choose={talk} />
      ) : mode === 'edit' ? (
        <Editor initial={profile?.slug === mine ? profile : null} done={(s) => visit(s)} />
      ) : mode === 'search' ? (
        <>
          <form
            className="line-form"
            onSubmit={(e) => {
              e.preventDefault()
              const slug = read(new FormData(e.currentTarget), 'q').replace(/^@/, '')
              void run(async () => found((await call<{ users: Person[] }>('search', { slug })).users))
            }}
          >
            <input
              placeholder="ID водителя"
              aria-label="ID водителя"
              autoCapitalize="none"
              name="q"
              maxLength={25}
              required
            />
            <button className="btn primary" disabled={busy} aria-label="Найти">
              <Search size={18} />
            </button>
          </form>
          {!people && (
            <div className="blank">
              <UsersRound />
              <h3>Найдите водителя</h3>
              <p>
                Введите ID целиком или его начало. Можно посмотреть автомобили, историю работ из постов и
                написать автору.
              </p>
              <button className="text-button" onClick={() => visit('zar1x')}>
                Открыть профиль @Zar1x <ArrowRight size={16} />
              </button>
            </div>
          )}
          {people?.map((p) => (
            <button className="tool-row" key={p.slug} onClick={() => visit(p.slug)}>
              <Identity person={p} />
              <ArrowRight size={16} />
            </button>
          ))}
          {people?.length === 0 && <p>Водителей с таким ID нет.</p>}
        </>
      ) : mode === 'post' ? (
        <form className="stack" onSubmit={post}>
          <h3>История ремонта</h3>
          <p className="hint">
            {plan !== 'Pro'
              ? 'Отправлено за месяц по Москве — ' +
                qty +
                ' из ' +
                quota[plan] +
                '. Каждая отправка учитывается.'
              : 'Pro · Без месячного лимита.'}{' '}
            Текст и ID будут переданы модератору в Telegram. Не добавляйте персональные данные.
          </p>
          <Field title="Заголовок">
            <input
              name="title"
              placeholder="Как я устранил стук в подвеске"
              required
              minLength={3}
              maxLength={95}
            />
          </Field>
          <Field title="Проблема">
            <textarea
              name="problem"
              placeholder="Когда возникла и как проявлялась"
              rows={4}
              required
              minLength={5}
              maxLength={1300}
            />
          </Field>
          <Field title="Решение">
            <textarea
              name="solution"
              rows={5}
              placeholder="Что помогло, сколько стоило"
              required
              minLength={5}
              maxLength={1300}
            />
          </Field>
          <Actions label="На модерацию" />
        </form>
      ) : feed ? (
        <>
          {profile && (
            <article className="driver-card">
              <Identity person={profile} />
              <p translate="no">{profile.bio}</p>
              {profile.slug !== mine && !profile.owner && (
                <button
                  className="text-button"
                  onClick={() => {
                    if (setup()) {
                      talk(profile)
                      show('chat')
                    }
                  }}
                >
                  <MessageCircle size={16} /> Написать
                </button>
              )}
              {profile.cars.map((c, i) => (
                <div className="owned" key={i}>
                  <CarFront size={18} />
                  {c.name}
                  <small>{c.past ? 'Раньше' : 'Сейчас'}</small>
                </div>
              ))}
              {profile.slug === mine && (
                <button className="text-button" onClick={() => show('edit')}>
                  <Pencil size={15} />
                  Изменить профиль водителя
                </button>
              )}
            </article>
          )}
          {(!profile || profile.slug === mine) && (
            <button disabled={busy} className="btn primary" onClick={write}>
              <Plus size={18} />
              Написать пост
            </button>
          )}
          {feed.posts.map((p) => (
            <article className="story" key={p.id}>
              <button className="slug" onClick={() => visit(p.slug)}>
                <Identity person={p} />
              </button>{' '}
              <small>{stamp(p.created_at)}</small>
              <h3 translate="no">{p.title}</h3>
              <b>Проблема</b>
              <p translate="no">{p.problem}</p>
              <b>Решение</b>
              <p translate="no">{p.solution}</p>
              {p.state === 'approved' ? (
                <Thread post={p} visit={visit} setup={setup} />
              ) : (
                <strong className={p.reason ? 'red' : 'lime'}>
                  {p.slug === mine && p.reason ? 'Отклонено · ' + p.reason : 'На модерации'}
                </strong>
              )}
            </article>
          ))}
          {!feed.posts.length && (
            <div className="blank">
              <MessageCircle />
              <h3>{profile ? 'Здесь пока нет публикаций.' : 'Первый пост может быть вашим'}</h3>
              {!profile && (
                <>
                  <p>
                    Расскажите о ремонте, который выручит другого водителя. После модерации история
                    появится в ленте.
                  </p>
                  <button className="text-button" onClick={() => go('community')}>
                    Найти водителей <ArrowRight size={16} />
                  </button>
                </>
              )}
            </div>
          )}
          {more && (
            <button
              className="btn secondary"
              onClick={() => visit(profile?.slug, feed.posts.at(-1)?.id)}
            >
              Ещё истории
            </button>
          )}
        </>
      ) : (
        !failure && <p>Загружаем ленту…</p>
      )}
    </div>
  )
}
