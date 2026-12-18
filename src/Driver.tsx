import { useEffect, type FormEvent, useState, useRef } from 'react'
import { ArrowUpRight, BadgeCheck, CreatorMark, DeveloperMark, VideoMark, Camera, Pencil, UserRound, UserRoundPlus, X } from './BrandIcons.tsx'
import { reserved } from './aliases.ts'
import { useApp } from './context.ts'
import { Actions, Field, number, read } from './EntryForm.tsx'
import { createPortal } from 'react-dom'
import { pagesBuild } from './runtime.ts'
import { legal } from './Preferences.tsx'
import { resizePhoto } from './photo.ts'

export function Creator() {
  const handle=useCreatorHandle()
  return (
    <a
      className="creator"
      href={"https://youtube.com/@"+handle}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={"Создатель AutoZar1x — @"+handle+" на YouTube"}
    >
      <span>Создатель AutoZar1x</span>
      <svg aria-hidden="true" width="22" height="16" viewBox="0 0 22 16">
        <rect x="0" y=".3" width="22" height="15.4" rx="4.5" fill="#ff0033" />
        <path d="M9 4.5 15 8 9 11.5Z" fill="#fff" />
      </svg>
      <b>@{handle}</b>
      <ArrowUpRight aria-hidden="true" size={15} />
    </a>
  )
}

export function Avatar({ name, photo }: { name?: string; photo?: string }) {
  const initials = name
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('')
    .toUpperCase()
  return (
    <span className={'driver-avatar' + (initials ? ' personal' : '')} aria-hidden="true">
      {photo ? <img src={photo} alt="" /> : initials || <UserRound size={20} />}
    </span>
  )
}

export function useCreatorHandle(){const [handle,setHandle]=useState('zarix_pro');useEffect(()=>{let active=true;const load=()=>{if(pagesBuild)void import('./cloud.ts').then(c=>c.creatorHandle()).then(h=>{if(active)setHandle(h)}).catch(()=>{})};load();window.addEventListener('az-creator-link',load);return()=>{active=false;window.removeEventListener('az-creator-link',load)}},[]);return handle}
export function CreatorLinkSettings(){const {user,run,toast,busy}=useApp();const handle=useCreatorHandle();const [value,setValue]=useState(handle);useEffect(()=>setValue(handle),[handle]);if(!user?.owner||!pagesBuild)return null;return <form className="stack az-creator-setting" onSubmit={e=>{e.preventDefault();void run(async()=>{await (await import('./cloud.ts')).experience('creatorLink',{handle:value.trim().replace(/^@/,'')});window.dispatchEvent(new Event('az-creator-link'));toast('Ссылка YouTube обновлена')})}}><h3>Канал YouTube создателя</h3><Field title="Имя канала после @"><input value={value} onChange={e=>setValue(e.target.value)} required maxLength={31} placeholder="zarix_pro"/></Field><small>Это ссылка в подписи создателя на всём сайте. ID официального аккаунта AutoZar1x остаётся защищённым.</small><button className="btn secondary full" disabled={busy}>Сохранить ссылку</button></form>}
export function Verified({size=20,kind='account'}:{size?:number;kind?:'account'|'news'}) {
 const [pos,setPos]=useState<{left:number;top:number;host:HTMLElement}|null>(null);const anchor=useRef<HTMLSpanElement>(null);const tip=useRef<HTMLDivElement>(null)
 useEffect(()=>{if(!pos)return;const close=(e:Event)=>{if(!anchor.current?.contains(e.target as Node)&&!tip.current?.contains(e.target as Node))setPos(null)};const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setPos(null)};const clear=()=>setPos(null);document.addEventListener('pointerdown',close,true);document.addEventListener('keydown',key);window.addEventListener('resize',clear);window.addEventListener('scroll',clear,true);return()=>{document.removeEventListener('pointerdown',close,true);document.removeEventListener('keydown',key);window.removeEventListener('resize',clear);window.removeEventListener('scroll',clear,true)}},[pos])
 function toggle(){const a=anchor.current;if(!a)return;const r=a.getBoundingClientRect();setPos(old=>old?null:{left:Math.max(8,Math.min(innerWidth-254,r.left+r.width/2-120)),top:r.bottom+82>innerHeight?r.top-74:r.bottom+8,host:a.closest('dialog')||document.body})}
 return <span ref={anchor} role="button" tabIndex={0} className="az-verify-trigger" data-verified="true" aria-label={kind==='news'?'Официальная новость AutoZar1x':'Официальный аккаунт AutoZar1x'} aria-expanded={!!pos} onClick={e=>{e.preventDefault();e.stopPropagation();toggle()}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();toggle()}}}><BadgeCheck size={size} className="az-verified" aria-hidden="true"/>{pos&&createPortal(<div ref={tip} role="status" className="az-verify-pop" style={{left:pos.left,top:Math.max(8,pos.top)}} onClick={e=>e.stopPropagation()}><b>{kind==='news'?'Официальная новость AutoZar1x':'Официальный аккаунт AutoZar1x'}</b><small>{kind==='news'?'Проверенная новость':'Проверенный аккаунт проекта'}</small></div>,pos.host)}</span>
}
export function CreatorBadges(){return <div className="az-creator-badges"><span className="az-badge-creator"><CreatorMark size={17}/> Создатель AutoZar1x</span><span className="az-badge-dev"><DeveloperMark size={17}/> Разработчик</span><span className="az-badge-youtube"><VideoMark size={17}/> Ютубер</span></div>}
export function ProfileSummary() {
  const {
    garage: { profile },
    user,
    open,
  } = useApp()
  const [publicId, setPublicId] = useState('')
  useEffect(() => {
    setPublicId('')
    if (!user || !pagesBuild) return
    let active = true
    void import('./cloud.ts').then(c => c.social<{ mine?: string }>('privacy'))
      .then(r => { if (active) setPublicId(r.mine || '') }).catch(() => {})
    return () => { active = false }
  }, [user?.id])
  const name = profile?.name ?? (user?.id ? undefined : user?.name)
  const details = [
    profile?.city,
    profile?.drivingSince ? 'За рулём с ' + profile.drivingSince + ' г.' : null,
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <div className="driver-summary">
      <Avatar name={name} photo={profile?.avatar} />
      <div>
        <h3>
          <span className="az-name-label">{name || (user ? 'Водитель' : 'Гость')}{user?.owner && <Verified size={15}/>}</span>
        </h3>
        {user?.owner&&<><small className="az-verified-sender"><Verified size={15}/> Официальный аккаунт AutoZar1x</small><CreatorBadges/></>}
        {publicId && <small translate="no">ID: @{user?.owner ? 'Zar1x' : publicId}</small>}
        {details && <small>{details}</small>}
        {user && (
          <small>
            {(user.id && localStorage.getItem('az-mask-' + user.id)) ||
              user.email ||
              'Личный гараж в облаке'}
          </small>
        )}
        <button className="text-button" onClick={() => open({ type: 'editProfile', editing: !!name })}>
          {name ? <Pencil size={15} /> : <UserRoundPlus size={17} />}
          {name ? 'Изменить профиль' : 'Создать профиль'}
        </button>
      </div>
    </div>
  )
}

