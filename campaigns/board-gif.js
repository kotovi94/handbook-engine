export async function exportBoardGif(snapshot) {
  if (typeof Worker !== 'function' || typeof OffscreenCanvas !== 'function') {
    throw new Error('Este navegador no admite la exportación en segundo plano.');
  }
  const worker = new Worker(new URL('./board-gif.worker.js', import.meta.url), { type: 'module' });
  let timeout;
  try {
    const bytes = await new Promise((resolve, reject) => {
      worker.onmessage = ({ data }) => data.bytes ? resolve(data.bytes) : reject(new Error(data.error || 'Error de GIF'));
      worker.onerror = () => reject(new Error('No se pudo iniciar el codificador.'));
      timeout = window.setTimeout(() => reject(new Error('La exportación excedió el tiempo de espera.')), 20000);
      worker.postMessage(snapshot);
    });
    const url = URL.createObjectURL(new Blob([bytes], { type: 'image/gif' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tablero-d20.gif';
    document.body.appendChild(link);
    try { link.click(); } finally {
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
  } finally {
    window.clearTimeout(timeout);
    worker.terminate();
  }
}
