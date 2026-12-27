import { createClient } from '@supabase/supabase-js'
import { createMedia } from './media.js'
import { mergeHistory, reference, sessionQueue } from './core.js'

const $ = id => document.getElementById(id)
const api = createClient(BW_URL, BW_PUBLIC, {
  auth: { persistSession:true, autoRefreshToken:true, detectSessionInUrl:false, flowType:'pkce' }
})
const kinds = {private:'Sala privada',group:'Grupo',community:'Comunidade',music:'Música',dm:'Direta'}
let accessUncertain=false
let voicePrefs = {}
let user, data, scope, peopleReady=false, refreshJob, noticeTimer, pollId, inFlight, syncAgain
const panel = $('panel')
const details = $('details')
const person = id => data?.profiles[id]
const label = id => person(id)?.display_name || 'Membro indisponível'
const members = id => data.members.filter(m=>m.room_id===id)
const mine = id => members(id).find(m=>m.user_id===user.id)
const roomName = room => room.kind==='dm' ? label(members(room.id).find(m=>m.user_id!==user.id)?.user_id) : room.name
const guest = () => Boolean(user?.is_anonymous)
const mayPresent = (room,m) => m?.joined && (room.kind==='dm'||m.role==='owner'||m.role==='mod')

function node(parent, tag, text, cls) {
  const el = document.createElement(tag)
  if (text != null) el.textContent = text
  if (cls) el.className = cls
  parent.append(el)
  return el
}

function notify(message) {
  const el=$('notice')
  clearTimeout(noticeTimer)
  ;(panel.open ? panel : document.body).append(el)
  el.textContent=message
  el.hidden=false
  noticeTimer=setTimeout(()=>{el.hidden=true},6500)
}

function handleError(e) {
  if (e?.code==='LIVE_ACCESS') return notify('A live foi interrompida porque não foi possível confirmar o acesso à sala. Tente entrar de novo.')
  const code=e?.code
  if (code==='23505') return notify('Identificador já usado. Escolha outro.')
  if (code==='42501') return notify('Confira o identificador e sua permissão para essa ação.')
  if (code==='P0001'||e?.status===429) return notify('Limite atingido. Tente novamente mais tarde.')
  if (code==='invalid_credentials') return notify('Email ou senha incorretos.')
  if (code==='email_not_confirmed') return notify('Confirme seu email antes de entrar.')
  if (code==='anonymous_provider_disabled') return notify('O acesso de convidados ainda não está disponível neste servidor.')
  if (e?.name==='AuthApiError') return notify('A autenticação falhou. O email precisa estar autorizado no servidor de testes.')
  notify(navigator.onLine ? 'Não foi possível concluir. Confira os dados e tente outra vez.' : 'Sem conexão. Suas alterações ainda não foram enviadas.')
}

function action(el, event, fn) {
  el.addEventListener(event, async e=>{
    e.preventDefault()
    const button=e.submitter || (el.tagName==='BUTTON' ? el : null)
    if (button) button.disabled=true
    try { await fn(e) } catch (err) { handleError(err) }
    finally { if (button) button.disabled=false }
  })
}
const on = (id,fn) => action($(id),'click',fn)
function button(parent,text,fn,cls) {
  const b=node(parent,'button',text,cls)
  b.type='button'
  action(b,'click',fn)
  return b
}
function field(form,text,id,placeholder='') {
  const input=node(node(form,'label',text),'input')
  input.id=id
  input.required=true
  input.placeholder=placeholder
  return input
}
function show(title) {
  $('panelTitle').textContent=title
  details.replaceChildren()
  if (!panel.open) panel.showModal()
}
function confirmAction(title,description,yes,fn) {
  show(title)
  node(details,'p',description)
  button(details,yes,async()=>{await fn();panel.close()},'primary')
}
function formIn(title,submit,fn) {
  show(title)
  const form=node(details,'form',null,'stack')
  action(form,'submit',async()=>{await fn();if (form.isConnected) panel.close()})
  const b=node(details,'button',submit,'primary')
  action(b,'click',()=>form.requestSubmit())
  return form
}
on('close',()=>panel.close())
panel.addEventListener('close',()=>{$('notice').hidden=true;document.body.append($('notice'))})
async function result(promise) {
  const {data,error}=await promise
  if (error) throw error
  return data
}
const rpc=(name,args={})=>result(api.rpc(name,args))
const listing=table=>result(api.from(table).select('*'))
const index=rows=>Object.fromEntries(rows.map(row=>[row.id,row]))

