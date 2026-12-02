import { Mat4, Vec3, Quat } from 'gl-matrix';
import { GUI } from 'lil-gui';


const adapter = await navigator.gpu.requestAdapter({
    powerPreference: "high-performance"
});

if (adapter === null) {
    throw new Error("Brskalnik ne podpira WebGPUja.");
}
const device = await adapter.requestDevice();

const canvas = document.querySelector("canvas");
if (canvas === null) {
    throw new Error("Platno ne obstaja.");
}

const context = canvas.getContext("webgpu");
if (context === null) {
    throw new Error("Kontekst webgpu ne obstaja.");
}

const format = navigator.gpu.getPreferredCanvasFormat();
context.configure({ device, format });

const firstSceneTexture = device.createTexture({
    size: [canvas.width, canvas.height],
    format: format,
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING
});
const firstSceneTextureView = firstSceneTexture.createView();

const vertices = new Float32Array([
  // positions   // texc  // normals

  // Front
  -1, -1,  1,    0, 0,    0,  0,  1,
   1, -1,  1,    1, 0,    0,  0,  1,
   1,  1,  1,    1, 1,    0,  0,  1,
  -1,  1,  1,    0, 1,    0,  0,  1,

  // Back
   1, -1, -1,    0, 0,    0,  0, -1,
  -1, -1, -1,    1, 0,    0,  0, -1,
  -1,  1, -1,    1, 1,    0,  0, -1,
   1,  1, -1,    0, 1,    0,  0, -1,

  // Left
  -1, -1, -1,    0, 0,   -1,  0,  0,
  -1, -1,  1,    1, 0,   -1,  0,  0,
  -1,  1,  1,    1, 1,   -1,  0,  0,
  -1,  1, -1,    0, 1,   -1,  0,  0,

  // Right
   1, -1,  1,    0, 0,    1,  0,  0,
   1, -1, -1,    1, 0,    1,  0,  0,
   1,  1, -1,    1, 1,    1,  0,  0,
   1,  1,  1,    0, 1,    1,  0,  0,

  // Top
  -1,  1,  1,    0, 0,    0,  1,  0,
   1,  1,  1,    1, 0,    0,  1,  0,
   1,  1, -1,    1, 1,    0,  1,  0,
  -1,  1, -1,    0, 1,    0,  1,  0,

  // Bottom
  -1, -1, -1,    0, 0,    0, -1,  0,
   1, -1, -1,    1, 0,    0, -1,  0,
   1, -1,  1,    1, 1,    0, -1,  0,
  -1, -1,  1,    0, 1,    0, -1,  0,
]);

const indices = new Uint32Array([
  // Front
   0,  1,  2,
   0,  2,  3,

  // Back
   4,  5,  6,
   4,  6,  7,

  // Left
   8,  9, 10,
   8, 10, 11,

  // Right
  12, 13, 14,
  12, 14, 15,

  // Top
  16, 17, 18,
  16, 18, 19,

  // Bottom
  20, 21, 22,
  20, 22, 23,
]);


const planeVertices = new Float32Array([
    -1, -1, -1,    0, 0,    0, -1,  0,
     1, -1, -1,    1, 0,    0, -1,  0,
     1, -1,  1,    1, 1,    0, -1,  0,
    -1, -1,  1,    0, 1,    0, -1,  0,
]);
const planeIndices = new Uint32Array([
    0, 1, 2,
    0, 2, 3,
]);

const viewMatrix = Mat4.fromTranslation(new Mat4(), [0, 0, -5]);

const projectionMatrix = Mat4.perspectiveZO(new Mat4(), 1, 1, 0.01, 1000);


const vertexBuffer = device.createBuffer({
  size: vertices.byteLength,
  usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.VERTEX
})

device.queue.writeBuffer(vertexBuffer, 0, vertices);

const indexBuffer = device.createBuffer({
  size: indices.byteLength,
  usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.INDEX
});

const planeVertexBuffer = device.createBuffer({
    size: planeVertices.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
});

const planeIndexBuffer = device.createBuffer({
    size: planeIndices.byteLength,
    usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
});

device.queue.writeBuffer(planeIndexBuffer, 0, planeIndices);
device.queue.writeBuffer(planeVertexBuffer, 0, planeVertices);

const depthTexture = device.createTexture({
    size: [canvas.width, canvas.height],
    format: 'depth24plus',
    usage: GPUTextureUsage.RENDER_ATTACHMENT,
});

const imageBitmap = await fetch('image.png')
    .then(response => response.blob())
    .then(blob => createImageBitmap(blob));


const texture = device.createTexture({
    size: [imageBitmap.width, imageBitmap.height],
    format: 'rgba8unorm',
    usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.RENDER_ATTACHMENT |
        GPUTextureUsage.COPY_DST,
});

device.queue.copyExternalImageToTexture(
    { source: imageBitmap },
    { texture },
    [imageBitmap.width, imageBitmap.height]);


device.queue.writeBuffer(indexBuffer, 0, indices);

const vertexBufferLayout: GPUVertexBufferLayout = {
  arrayStride: 32,
  attributes: [
    {
      shaderLocation: 0,
      offset: 0,
      format: "float32x3",
    },
    {
      shaderLocation: 1,
      offset: 12,
      format: "float32x2",
    },
    {
      shaderLocation: 2,
      offset: 20,
      format: "float32x3",
    },
  ],
};
const response = await fetch("./shader.wgsl");
const code = await response.text();

