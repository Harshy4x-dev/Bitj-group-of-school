const menuButton=document.querySelector('.menu-toggle');const navigation=document.querySelector('.main-nav');if(menuButton&&navigation){menuButton.addEventListener('click',()=>{const open=navigation.classList.toggle('open');menuButton.setAttribute('aria-expanded',String(open));menuButton.setAttribute('aria-label',open?'Close navigation':'Open navigation')});navigation.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{navigation.classList.remove('open');menuButton.setAttribute('aria-expanded','false');menuButton.setAttribute('aria-label','Open navigation')}))}const year=document.getElementById('year');if(year)year.textContent=new Date().getFullYear();

// Register the BITJ offline-ready web app service worker.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.error('BITJ app setup could not be registered:', error);
    });
  });
}

/* BITJ AI assistant — API key remains on the server */
(() => {
  const panel=document.getElementById('bitj-ai-panel');
  const launcher=document.querySelector('.bitj-ai-launch');
  if(!panel||!launcher)return;
  const close=panel.querySelector('.bitj-ai-close');
  const form=document.getElementById('bitj-ai-form');
  const input=document.getElementById('bitj-ai-input');
  const messages=document.getElementById('bitj-ai-messages');
  const modeButtons=[...panel.querySelectorAll('[data-ai-mode]')];
  const level=document.getElementById('bitj-ai-level');
  const schoolClass=document.getElementById('bitj-ai-class');
  const subject=document.getElementById('bitj-ai-subject');
  let mode='learn';
  const history=[];
  const toggle=open=>{panel.hidden=!open;launcher.setAttribute('aria-expanded',String(open));if(open)input.focus()};
  launcher.addEventListener('click',()=>toggle(panel.hidden));
  close.addEventListener('click',()=>toggle(false));
  modeButtons.forEach(button=>button.addEventListener('click',()=>{mode=button.dataset.aiMode;modeButtons.forEach(item=>item.classList.toggle('active',item===button))}));
  panel.querySelectorAll('[data-ai-prompt]').forEach(button=>button.addEventListener('click',()=>{input.value=button.dataset.aiPrompt;input.focus()}));
  const addMessage=(text,kind)=>{const node=document.createElement('div');node.className='bitj-ai-message '+kind;node.textContent=text;messages.appendChild(node);messages.scrollTop=messages.scrollHeight;return node};
  form.addEventListener('submit',async event=>{
    event.preventDefault();const message=input.value.trim();if(!message)return;
    input.value='';addMessage(message,'user');
    const waiting=addMessage('Thinking…','assistant');
    const submit=form.querySelector('button');submit.disabled=true;
    try{
      const response=await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message,mode,level:level.value,schoolClass:schoolClass.value.trim(),subject:subject.value,history})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||'Please try again.');
      waiting.textContent=data.answer;
      history.push({role:'user',text:message},{role:'model',text:data.answer});
      if(history.length>8)history.splice(0,history.length-8);
    }catch(error){waiting.textContent=error.message||'Connection problem. Please try again.'}
    finally{submit.disabled=false;messages.scrollTop=messages.scrollHeight;input.focus()}
  });
})();
