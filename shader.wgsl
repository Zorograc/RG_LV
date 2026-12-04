struct VertexInput {
    @location(0) position: vec3f,
    @location(1) texcoords: vec2f,
}

struct VertexOutput {
    @builtin(position) clipPosition: vec4f,
    @location(1) texcoords: vec2f,
}

struct FragmentInput {
    @builtin(position) clipPosition: vec4f,
    @location(1) texcoords: vec2f,
}

struct FragmentOutput {
    @location(0) color: vec4f,
}

struct Uniforms {
    matrix: mat4x4f,
}

@group(0) @binding(0)
var<uniform> uniforms: Uniforms;

@group(0) @binding(1)
var baseTexture: texture_2d<f32>;

@group(0) @binding(2)
var baseSampler: sampler;


@vertex
fn vertex(input: VertexInput) -> VertexOutput {
    var output: VertexOutput;
    output.clipPosition = uniforms.matrix * vec4(input.position, 1);
    output.texcoords = input.texcoords;
    return output;
}


@fragment
fn fragment(input: FragmentInput) -> FragmentOutput {
    let materialColor = textureSample(baseTexture, baseSampler, input.texcoords);
    var output: FragmentOutput;
    output.color = materialColor;
    return output;
}