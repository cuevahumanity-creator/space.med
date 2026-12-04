// Repite la animación del símbolo recargando la imagen.
const img = document.getElementById('anim');
document.getElementById('otraVez')?.addEventListener('click', () => { const s = img.src.split('?')[0]; img.src = s + '?' + Date.now(); });
