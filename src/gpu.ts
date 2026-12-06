export interface Gpu {
  adapter: GPUAdapter;
  device: GPUDevice;
  format: GPUTextureFormat;
}

export async function initGpu(): Promise<Gpu> {
  if (!navigator.gpu) throw new Error('This browser has no WebGPU.');
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('No WebGPU adapter was found.');
  const device = await adapter.requestDevice({
    requiredLimits: {
      maxStorageBufferBindingSize: adapter.limits.maxStorageBufferBindingSize,
      maxBufferSize: adapter.limits.maxBufferSize,
      maxStorageBuffersPerShaderStage: Math.min(10, adapter.limits.maxStorageBuffersPerShaderStage),
    },
  });
  device.lost.then((info) => console.error('WebGPU device lost:', info.message));
  return { adapter, device, format: navigator.gpu.getPreferredCanvasFormat() };
}
