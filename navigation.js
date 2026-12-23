(() => {
  for (const button of document.querySelectorAll('button.marker-media')) {
    button.addEventListener('click', () => {
      const viewer = document.createElement('dialog');
      viewer.className = 'photo-view';
      const photo = button.querySelector('img').cloneNode();
      photo.loading = 'eager';
      viewer.setAttribute('aria-label', photo.alt);
      const close = document.createElement('button');
      close.textContent = '×';
      close.setAttribute('aria-label', 'Close photo');
      viewer.append(photo, close);
      document.body.append(viewer);
      viewer.onclick = () => viewer.close();
      viewer.onclose = () => viewer.remove();
      viewer.showModal();
    });
  }
  const topBar=document.querySelector('.bar');
  const menuButton=document.querySelector('#menu');
  const mainNav=document.querySelector('#navigation');
  const panels=Array.from(document.querySelectorAll('[data-page]'));
  const home=panels.find(el=>el.dataset.page==='home');
  const routes=new Map(panels.map(el=>[el.dataset.page,el]));
  const portable=panels.length>1;
  const pause=document.getElementById('motion');
  const initialTitle=document.title;
  const skip=document.querySelector('.skip');
  let visible=home || panels[0];
  let lastPlace=null;
  const closeMenu=()=>{
    mainNav.classList.remove('open');
    menuButton.setAttribute('aria-expanded','false');
  };
  const menuLayout=matchMedia('(max-width:760px),(max-aspect-ratio:4/5)');
  menuLayout.addEventListener('change',closeMenu);
  menuButton.onclick=()=>{
    if(mainNav.classList.contains('open')) closeMenu();
    else {mainNav.classList.add('open');menuButton.setAttribute('aria-expanded','true')}
  };
  document.addEventListener('click',e=>{if(!menuButton.contains(e.target)) closeMenu()});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && mainNav.classList.contains('open')){closeMenu();menuButton.focus()}
  });
  topBar.addEventListener('focusout',e=>{if(!topBar.contains(e.relatedTarget)) closeMenu()});
  const pageTop=()=>{
    visible.querySelector('h1').focus({preventScroll:true});
    window.scrollTo({top:0,behavior:'instant'});
  };
  function showPage(restoring=false){
    const id=location.hash.slice(1);
    const next=routes.get(id.replace(/-content$/,'')) || home;
    if(next===visible) return;
    closeMenu();
    const dialog=document.querySelector('dialog[open]');
    if(dialog) dialog.close();
    const inside=next!==home;
    for(const el of panels) el.hidden=el!==next;
    visible=next;
    topBar.inert=false;
    topBar.classList.remove('depart');
    topBar.classList.toggle('compact',inside);
    document.body.classList.toggle('inside',inside);
    for(const link of mainNav.querySelectorAll('a')){
      if(inside && link.hash==='#projects')link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
    if(pause) pause.hidden=inside;
    document.title=inside?next.dataset.title+' · Drew Estes':initialTitle;
    skip.setAttribute('href',inside?'#'+next.dataset.page+'-content':'#work');
    skip.textContent=inside?'Skip to content':'Skip to work';
    if(inside){
      pageTop();
    }else{
      window.dispatchEvent(new Event('resize'));
      const anchor=document.getElementById(id);
      if(restoring && lastPlace && lastPlace.hash===location.hash){
        lastPlace.origin.focus({preventScroll:true});
        window.scrollTo({top:lastPlace.y,behavior:'instant'});
      }else if(!anchor || id==='home') pageTop();
      else {
        anchor.setAttribute('tabindex','-1');
        anchor.focus({preventScroll:true});
        anchor.scrollIntoView({block:'start',behavior:'instant'});
      }
    }
  }
  if(portable){
    // Local preview routes, including typed URLs and the browser's Back button.
    document.addEventListener('click',event=>{
      const link=event.target.closest('a[href^="#"]');
      if(!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button!==0) return;
      if(link.hash==='#'+visible.dataset.page && visible!==home){event.preventDefault();pageTop();return}
      const next=routes.get(link.hash.slice(1))||home;
      if(next===visible || link.classList.contains('skip')) return;
      event.preventDefault();
      if(visible===home) lastPlace={hash:location.hash, y:scrollY, origin:link};
      if(location.hash!==link.hash) location.hash=link.hash;
      showPage();
    });
    window.addEventListener('hashchange',()=>showPage(true));
    showPage();
  }
  // Keep undated notes in their original order after the dated entries.
  const feed=document.querySelector('.entries');
  if(feed){
    const entries=Array.from(feed.querySelectorAll('article'));
    const dateOf=entry=>entry.querySelector('time')?.dateTime||'';
    entries.sort((a,b)=>dateOf(b).localeCompare(dateOf(a)));
    feed.append(...entries);
  }
})();
