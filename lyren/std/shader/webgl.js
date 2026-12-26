// One immutable instance buffer and one draw call for the entire line field.
export function ribbons(canvas, vertex, fragment) {
  const gl = canvas.getContext('webgl2', {
    alpha: true, premultipliedAlpha: true, antialias: false, depth: false,
    failIfMajorPerformanceCaveat: true
  })
  if (!gl) return null
  const program = gl.createProgram()
  function attach(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  attach(gl.VERTEX_SHADER, vertex)
  attach(gl.FRAGMENT_SHADER, fragment)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const error = gl.getProgramInfoLog(program)
    gl.deleteProgram(program)
    throw Error(error || 'Shader link failed')
  }
  gl.useProgram(program)
  const loc = name => gl.getUniformLocation(program, name)
  const uniforms = ['basis','view','center','motion','screenSize'].map(loc)
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  for (const [i, n] of [4,4,4,1].entries()) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i,n,gl.FLOAT,false,52,i*16)
    gl.vertexAttribDivisor(i,1)
  }
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE,gl.ONE)
  let count = 0
  const matrix = new Float32Array(16)
  return {
    upload(lines) {
      count = lines.reduce((n,line) => n + line.data.length / 4 - 1, 0)
      const data = new Float32Array(count * 13)
      let offset = 0
      for (const line of lines) {
        const {data:points, col, w, alpha} = line
        const rgb = parseInt(col.slice(1),16)
        for (let i = 4; i < points.length; i += 4) {
          for (let j = -4; j < 4; j++) data[offset++] = points[i+j]
          data[offset++] = (rgb >>> 16) / 255
          data[offset++] = ((rgb >>> 8) & 255) / 255
          data[offset++] = (rgb & 255) / 255
          data[offset++] = alpha
          data[offset++] = w
        }
      }
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
    },
    draw(ctx, width, height, view, axes, center, motion) {
      if (gl.isContextLost() || !count) return false
      if (canvas.width !== ctx.canvas.width || canvas.height !== ctx.canvas.height) {
        canvas.width = ctx.canvas.width
        canvas.height = ctx.canvas.height
        gl.viewport(0,0,canvas.width,canvas.height)
      }
      const rx = canvas.width/width, ry = canvas.height/height
      for (let i = 0; i < 4; i++) matrix.set(axes[i],4*i)
      gl.uniformMatrix4fv(uniforms[0],false,matrix)
      gl.uniform4f(uniforms[1],view[0]*rx,view[1]*ry,view[2]*rx,view[3]*ry)
      gl.uniform4fv(uniforms[2],center)
      gl.uniform4fv(uniforms[3],motion)
      gl.uniform2f(uniforms[4],canvas.width,canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count)
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.drawImage(canvas,0,0,width,height)
      ctx.restore()
      return true
    },
    dispose() { gl.deleteBuffer(buffer); gl.deleteProgram(program); count = 0 }
  }
}