const shaderModule = device.createShaderModule({ code });

const pipeline = device.createRenderPipeline({
  vertex: {
    module: shaderModule,
    buffers: [vertexBufferLayout]
  },
  fragment: {
    module: shaderModule,
    targets: [{ format }], 
  },
  layout: "auto",
  primitive: {
    topology: "triangle-list",
  },
  depthStencil: {
    depthWriteEnabled: true,
    depthCompare: 'less',
    format: 'depth24plus',
  },
});

const sampler = device.createSampler();


const modelMatrix = new Mat4();
const uniformBuffer = device.createBuffer({
  size: 192,
  usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
});
const planeUniformBuffer = device.createBuffer({
  size: 192,
  usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
});
const planeBindGroup = device.createBindGroup({
  layout: pipeline.getBindGroupLayout(0),
  entries: [
    { binding: 0, resource: { buffer: planeUniformBuffer } },
    { binding: 1, resource: firstSceneTextureView },
    { binding: 2, resource: sampler },
  ],
});

device.queue.writeBuffer(uniformBuffer, 128, modelMatrix);

const uniformBindGroup = device.createBindGroup({
  layout: pipeline.getBindGroupLayout(0),
  entries: [{
    binding: 0,
    resource: uniformBuffer
  },
  {
    binding: 1,
    resource: texture.createView()
  },
  { binding: 2, resource: sampler },

]
});
let translation = new Vec3(0, 0, 0);
let rotation = new Vec3(45, 45, 0);
let scale = new Vec3(1, 1, 1);

const gui = new GUI();
gui.add(translation, 0, -10, 10, 0.1).name("x");
gui.add(translation, 1, -10, 10, 0.1).name("y");
gui.add(translation, 2, -10, 10, 0.1).name("z");

const objectRotation = gui.addFolder("Rotation");
objectRotation.add(rotation, 0, -180, 180, 0.1).name("x");
objectRotation.add(rotation, 1, -180, 180, 0.1).name("y");
objectRotation.add(rotation, 2, -180, 180, 0.1).name("z");

const objectScale = gui.addFolder("Scale");
objectScale.add(scale, 0, -1.1, 10, 0.1).name("x");
objectScale.add(scale, 1, -1.1, 10, 0.1).name("y");
objectScale.add(scale, 2, -1.1, 10, 0.1).name("z");

function degToRad(degrees: number): number {
  return degrees * (Math.PI / 180);
}

function update() {
  const planeModelMatrix = new Mat4()
      .rotateX(-Math.PI / 2); 
  const secondSceneMatrix = new Mat4()
      .multiply(projectionMatrix)
      .multiply(viewMatrix)
      .multiply(planeModelMatrix);

  device.queue.writeBuffer(planeUniformBuffer, 0, secondSceneMatrix);
  device.queue.writeBuffer(planeUniformBuffer, 64, Mat4.create());
  device.queue.writeBuffer(planeUniformBuffer, 128, Mat4.create());
}

function render() { // Upodabljamo
  
  if(context === null) { // lahko tudi if(!context)
    return
  }
  const matrix = new Mat4()
    .multiply(projectionMatrix)
    .multiply(viewMatrix)
    .multiply(modelMatrix);

  const normalMatrix = new Mat4();
  Mat4.copy(normalMatrix, modelMatrix);
  normalMatrix.invert().transpose();

  device.queue.writeBuffer(uniformBuffer, 64, normalMatrix);

device.queue.writeBuffer(uniformBuffer, 0, matrix);
  const commandEncoder = device.createCommandEncoder();
  const renderPass = commandEncoder.beginRenderPass({
  colorAttachments: [
      {
          view: firstSceneTextureView, // Spremenjeno!
          loadOp: "clear",
          clearValue: [0.7, 0.8, 0.9, 1],
          storeOp: "store",
      },
  ],
  depthStencilAttachment: {
      view: depthTexture.createView(),
      depthClearValue: 1,
      depthLoadOp: "clear",
      depthStoreOp: "discard",
  },
});
  renderPass.setPipeline(pipeline);
  renderPass.setBindGroup(0, uniformBindGroup)
  renderPass.setVertexBuffer(0, vertexBuffer);
  renderPass.setIndexBuffer(indexBuffer, 'uint32');
  renderPass.drawIndexed(36);

  renderPass.end();

  const planeRenderPass = commandEncoder.beginRenderPass({
      colorAttachments: [
          {
              view: context!.getCurrentTexture().createView(),
              loadOp: "clear",
              clearValue: [0.3, 0.8, 0.9, 1],
              storeOp: "store",
          },
      ],
      depthStencilAttachment: {
          view: depthTexture.createView(),
          depthClearValue: 1,
          depthLoadOp: "clear",
          depthStoreOp: "discard",
      },
  });
  planeRenderPass.setPipeline(pipeline);
  planeRenderPass.setVertexBuffer(0, planeVertexBuffer);
  planeRenderPass.setIndexBuffer(planeIndexBuffer, "uint32");
  planeRenderPass.setBindGroup(0, planeBindGroup);
  planeRenderPass.drawIndexed(planeIndices.length);

  planeRenderPass.end();

  const commandBuffer = commandEncoder.finish();
  device.queue.submit([commandBuffer]);

}

function frame() {
  update();
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);