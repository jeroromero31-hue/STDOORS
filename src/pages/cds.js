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
      mountVentajas3D(sec.querySelector('[data-v3]'), { ids: ['ciclos', 'gar', 'cert', 'cap', 'load', 'seal', 'hold', 'torque', 'level', 'mullion', 'led'], title: 'Cada ventaja, en 3D', lead: 'Desliza: ciclos de apertura, garantía, certificados, capacidad, carga, sello, Hold Open, Kwik Torque, Kwik Level, columnas T y Key LED, con las cifras de CDS.' });
    });
  }, { rootMargin: '600px 0px' }).observe(sec);
}
