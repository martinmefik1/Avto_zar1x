import { useState, type FormEvent } from 'react'
import { Camera, X } from 'lucide-react'
import { conditions, demoId, uid, type Car, type Entry } from '../shared/model.ts'
import { useApp } from './context.ts'
import { Field, Actions, Notes, number, read } from './EntryForm.tsx'

async function resize(file: File) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 15_000_000) throw Error()
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const ratio = Math.min(1, 1600 / bitmap.width, 1000 / bitmap.height)
    canvas.width = bitmap.width * ratio
    canvas.height = bitmap.height * ratio
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.86, 0.7, 0.5, 0.3]) {
      const url = canvas.toDataURL('image/webp', quality)
      if (url.length < 380000) return url
    }
    throw Error()
  } finally {
    bitmap.close()
  }
}

export function CarForm({ vehicle: c }: { vehicle?: Car }) {
  const { garage, save, open, toast, day } = useApp()
  const [photo, setPhoto] = useState(c?.photo)
  const [busy, setBusy] = useState(false)
  const replaces = !c && garage.cars.some((v) => v.id === demoId)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fd = new FormData(event.currentTarget)
    const start: Entry = {
      id: uid(),
      date: day,
      km: number(fd, 'km'),
      title: 'Начальный пробег',
      cost: 0,
      kind: 'mileage',
      note: '',
      place: '',
      important: false,
    }
    const car: Car = {
      id: c?.id ?? uid(),
      name: read(fd, 'name'),
      plate: read(fd, 'plate').toUpperCase(),
      year: number(fd, 'year')!,
      power: number(fd, 'power'),
      engine: read(fd, 'engine'),
      vin: read(fd, 'vin').toUpperCase(),
      condition: read(fd, 'condition') as Car['condition'],
      fuel: read(fd, 'fuel'),
      photo,
      details: read(fd, 'note'),
      entries: c?.entries ?? [start],
      tasks: c?.tasks ?? [],
    }
    if (!car.name) return toast('Укажите марку и модель.')
    const cars = c
      ? garage.cars.map((v) => (v.id === c.id ? car : v))
      : [...garage.cars.filter((v) => v.id !== demoId), car]
    void save(
      { selected: c ? garage.selected : car.id, cars },
      c ? 'Автомобиль обновлён' : 'Автомобиль добавлен',
    )
  }
  function remove() {
    const cars = garage.cars.filter((v) => v.id !== c!.id)
    open({
      type: 'confirm',
      title: 'Удалить автомобиль?',
      description:
        'Автомобиль ' +
        c!.name +
        ', все его записи и напоминания будут удалены без возможности восстановления.',
      action: () =>
        save(
          { cars, selected: c!.id === garage.selected ? (cars[0]?.id ?? '') : garage.selected },
          'Автомобиль удалён',
        ),
    })
  }
  return (
    <form onSubmit={submit}>
      {replaces && (
        <p className="hint">
          Свой автомобиль заменит демонстрационный BMW вместе с его записями и напоминаниями. Ваш журнал
          начнётся с нуля.
        </p>
      )}
      {c?.id === demoId && (
        <p className="hint">
          Вы редактируете пример с историей BMW. Для чистого журнала добавьте свой автомобиль в гараже.
        </p>
      )}
      <div className="form-grid">
        <div className="photo-input wide">
          {photo && <img src={photo} alt="Выбранное фото" />}
          <label className="btn secondary">
            <Camera size={18} />
            {busy ? 'Обработка…' : photo ? 'Заменить фото' : 'Загрузить фото'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              aria-label="Фото автомобиля"
              disabled={busy}
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (file) {
                  setBusy(true)
                  try {
                    setPhoto(await resize(file))
                  } catch {
                    toast('Выберите фото в JPG, WebP или PNG до 15 МБ.')
                  } finally {
                    setBusy(false)
                  }
                }
              }}
            />
          </label>
          {photo && (
            <button
              type="button"
              className="btn danger"
              onClick={() => setPhoto(undefined)}
              aria-label="Убрать фото"
            >
              <X size={16} />
            </button>
          )}
        </div>
        <Field title="Марка и модель" wide>
          <input
            required
            name="name"
            maxLength={48}
            placeholder="Например, Toyota Camry"
            defaultValue={c?.name}
          />
        </Field>
        <Field title="Год выпуска">
          <input
            required
            type="number"
            name="year"
            min={1886}
            max={+day.slice(0, 4) + 1}
            placeholder="2022"
            defaultValue={c?.year}
          />
        </Field>
        {!c && (
          <Field title="Текущий пробег, км">
            <input required type="number" name="km" min={0} max={9999999} placeholder="0" />
          </Field>
        )}
        <Field title="Госномер">
          <input name="plate" maxLength={16} placeholder="А 123 ВС 77" defaultValue={c?.plate} />
        </Field>
        <Field title="Двигатель">
          <input name="engine" maxLength={28} placeholder="2.0 л" defaultValue={c?.engine} />
        </Field>
        <Field title="Мощность, л.с.">
          <input
            name="power"
            type="number"
            min={1}
            max={10000}
            placeholder="184"
            defaultValue={c?.power}
          />
        </Field>
        <Field title="Топливо">
          <select name="fuel" defaultValue={c?.fuel || 'Бензин'}>
            {['Бензин', 'Дизель', 'Газ', 'Гибрид', 'Электричество', 'Другое'].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </Field>
        <Field title="Состояние">
          <select name="condition" defaultValue={c?.condition}>
            {Object.entries(conditions).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </Field>
        <Field title="VIN" wide={!!c}>
          <input name="vin" defaultValue={c?.vin} maxLength={30} placeholder="Необязательно" />
        </Field>
        <Notes value={c?.details} hint="Комплектация, неисправности, детали" />
      </div>
      <Actions
        remove={c ? remove : undefined}
        label={c ? 'Сохранить изменения' : 'Добавить автомобиль'}
        disabled={busy}
      />
    </form>
  )
}
