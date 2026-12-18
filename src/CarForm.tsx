import { useState, type FormEvent } from 'react'
import { Camera, X } from './BrandIcons.tsx'
import { conditions, demoId, uid, type Car, type Entry } from '../shared/model.ts'
import { useApp } from './context.ts'
import { Field, Actions, Notes, number, read } from './EntryForm.tsx'
import { usePicker } from './CarPicker.tsx'
import { resizePhoto } from './photo.ts'

export function CarForm({ vehicle: c }: { vehicle?: Car }) {
  const { garage, save, open, toast, day, car: active } = useApp()
  const [photo, setPhoto] = useState(c?.photo)
  const [busy, setBusy] = useState(false)
  const picker = usePicker(c, photo)
  const replaces = !c && active?.id === demoId
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (picker.issue) return toast(picker.issue)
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
      ...picker.choice,
      plate: read(fd, 'plate').toUpperCase(),
      year: number(fd, 'year')!,
      power: number(fd, 'power'),
      engine: read(fd, 'engine'),
      vin: read(fd, 'vin').toUpperCase(),
      condition: read(fd, 'condition') as Car['condition'],
      fuel: read(fd, 'fuel'),
      photo,
      details: read(fd, 'note'),
      monthlyBudget: c?.monthlyBudget,
      entries: c?.entries ?? [start],
      tasks: c?.tasks ?? [],
    }
    if (!car.name) return toast('Укажите марку и модель.')
    const cars = c
      ? garage.cars.map((v) => (v.id === c.id ? car : v))
      : [...garage.cars.filter((v) => v.id !== demoId), car]
    void save(
      { ...garage, selected: c ? garage.selected : car.id, cars },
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
          {
            ...garage,
            cars,
            selected: c!.id === garage.selected ? (cars[0]?.id ?? '') : garage.selected,
          },
          'Автомобиль удалён',
        ),
    })
  }
  return (
    <form onSubmit={submit}>
      {replaces && (
        <p className="hint">
          Ваш автомобиль заменит демо-автомобиль вместе с его записями и напоминаниями. Ваш журнал
          начнётся с нуля.
        </p>
      )}
      {c?.id === demoId && (
        <p className="hint">
          Вы редактируете демо-автомобиль. Для чистого журнала добавьте свой автомобиль в гараже.
        </p>
      )}
      <div className="form-grid car-fields">
        {picker.fields}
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
                e.target.value = ''
                if (file) {
                  setBusy(true)
                  try {
                    setPhoto(await resizePhoto(file, 'car'))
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
        disabled={busy || picker.loading}
      />
    </form>
  )
}
