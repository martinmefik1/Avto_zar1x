import {titles,type Pending} from './StaffGuide.tsx'
import { useEffect,useState } from 'react'
import { createPortal } from 'react-dom'
import { staff } from './cloud.ts'
import { BellRing,Volume2,VolumeX,Play,X } from './BrandIcons.tsx'

type Item={ticket:string;case_no:number;case_code:string;kind:string}
const setting='az.staff.chime'
let ctx:AudioContext|undefined
function enabled(){try{return localStorage.getItem(setting)!=='off'}catch{return true}}
let sound=enabled()
function unlock(){
 try{
  ctx??=new AudioContext()
  if(ctx.state!=='running')void ctx.resume().catch(()=>{})
 }catch{/* Visual alerts remain available */}
}
function ping(assigned=false){
 if(!sound)return
 unlock()
 if(!ctx||ctx.state!=='running')return
 const start=ctx.currentTime
 for(const [offset,hz] of (assigned?[[0,392],[.14,493.88],[.29,587.33]]:[[0,523.25],[.16,659.25]])){
  const tone=ctx.createOscillator(), envelope=ctx.createGain(),t=start+offset
  tone.type='sine';tone.frequency.value=hz
  envelope.gain.setValueAtTime(0,t)
  envelope.gain.linearRampToValueAtTime(.035,t+.045)
  envelope.gain.exponentialRampToValueAtTime(.0001,t+.85)
  tone.connect(envelope).connect(ctx.destination);tone.start(t);tone.stop(t+.9)
 }
}
export function SoundControl(){
 const [on,set]=useState(sound)
 return <div className="az-chime"><button aria-pressed={on} onClick={()=>{
  sound=!on;set(sound);try{localStorage.setItem(setting,sound?'on':'off')}catch{/* session only */}
  if(sound)unlock()
 }}>{on?<Volume2 size={18}/>:<VolumeX size={18}/>} Звук {on?'включён':'выключен'}</button>
 <button aria-label="Проверить звук" title="Проверить звук" disabled={!on} onClick={()=>{unlock();if(ctx)void ctx.resume().then(()=>ping()).catch(()=>{})}}><Play size={16}/></button></div>
}
export function StaffAlerts({uid,open}:{uid:string;open:(id:string)=>void}){
 const [offer,notify]=useState<Pending|null>(null)
 const [alert,show]=useState<{item:Item;total:number}|null>(null)
 useEffect(()=>{
  let stopped=false,running=false,eligible=false,next=0,previous:Set<string>|undefined
  let waiting=false
  const activate=()=>{if(sound){unlock();if(waiting&&ctx){waiting=false;void ctx.resume().then(()=>ping(true)).catch(()=>{})}}}
  async function check(){
   if(stopped||running||document.hidden||Date.now()<next)return
   running=true
   try{
    if(!eligible){
     const result=await staff<{role:string;pending?:Pending}>('role')
     if(stopped)return
     if(result.pending){
       const key='az.offer.'+uid
       let seen=false
       try{seen=sessionStorage.getItem(key)===result.pending.assignment;sessionStorage.setItem(key,result.pending.assignment)}catch{}
       if(!seen&&!document.querySelector('.az-nda')){notify(result.pending);if(ctx?.state==='running')ping(true);else waiting=true}
     }else{notify(null);waiting=false}
     eligible=['helper','admin','manager','owner'].includes(result.role)
     if(!eligible){next=Date.now()+30000;return}
    }
    const {rows}=await staff<{rows:Item[]}>('queuePulse')
    if(stopped||document.hidden)return
    const fresh=rows.filter(x=>previous&&!previous.has(x.ticket))
    previous=new Set(rows.map(x=>x.ticket))
    show(old=>old&&previous?.has(old.item.ticket)?old:null)
    if(!fresh.length)return
    show({item:fresh[0],total:fresh.length})
    const ring=()=>{
     if(stopped||document.hidden)return
     try{
      const k='az.staff.last.'+uid,ids:string[]=JSON.parse(localStorage.getItem(k)||'[]')
      const unseen=fresh.map(x=>x.case_code||String(x.case_no)).filter(x=>!ids.includes(x))
      if(!unseen.length)return
      localStorage.setItem(k,JSON.stringify([...unseen,...ids].slice(0,200)))
     }catch{/* in-memory snapshot still filters repeats */}
     ping()
    }
    if(navigator.locks)void navigator.locks.request('az-staff-ring',ring).catch(ring)
    else ring()
   }catch{eligible=false;next=Date.now()+12000;show(null)}
   finally{running=false}
  }
  function refresh(){eligible=false;next=0;void check()}
  window.addEventListener('click',activate);window.addEventListener('keydown',activate)
  window.addEventListener('az-role',refresh);document.addEventListener('visibilitychange',check)
  const timer=setInterval(check,6000);void check()
  return()=>{stopped=true;clearInterval(timer);window.removeEventListener('click',activate);window.removeEventListener('keydown',activate);window.removeEventListener('az-role',refresh);document.removeEventListener('visibilitychange',check)}
 },[uid])
 useEffect(()=>{if(alert){const timer=setTimeout(()=>show(null),10500);return()=>clearTimeout(timer)}},[alert])
 if(offer)return createPortal(<aside className="az-incoming" role="status"><BellRing size={22}/><button onClick={()=>{notify(null);window.dispatchEvent(new Event('az-offer'));open('')}}><strong>Вас назначили в STAFF</strong><small>{titles[offer.role]} · Открыть соглашение →</small></button><button aria-label="Закрыть" onClick={()=>notify(null)}><X size={18}/></button></aside>,document.body)
 if(!alert)return null
 const {item,total}=alert
 return createPortal(<aside className="az-incoming" role="status"><BellRing size={22}/><button onClick={()=>{open(item.ticket);show(null)}}><strong>{total>1?'Новых обращений · '+total:'Новое обращение'}</strong><small>{item.kind==='reset'?'Сброс пароля':item.kind==='vag'?'Диагностика':'Поддержка'} · {item.case_code||item.case_no} · Открыть →</small></button><button aria-label="Закрыть уведомление" onClick={()=>show(null)}><X size={18}/></button></aside>,document.querySelector('dialog[open]')||document.body)
}