// Each wire is a separate path. There is no audio capture on the entry screen.
for (let i=0;i<53;i++) {
  const path=document.createElementNS('http://www.w3.org/2000/svg','path')
  const d=Array.from({length:241},(_,j)=>{
    const t=j/240,x=55+610*t
    const y=265+(i-26)*2.25+Math.sin(t*Math.PI)**2*(139*Math.sin(t*9.3+i*.056)+56*Math.sin(t*15-i*.07))
    return (j?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)
  }).join('')
  path.setAttribute('d',d)
  path.setAttribute('fill','none')
  path.setAttribute('stroke','#f5f5f5')
  path.setAttribute('stroke-width',i%7 ? '0.75':'1.65')
  path.setAttribute('opacity',String(.22+.72*Math.sin(i*Math.PI/53)))
  $('wires').append(path)
}

async function start(account) {
  if (user?.id !== account.id) voicePrefs = {}
  user=account
  $('auth').hidden=true
  let existing
  try { existing=await result(api.from('profiles').select('*').eq('id',account.id).maybeSingle()) }
  catch (error) {
    $('auth').hidden=false
    throw error
  }
  if (!existing) return editProfile()
  $('profile').hidden=true
  $('entry').hidden=true
  $('home').hidden=false
  $('home').dataset.view='desk'
  directory()
  connect()
  await refresh()
  clearInterval(pollId)
  pollId=setInterval(()=>{
    if (!document.hidden && navigator.onLine) rpc('touch').catch(handleError)
    if (data) drawPeople()
  },60000)
  rpc('touch').catch(handleError)
}
function editProfile() {
  $('entry').hidden=false
  $('home').hidden=true
  $('profile').hidden=false
  $('display').value=person(user.id)?.display_name || ''
  $('handle').value=person(user.id)?.handle || ''
  $('handle').disabled=guest()
  $('handle').parentElement.hidden=guest()
  $('cancelProfile').textContent=data?'Voltar':'Sair'
  $('display').focus()
}
action($('auth'),'submit',async e=>{
  const input={email:$('email').value.trim(),password:$('password').value}
  const signup=e.submitter?.value==='signup'
  const auth=await result(signup ? api.auth.signUp(input) : api.auth.signInWithPassword(input))
  $('password').value=''
  if (auth.session) await start(auth.user)
  else notify('Abra o email de confirmação para concluir o cadastro e depois entre aqui.')
})
on('recover',async()=>{
  if (!BW_EMAIL_OTP) return notify('A recuperação por código ainda não está habilitada neste servidor.')
  if (!$('email').reportValidity()) return
  await result(api.auth.resetPasswordForEmail($('email').value.trim()))
  const form=formIn('Redefinir senha','Salvar senha',async()=>{
    await result(api.auth.verifyOtp({token:code.value.trim(),type:'recovery',email:$('email').value.trim()}))
    await result(api.auth.updateUser({password:password.value}))
    await signout()
  })
  const code=field(form,'Código enviado ao seu email','otp')
  const password=field(form,'Nova senha','newPassword')
  password.type='password'
  password.minLength=10
})
$('recover').hidden=!BW_EMAIL_OTP
$('guest').hidden=!BW_GUESTS
on('guest',()=>confirmAction('Acesso de convidado','O acesso fica neste dispositivo. Se sair ou apagar os dados do aplicativo, você perde o acesso à conta.','Criar acesso temporário',async()=>{
  const auth=await result(api.auth.signInAnonymously())
  await start(auth.user)
}))
action($('profile'),'submit',async()=>{
  await rpc('save_profile',{p_handle:$('handle').value.trim(),p_name:$('display').value.trim()})
  if (data) {
    await refresh()
    $('entry').hidden=true
    $('home').hidden=false
  } else await start(user)
})
async function signout() {
  closeRoom()
  clearInterval(pollId)
  await api.removeAllChannels()
  const {error}=await api.auth.signOut({scope:'local'})
  if (error) throw error
  location.reload()
}
function logout() {
  return guest() ? confirmAction('Sair da conta?','Você perderá o acesso a esta conta de convidado e às salas que criou.','Sair mesmo assim',signout) : signout()
}
on('logout',logout)
on('cancelProfile',()=>{
  if (!data) return logout()
  $('entry').hidden=true
  $('home').hidden=false
})
on('me',()=>{directory();editProfile()})

