import { type Entry, type Garage, type Kind, shift, demoId } from '../shared/model.ts'

export function example(day: string): Garage {
  const date = (ago: number) => shift(day, -ago)
  const entries: Entry[] = []
  function add(
    ago: number,
    km: number,
    kind: Kind,
    title: string,
    cost: number,
    place = '',
    note = '',
    liters?: number,
  ) {
    entries.push({
      id: 'sample-' + entries.length,
      kind,
      date: date(ago),
      km,
      title,
      cost,
      place,
      note,
      liters,
      full: liters != null,
      important: cost >= 15000,
    })
  }
  function fill(ago: number, km: number, liters: number, cost: number) {
    add(ago, km, 'fuel', 'Заправка АИ-95', cost, 'Лукойл', 'До полного бака', liters)
  }
  fill(0, 84250, 42, 2850)
  add(2, 84130, 'wash', 'Комплексная мойка', 1200, 'Detailing Lab')
  add(
    5,
    83950,
    'service',
    'Замена воздушного фильтра',
    3400,
    'Автосервис',
    'Установлен новый фильтр двигателя',
  )
  fill(9, 83750, 32.8, 2200)
  add(15, 83520, 'tires', 'Шиномонтаж и балансировка', 6500, 'Шинный центр')
  fill(19, 83350, 29.36, 2000)
  add(27, 83070, 'parking', 'Парковка', 300)
  add(29, 83010, 'mileage', 'Обновление пробега', 0)
  fill(31, 83000, 35, 2350)
  add(36, 82750, 'wash', 'Мойка кузова', 1000)
  fill(40, 82600, 44, 2960)
  add(45, 82320, 'repair', 'Ремонт подвески', 16300, 'Автосервис', 'Замена стоек стабилизатора и втулок')
  fill(54, 82100, 39.6, 2600)
  fill(61, 81650, 46, 3035)
  fill(72, 81150, 34.6, 2310)
  fill(85, 80700, 39.5, 2620)
  fill(94, 80250, 36, 2340)
  add(98, 80100, 'wash', 'Комплексная мойка', 1100)
  fill(108, 79800, 42.5, 2760)
  fill(116, 79300, 35.2, 2290)
  fill(130, 78900, 41.3, 2680)
  add(140, 78500, 'insurance', 'Полис ОСАГО', 10315)
  fill(146, 78400, 44, 2860)
  fill(154, 77900, 35.1, 2280)
  fill(169, 77500, 38.5, 2500)
  fill(183, 77000, 45.4, 2910)
  add(193, 76500, 'repair', 'Замена тормозных дисков', 21800)
  fill(194, 76450, 39.5, 2560)
  fill(203, 76000, 40.7, 2600)
  add(215, 75500, 'service', 'Замена масла и фильтра', 9840, 'Автосервис', 'Моторное масло 5W-30, 5 л')
  fill(218, 75300, 45, 2790)
  return {
    selected: demoId,
    cars: [
      {
        id: demoId,
        name: 'BMW 320i',
        year: 2022,
        engine: '2.0 л',
        power: 184,
        fuel: 'Бензин',
        plate: 'А 320 МР 77',
        vin: '',
        condition: 'ok',
        details: '',
        entries,
        tasks: [
          {
            id: 'oil',
            title: 'Замена масла и фильтра',
            dueKm: 85500,
            intervalKm: 10000,
            dueDate: date(-150),
            intervalMonths: 12,
            startKm: 75500,
            startDate: date(215),
            budget: 9800,
            note: 'Моторное масло и масляный фильтр',
          },
          {
            id: 'brakes',
            title: 'Замена тормозных колодок',
            dueKm: 88000,
            startKm: 76500,
            startDate: date(193),
            budget: 12500,
            note: 'Передняя ось',
          },
          {
            id: 'filter',
            title: 'Замена салонного фильтра',
            dueKm: 90000,
            intervalKm: 10000,
            startKm: 80000,
            startDate: date(100),
            budget: 2400,
            note: '',
          },
          {
            id: 'osago',
            title: 'Продление ОСАГО',
            dueDate: date(-225),
            intervalMonths: 12,
            startKm: 78500,
            startDate: date(140),
            budget: 10500,
            note: '',
          },
        ],
      },
    ],
  }
}
