import { type FormEvent, useState } from 'react'
import { ArrowUpRight, Camera, Pencil, UserRound, UserRoundPlus, X } from 'lucide-react'
import { useApp } from './context.ts'
import { Actions, Field, number, read } from './EntryForm.tsx'
import { resizePhoto } from './photo.ts'

export function Creator() {
  return (
    <a
      className="creator"
      href="https://youtube.com/@zarix_pro?si=jyfzdo8BPskD7wIH"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Создатель AutoZar1x — @zarix_pro на YouTube"
    >
      <span>Создатель AutoZar1x</span>
      <svg aria-hidden="true" width="22" height="16" viewBox="0 0 22 16">
        <rect x="0" y=".3" width="22" height="15.4" rx="4.5" fill="#ff0033" />
        <path d="M9 4.5 15 8 9 11.5Z" fill="#fff" />
      </svg>
      <b>@zarix_pro</b>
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

export function ProfileSummary() {
  const {
    garage: { profile },
    user,
    open,
  } = useApp()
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
        <h3>{name || (user ? 'Водитель' : 'Гость')}</h3>
        {details && <small>{details}</small>}
        {user && <small>{user.email || 'Личный гараж в облаке'}</small>}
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
  const [uploading, setUploading] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (uploading) return
    const fd = new FormData(e.currentTarget)
    const next = {
      name: name.trim(),
      city: read(fd, 'city') || undefined,
      drivingSince: number(fd, 'drivingSince'),
      avatar,
    }
    if (!next.name) return toast('Укажите имя или ник.')
    if (await save({ ...garage, profile: next }, 'Профиль сохранён')) open({ type: 'profile' })
  }
  function clear() {
    open({
      type: 'confirm',
      title: 'Убрать данные профиля?',
      description:
        'Имя профиля, фото, город и год начала вождения будут удалены. Автомобили, журнал и напоминания сохранятся.' +
        (user && !user.id ? ' В профиле останется имя из аккаунта.' : ''),
      action: () => save({ ...garage, profile: undefined }, 'Данные профиля удалены'),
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
        <Field title="Имя или ник">
          <input
            name="name"
            required
            maxLength={48}
            value={name}
            autoComplete="nickname"
            onChange={(e) => setName(e.target.value)}
            placeholder="Как к вам обращаться?"
          />
        </Field>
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
      <Actions label="Сохранить профиль" disabled={uploading} remove={profile ? clear : undefined} />
    </form>
  )
}