function connection() {
  const ok=navigator.onLine && peopleReady && (!scope||scope.ready)
  $('network').dataset.ok=String(ok)
  $('network').textContent=ok?'Online':'Reconectando'
}
function schedule() {
  clearTimeout(refreshJob)
  refreshJob=setTimeout(()=>refresh().catch(handleError),150)
}
function recordPresence(snapshot,row) {
  const seen=Date.parse(row?.last_seen)
  if (!row?.id||!Number.isFinite(seen)) return false
  const prior=snapshot.presence[row.id]
  if (prior&&Date.parse(prior.last_seen)>=seen) return false
  snapshot.presence[row.id]=row
  return true
}
async function refreshPresence(snapshot) {
  // Optional status must never delay a membership change. A newer roster
  // supersedes this request, and Realtime may already have fresher timestamps.
  let rows
  try { rows=await listing('presence') } catch { return }
  if (data!==snapshot) return
  let changed=false
  for (const row of rows) if (recordPresence(snapshot,row)) changed=true
  if (changed) drawPeople()
}
function connect() {
  api.channel('people:'+user.id)
    .on('postgres_changes',{event:'*',schema:'public',table:'changes',filter:'user_id=eq.'+user.id},schedule)
    .on('postgres_changes',{event:'UPDATE',schema:'public',table:'presence'},e=>{
      if (data&&recordPresence(data,e.new)) drawPeople()
    })
    .subscribe(status=>{
      peopleReady=status==='SUBSCRIBED'
      connection()
      if (status==='SUBSCRIBED') schedule()
    })
}
// A rejected read or a request that never settles must not let an old
// roster keep a live stream open. Presence is independent of these reads.
async function readDirectory() {
  const controller=new AbortController()
  let timer
  try {
    const queries=['profiles','friends','rooms','members','blocks'].map(table=>
      result(api.from(table).select('*').abortSignal(controller.signal)))
    const timeout=new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error('Room access timeout')),10000)
    })
    return await Promise.race([Promise.all(queries),timeout])
  } catch (error) {
    controller.abort()
    accessUncertain=true
    if (scope?.media?.interruptLive()) throw Object.assign(new Error('Live interrupted'),{code:'LIVE_ACCESS'})
    throw error
  } finally {
    clearTimeout(timer)
  }
}
async function refresh() {
  if (inFlight) {syncAgain=true;return inFlight}
  inFlight=(async()=>{
    do {
      syncAgain=false
      const [profiles,friends,rooms,memberRows,blocks]=await readDirectory()
      accessUncertain=false
      const previous=data
      data={profiles:index(profiles),friends,rooms,members:memberRows,blocks,presence:Object.create(null)}
      if (scope) {
        const s=scope
        const role=mine(s.id)
        if (!role?.joined || !rooms.some(r=>r.id===s.id)) {
          panel.close()
          directory()
          notify('Seu acesso à conversa foi encerrado.')
        } else {
          const roster=members(s.id)
          const visible=new Set(roster.filter(m=>m.joined&&person(m.user_id)).map(m=>m.user_id))
          const pending=new Set(roster.filter(m=>!m.joined).map(m=>m.id))
          for (const old of previous.members.filter(m=>m.room_id===s.id)) {
            // disconnect rejects future signals for the rest of this call.
            // Skip only an unchanged, still-pending invitation.
            if (!old.joined&&pending.has(old.id)) continue
            if (!visible.has(old.user_id)) s.media?.disconnect(old.user_id)
          }
          // A demoted presenter remains in the room but cannot send a live bye.
          s.media?.revalidatePresenters()
          s.rows=s.rows.filter(r=>visible.has(r.author)||!previous.profiles[r.author])
          if (role.role!==s.role) {
            panel.close()
            closeRoom()
            openRoom(s.id)
            notify('Seu cargo mudou. Entre novamente na chamada se desejar.')
          } else {
            drawMessages(s)
            if (panel.open&&$('panelTitle').textContent==='Pessoas da sala') {
              const prev=previous.members.filter(m=>m.room_id===s.id)
              if (JSON.stringify(prev)!==JSON.stringify(members(s.id))) showMembers().catch(handleError)
            }
          }
        }
      }
      drawPeople()
      drawRooms()
      refreshPresence(data).catch(handleError)
    } while (syncAgain)
  })()
  try { await inFlight } finally { inFlight=null }
}
async function change(name,args) {
  const value=await rpc(name,args)
  await refresh()
  return value
}
function directory() {
  closeRoom()
  $('home').dataset.view='desk'
  $('kind').textContent='Contatos e convites'
  $('title').textContent='Pessoas'
  $('directory').hidden=false
  $('thread').hidden=true
  $('members').hidden=true
  if (data) drawRooms()
}
on('people',directory)
function navigation() {
  if (matchMedia('(max-width:780px)').matches) scope?.media?.leave()
  $('home').dataset.view='nav'
}
on('back',navigation)
$('search').oninput=()=>drawRooms()
function drawRooms() {
  const root=$('rooms')
  root.replaceChildren()
  const term=$('search').value.trim().toLowerCase()
  const rooms=data.rooms.filter(r=>mine(r.id)?.joined&&roomName(r).toLowerCase().includes(term))
  rooms.sort((a,b)=>b.created_at.localeCompare(a.created_at))
  if (!rooms.length) node(root,'small',term?'Nenhuma sala encontrada.':'Crie uma sala ou convide um amigo.')
  for (const r of rooms) {
    const b=button(root,null,()=>openRoom(r.id))
    b.dataset.room=r.id
    b.setAttribute('aria-current',String(scope?.id===r.id))
    node(b,'small',kinds[r.kind])
    node(b,'span',roomName(r))
  }
}
function line(parent,title,sub) {
  const item=node(parent,'div',null,'person')
  const left=node(item,'div',null,'grow')
  node(left,'b',title)
  node(left,'small',sub)
  return item
}
function drawPeople() {
  if (!data) return
  $('me').textContent='@'+person(user.id).handle
  const root=$('inbox')
  root.replaceChildren()
  const invites=data.rooms.filter(r=>mine(r.id)&&!mine(r.id).joined)
  const incoming=data.friends.filter(f=>!f.accepted&&f.recipient===user.id)
  $('people').textContent='Pessoas'+(invites.length+incoming.length?' ('+(invites.length+incoming.length)+')':'')
  if (invites.length) node(root,'h3','Convites para salas')
  for (const r of invites) {
    const item=line(root,r.name,kinds[r.kind])
    const reply=async accept=>{
      await change('answer_invite',{p_room:r.id,p_accept:accept})
      if (accept) openRoom(r.id)
    }
    button(item,'Entrar na sala',()=>reply(true))
    button(item,'Recusar',()=>reply(false),'quiet')
  }
  for (const [accepted,title] of [[false,'Pedidos de amizade'],[true,'Amigos']]) {
    const list=data.friends.filter(f=>f.accepted===accepted)
    if (!list.length) continue
    node(root,'h3',title+' / '+list.length)
    for (const f of list) {
      const outgoing=f.sender===user.id
      const id=outgoing?f.recipient:f.sender
      const seen=data.presence[id]?.last_seen
      const status=!seen?'Status desconhecido':Date.now()-Date.parse(seen)<130000?'Online':'Ausente'
      const item=line(root,label(id),'@'+(person(id)?.handle||'…')+' · '+(accepted?status:(outgoing?'Enviado':'Recebido')))
      if (accepted) button(item,'Conversar',async()=>openRoom(await change('open_dm',{p_user:id})))
      if (!accepted&&!outgoing) {
        const reply=ok=>change('answer_friend',{p_sender:id,p_accept:ok})
        button(item,'Aceitar',()=>reply(true),'primary')
        button(item,'Recusar',()=>reply(false),'quiet')
      } else button(item,accepted?'Remover':'Cancelar',()=>change('remove_friend',{p_user:id}),'quiet')
      button(item,'Bloquear',()=>block(id),'quiet')
    }
  }
  if (data.blocks.length) node(root,'h3','Bloqueados')
  for (const {target} of data.blocks) {
    const item=line(root,'Contato bloqueado','ID '+target.slice(0,8))
    button(item,'Desbloquear',()=>change('unblock_user',{p_user:target}))
  }
}
function block(id) {
  confirmAction('Bloquear '+label(id)+'?','Isso encerra a amizade e interrompe as mensagens e chamadas entre vocês.','Confirmar bloqueio',()=>{
    if (scope?.room.kind==='dm') scope.media?.leave()
    else scope?.media?.disconnect(id)
    return change('block_user',{p_user:id})
  })
}
action($('friend'),'submit',async()=>{
  await change('request_friend',{p_handle:$('friendHandle').value.trim()})
  $('friend').reset()
  notify('Confira a lista de pedidos.')
})
on('newRoom',()=>{
  const form=formIn('Nova sala','Criar sala',async()=>{
    const id=await change('create_room',{p_kind:select.value,p_name:name.value.trim()})
    openRoom(id)
  })
  const name=field(form,'Nome da sala','roomName')
  name.maxLength=64
  const select=node(node(form,'label','Tipo'),'select')
  select.id='roomKind'
  for (const type of (guest()?['private','group']:['private','group','community','music'])) {
    node(select,'option',kinds[type]).value=type
  }
  name.focus()
})
on('members',async()=>{
  await refresh()
  await showMembers()
})
async function showMembers() {
  const s=scope
  if (!s) return
  const draft=$('inviteHandle')?.value
  show('Pessoas da sala')
  const manager=s.role!=='member'&&s.room.kind!=='dm'
  if (manager) {
    const form=node(details,'form',null,'stack')
    const input=field(form,'Convidar um amigo','inviteHandle','@identificador')
    input.value=draft||''
    node(form,'button','Enviar convite','primary')
    action(form,'submit',async()=>{
      await change('invite_member',{p_room:s.id,p_handle:input.value.trim()})
      panel.close()
      notify('Convite enviado.')
    })
  }
  for (const m of members(s.id)) {
    const id=m.user_id
    const item=line(details,label(id),m.joined?({owner:'Criador',member:'Membro',mod:'Moderação'})[m.role]:'Convidado')
    if (id===user.id) continue
    const update=async(name,args={})=>{
      if (name==='kick_member') s.media?.disconnect(id)
      await change(name,{p_user:id,p_room:s.id,...args})
      panel.close()
    }
    if (!guest()&&manager&&s.role==='owner'&&m.joined&&person(id)&&!person(id).handle.startsWith('guest_')) {
      const mod=m.role==='mod'
      button(item,mod?'Tornar membro':'Promover',()=>update('set_role',{p_role:mod?'member':'mod'}))
    }
    if (!guest()&&manager&&m.role!=='owner'&&(s.role==='owner'||m.role==='member'))
      button(item,'Remover',()=>update('kick_member'),'quiet')
    if (m.joined&&person(id)) button(item,'Bloquear',()=>block(id),'quiet')
  }
  if (s.role!=='owner'&&s.room.kind!=='dm') {
    button(details,'Sair da sala',()=>confirmAction('Sair da sala?','Para voltar, você precisa de um novo convite.','Sair da sala',()=>{s.media?.leave();return change('leave_room',{p_room:s.id})}))
  }
  if (manager) {
    const target=node(details,'section')
    const entries=await result(api.from('audit').select('*').eq('room_id',s.id).order('id',{ascending:false}).limit(12))
    if (entries.length) node(target,'h3','Atividade recente')
    for (const e of entries) {
      const verb={invite:'convidou',mod:'promoveu',member:'alterou o cargo de',kick:'removeu'}[e.action]
      node(target,'p',label(e.actor)+' '+verb+' '+label(e.target))
    }
  }
}

