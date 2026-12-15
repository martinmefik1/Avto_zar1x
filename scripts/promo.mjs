import { issue } from '../server/promo.ts'
const [plan, days = '30', count = '1'] = process.argv.slice(2)
console.log(issue(plan, Number(days), Number(count)))
