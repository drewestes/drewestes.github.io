for(const trigger of document.querySelectorAll('.project-image[aria-haspopup="dialog"]')){
  const dialog=document.getElementById(trigger.getAttribute('aria-controls'));
  const stage=dialog.querySelector('.art-stage');
  const art=stage.querySelector('img');
  const zoom=dialog.querySelector('.art-zoom');
  const artworkLabel=dialog.getAttribute('aria-label');
  let opener=trigger,player=null,restoreTab=null;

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
  dialog.onclose=()=>{
    if(player){
      player.remove();
      player=null;
      restoreTab?.();
      restoreTab=null;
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
    const links=trigger.closest('article').querySelectorAll('.project-action,.art-action');
    const gameURL=links[0].href;
    const onGamePage=()=>history.state?.workbenchGame===dialog.id;
    function play(link){
      if(player) return;
      fit();
      expand(false);
      dialog.classList.add('playing');
      dialog.setAttribute('aria-label',dialog.dataset.game);
      stage.setAttribute('aria-label','Game');
      openView(link);
      const frame=player=document.createElement('iframe');
      frame.title=dialog.dataset.game;
      frame.src=gameURL;
      const title=document.title;
      const icons=[...document.querySelectorAll('link[rel~="icon"]')];
      let gameIcon;
      document.title=frame.title;
      frame.onload=()=>{
        if(frame!==player || !dialog.open) return;
        const page=frame.contentDocument;
        document.title=page?.title || frame.title;
        const icon=page?.querySelector('link[rel~="icon"]');
        if(icon){
          icons.forEach(el=>el.remove());
          gameIcon?.remove();
          gameIcon=icon.cloneNode();
          gameIcon.href=icon.href;
          document.head.append(gameIcon);
        }
        frame.focus({preventScroll:true});
      };
      restoreTab=()=>{
        document.title=title;
        gameIcon?.remove();
        if(gameIcon) document.head.append(...icons);
      };
      stage.append(frame);
    }
    // Share the standalone game URL while keeping the resizable tabletop.
    // Browser Back and Exit both unwind only the entry created by Play.
    exit.onclick=()=>{if(onGamePage()) history.back();else dialog.close()};
    // Escape is a game control while focus is inside the frame.
    dialog.oncancel=e=>{
      if(!player) return;
      e.preventDefault();
      if(document.activeElement!==player) exit.click();
    };
    window.addEventListener('popstate',()=>{
      if(onGamePage()) play(links[0]);
      else if(player) dialog.close();
    });
    // Keep native navigation for touch, new tabs and other origins.
    for(const link of links){
      link.addEventListener('click',event=>{
        if(!desktop.matches || link.origin!==location.origin || event.defaultPrevented || event.button!==0 ||
           event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if(player) return;
        history.pushState({workbenchGame:dialog.id},'',gameURL);
        play(link);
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
