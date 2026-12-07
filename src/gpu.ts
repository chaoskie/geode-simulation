export interface Gpu {
  adapter: GPUAdapter;
  device: GPUDevice;
  format: GPUTextureFormat;
  /** True when the device was created with `timestamp-query`, so passes can be timed on the GPU. */
  timestamps: boolean;
}

export async function initGpu(): Promise<Gpu> {
  if (!navigator.gpu) throw new Error('This browser has no WebGPU.');
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('No WebGPU adapter was found.');
  const timestamps = adapter.features.has('timestamp-query');
  const device = await adapter.requestDevice({
    requiredFeatures: timestamps ? ['timestamp-query'] : [],
    requiredLimits: {
      maxStorageBufferBindingSize: adapter.limits.maxStorageBufferBindingSize,
      maxBufferSize: adapter.limits.maxBufferSize,
      maxStorageBuffersPerShaderStage: Math.min(10, adapter.limits.maxStorageBuffersPerShaderStage),
    },
  });
  device.lost.then((info) => console.error('WebGPU device lost:', info.message));
  return { adapter, device, format: navigator.gpu.getPreferredCanvasFormat(), timestamps };
}
