import { cloudUrl, pagesBuild, publishableKey } from './runtime.ts'
type Health={active:boolean;result:string}
let lastHealth:{at:number;data:Health}|undefined
async function health():Promise<Health>{
  if(lastHealth&&Date.now()-lastHealth.at<3500)return lastHealth.data
  const controller=new AbortController()
  const timer=window.setTimeout(()=>controller.abort(),4500)
  try{
    const res=await fetch(cloudUrl+'/functions/v1/account/health',{method:'GET',credentials:'omit',signal:controller.signal})
    if(!res.ok)throw Error('health')
    const data:Health=await res.json()
    if(typeof data.active!=='boolean'||!['ok','vpn','retry'].includes(data.result))throw Error('health')
    lastHealth={at:Date.now(),data}
    return data
  }finally{clearTimeout(timer)}
}
export async function maintenanceStatus(signal:AbortSignal):Promise<Health>{
  try{return await health()}catch{
    const response=await fetch(cloudUrl+'/rest/v1/rpc/autozar1x_maintenance_status',{method:'POST',headers:{apikey:publishableKey,'Content-Type':'application/json'},body:'{}',cache:'no-store',credentials:'omit',signal})
    if(!response.ok)throw Error('status')
    const active:unknown=await response.json()
    if(typeof active!=='boolean')throw Error('status')
    return {active,result:'retry'}
  }
}
export async function allowed(){
  if(!pagesBuild)return
  let data:{result:string}|undefined
  try{const h=await health();if(h.active){if(h.result==='vpn')throw Error('Отключите VPN');if(await (await import('./cloud.ts')).maintenanceOwner())return;throw Error('Технические работы');}if(h.result!=='retry')data=h}catch(e){if(e instanceof Error&&(e.message==='Технические работы'||e.message==='Отключите VPN'))throw e}
  if(!data){
    const controller=new AbortController()
    const timer=window.setTimeout(()=>controller.abort(),10000)
    try{
      const res=await fetch(cloudUrl+'/functions/v1/account',{method:'POST',headers:{apikey:publishableKey,'content-type':'application/json'},cache:'no-store',credentials:'omit',body:'{"action":"network"}',signal:controller.signal})
      data=await res.json()
      if(data?.result!=='vpn'&&(!res.ok||data?.result!=='ok'))throw Error('Не удалось проверить подключение. Повторите попытку.')
    }finally{clearTimeout(timer)}
  }
  if(data?.result==='vpn')throw Error('Отключите VPN')
  if(data?.result!=='ok')throw Error('Не удалось проверить подключение. Повторите попытку.')
}
export function ping(key:string){window.dispatchEvent(new Event('az-'+key))}