function closeRoom() {
  const old=scope
  scope=null
  connection()
  if (old) {
    old.media?.destroy()
    if (old.channel) api.removeChannel(old.channel)
  }
  $('media').replaceChildren()
  $('messages').replaceChildren()
  $('write').reset()
  $('delivery').textContent=''
}

function openRoom(id) {
  const room=data.rooms.find(r=>r.id===id)
  if (!room||!mine(id)?.joined) return
  $('home').dataset.view='desk'
  if (scope?.id===id) return
  closeRoom()
  const s={id,room,role:mine(id).role,rows:[],more:false,ready:false,unread:0}
  scope=s
  connection()
  drawRooms()
  $('title').textContent=roomName(room)
  $('kind').textContent=kinds[room.kind]
  $('directory').hidden=true
  $('thread').hidden=false
  $('members').hidden=false
  $('media').textContent='Conectando à sala…'
  const subscription={event:'INSERT',schema:'public',filter:'room_id=eq.'+id}
  s.channel=api.channel('room:'+id+':'+crypto.randomUUID())
    .on('postgres_changes',{...subscription,table:'messages'},({new:row})=>{
      if (scope!==s||row.room_id!==id) return
      s.rows=mergeHistory(s.rows,[row])
      drawMessages(s)
    })
    .on('postgres_changes',{...subscription,table:'signals'},({new:event})=>{
      if (scope!==s||event.sender===user.id||!person(event.sender)) return
      if (event.recipient&&event.recipient!==user.id) return
      s.media?.receive(event.sender,event.payload)
    })
    .subscribe(status=>{
      if (scope!==s) return
      s.ready=status==='SUBSCRIBED'
      connection()
      if (!s.ready) return
      if (s.media) refresh().then(()=>{if (scope===s&&s.ready&&navigator.onLine) return s.media.resume()}).catch(handleError)
      if (!s.media) s.media=createMedia({
        root:$('media'),userId:user.id,notify,label,voicePrefs,
        canLive:!guest()&&mayPresent(room,mine(id)),
        checkLive:()=>accessUncertain ? refresh() : null,
        canPresent:sender=>person(sender)&&mayPresent(room,members(id).find(m=>m.user_id===sender)),
        send:(to,payload)=>rpc('signal',{p_room:id,p_to:to,p_kind:payload.type,p_payload:payload})
      })
      historyPage(s).catch(handleError)
    })
}

