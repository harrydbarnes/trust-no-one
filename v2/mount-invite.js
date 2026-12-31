// Opt-in same-origin integration. Mount only after the app has resolved the invite code.
// Pass the application's inviteInfo and a callback that runs its existing openGate action.
export function mountInvitation(container, info, openGate, url='./v2/invite.html'){
 const src=new URL(url,location.href)
 if(src.origin!==location.origin||!info.leagueId||!info.leagueName||typeof openGate!=='function')throw new Error('Resolved invitation required')
 const frame=document.createElement('iframe')
 frame.title='Your invitation'
 frame.style.cssText='width:100%;height:100vh;height:100dvh;border:none;display:block'
 frame.castleInvite={leagueId:info.leagueId,leagueName:info.leagueName,hostName:info.hostName,
  complete(){
   if(!frame.isConnected)return
   frame.remove()
   openGate()
  }}
 frame.src=src.href
 container.replaceChildren(frame)
 return ()=>frame.remove()
}
