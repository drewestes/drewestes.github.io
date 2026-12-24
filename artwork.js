for(const trigger of document.querySelectorAll('.project-image[aria-haspopup="dialog"]')){
  const dialog=document.getElementById(trigger.getAttribute('aria-controls'));
  const stage=dialog.querySelector('.art-stage');
  const art=stage.querySelector('img');
  const zoom=dialog.querySelector('.art-zoom');
  const artworkLabel=dialog.getAttribute('aria-label');
  let opener=trigger,player=null;

  function openView(from){
    if(dialog.open) return;
    opener=from;
    dialog.showModal();
  }
  function fit(){
    dialog.classList.remove('zoomed');
    stage.style.removeProperty('--zoom-width');
    stage.tabIndex=-1;
    zoom.title='Zoom in';
    zoom.setAttribute('aria-label',zoom.title);
  }
  function magnify(x=.5,y=.5){
    if(dialog.classList.contains('zoomed')) return fit();
    stage.style.setProperty('--zoom-width',Math.max(art.clientWidth*2,Math.min(art.naturalWidth,1200))+'px');
    dialog.classList.add('zoomed');
    stage.tabIndex=0;
    stage.scrollLeft=x*art.clientWidth-stage.clientWidth/2;
    stage.scrollTop=y*art.clientHeight-stage.clientHeight/2;
    zoom.title='Fit to screen';
    zoom.setAttribute('aria-label',zoom.title);
  }
  trigger.onclick=()=>openView(trigger);
  dialog.querySelector('.art-close').onclick=()=>dialog.close();
  dialog.onclick=e=>{
    if(!player && (e.target===dialog || e.target===stage)) dialog.close();
  };
  // Escape is also a game key. Clicking the table must not discard a session.
  dialog.oncancel=e=>{
    if(player && document.activeElement===player) e.preventDefault();
  };
  dialog.onclose=()=>{
    if(player){
      player.remove();
      player=null;
      dialog.classList.remove('playing','expanded');
      dialog.setAttribute('aria-label',artworkLabel);
      stage.setAttribute('aria-label','Artwork');
    }
    fit();
    opener.focus({preventScroll:true});
  };
  zoom.onclick=()=>magnify();

  if(dialog.dataset.game){
    const desktop=matchMedia('(hover:hover) and (pointer:fine) and (min-width:761px) and (min-height:541px)');
    const resize=dialog.querySelector('.game-expand');
    const exit=dialog.querySelector('.game-exit');
    function expand(on){
      dialog.classList.toggle('expanded',on);
      resize.title=on?'Restore game size':'Enlarge game';
      resize.setAttribute('aria-label',resize.title);
      resize.setAttribute('aria-pressed',String(on));
    }
    resize.onclick=()=>{
      expand(!dialog.classList.contains('expanded'));
      player.focus({preventScroll:true});
    };
    exit.onclick=()=>dialog.close();

    // Both links remain ordinary links for phones, new tabs and modified clicks.
    for(const link of trigger.closest('article').querySelectorAll('.project-action,.art-action')){
      link.addEventListener('click',event=>{
        if(!desktop.matches || event.defaultPrevented || event.button!==0 ||
           event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if(player) return;
        fit();
        expand(false);
        dialog.classList.add('playing');
        dialog.setAttribute('aria-label',dialog.dataset.game);
        stage.setAttribute('aria-label','Game');
        openView(link);
        player=document.createElement('iframe');
        player.title=dialog.dataset.game;
        player.src=link.href;
        player.onload=()=>player?.focus({preventScroll:true});
        stage.append(player);
      });
    }
  }

  // Native scrolling handles touch and keyboard. Also support dragging with a mouse.
  let drag,moved;
  art.draggable=false;
  art.onpointerdown=e=>{
    moved=false;
    if(e.pointerType!=='mouse' || e.button!==0 || !dialog.classList.contains('zoomed')) return;
    art.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,left:stage.scrollLeft,top:stage.scrollTop};
  };
  art.onpointermove=e=>{
    if(!drag) return;
    if(Math.hypot(drag.x-e.clientX,drag.y-e.clientY)>4) moved=true;
    stage.scrollLeft=drag.left+drag.x-e.clientX;
    stage.scrollTop=drag.top+drag.y-e.clientY;
  };
  art.onlostpointercapture=()=>{drag=null};
  art.onclick=e=>{
    if(moved) return;
    const box=art.getBoundingClientRect();
    magnify((e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height);
  };
}
