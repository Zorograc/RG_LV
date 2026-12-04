import { Mat4 } from "gl-matrix";

const imageFiles = [
  "./image_512x512.jpg",
  "./image_256x256.jpg",
  "./image_128x128.jpg",
  "./image_64x64.jpg",
  "./image_32x32.jpg",
  "./image_16x16.jpg",
  "./image_8x8.jpg",
  "./image_4x4.jpg",
  "./image_2x2.jpg",
];



const adapter = await navigator.gpu.requestAdapter();

if (adapter === null) {
  throw new Error("Brskalnik ne podpira WebGPUja.");
}

const device = await adapter.requestDevice();

const canvas = document.querySelector("canvas");
if (canvas === null) {
  throw new Error("Element canvas ne obstaja.");
}

const context = canvas.getContext("webgpu");
if (context === null) {
  throw new Error("Kontekst webgpu ne obstaja.");
}

const format = navigator.gpu.getPreferredCanvasFormat();
context.configure({ device, format });

const depthTexture = device.createTexture({
  size: [canvas.width, canvas.height],
  format: "depth24plus",
  usage: GPUTextureUsage.RENDER_ATTACHMENT,
});
const depthTextureView = depthTexture.createView();



const planeVertices = new Float32Array([
  -10, -1, -10,    0, 0,
   10, -1, -10,    10, 0,
   10, -1,  10,    10, 10,
  -10, -1,  10,    0, 10,
]);

const planeIndices = new Uint32Array([
  1, 2, 0,
  2, 0, 3,
]);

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


const vertexBufferLayout: GPUVertexBufferLayout = {
  arrayStride: 20,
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
  ],
};

const code = await fetch("./shader.wgsl").then((response) =>
  response.text(),
);
const shaderModule = device.createShaderModule({ code });
const pipeline = device.createRenderPipeline({
  vertex: {
    module: shaderModule,
    buffers: [vertexBufferLayout],
  },
  fragment: {
    module: shaderModule,
    targets: [{ format }],
  },
  depthStencil: {
    depthWriteEnabled: true,
    depthCompare: "less",
    format: "depth24plus",
  },
  layout: "auto",
});


const imageBitmap = await fetch("./image_512x512.jpg")
    .then((response) => response.blob())
    .then((blob) => createImageBitmap(blob));

const mipmapLevels = Math.floor(
    Math.log2(Math.max(imageBitmap.width, imageBitmap.height))
) + 1;

const texture = device.createTexture({
    size: [imageBitmap.width, imageBitmap.height],
    format: "rgba8unorm",
    mipLevelCount: mipmapLevels,
    usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.RENDER_ATTACHMENT |
        GPUTextureUsage.COPY_DST,
});


const mipmapVertices = new Float32Array([
  -1, -1, 0,  0, 1,
   1, -1, 0,  1, 1,
  -1,  1, 0,  0, 0,
   1, -1, 0,  1, 1, 
   1,  1, 0,  1, 0,
  -1,  1, 0,  0, 0,
]);

const mipmapVertexBuffer = device.createBuffer({
  size: mipmapVertices.byteLength,
  usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.VERTEX
});
const mipmapVertexLayout: GPUVertexBufferLayout = {
  arrayStride: 20,
  attributes: [
    {
      format: 'float32x3',
      offset: 0,
      shaderLocation: 0
    },
    {
      format: 'float32x2',
      offset: 12,
      shaderLocation: 1
    }
  ]
};
device.queue.writeBuffer(mipmapVertexBuffer, 0, mipmapVertices);
const mipmapShaderText = await fetch('./mipmap.wgsl').then((r) => r.text());
const mipmapShader = device.createShaderModule({ code: mipmapShaderText });
const mipmapPipeline = device.createRenderPipeline({
  layout: 'auto',
  vertex: {
    module: mipmapShader,
    buffers: [mipmapVertexLayout]
  },
  fragment: {
    module: mipmapShader,
    targets: [{ format: texture.format }]
  }
});


device.queue.copyExternalImageToTexture({ source: imageBitmap }, { texture }, [
  imageBitmap.width,
  imageBitmap.height,
]);

const sampler = device.createSampler({
  minFilter: "linear",
  magFilter: "linear",
  addressModeU: 'repeat',
  addressModeV: 'repeat',
  mipmapFilter: 'linear',
  maxAnisotropy: 4
});

const mipmapCommandEncoder = device.createCommandEncoder();

for (let i = 0; i < mipmapLevels - 1; i++) {
    const input = texture.createView({
        baseMipLevel: i,
        mipLevelCount: 1
    });

    const output = texture.createView({
        baseMipLevel: i + 1,
        mipLevelCount: 1
    });

    const bindGroup = device.createBindGroup({
        layout: mipmapPipeline.getBindGroupLayout(0),
        entries: [
            { binding: 0, resource: input },
            { binding: 1, resource: sampler }
        ]
    });

    const renderPass = mipmapCommandEncoder.beginRenderPass({
        colorAttachments: [{
            view: output,
            loadOp: "clear",
            storeOp: "store"
        }]
    });

    renderPass.setPipeline(mipmapPipeline);
    renderPass.setVertexBuffer(0, mipmapVertexBuffer);
    renderPass.setBindGroup(0, bindGroup);
    renderPass.draw(6);
    renderPass.end();
}

const mipmapCommandBuffer = mipmapCommandEncoder.finish();
device.queue.submit([mipmapCommandBuffer]);

const planeUniformBuffer = device.createBuffer({
  size: 64,
  usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
});
const planeBindGroup = device.createBindGroup({
  layout: pipeline.getBindGroupLayout(0),
  entries: [
    { binding: 0, resource: { buffer: planeUniformBuffer } },
    { binding: 1, resource: texture },
    { binding: 2, resource: sampler },
  ],
});


const viewMatrix = Mat4.lookAt(new Mat4(), [0, 0.01, 11], [0, 0, 0], [0, 1, 0]);
const projectionMatrix = Mat4.perspectiveZO(new Mat4(), 1, 1, 0.01, 1000);


function render() {
  const planeModelMatrix = new Mat4()
      .translate([0, 0, 0]);
  Mat4.rotateY(viewMatrix, viewMatrix, 0.005);
  const matrix = new Mat4()
      .multiply(projectionMatrix)
      .multiply(viewMatrix)
      .multiply(planeModelMatrix);
  
  device.queue.writeBuffer(planeUniformBuffer, 0, matrix);

  const commandEncoder = device.createCommandEncoder();
  const planeRenderPass = commandEncoder.beginRenderPass({
    colorAttachments: [
      {
        view: context!.getCurrentTexture().createView(),
        loadOp: "clear",
        clearValue: [0.8, 0.8, 0.9, 1],
        storeOp: "store",
      },
    ],
    depthStencilAttachment: {
      view: depthTextureView,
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
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);