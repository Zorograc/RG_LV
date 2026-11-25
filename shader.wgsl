struct VertexInput {
  @location(0) position: vec3f,
  @location(1) texcoords: vec2f,
  @location(2) normal: vec3f,
};

struct VertexOutput {
    @builtin(position) clipPosition: vec4f,
    @location(0) position: vec3f,
    @location(1) texcoords: vec2f,
    @location(2) normal: vec3f,
}

struct FragmentInput {
    @location(0) position: vec3f,
    @location(1) texcoords: vec2f,
    @location(2) normal: vec3f,
}

struct FragmentOutput {
    @location(0) color: vec4f,
}

@group(0) @binding(0)
var<uniform> transform: mat4x4f;

@group(0) @binding(1)
var baseTexture: texture_2d<f32>;

@group(0) @binding(2)
var baseSampler: sampler;

@vertex
fn vertex(input: VertexInput) -> VertexOutput {
    var output: VertexOutput;
    output.clipPosition = uniforms.matrix * vec4f(input.position, 1);
    output.position = (uniforms.modelMatrix * vec4f(input.position, 1)).xyz;
    output.normal = normalize(uniforms.normalMatrix * vec4f(input.normal, 0)).xyz;  
    output.texcoords = input.texcoords;
    output.normal = input.normal;
    return output;
}
struct Uniforms {
    matrix: mat4x4f,
    normalMatrix: mat4x4f,
    modelMatrix: mat4x4f,
}

@group(0) @binding(0)
var<uniform> uniforms: Uniforms;

@fragment
fn fragment(input: FragmentInput) -> FragmentOutput {
    var output: FragmentOutput;
    
    

    let materialColor = textureSample(baseTexture, baseSampler, input.texcoords);
    let lightColor = vec3f(1.0, 1.0, 1.0);

    let lightPosition = vec3f(-1.0, 1.0, 1.0);
    let L = normalize(lightPosition - input.position);
    let N = normalize(input.normal);

    let distance = length(lightPosition - input.position);
    let attenuation = 1.0 / (distance * distance);
    let lightIntensity = lightColor * attenuation;
    let lambertFactor = max(dot(L, N), 0.0) * lightIntensity;
    let ambient = 0.3;
    let ambientColor = vec3f(1.0, 1.0, 1.0);
    let ambientFactor = ambient * ambientColor;
    output.color = vec4f(materialColor.rgb * (lambertFactor + ambientFactor), materialColor.a);



    return output;
}