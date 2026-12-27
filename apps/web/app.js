import { icon, installIcons } from './icons.js'
import { createCues } from './cues.js'
import { workspace } from './layout.js'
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

installIcons()
$('search').parentNode.append(icon('search',17))
const cues=createCues()
const layout=workspace(()=>{show(contextTitle());renderContext(details)})
const historyFilter=$('historySearch').querySelector('input')
const unread=new Map(), heard=new Set()
let roomFilter='home', category='all'
const filters=[...document.querySelectorAll('[data-filter]')]
const categories=[...document.querySelectorAll('[data-category]')]
const badge=(parent,name,size=20)=>parent.appendChild(icon(name,size))

function monogram(parent,name) {
  const letters=String(name).trim().split(/\s+/).slice(0,2).map(part=>Array.from(part)[0]).join('')
  const avatar=node(parent,'span',letters.toUpperCase(),'avatar')
  avatar.setAttribute('aria-hidden','true')
  let code=0
  for (const char of name) code=(code*31+char.codePointAt(0))>>>0
  avatar.dataset.pattern=String(code%4)
  return avatar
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
  cues.account(user.id)
  soundIndicator()
  layout.account(user.id)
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
    if (data) {drawPeople();drawRooms()}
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
on('reveal',()=>{
  const reveal=$('password').type==='password'
  $('password').type=reveal?'text':'password'
  $('reveal').setAttribute('aria-pressed',String(reveal))
  $('reveal').title=reveal?'Ocultar senha':'Mostrar senha'
})
function profileView() {
  if (!data) return
  show('Meu perfil')
  profileCard(details,user.id)
  button(details,'Editar perfil',()=>{panel.close();directory();editProfile()}).dataset.icon='edit'
  button(details,'Personalizar',personalize).dataset.icon='sliders'
  cues.settings(details)
}
function soundIndicator() {
  const quiet=cues.silent()
  const button=$('soundPrefs')
  button.dataset.icon=quiet?'bellOff':'bell'
  button.title=quiet?'Avisos silenciados':'Sons e notificações'
  button.setAttribute('aria-label',button.title)
}
details.addEventListener('input',soundIndicator)
details.addEventListener('change',soundIndicator)
on('me',profileView)
on('settings',personalize)
on('soundPrefs',()=>{show('Sons e notificações');cues.settings(details)})
function personalize() {
  if (!data) return
  show('Personalizar')
  profileCard(details,user.id)
  node(details,'small','Suas escolhas de capa, espaçamento e painéis ficam nesta conta, neste aparelho.')
  const choices=node(details,'div',null,'row covers')
  for (const [id,title] of [['pulse','Onda'],['grid','Grade'],['orbit','Órbita']]) {
    const b=button(choices,title,()=>{
      layout.set('banner',id)
      details.querySelector('.banner').dataset.art=id
      drawContext()
      for (const el of choices.children) el.setAttribute('aria-pressed',String(el===b))
    })
    b.setAttribute('aria-pressed',String(layout.get('banner')===id))
  }
  const compact=node(node(details,'label',null,'row'),'input')
  compact.type='checkbox'
  compact.checked=layout.get('compact')
  node(compact.parentNode,'span','Mensagens compactas')
  compact.onchange=()=>layout.set('compact',compact.checked)
  node(details,'small','Em telas largas, arraste as divisórias ou use as setas para ajustar a largura. Dois cliques restauram a medida de um painel.')
  button(details,'Restaurar layout e capa',()=>{layout.reset();personalize();drawContext()}).dataset.icon='reset'
  cues.settings(details)
}
function statusOf(id) {
  const seen=data.presence[id]?.last_seen
  return !seen?'Status desconhecido':Date.now()-Date.parse(seen)<130000?'Online':'Ausente'
}
function profileCard(parent,id) {
  const p=person(id)
  if (!p) return
  const frame=node(parent,'div',null,'profileCard')
  const cover=node(frame,'div',null,'banner')
  cover.dataset.art=id===user.id?layout.get('banner'):'pulse'
  const face=monogram(frame,p.display_name)
  face.dataset.online=String(statusOf(id)==='Online')
  node(frame,'h2',p.display_name)
  const row=node(frame,'div',null,'row')
  node(row,'small','@'+p.handle,'grow')
  const copy=button(row,null,async()=>{
    try {await navigator.clipboard.writeText('@'+p.handle);notify('Identificador copiado.')}
    catch {notify('Selecione o identificador e copie manualmente.')}
  },'glyph quiet')
  copy.dataset.icon='copy'
  copy.title='Copiar identificador'
  copy.setAttribute('aria-label',copy.title)
  node(frame,'small',id===user.id?(guest()?'Convidado · acesso neste aparelho':'Minha conta'):statusOf(id))
}
function contextTitle() {
  return !scope?'Meu perfil':scope.room.kind==='dm'?'Perfil':'Na sala'
}
function renderContext(parent) {
  if (!data) return
  if (!scope) {
    profileCard(parent,user.id)
    button(parent,'Meu perfil e sons',profileView).dataset.icon='settings'
    node(parent,'h3','Minha rede')
    for (const [key,label,count] of [['users','Amigos',data.friends.filter(f=>f.accepted).length],
      ['grid','Salas',data.rooms.filter(r=>mine(r.id)?.joined&&r.kind!=='dm').length]]) {
      const summary=node(parent,'div',null,'row metric')
      badge(summary,key,18)
      node(summary,'span',label,'grow')
      node(summary,'b',String(count))
    }
    button(parent,'Personalizar',personalize,'quiet').dataset.icon='sliders'
    return
  }
  const joined=members(scope.id).filter(m=>m.joined&&person(m.user_id))
  if (scope.room.kind==='dm') {
    const id=joined.find(m=>m.user_id!==user.id)?.user_id
    if (!person(id)) { node(parent,'p','Perfil indisponível.');return }
    profileCard(parent,id)
    node(parent,'h3','Em comum')
    const shared=data.rooms.filter(r=>r.kind!=='dm'&&mine(r.id)?.joined&&members(r.id).some(m=>m.user_id===id&&m.joined))
    if (!shared.length) node(parent,'small','Vocês ainda não compartilham salas.')
    for (const r of shared) button(parent,roomName(r),()=>{panel.close();openRoom(r.id)},'shared quiet').dataset.icon=r.kind
    return
  }
  for (const [role,title] of [['owner','Responsável'],['mod','Moderação'],['member','Membros']]) {
    const list=joined.filter(m=>m.role===role)
    if (!list.length) continue
    node(parent,'h3',title+' · '+list.length)
    for (const {user_id:id} of list) {
      const row=node(parent,'div',null,'row roster')
      monogram(row,label(id)).dataset.online=String(statusOf(id)==='Online')
      const info=node(row,'div',null,'grow')
      node(info,'b',label(id))
      node(info,'small',id===user.id?'Você':statusOf(id))
    }
  }
}
function drawContext() {
  $('contextTitle').textContent=contextTitle()
  const host=$('contextBody')
  const y=host.scrollTop
  host.replaceChildren()
  renderContext(host)
  host.scrollTop=y
}
const activeModes=['voice','video','live','watch']
function fold(collapse) {
  $('media').hidden=collapse
  $('fold').textContent=collapse?'Voz, vídeo e live':'Recolher chamada'
  $('fold').setAttribute('aria-expanded',String(!collapse))
}
on('fold',()=>fold(!$('media').hidden))
new MutationObserver(()=>{
  fold(false)
  $('fold').hidden=$('media').dataset.mode!=='idle'
  $('callDock').hidden=!activeModes.includes($('media').dataset.mode)
}).observe($('media'),{attributes:true,attributeFilter:['data-mode']})
on('callDock',()=>{
  const target=$('media').querySelector('[data-action="mic"],[data-action="deafen"],[data-action="leave"]')
  target?.scrollIntoView({block:'nearest'})
  if (target) {
    $('media').tabIndex=-1
    $('media').focus({preventScroll:true})
  }
})

function connection() {
  const ok=navigator.onLine && peopleReady && (!scope||scope.ready)
  $('network').dataset.ok=String(ok)
  $('network').textContent=ok?'Online':'Reconectando'
  $('network').title=$('network').textContent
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
  if (changed) {drawPeople();drawRooms()}
}
// Only fresh, authorized INSERT events can ring. REST catch-up and own sends are silent.
function incomingMessage(row) {
  if (!data||!user||!row||row.author===user.id||!person(row.author)||!mine(row.room_id)?.joined||heard.has(row.id)) return
  heard.add(row.id)
  if (heard.size>512) heard.delete(heard.values().next().value)
  if (scope?.id!==row.room_id||$('home').dataset.view==='nav'||document.hidden) {
    unread.set(row.room_id,(unread.get(row.room_id)||0)+1)
    drawRooms()
  }
  cues.play('message')
}
function newInvitation(previous) {
  if (!previous) return false
  return data.friends.some(f=>!f.accepted&&f.recipient===user.id&&!previous.friends.some(old=>old.sender===f.sender&&old.recipient===f.recipient))||
    data.members.some(m=>m.user_id===user.id&&!m.joined&&!previous.members.some(old=>old.id===m.id))
}
function connect() {
  api.channel('people:'+user.id)
    .on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},e=>incomingMessage(e.new))
    .on('postgres_changes',{event:'*',schema:'public',table:'changes',filter:'user_id=eq.'+user.id},schedule)
    .on('postgres_changes',{event:'UPDATE',schema:'public',table:'presence'},e=>{
      if (data&&recordPresence(data,e.new)) {drawPeople();drawRooms()}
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
      if (newInvitation(previous)) cues.play('invite')
      for (const id of unread.keys()) if (!mine(id)?.joined) unread.delete(id)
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
  category='all'
  if (data) {drawRooms();drawPeople()}
}
on('people',directory)
function navigation() {
  if (!matchMedia('(max-width:780px)').matches) return
  scope?.media?.leave()
  $('home').dataset.view='nav'
}
on('back',navigation)
$('search').oninput=()=>drawRooms()
for (const b of filters) b.onclick=()=>{
  roomFilter=b.dataset.filter
  $('search').value=''
  drawRooms()
}
for (const b of categories) b.onclick=()=>{category=b.dataset.category;drawPeople()}
function drawRooms() {
  if (!data) return
  const root=$('rooms')
  const y=root.scrollTop
  root.replaceChildren()
  $('roomGlyph').replaceChildren(icon(scope?.room.kind||'users',23))
  $('findMessages').hidden=!scope
  $('people').setAttribute('aria-current',String(!scope))
  for (const b of filters) {
    const key=b.dataset.filter
    b.setAttribute('aria-pressed',String(roomFilter===key))
    const count=data.rooms.filter(r=>unread.has(r.id)&&(key==='home'||r.kind===key||(key==='group'&&r.kind==='private'))).length
    b.setAttribute('aria-label',count?b.title+' · '+count+' com mensagens novas':b.title)
    if (count) b.dataset.unread=String(count)
    else delete b.dataset.unread
  }
  const term=$('search').value.trim().toLocaleLowerCase()
  const rooms=data.rooms.filter(r=>mine(r.id)?.joined&&roomName(r).toLocaleLowerCase().includes(term)&&
    (roomFilter==='home'||r.kind===roomFilter||(roomFilter==='group'&&r.kind==='private')))
  rooms.sort((a,b)=>b.created_at.localeCompare(a.created_at))
  if (!rooms.length) {
    const empty=node(root,'div',null,'blank')
    badge(empty,term?'search':'dm',25)
    node(empty,'small',term?'Nenhuma sala encontrada.':roomFilter==='home'?'Convide um amigo ou crie sua primeira sala.':'Nenhuma conversa nesta categoria.')
  }
  for (const [kind,title] of [['dm','Diretas'],['group','Grupos'],['private','Privadas'],['community','Comunidades'],['music','Música']]) {
    const rows=rooms.filter(r=>r.kind===kind)
    if (!rows.length) continue
    node(root,'h3',title+' · '+rows.length)
    for (const r of rows) {
      const b=button(root,null,()=>openRoom(r.id))
      b.dataset.room=r.id
      b.dataset.icon='none'
      b.title=roomName(r)
      b.setAttribute('aria-current',String(scope?.id===r.id))
      if (kind==='dm') {
        const other=members(r.id).find(m=>m.user_id!==user.id)?.user_id
        monogram(b,roomName(r)).dataset.online=String(statusOf(other)==='Online')
      } else badge(node(b,'span',null,'roomBadge'),kind,18)
      node(b,'span',roomName(r),'grow')
      if (unread.has(r.id)) {
        const count=unread.get(r.id)
        node(b,'span',count>99?'99+':String(count),'bubble').setAttribute('aria-label',count+' novas mensagens')
      }
    }
  }
  root.scrollTop=y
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
  const me=$('me')
  me.replaceChildren()
  monogram(me,label(user.id))
  const idBox=node(me,'span',null,'grow')
  node(idBox,'b',label(user.id))
  node(idBox,'small','@'+person(user.id).handle)
  badge(me,'settings',17)
  for (const b of categories) b.setAttribute('aria-pressed',String(b.dataset.category===category))
  drawContext()
  const root=$('inbox')
  root.replaceChildren()
  const invites=data.rooms.filter(r=>mine(r.id)&&!mine(r.id).joined)
  const incoming=data.friends.filter(f=>!f.accepted&&f.recipient===user.id)
  $('people').textContent='Pessoas'+(invites.length+incoming.length?' ('+(invites.length+incoming.length)+')':'')
  const include=type=>category==='all'||category===type
  if (include('invites')&&invites.length) node(root,'h3','Convites para salas')
  for (const r of include('invites')?invites:[]) {
    const item=line(root,r.name,kinds[r.kind])
    const reply=async accept=>{
      await change('answer_invite',{p_room:r.id,p_accept:accept})
      if (accept) openRoom(r.id)
    }
    button(item,'Entrar na sala',()=>reply(true))
    button(item,'Recusar',()=>reply(false),'quiet')
  }
  for (const [accepted,title] of [[false,'Pedidos de amizade'],[true,'Amigos']]) {
    if (!include(accepted?'friends':'invites')) continue
    const list=data.friends.filter(f=>f.accepted===accepted)
    if (!list.length) continue
    node(root,'h3',title+' / '+list.length)
    for (const f of list) {
      const outgoing=f.sender===user.id
      const id=outgoing?f.recipient:f.sender
      const seen=data.presence[id]?.last_seen
      const status=!seen?'Status desconhecido':Date.now()-Date.parse(seen)<130000?'Online':'Ausente'
      const item=line(root,label(id),'@'+(person(id)?.handle||'…')+' · '+(accepted?status:(outgoing?'Enviado':'Recebido')))
      item.prepend(monogram(item,label(id)))
      if (accepted) button(item,'Conversar',async()=>openRoom(await change('open_dm',{p_user:id})))
      if (!accepted&&!outgoing) {
        const reply=ok=>change('answer_friend',{p_sender:id,p_accept:ok})
        button(item,'Aceitar',()=>reply(true),'primary')
        button(item,'Recusar',()=>reply(false),'quiet')
      } else button(item,accepted?'Remover':'Cancelar',()=>change('remove_friend',{p_user:id}),'quiet')
      button(item,'Bloquear',()=>block(id),'quiet')
    }
  }
  if (include('blocked')&&data.blocks.length) node(root,'h3','Bloqueados')
  for (const {target} of include('blocked')?data.blocks:[]) {
    const item=line(root,'Contato bloqueado','ID '+target.slice(0,8))
    button(item,'Desbloquear',()=>change('unblock_user',{p_user:target}))
  }
  if (!root.childElementCount) {
    const empty=node(root,'div',null,'welcome')
    badge(empty,category==='blocked'?'lock':category==='invites'?'bell':'users',34)
    const hint={all:'Sua primeira conversa',invites:'Nenhum convite pendente',friends:'Nenhum amigo adicionado',blocked:'Nenhum contato bloqueado'}
    node(empty,'h2',hint[category])
    if (category==='all'||category==='friends') {
      node(empty,'p','Compartilhe seu identificador ou crie uma sala para reunir a turma.')
      const actions=node(empty,'div',null,'row')
      button(actions,'Meu perfil',profileView).dataset.icon='user'
      button(actions,'Nova sala',()=>$('newRoom').click()).dataset.icon='plus'
    }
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
  fold(false)
  $('fold').hidden=true
  $('media').replaceChildren()
  $('callDock').hidden=true
  $('historySearch').hidden=true
  $('findMessages').setAttribute('aria-expanded','false')
  historyFilter.value=''
  $('messages').replaceChildren()
  $('write').reset()
  $('delivery').textContent=''
}

function openRoom(id) {
  const room=data.rooms.find(r=>r.id===id)
  if (!room||!mine(id)?.joined) return
  $('home').dataset.view='desk'
  unread.delete(id)
  if (scope?.id===id) {drawRooms();return}
  roomFilter='home'
  $('search').value=''
  closeRoom()
  const s={id,room,role:mine(id).role,rows:[],more:false,ready:false,unread:0}
  scope=s
  drawContext()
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
      if (!s.rows.some(m=>m.id===row.id)) incomingMessage(row)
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
        root:$('media'),userId:user.id,notify,label,voicePrefs,onCue:cues.play,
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
function searchHistory(open) {
  if (!scope) return
  $('historySearch').hidden=!open
  $('findMessages').setAttribute('aria-expanded',String(open))
  historyFilter.value=''
  drawMessages(scope,!open)
  if (open) historyFilter.focus()
  else $('findMessages').focus()
}
on('findMessages',()=>searchHistory($('historySearch').hidden))
on('endSearch',()=>searchHistory(false))
historyFilter.oninput=()=>{if (scope) drawMessages(scope,true)}
historyFilter.onkeydown=e=>{if (e.key==='Escape') {e.preventDefault();searchHistory(false)}}
function drawMessages(s,end=false) {
  if (s!==scope) return
  const root=$('messages')
  const atEnd=root.scrollHeight-root.scrollTop-root.clientHeight<80
  const y=root.scrollTop
  root.replaceChildren()
  if (s.more) button(root,'Mensagens anteriores',()=>historyPage(s,true),'quiet')
  const term=historyFilter.value.trim().toLocaleLowerCase()
  const rows=term?s.rows.filter(r=>(label(r.author)+' '+r.body).toLocaleLowerCase().includes(term)):s.rows
  $('historySearch').querySelector('output').textContent=String(rows.length)
  if (!rows.length&&s.ready) {
    const empty=node(root,'div',null,'blank')
    badge(empty,term?'search':s.room.kind,30)
    node(empty,'p',term?'Nenhum resultado no histórico carregado.':'Ainda não há mensagens. Escreva a primeira.')
  }
  let prev, day
  for (const row of rows) {
    const stamp=new Date(row.created_at)
    const next=stamp.toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'})
    const compact=!term&&day===next&&prev?.author===row.author&&stamp-Date.parse(prev.created_at)<180000
    if (day!==next) node(root,'div',next,'dateLine')
    day=next
    prev=row
    const item=node(root,'article',null,compact?'continuation':'')
    item.dataset.id=row.id
    if (!compact) monogram(item,label(row.author))
    const body=node(item,'div',null,'grow')
    const author=node(body,'b',label(row.author),compact?'sr':'')
    if (row.author===user.id&&!compact) node(author,'small','você','self')
    node(body,'time',stamp.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}),compact?'sr':'').dateTime=stamp.toISOString()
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
  if (scope&&$('home').dataset.view==='desk'&&unread.delete(scope.id)) drawRooms()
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
    cues.reset()
    user=null
    closeRoom()
    location.reload()
  }
})
result(api.auth.getSession()).then(({session})=>session&&start(session.user)).catch(handleError)
