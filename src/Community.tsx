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
type Person = { slug: string; nickname: string }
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
type Comment = { id: number; content: string; created_at: string; slug: string; removable: boolean }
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
                @{c.slug}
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
              <p>{c.content}</p>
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
  const [cars, set] = useState(initial?.cars || [])
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget),
      slug = read(fd, 'slug').toLowerCase()
    void run(async () => {
      await call('save', { slug, nickname: read(fd, 'nickname'), bio: read(fd, 'bio'), cars })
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
        <small>Латинские буквы, цифры и _. Регистр не учитывается.</small>
      </Field>
      <Field title="Имя или псевдоним">
        <input name="nickname" required maxLength={42} defaultValue={initial?.nickname} />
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
                  open({ type: 'profile' })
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
export function Community() {
  const { user, plan, open, run, busy, toast } = useApp()
  const [feed, set] = useState<Feed>()
  const [mode, show] = useState<'feed' | 'edit' | 'post' | 'search'>('feed')
  const [people, found] = useState<Person[]>()
  const [more, setMore] = useState(false)
  const [qty, used] = useState(0)
  const [failure, setError] = useState('')
  const seq = useRef(0)
  const root = useRef<HTMLDivElement>(null)
  function top() {
    root.current?.closest('dialog')?.scrollTo(0, 0)
  }
  async function visit(slug?: string, before?: number) {
    const n = ++seq.current
    setError('')
    try {
      const next = await call<Feed>('feed', { slug, before })
      if (n !== seq.current) return
      setMore(next.posts.length === 10)
      set((old) => (before && old ? { ...next, posts: [...old.posts, ...next.posts] } : next))
      show('feed')
      if (!before) top()
    } catch (e) {
      if (n === seq.current) setError(e instanceof Error ? e.message : 'Лента недоступна')
    }
  }
  useEffect(() => {
    if (user) void visit()
    return () => {
      seq.current++
    }
  }, [user?.id])
  if (!user)
    return (
      <div className="stack">
        <UsersRound size={32} className="lime" />
        <h3>Опыт других водителей</h3>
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
    if (mine) return true
    show('edit')
    top()
    return false
  }
  function write() {
    if (plan === 'Free') return open({ type: 'pro', tier: 'Go' })
    if (!setup()) return
    void run(async () => {
      const q = await call<{ count: number; tier: string }>('quota')
      used(q.count)
      if (q.tier === 'Go' && q.count >= 5) {
        toast(
          'Вы отправили 5 постов за этот месяц. Следующий доступен с начала месяца по Москве или в Pro.',
        )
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
      <div className="auth-tabs">
        <button onClick={() => visit()} aria-pressed={mode === 'feed' && !profile}>
          Лента
        </button>
        <button
          aria-pressed={mode === 'search'}
          onClick={() => {
            show('search')
            found(undefined)
          }}
        >
          Поиск
        </button>
        <button
          aria-pressed={mode === 'edit' || (mode === 'feed' && !!mine && mine === profile?.slug)}
          onClick={() => {
            if (setup()) void visit(mine!)
          }}
        >
          Мой профиль
        </button>
      </div>
      {failure && <p role="alert">{failure}</p>}
      {mode === 'edit' ? (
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
          {people?.map((p) => (
            <button className="tool-row" key={p.slug} onClick={() => visit(p.slug)}>
              <span>
                <b>{p.nickname}</b>
                <small>@{p.slug}</small>
              </span>
              <ArrowRight size={16} />
            </button>
          ))}
          {people?.length === 0 && <p>Водителей с таким ID нет.</p>}
        </>
      ) : mode === 'post' ? (
        <form className="stack" onSubmit={post}>
          <h3>История ремонта</h3>
          <p className="hint">
            {plan === 'Go'
              ? 'Отправлено за месяц по Москве — ' + qty + ' из 5. Каждая отправка учитывается.'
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
              <span className="slug">@{profile.slug}</span>
              <h3>{profile.nickname}</h3>
              <p>{profile.bio}</p>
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
              Написать пост {plan === 'Free' ? '· Go / Pro' : ''}
            </button>
          )}
          {feed.posts.map((p) => (
            <article className="story" key={p.id}>
              <button className="slug" onClick={() => visit(p.slug)}>
                @{p.slug}
              </button>{' '}
              <small>{stamp(p.created_at)}</small>
              <h3>{p.title}</h3>
              <b>Проблема</b>
              <p>{p.problem}</p>
              <b>Решение</b>
              <p>{p.solution}</p>
              {p.state === 'approved' ? (
                <Thread post={p} visit={visit} setup={setup} />
              ) : (
                <strong className={p.reason ? 'red' : 'lime'}>
                  {p.reason ? 'Отклонено · ' + p.reason : 'На модерации'}
                </strong>
              )}
            </article>
          ))}
          {!feed.posts.length && (
            <p className="hint">
              {profile
                ? 'Здесь пока нет публикаций.'
                : 'Первый пост появится здесь после модерации. Пока можно найти знакомых по ID.'}
            </p>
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
