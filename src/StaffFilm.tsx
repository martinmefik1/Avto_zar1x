import {useEffect,useRef,useState} from 'react'
import {titles} from './StaffGuide.tsx'
import type {StaffRole} from './StaffTools.tsx'
import {BookOpen,Headphones,ChartNoAxesCombined,ShieldCheck} from './BrandIcons.tsx'

export function StaffFilm({uid,role}:{uid:string;role:StaffRole}){
 const key='az-intro-1:'+uid+':'+role
 const modal=useRef<HTMLDialogElement>(null)
 const [visible,show]=useState(()=>{try{return !localStorage.getItem(key)}catch{return true}})
 const [index,seek]=useState(0),[play,run]=useState(true)
 const lead=role==='owner'||role==='manager'
 const scenes=[
  ['Рабочий центр','Начало смены','Проверьте очередь и включите звук. Новое обращение появится в активных. Откройте его по номеру или @нику.','Обращения','Активные · 1','HEL-000001 · @водитель','Открыть'],
  ['Обращения','Возьмите диалог','Нажмите «Принять». С этой минуты у вас 30 минут до автоматического завершения. Уточните вопрос и отвечайте в чате.','Обращения','Ожидает · Сайт','@водитель · Не вижу подписку','Принять'],
  ['Быстрые ответы','Подготовьте ответ','Выберите шаблон и вставьте в свой чат. Проверьте текст перед отправкой. В базе знаний можно уточнить условия тарифа.','Подписки','Оплата прошла','Уточните дату оплаты и тариф.','Вставить в чат'],
  ['Обращения','Защитите аккаунт','Не просите пароли, коды и кодовые слова. '+(lead?'Задайте проверочный вопрос и проверьте ответ. Для выдачи кода нужны 2FA и раздел «Код и детали».':'Для выдачи кода обратитесь к руководителю или владельцу после проверки личности.'),'PASS-000002','Сброс пароля','Код доступен клиенту 5 минут','Код и детали'],
  ['Обращения','Завершите работу','Уточните, решён ли вопрос, затем завершите диалог. История сохранится в архиве. Пользователь сможет поставить оценку.','Обращения','В работе','Поддержка · Вопрос решён?','Завершить'],
  ...(role==='helper'?[]:[['Модерация','Проверьте публикацию','Найдите профиль в «Пользователях». Сверьте автора и содержание перед решением. Новости и посты находятся в отдельных разделах.','Модерация','Карточка публикации','Проверьте описание и решение','Опубликовать']]),
  ...(lead?[['Сотрудники','Управляйте командой','Проверьте @ник и назначьте роль. Сотрудник должен принять соглашение. '+(role==='manager'?'Вы можете назначать операторов и старших операторов.':'Проверяйте принятые соглашения и журнал сотрудников.'),'Сотрудники','Поиск по ID','@сотрудник · Оператор','Выдать доступ'],['Подписки и промокоды','Проверьте условия','Перед созданием промокода проверьте тариф, срок и число активаций. Отзыв останавливает дальнейшие активации.','Промокоды','Тариф · Pro','30 дней · 1 активация','Создать код']]:[]),
  ...(role==='owner'?[['Управление сайтом','Контролируйте доступ','Перед техработами предупредите пользователей через объявление. После работ отключите режим разработки и проверьте доступность сайта.','Управление сайтом','Объявление','Проверьте текст и срок показа','Сохранить']]:[]),
  ['Отчёты','Итоги смены',lead?'Выберите месяц, нажмите «Отправить отчёт» и проверьте адрес. Если открылся черновик, отправьте его в почтовом приложении.':'Проверьте оценки, время ответа и завершённые обращения. В разделе «Инструкция» можно повторить правила работы.','Отчёты','Статистика поддержки','Оценки · Завершённые обращения',lead?'Отправить отчёт':'Обновить']
 ]
 const last=index===scenes.length-1
 function finish(){try{localStorage.setItem(key,'1')}catch{} show(false)}
 useEffect(()=>{
  const el=modal.current
  if(visible)el?.showModal()
  return()=>el?.close()
 },[visible])
 useEffect(()=>{
  if(!visible||!play)return
  const timer=setTimeout(()=>{if(last)run(false);else seek(i=>i+1)},10500)
  return()=>clearTimeout(timer)
 },[visible,play,last,index])
 const [area,title,text,section,tag,line,button]=scenes[index]
 const Icon=area==='Обращения'?Headphones:area==='Отчёты'?ChartNoAxesCombined:area==='Быстрые ответы'?BookOpen:ShieldCheck
 return <><button className="btn secondary az-replay" onClick={()=>{seek(0);run(true);show(true)}}>▷ Обучение</button>
 {visible&&<dialog className="az-film" ref={modal} onCancel={finish} aria-label="Обучение сотрудников">
 <div className="az-film-top"><b>AutoZar1x · {titles[role]}</b><button onClick={finish}>Пропустить</button></div>
 <div className="az-film-track">{scenes.map((_,i)=><i key={i} data-lit={i<=index}/>)}</div>
 <div key={index} className="az-scene">
 <small>{index+1} / {scenes.length}　·　{area}</small>
 <h2>{title}</h2>
 <div className="az-stage" aria-hidden="true"><div><Icon size={26}/><b>{section}</b></div><div><small>{tag}</small><p>{line}</p><strong>{button}<svg viewBox="0 0 24 26" width="22" height="25"><path d="M2 2L22 15H13L17 23L13 25L9 17L3 23Z" fill="white" stroke="#1d3746" strokeWidth="1.5"/></svg></strong></div></div>
 <p>{text}</p></div>
 <div className="az-film-top"><button disabled={!index} onClick={()=>seek(index-1)}>Назад</button><button data-paused={!play} onClick={()=>run(!play)}>{play?'Пауза':'Продолжить'}</button><button className="btn primary" onClick={()=>last?finish():seek(index+1)}>{last?'К работе':'Далее'}</button></div>
 </dialog>}</>
}
