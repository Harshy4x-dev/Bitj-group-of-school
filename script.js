const menuButton=document.querySelector('.menu-toggle');const navigation=document.querySelector('.main-nav');if(menuButton&&navigation){menuButton.addEventListener('click',()=>{const open=navigation.classList.toggle('open');menuButton.setAttribute('aria-expanded',String(open));menuButton.setAttribute('aria-label',open?'Close navigation':'Open navigation')});navigation.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{navigation.classList.remove('open');menuButton.setAttribute('aria-expanded','false');menuButton.setAttribute('aria-label','Open navigation')}))}const year=document.getElementById('year');if(year)year.textContent=new Date().getFullYear();

// Register the BITJ offline-ready web app service worker.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.error('BITJ app setup could not be registered:', error);
    });
  });
}
