import { mountDoorPage } from '../ui/doorPage.js';
import { mountCdsSections, mountCdsExtras } from '../ui/cdsPage.js';
import { createCDS } from '../viewers/cds.js';
import { mountVentajas } from '../ui/cdsVentajas.js';

mountDoorPage({
  familia: 'cds', nombre: 'Puertas Reach In (juego de 3)', poster: 'img/puertas/cds.webp', section: 'cds',
  createViewer: (stage) => createCDS(stage),
  extend: mountCdsExtras,
});
mountCdsSections();
mountVentajas();
