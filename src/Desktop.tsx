import {Children,useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,Info} from './BrandIcons.tsx'

function useScreen(){
 const [width,resize]=useState(window.innerWidth)
 useLayoutEffect(()=>{const update=()=>resize(window.innerWidth);window.addEventListener('resize',update);return()=>window.removeEventListener('resize',update)},[])
 return width
}

export function Batch({children,size=4,mobileLimit,group=''}:{children:ReactNode;size?:number;mobileLimit?:number;group?:string}){
 const width=useScreen()
 const [state,set]=useState({group,index:0})
 const [limit,extend]=useState(mobileLimit||0)
 if(width<1024&&!mobileLimit)return <>{children}</>
 const items=Children.toArray(children)
 if(width<1024)return <>{items.slice(0,limit)}{limit<items.length&&<button className="btn secondary full" onClick={()=>extend(limit+25)}>Показать ещё</button>}</>
 const last=Math.ceil(items.length/size)-1
 if(last<1)return <>{children}</>
 const index=state.group===group?Math.min(state.index,last):0
 return <><div className="az-pager" role="group" aria-label="Страницы списка">
  <button aria-label="Предыдущая страница" disabled={!index} onClick={()=>set({group,index:index-1})}><ArrowLeft size={16}/></button>
  <span aria-live="polite">{index*size+1}–{Math.min((index+1)*size,items.length)} из {items.length}</span>
  <button aria-label="Следующая страница" disabled={index>=last} onClick={()=>set({group,index:index+1})}><ArrowRight size={16}/></button>
 </div>{items.slice(index*size,(index+1)*size)}</>
}

const sections:Record<string,string[]>={
 overview:['Сводка','ТО и записи'], service:['План и история','Инструменты'],
 costs:['Расходы','Сканер чеков'],channel:['Публикации','О канале'],
 support:['Поддержка','Частые вопросы'],socialSupport:['Поддержка','Частые вопросы']
}
export function DesktopBar({page,social}:{page:string;social:boolean}){
 const bar=useRef<HTMLDivElement>(null)
 const [panel,select]=useState(0)
 const width=useScreen()
 const [edges,mark]=useState(0)
 const labels=sections[page]||[]
 useLayoutEffect(()=>{
  if(width<1024)return
  const layout=bar.current?.parentElement,main=layout?.querySelector('main')
  if(!layout||!main)return
  const header=document.querySelector('#root>header')
  let raf=0
  const measure=()=>{
   const height=window.innerHeight-layout.getBoundingClientRect().top-10
   layout.style.setProperty('--az-room',Math.max(180,height)+'px')
   mark((main.scrollTop>1?1:0)|(main.scrollTop+main.clientHeight<main.scrollHeight-2?2:0))
  }
  const schedule=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(measure)}
  const observer=new ResizeObserver(schedule)
  const watch=()=>{observer.disconnect();observer.observe(main);if(header)observer.observe(header);observer.observe(document.getElementById('root')!);const banner=document.querySelector('.az-global-banner-fixed');if(banner)observer.observe(banner);for(const node of main.children)observer.observe(node);schedule()}
  const mutation=new MutationObserver(watch)
  mutation.observe(main,{childList:true});mutation.observe(document.getElementById('root')!,{childList:true})
  watch();measure()
  window.addEventListener('resize',schedule);main.addEventListener('scroll',schedule)
  return()=>{cancelAnimationFrame(raf);window.removeEventListener('resize',schedule);main.removeEventListener('scroll',schedule);observer.disconnect();mutation.disconnect();layout.style.removeProperty('--az-room')}
 },[width,panel])
 if(width<1024)return null
 const move=(dir:number)=>{const main=bar.current?.parentElement?.querySelector('main');if(main)main.scrollBy({top:dir*Math.max(60,main.clientHeight-42)})}
 const change=(n:number)=>{select(n);bar.current?.parentElement?.querySelector('main')?.scrollTo(0,0)}
 return <div ref={bar} className="az-screen-bar" data-panel={panel}>
  {labels.map((title,i)=><button key={title} aria-pressed={i===panel} onClick={()=>change(i)}>{title}</button>)}
  {!social&&<button aria-pressed={panel===2} onClick={()=>change(panel===2?0:2)}><Info size={15}/>{panel===2?'Назад':'О сервисе'}</button>}
  {!!edges&&<div className="az-pager"><button disabled={!(edges&1)} onClick={()=>move(-1)}><ArrowLeft size={15}/>Назад</button><button disabled={!(edges&2)} onClick={()=>move(1)}>Дальше<ArrowRight size={15}/></button></div>}
 </div>
}