async function historyPage(s,older=false) {
  const root=$('messages')
  const before=root.scrollHeight
  const last=s.rows.at(-1)?.id
  let query=api.from('messages').select('*').eq('room_id',s.id)
  if (older) query=query.lt('id',s.rows[0].id)
  const page=await result(query.order('id',{ascending:false}).limit(50))
  if (scope!==s) return
  if (older||!last) s.more=page.length===50
  s.rows=mergeHistory(s.rows,page)
  if (last&&!older&&page.length===50&&page.at(-1).id>last) {
    let cursor=page.at(-1).id
    while (scope===s&&cursor>last) {
      const missing=await result(api.from('messages').select('*').eq('room_id',s.id).gt('id',last).lt('id',cursor).order('id',{ascending:false}).limit(50))
      if (scope!==s) return
      s.rows=mergeHistory(s.rows,missing)
      if (missing.length<50) break
      cursor=missing.at(-1).id
    }
  }
  drawMessages(s,!older)
  if (older) root.scrollTop+=root.scrollHeight-before
}

function link(parent,row) {
  const safe=reference(row.body)
  if (!safe || safe.kind!==row.kind) return node(parent,'p','Referência inválida')
  const a=node(parent,'a',safe.kind==='youtube'?'Abrir no YouTube':'Abrir no Spotify')
  a.href=safe.body
  a.rel='noopener noreferrer'
  a.target='_blank'
  node(parent,'small',' · '+safe.body.split(/[=/]/).at(-1))
}
function drawMessages(s,end=false) {
  if (s!==scope) return
  const root=$('messages')
  const atEnd=root.scrollHeight-root.scrollTop-root.clientHeight<80
  const y=root.scrollTop
  root.replaceChildren()
  if (s.more) button(root,'Mensagens anteriores',()=>historyPage(s,true),'quiet')
  if (!s.rows.length&&s.ready) node(root,'p','Ainda não há mensagens. Escreva a primeira.')
  for (const row of s.rows) {
    const item=node(root,'article')
    item.dataset.id=row.id
    node(item,'span',label(row.author).slice(0,1).toUpperCase(),'avatar')
    const body=node(item,'div',null,'grow')
    node(body,'b',label(row.author))
    const stamp=new Date(row.created_at)
    node(body,'time',stamp.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})).dateTime=stamp.toISOString()
    if (row.kind==='text') node(body,'p',row.body)
    else link(body,row)
  }
  root.scrollTop=atEnd||end?root.scrollHeight:y
  if (panel.open&&$('queue')) drawQueue(s)
}

