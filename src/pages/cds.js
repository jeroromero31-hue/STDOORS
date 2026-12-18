import { mountDoorPage } from '../ui/doorPage.js';
import { mountCdsSections, mountCdsExtras, mountVband } from '../ui/cdsPage.js';
import { createCDS } from '../viewers/cds.js';
import { mountMarcas } from '../ui/cdsMarcas.js';

mountDoorPage({
  familia: 'cds', nombre: 'Puertas Reach In (juego de 3)', poster: 'img/puertas/cds.webp', section: 'cds',
  createViewer: (stage) => createCDS(stage),
  extend: (ctx) => { mountCdsExtras(ctx); mountVband(ctx); },
});
mountCdsSections();
mountMarcas();
// ventajas en 3D: los textos se arman en un rato libre después de cargar (así un enlace a #ventajas llega al lugar
// correcto, sin que la página crezca a medio camino); el 3D arranca solo cuando la sección se acerca
{
  const sec = document.querySelector('#ventajas');
  const go = () => import('../ui/ventajas3d.js').then(({ mountVentajas3D }) => {
    // 18 dic · ST: la puerta va primero; después las tres ventajas con texto y 3D juntos: ciclos, 8 = 9 y certificados
    mountVentajas3D(sec.querySelector('[data-v3]'), { ids: ['ciclos', 'cap', 'cert'], title: 'Ventajas, en 3D' });
  });
  let started = null;
  const start = () => started || (started = go());
  if (sec) {
    (window.requestIdleCallback || ((f) => setTimeout(f, 300)))(start, { timeout: 1500 });
    // enlace a las ventajas antes de que estén armadas: primero se arman y luego se llega
    // 18 dic · cada ventaja de la franja lleva a su capítulo (#v3-ciclos, #v3-cap, #v3-cert), con su escena a media animación
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href="#ventajas"], a[href^="#v3-"]'); if (!a) return;
      e.preventDefault();
      const id = a.getAttribute('href');
      start().then(() => requestAnimationFrame(() => {
        const t = document.querySelector(id) || sec;
        t.scrollIntoView({ behavior: 'smooth', block: id === '#ventajas' ? 'start' : 'center' });
        history.replaceState(null, '', id);
      }));
    });
  }
}
