import {
  average,
  daysBetween,
  mileage,
  recent,
  schedule,
  shift,
  tanks,
  total,
  type Car,
} from './model.ts'

export function budgetSummary(car: Car, day: string, limit = car.monthlyBudget) {
  const start = day.slice(0, 7) + '-01'
  const daysLeft = daysBetween(day, shift(start, 0, 1))
  const spent = total(car.entries.filter((e) => e.date >= start && e.date <= day))
  const left = Math.round(((limit || 0) - spent) * 100) / 100
  return {
    spent,
    daysLeft,
    left,
    perDay: Math.max(0, Math.floor(Math.round(left * 100) / daysLeft) / 100),
    percent: limit ? Math.floor((spent * 100) / limit) : 0,
  }
}

export function fuelDefaults(car: Car) {
  const rate = average(tanks(car.entries))
  const last = car.entries.filter((e) => e.kind === 'fuel' && e.liters && e.cost > 0).sort(recent)[0]
  return {
    rate: rate ? +rate.toFixed(2) : undefined,
    price: last ? +(last.cost / last.liters!).toFixed(2) : undefined,
  }
}

export function tripPlan(
  car: Car,
  day: string,
  input: {
    km: number
    rate: number
    price: number
    extras: number
    people: number
    end: string
  },
) {
  const { km, rate, price, extras, people, end } = input
  const endKm = mileage(car) + km
  const due = schedule(car, day).filter((s) => s.km <= km || (s.task.dueDate && s.task.dueDate <= end))
  const serviceBudget = due.reduce((sum, s) => sum + s.task.budget, 0)
  const liters = (km * rate) / 100
  const cost = Math.round((liters * price + extras) * 100) / 100
  return { due, endKm, serviceBudget, liters, cost, share: Math.round((cost * 100) / people) / 100 }
}

// Explicit allowlist. No owner, contact details, VIN, registration, address, notes or photos.
export function serviceBook(car: Car, prices: boolean) {
  const entries = car.entries.filter((e) => ['service', 'repair', 'tires'].includes(e.kind)).sort(recent)
  return {
    name: car.name,
    year: car.year,
    km: mileage(car),
    work: entries.map((e) => ({
      date: e.date,
      title: e.title,
      km: e.km,
      cost: prices ? e.cost : undefined,
    })),
  }
}