async function send(s,body,kind='text') {
  if (!body||!s||scope!==s) return
  let pending=s.pending
  if (!pending||pending.body!==body||pending.kind!==kind) {
    pending={body,kind,nonce:crypto.randomUUID()}
    s.pending=pending
  }
  $('delivery').textContent='Enviando…'
  try {
    const id=await rpc('send_message',{p_room:s.id,p_body:body,p_kind:kind,p_nonce:pending.nonce})
    if (s!==scope) return
    s.pending=null
    $('delivery').textContent='Salva no servidor'
    if (!s.rows.some(m=>m.id===id)) {
      const message=await result(api.from('messages').select('*').eq('id',id).single())
      s.rows=mergeHistory(s.rows,[message])
    }
    drawMessages(s,true)
  } catch (error) {
    if (s===scope) $('delivery').textContent='Falha no envio. Tente outra vez.'
    throw error
  }
}
action($('write'),'submit',async()=>{
  const s=scope, value=$('body').value
  if (!value.trim()) return
  await send(s,value.trim())
  if (s===scope&&$('body').value===value) $('body').value=''
  $('body').focus()
})
$('body').onkeydown=e=>{
  if (e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!matchMedia('(pointer:coarse)').matches) {
    e.preventDefault()
    $('write').requestSubmit()
  }
}
function suggestions(s) {
  return sessionQueue(s.rows.filter(row=>row.kind!=='text'&&person(row.author)))
}

