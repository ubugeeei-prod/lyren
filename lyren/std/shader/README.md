# Paired shader stages

Define a shared interface once. Pass the same list of varying types to
both stages. [glsl.lyr](glsl.lyr) emits GLSL ES 3.00 with explicit float
precision. The driver compiles the generated sources and checks the link.

~~~lyren
let env.std.shader.glsl.(shader, vertex, fragment, vec2)

let main :=
  | () -> (
    let link := [(vec2, "uv")];
    match read 0 with
      | 0 -> shader vertex [] link [
        "layout(location=0) in vec2 p;",
        "void main(){ uv = p * .5 + .5; gl_Position = vec4(p,0.,1.); }"
      ]
      | _ -> shader fragment [] link [
        "void main(){ color = vec4(uv,0.,1.); }"
      ]
  )
~~~

The arguments after the stage are uniforms, varyings and trusted lines
of GLSL. Field kinds are `scalar`, `vec2`, `vec3`, `vec4` and `mat4`.
The generator checks identifier characters. Reserved words, duplicate
declarations and the GLSL body are checked by the graphics driver.

[The cover](field.lyr) projects points on a complex curve from four
dimensions. Each instance holds its two endpoints, color, opacity and
width. A single triangle strip per instance expands the stroke in screen
space. The fragment shader computes antialiasing coverage. Camera changes
update uniforms and reuse the uploaded buffer. The [WebGL host](webgl.js)
submits the entire field in one instanced draw call.

Run `bash site/build.sh` to generate `field.vert` and `field.frag`. The
[site](../../../site/public/sky.js) can display the Canvas 2D version while
the programs load. Context creation or linking failure leaves that path in
place. The [test](../../../site/tests/graphics.mjs) checks the shared
interface, the instance buffer and the fallback using a recording host.

[GLSL ES 3.00 specification](https://registry.khronos.org/OpenGL/specs/es/3.0/GLSL_ES_Specification_3.00.pdf) ·
[WebGL 2](https://registry.khronos.org/webgl/specs/latest/2.0/)