export function DriverForm() {
  const { garage, user, day, save, open, toast } = useApp()
  const { profile } = garage
  const [name, setName] = useState(profile?.name ?? (user?.id ? undefined : user?.name) ?? '')
  const [avatar, setAvatar] = useState(profile?.avatar)
  const [shared, share] = useState(false)
  const [published, setPublished] = useState<boolean>()
  const [identity, setIdentity] = useState<{ slug: string; nickname: string; bio: string; cars: { name: string; past: boolean }[] } | null>()
  const [slug, setSlug] = useState('')
  const [identityError, setIdentityError] = useState(false)
  const [savingIdentity, setSavingIdentity] = useState(false)
  const cloudProfile = !!user && pagesBuild
  useEffect(() => {
    if (user && pagesBuild)
      void import('./cloud.ts')
        .then((c) => c.social<{ mine?: string; photo: boolean }>('privacy'))
        .then(async (d) => {
          setPublished(d.photo)
          share(d.photo)
          if (!d.mine) {
            setIdentity(null)
            return
          }
          const cloud = await import('./cloud.ts')
          const result = await cloud.social<{ profile: NonNullable<typeof identity> }>('feed', { slug: d.mine })
          if (!result.profile) throw Error('profile')
          setIdentity(result.profile)
          setSlug(result.profile.slug)
          if (!profile?.name) setName(result.profile.nickname)
        })
        .catch(() => setIdentityError(true))
  }, [user?.id])
  const [uploading, setUploading] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (uploading || savingIdentity) return
    const fd = new FormData(e.currentTarget)
    const next = {
      name: name.trim(),
      city: read(fd, 'city') || undefined,
      drivingSince: number(fd, 'drivingSince'),
      avatar,
    }
    if (!user?.owner && reserved(next.name)) return toast('Имя недоступно. Выберите другой ник.')
    if (!next.name) return toast('Укажите имя или ник.')
    if (cloudProfile) {
      if (identity === undefined) return toast('Не удалось загрузить ID. Откройте редактор повторно.')
      const handle = slug.trim().replace(/^@/, '').toLowerCase()
      if (!/^[a-z0-9_]{3,24}$/.test(handle)) return toast('ID: от 3 до 24 латинских букв, цифр или _.')
      if (!identity && !fd.has('sharing')) return toast('Подтвердите публикацию ID и имени.')
      if (next.name.length > 42) return toast('Имя должно содержать не более 42 символов.')
      setSavingIdentity(true)
      try {
        if (!identity || handle !== identity.slug || next.name !== identity.nickname) {
          const cloud = await import('./cloud.ts')
          await cloud.social('save', {
            slug: handle, nickname: next.name, bio: identity?.bio || '', cars: identity?.cars || [], agree: 'yes',
          })
          setIdentity({ slug: handle, nickname: next.name, bio: identity?.bio || '', cars: identity?.cars || [] })
          setSlug(handle)
        }
      } catch (error) {
        toast(error instanceof Error ? error.message : 'Не удалось сохранить ID. Повторите попытку.')
        return
      } finally {
        setSavingIdentity(false)
      }
    }
    if (await save({ ...garage, profile: next }, 'Профиль сохранён')) {
      if (published !== undefined && (published !== shared || avatar !== profile?.avatar)) {
        try {
          await (
            await import('./cloud.ts')
          ).social('picture', { photo: shared && avatar ? avatar : null, share: 'yes' })
        } catch {
          toast('Профиль сохранён. Проверьте фото в настройках конфиденциальности.')
          return
        }
      }
      open({ type: 'profile' })
    }
  }
  function clear() {
    open({
      type: 'confirm',
      title: 'Убрать данные профиля?',
      description:
        'Имя профиля, фото, город и год начала вождения будут удалены. Автомобили, журнал и напоминания сохранятся.' +
        (user && !user.id ? ' В профиле останется имя из аккаунта.' : ''),
      action: async () => {
        if (pagesBuild && user)
          try {
            const cloud = await import('./cloud.ts')
            if ((await cloud.social<{ photo: boolean }>('privacy')).photo)
              await cloud.social('picture', { photo: null })
          } catch {
            return toast('Не удалось убрать публичное фото. Повторите позже.')
          }
        await save({ ...garage, profile: undefined }, 'Данные профиля удалены')
      },
    })
  }
  return (
    <form onSubmit={submit} className="driver-form">
      <div className="stack">
        <div className="photo-input">
          <Avatar name={name} photo={avatar} />
          <div>
            <label className="btn secondary">
              <Camera size={17} />
              {uploading ? 'Загрузка…' : avatar ? 'Изменить фото' : 'Добавить фото'}
              <input
                type="file"
                aria-label="Фото профиля"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploading}
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  setUploading(true)
                  try {
                    setAvatar(await resizePhoto(file, 'avatar'))
                  } catch {
                    toast('Выберите фото в JPG, PNG или WebP до 15 МБ.')
                  } finally {
                    setUploading(false)
                  }
                }}
              />
            </label>
            {avatar && (
              <button
                type="button"
                className="text-button"
                onClick={() => setAvatar(undefined)}
                disabled={uploading}
              >
                <X size={14} />
                Убрать фото
              </button>
            )}
          </div>
        </div>
        {avatar && published !== undefined && (
          <label className="share-check">
            <input type="checkbox" checked={shared} onChange={(e) => share(e.target.checked)} />
            <span>
              Показывать фото всем участникам.{' '}
              <a target="_blank" rel="noreferrer" href={legal('sharing')}>
                Согласие на публикацию
              </a>
            </span>
          </label>
        )}
        {cloudProfile && (
          <Field title="Уникальный ID">
            <input name="slug" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/^@/, ''))}
              minLength={3} maxLength={24} pattern="[a-z0-9_]{3,24}" autoCapitalize="none"
              autoCorrect="off" spellCheck={false} placeholder="Например, motorist_77"
              required readOnly={!!user?.owner} disabled={identity === undefined} />
            <small>{identityError ? 'Не удалось загрузить профиль. Откройте редактор повторно.' : identity === undefined ? 'Загрузка ID…' : 'От 3 до 24 латинских букв, цифр или _. ID должен быть уникальным.'}</small>
            <small>{user?.owner ? 'ID владельца зарезервирован.' : 'ID можно менять только один раз в год.'}</small>
          </Field>
        )}
        <Field title="Имя или ник">
          <input
            name="name"
            required
            maxLength={cloudProfile ? 42 : 48}
            value={name}
            autoComplete="nickname"
            onChange={(e) => setName(e.target.value)}
            placeholder="Как к вам обращаться?"
          />
          {user && pagesBuild && (
            <small>Ник уникален. Для проверки занятости сохраняется его хеш.</small>
          )}
        </Field>
        {cloudProfile && identity === null && <label className="share-check">
          <input type="checkbox" name="sharing" required />
          <span>Разрешаю публикацию ID и имени по <a href={legal('sharing')} target="_blank" rel="noreferrer">условиям сообщества</a>.</span>
        </label>}
        <Field title="Город">
          <input
            name="city"
            autoComplete="address-level2"
            defaultValue={profile?.city}
            maxLength={64}
            placeholder="Необязательно"
          />
        </Field>
        <Field title="За рулём с какого года">
          <input
            name="drivingSince"
            type="number"
            inputMode="numeric"
            min="1900"
            max={day.slice(0, 4)}
            placeholder="Необязательно"
            defaultValue={profile?.drivingSince}
          />
        </Field>
        <small>
          {user
            ? 'Профиль сохранится в вашем аккаунте.'
            : 'Профиль хранится в этом браузере вместе с гаражом.'}
        </small>
      </div>
      <Actions label="Сохранить профиль" disabled={uploading || savingIdentity || (cloudProfile && identity === undefined)} remove={profile ? clear : undefined} />
    </form>
  )
}
