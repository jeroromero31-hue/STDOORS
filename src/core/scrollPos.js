// 14 dic · posición de scroll guardada. Leer window.scrollY dentro de requestAnimationFrame, después de que otra
// animación cambió estilos, obliga al navegador a recalcular el diseño de toda la página en ese momento (en Android, el
// tirón al bajar por el Inicio). El evento de scroll llega antes de los cuadros de animación y con el diseño ya hecho:
// ahí se lee una sola vez y todos usan este valor.
let y = typeof window !== 'undefined' ? window.scrollY : 0;
const upd = () => { y = window.scrollY; };
if (typeof window !== 'undefined') {
  addEventListener('scroll', upd, { passive: true, capture: true });
  addEventListener('resize', upd, { passive: true });
}
export const SY = () => y;
