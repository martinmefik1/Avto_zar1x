import {useEffect,useState} from 'react'
import {staff} from './cloud.ts'
export const titles:Record<string,string>={helper:'Оператор',admin:'Старший оператор',manager:'Руководитель',owner:'Владелец',coder:'Бывшая роль'}
export type Pending={assignment:string;role:string;terms:string;version:string}
export function askStaff(text:string){
 return new Promise<boolean>(resolve=>{
  const d=document.createElement('dialog'),heading=document.createElement('h2'),body=document.createElement('p'),buttons=document.createElement('footer')
  d.className='az-approval';heading.textContent='Подтвердите действие';body.textContent=text
  for(const [name,value] of [['Отмена','cancel'],['Подтвердить','yes']]){
   const b=document.createElement('button');b.type='button';b.textContent=name;b.className='btn '+(value==='yes'?'primary':'secondary');b.onclick=()=>d.close(value);buttons.append(b)
  }
  d.onclose=()=>{d.remove();resolve(d.returnValue==='yes')}
  d.append(heading,body,buttons);document.body.append(d);d.showModal()
 })
}
type Signed=Pending&{uid:string;slug?:string;accepted_at:string}
export function Agreements(){
 const [list,set]=useState<Signed[]>(),[error,fail]=useState('')
 useEffect(()=>{void staff<{rows:Signed[]}>('agreements').then(x=>set(x.rows)).catch(e=>fail(e.message))},[])
 return <section className="stack"><h3>Принятые соглашения</h3>{error||(!list?'Загрузка…':!list.length?'Пока нет принятых соглашений.':list.map(x=><details key={x.assignment} className="az-staff-card"><summary>{x.slug?'@'+x.slug:x.uid} · {titles[x.role]} · {new Date(x.accepted_at).toLocaleString('ru-RU')}</summary><p>ID {x.uid} · Версия {x.version}</p><p>{x.terms}</p></details>))}</section>
}
export function Guide(){
 return <section className="az-staff-library">{[
 ['Вход и доступ','Войдите в свой аккаунт и пять раз нажмите логотип. При назначении по ID прочитайте и примите соглашение. Если получили приглашение, вставьте код в поле «Код сотрудника». При смене должности соглашение принимается заново.'],
 ['Обращения','Выберите активное обращение и нажмите «Принять». Enter отправляет сообщение, Shift + Enter добавляет строку. Перед завершением уточните, решён ли вопрос. Внутреннюю заметку клиент не увидит.'],
 ['Время диалога','После принятия обращения у вас 30 минут. Новые сообщения не продлевают срок. Завершённые диалоги доступны в архиве.'],
 ['Отчёт за месяц','Руководитель и владелец могут выбрать месяц в «Отчётах». В сводке отдельно считаются поступившие и завершённые за месяц обращения по московскому времени. Если появится кнопка «Открыть готовое письмо», нажмите её и отправьте письмо из почтового приложения.'],
 ['Знания и ответы','В базе знаний описаны условия и порядок действий. В быстрых ответах выберите текст, вставьте в текущий чат, уточните детали и отправьте. Проверьте получателя.'],
 ['Восстановление','Сначала убедитесь, что человек владеет аккаунтом. Не запрашивайте пароли или секретные коды. После вопроса и ответа руководитель или владелец с 2FA открывает «Код и детали». Клиент открывает чат сброса в исходной вкладке и нажимает «Использовать код». Перевыпуск отменяет предыдущий код.'],
 ['Пользователи и контент','Найдите ID и откройте профиль в новой вкладке. Для модерации проверьте публикацию и укажите причину. Официальные новости публикуйте в отдельном разделе.'],
 ['Подписки','Проверьте тариф, срок и число активаций. Отзыв остановит последующие активации. Если деньги списаны, не просите повторять платёж. Уточните дату, сумму и ID заказа без реквизитов карты.'],
 ['Доступ сотрудников','В «Сотрудниках» найдите @ID, сверьте имя и назначьте должность либо создайте приглашение на 24 часа. Руководитель управляет двумя операторскими должностями. Владелец проверяет соглашения и журнал сотрудников.'],
 ['Должности','Оператор ведёт чаты. Старший оператор также модерирует пользователей и публикации. Руководитель управляет поддержкой, новостями, промокодами и операторами. Настройки сайта, соглашения и журнал сотрудников доступны владельцу.']
 ].map(([title,body])=><article key={title} className="az-staff-card"><h3>{title}</h3><p>{body}</p></article>)}</section>
}