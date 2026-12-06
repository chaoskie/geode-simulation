import { initGpu } from './gpu';

function fatal(msg: string) {
  document.getElementById('fatal-msg')!.textContent = msg;
  document.getElementById('fatal')!.classList.add('show');
}

async function boot() {
  let gpu;
  try {
    gpu = await initGpu();
  } catch (e) {
    fatal(String((e as Error).message ?? e));
    return;
  }
  const canvas = document.getElementById('stage') as HTMLCanvasElement;
  const ctx = canvas.getContext('webgpu')!;
  ctx.configure({ device: gpu.device, format: gpu.format, alphaMode: 'opaque' });
  const frame = () => {
    const dpr = Math.min(window.devicePixelRatio, 2);
    const w = Math.floor(canvas.clientWidth * dpr), h = Math.floor(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const enc = gpu.device.createCommandEncoder();
    enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0.07, g: 0.07, b: 0.08, a: 1 } }] }).end();
    gpu.device.queue.submit([enc.finish()]);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

boot();