async function suggest(s,ref,close) {
  const queue=$('queue'), status=$('queueStatus')
  if (!queue||!panel.open||s!==scope||s.suggesting) return
  if (suggestions(s).some(item=>item.first.body===ref.body&&item.authors.has(user.id))) {
    status.textContent='Você já sugeriu este link no histórico carregado.'
    return
  }
  s.suggesting=true
  status.textContent='Publicando no chat…'
  queue.setAttribute('aria-busy','true')
  try {
    await send(s,ref.body,ref.kind)
    if (scope!==s||!panel.open||$('queue')!==queue) return
    if (close) panel.close()
    else {
      status.textContent='Sugestão publicada no chat.'
      if (document.activeElement===document.body||document.activeElement===panel||
        document.activeElement?.dataset.suggest!=null) {
        Array.from(queue.querySelectorAll('a')).find(a=>a.href===ref.body)?.focus()
      }
    }
  } catch (error) {
    status.textContent='Não foi possível publicar. Tente outra vez.'
    throw error
  } finally {
    s.suggesting=false
    queue.removeAttribute('aria-busy')
  }
}

function drawQueue(s) {
  const queue=$('queue')
  if (!queue||s!==scope) return
  const focus=document.activeElement
  const selected=queue.contains(focus)&&focus.closest('[data-suggestion]')?.querySelector('a')?.href
  const groups=suggestions(s)
  const view=document.createDocumentFragment()
  node(view,'h3','Mais sugeridos · '+groups.length)
  if (!groups.length) node(view,'p','Compartilhe o primeiro link no chat da sala.')
  let restore
  for (const {first,authors} of groups) {
    const item=node(view,'article')
    item.dataset.suggestion=''
    const count=authors.size
    const title=node(item,'div',null,'session-title')
    const who=count===1?'1 pessoa sugeriu':count+' pessoas sugeriram'
    node(title,'strong',who).dataset.supporters=String(count)
    if (authors.has(user.id)) node(title,'small','Sua sugestão')
    const target=node(item,'div',null,'session-link')
    link(target,first)
    node(item,'small','Primeira sugestão de '+label(first.author))
    let add
    if (!authors.has(user.id)) {
      add=button(item,'Também sugerir no chat',()=>suggest(s,first,false))
      add.dataset.suggest=''
      add.setAttribute('aria-label','Também sugerir no chat · '+first.body.split(/[=/]/).at(-1))
    }
    if (selected===first.body) restore=focus.matches('button')&&add ? add : target.querySelector('a')
  }
  queue.replaceChildren(view)
  restore?.focus({preventScroll:true})
}
on('sessions',()=>{
  const s=scope
  show('Sessions')
  const form=node(details,'form',null,'stack')
  const input=field(form,'Link do YouTube ou Spotify','reference','https://')
  input.type='url'
  const submit=node(form,'button','Adicionar à fila','primary')
  submit.type='submit'
  action(form,'submit',async()=>{
    const ref=reference(input.value)
    if (!ref) throw new Error('Invalid reference')
    await suggest(s,ref,true)
  })
  node(details,'p','Cada sugestão publica um link no chat. A fila conta cada pessoa uma vez por link nas mensagens carregadas.')
  if (location.hostname==='appassets.androidplatform.net')
    node(details,'p','Abrir outro aplicativo no Android pode encerrar sua chamada.')
  const status=node(details,'p')
  status.id='queueStatus'
  status.setAttribute('role','status')
  input.oninput=()=>{
    status.textContent=''
    input.setCustomValidity(!input.value||reference(input.value)?'':'Use o link de um vídeo, faixa, artista, álbum ou playlist.')
  }
  node(details,'div').id='queue'
  drawQueue(s)
  input.focus()
})

function resume() {
  if (!user||!data||document.hidden) return
  schedule()
  if (scope) historyPage(scope).catch(handleError)
}
window.addEventListener('blackwire-background',()=>scope?.media?.leave())
document.addEventListener('visibilitychange',()=>{
  if (document.hidden&&location.hostname==='appassets.androidplatform.net') scope?.media?.leave()
  else resume()
})
window.addEventListener('offline',connection)
window.addEventListener('online',()=>{connection();resume()})
window.addEventListener('keydown',e=>{
  if (e.ctrlKey&&e.key.toLowerCase()==='k'&&!$('home').hidden&&!panel.open) {
    e.preventDefault()
    navigation()
    $('search').focus()
  }
})
api.auth.onAuthStateChange(event=>{
  if (event==='SIGNED_OUT'&&user) {
    user=null
    closeRoom()
    location.reload()
  }
})
result(api.auth.getSession()).then(({session})=>session&&start(session.user)).catch(handleError)
