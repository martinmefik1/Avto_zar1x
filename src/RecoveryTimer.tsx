import {useEffect,useState} from 'react'

export function RecoveryTimer({until}:{until:string}){
  const [now,tick]=useState(Date.now)
  useEffect(()=>{
    const update=()=>tick(Date.now())
    update()
    const timer=setInterval(update,1000)
    return ()=>clearInterval(timer)
  },[until])
  const seconds=Math.ceil((Date.parse(until)-now)/1000)
  return <time style={{fontVariantNumeric:'tabular-nums'}} dateTime={until}>{seconds>0?Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'Время истекло'}</time>
}
