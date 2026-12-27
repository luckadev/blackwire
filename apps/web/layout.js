// Widths are preferences. Temporary constraints on narrow displays never overwrite them.
const $ = id => document.getElementById(id)
const defaults = {list:264,info:278,hidden:false,banner:'pulse',compact:false}
const clamp=(n,min,max)=>Math.max(min,Math.min(n,max))
const panels={
  list:{min:220,max:420,sign:1,id:'splitList'},
  info:{min:230,max:400,sign:-1,id:'splitInfo'}
}

export function workspace(showDetails) {
  const home=$('home')
  const wide=matchMedia('(min-width:1100px)')
  let prefs={...defaults}, storageKey
  function save() {
    if (!storageKey) return
    try { localStorage.setItem(storageKey,JSON.stringify(prefs)) } catch { /* Session only. */ }
  }
  function apply() {
    const open=wide.matches&&!prefs.hidden
    home.dataset.details=String(open)
    home.dataset.compact=String(prefs.compact)
    home.dataset.banner=prefs.banner
    if (!matchMedia('(max-width:780px)').matches) home.dataset.view='desk'
    const toggle=$('togglePanel')
    toggle.setAttribute('aria-controls',wide.matches?'context':'panel')
    if (wide.matches) {
      toggle.setAttribute('aria-expanded',String(open))
      toggle.removeAttribute('aria-haspopup')
    } else {
      toggle.removeAttribute('aria-expanded')
      toggle.setAttribute('aria-haspopup','dialog')
    }
    $('togglePanel').title=wide.matches?(open?'Ocultar detalhes':'Mostrar detalhes'):'Ver detalhes'
    // Keep the transcript usable at high zoom and when both panes are enlarged.
    let available=Math.max(220,window.innerWidth-68-430)
    for(const [key,{min,max,id}] of Object.entries(panels)) {
      const bar=$(id)
      const upper=clamp(available-(open&&key==='list'?panels.info.min:0),min,max)
      const n=clamp(prefs[key],min,upper)
      home.style.setProperty('--'+key,n+'px')
      bar.setAttribute('aria-valuemin',String(min))
      bar.setAttribute('aria-valuemax',String(upper))
      bar.setAttribute('aria-valuenow',String(n))
      bar.setAttribute('aria-valuetext',n+' pixels')
      available-=n
    }
  }
  function set(key,value) { prefs[key]=value;apply();save() }
  for (const [key,{min,id,sign}] of Object.entries(panels)) {
    const bar=$(id)
    let drag
    const value=()=>Number(bar.getAttribute('aria-valuenow'))
    const update=n=>{prefs[key]=clamp(Math.round(n),min,Number(bar.getAttribute('aria-valuemax')));apply()}
    bar.onpointerdown=e=>{
      if (e.button!==0||!e.isPrimary) return
      bar.setPointerCapture(e.pointerId)
      drag={id:e.pointerId,x:e.clientX,width:value()}
      bar.dataset.dragging='true'
    }
    bar.onpointermove=e=>{
      if (drag?.id===e.pointerId) update(drag.width+sign*(e.clientX-drag.x))
    }
    bar.onlostpointercapture=e=>{
      if (drag?.id!==e.pointerId) return
      drag=null
      delete bar.dataset.dragging
      save()
    }
    bar.ondblclick=()=>set(key,defaults[key])
    bar.onkeydown=e=>{
      const step=sign*(e.shiftKey?32:8)
      const next={ArrowLeft:value()-step,ArrowRight:value()+step,Home:min,End:Infinity}[e.key]
      if (typeof next!=='number') return
      e.preventDefault()
      update(next)
      save()
    }
  }
  $('togglePanel').onclick=()=>wide.matches?set('hidden',!prefs.hidden):showDetails()
  $('hidePanel').onclick=()=>{set('hidden',true);$('togglePanel').focus()}
  window.addEventListener('resize',apply)
  return {
    account(id) {
      storageKey='bw.layout.1.'+id
      prefs={...defaults}
      try {
        const saved=JSON.parse(localStorage.getItem(storageKey))
        if (saved) {
          for (const k of ['list','info']) if (Number.isInteger(saved[k])) prefs[k]=saved[k]
          for (const k of ['hidden','compact']) prefs[k]=saved[k]===true
          if (['pulse','grid','orbit'].includes(saved.banner)) prefs.banner=saved.banner
        }
      } catch { /* Ignore invalid or unavailable preferences. */ }
      apply()
    },
    get:key=>prefs[key],set,
    reset(){prefs={...defaults};apply();save()}
  }
}
