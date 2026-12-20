import {renderUiIcon as commandIcon} from './icons.js';
import './style.css';
// Configuration is obtained before Auth starts. A first open without the service
// must remain understandable even when there is no cached public configuration.
try { await import('./main.ts'); }
catch (error) {
 const root=document.getElementById('app')!;
 root.innerHTML=`<div class="shell"><main id="main" tabindex="-1"><section class="card" role="alert"><h1>Não foi possível abrir o Um</h1><p>Confira a conexão e tente novamente. O serviço precisa estar disponível na primeira abertura deste dispositivo.</p><button type="button" class="control icon-button icon-button--labeled" id="retry-open" aria-label="Tentar novamente">${commandIcon('reset')}<span class="icon-button__label">Tentar novamente</span></button></section></main></div>`;
 if((error as any)?.code==='UPDATE_REQUIRED')root.querySelector('p')!.textContent='Atualize o Um e feche as outras abas antes de tentar novamente.';
 root.querySelector('#retry-open')!.addEventListener('click',()=>location.reload());
 root.querySelector<HTMLElement>('main')!.focus();
}
