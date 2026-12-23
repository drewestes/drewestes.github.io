for(const trigger of document.querySelectorAll('.project-image[aria-haspopup="dialog"]')){
  const dialog=document.getElementById(trigger.getAttribute('aria-controls'));
  const stage=dialog.querySelector('.art-stage');
  const art=stage.querySelector('img');
  const zoom=dialog.querySelector('.art-zoom');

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
  trigger.onclick=()=>dialog.showModal();
  dialog.querySelector('.art-close').onclick=()=>dialog.close();
  dialog.onclick=e=>{
    if(e.target===dialog || e.target===stage) dialog.close();
  };
  dialog.onclose=()=>{
    fit();
    trigger.focus({preventScroll:true});
  };
  zoom.onclick=()=>magnify();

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
