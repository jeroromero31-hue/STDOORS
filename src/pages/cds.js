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
    import('../ui/ventajas3d.js').then(({ mountVentajas3D }) => {
      // 18 dic · ST: las ventajas en uno (texto y 3D juntos, sin la lámpara): ciclos, 8 = 9 y certificados
      mountVentajas3D(sec.querySelector('[data-v3]'), { ids: ['ciclos', 'cap', 'cert'], bare: true });
    });
  }, { rootMargin: '600px 0px' }).observe(sec);
}
