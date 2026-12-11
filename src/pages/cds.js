import { mountDoorPage } from '../ui/doorPage.js';
import { mountCdsSections, mountCdsExtras } from '../ui/cdsPage.js';
import { createCDS } from '../viewers/cds.js';
import { mountMarcas } from '../ui/cdsMarcas.js';

mountDoorPage({
  familia: 'cds', nombre: 'Puertas Reach In (juego de 3)', poster: 'img/puertas/cds.webp', section: 'cds',
  createViewer: (stage) => createCDS(stage),
  extend: mountCdsExtras,
});
mountCdsSections();
mountMarcas();
// ventajas en 3D: se cargan al acercarse a la sección (el 3D de la puerta va primero)
{
  const sec = document.querySelector('#ventajas');
  if (sec) new IntersectionObserver((es, io) => {
    if (!es[0].isIntersecting) return; io.disconnect();
    import('../ui/ventajas3d.js').then(({ mountLedReveal, mountVentajas3D }) => {
      mountLedReveal(sec.querySelector('[data-led]'));
      mountVentajas3D(sec.querySelector('[data-v3]'), { ids: ['hold', 'torque', 'level', 'seal', 'mullion', 'led', 'load', 'cap', 'gar'], eyebrow: 'Tecnología CDS', title: 'Cada tecnología, en acción', lead: '' });
    });
  }, { rootMargin: '600px 0px' }).observe(sec);
}
