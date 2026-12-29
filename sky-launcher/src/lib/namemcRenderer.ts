export type SkinPoseMode = 'namemc' | 'front' | 'back';

export interface NameMcRenderParams {
  skinImg: HTMLImageElement;
  capeImg?: HTMLImageElement | null;
  slim: boolean;
  rotX: number; // degrees
  rotY: number; // degrees
  pose: SkinPoseMode;
  animTime?: number; // seconds, 0 for crisp static snapshot
  transparentBg?: boolean;
}

const VERT_SRC = `
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec2 aUv;
uniform mat4 uMvp;
uniform mat3 uNormalMat;
varying vec2 vUv;
varying vec3 vNormal;
void main() {
  vUv = aUv;
  vNormal = normalize(uNormalMat * aNormal);
  gl_Position = uMvp * vec4(aPos, 1.0);
}
`;

const FRAG_SRC = `
precision mediump float;
uniform sampler2D uTex;
varying vec2 vUv;
varying vec3 vNormal;
void main() {
  vec4 c = texture2D(uTex, vUv);
  if (c.a < 0.08) discard;
  vec3 n = normalize(vNormal);
  vec3 keyDir = normalize(vec3(0.45, 0.78, 0.65));
  vec3 fillDir = normalize(vec3(-0.6, 0.25, -0.45));
  float key = max(dot(n, keyDir), 0.0);
  float fill = max(dot(n, fillDir), 0.0);
  // Crisp NameMC.com studio shading so every cube face reads clearly without crushing dark skins
  float light = 0.70 + 0.27 * key + 0.09 * fill;
  gl_FragColor = vec4(min(c.rgb * light, vec3(1.0)), c.a);
}
`;

type Mat4 = Float32Array;
type Mat3 = Float32Array;

function mat4Identity(out = new Float32Array(16)): Mat4 {
  out.fill(0);
  out[0] = 1; out[5] = 1; out[10] = 1; out[15] = 1;
  return out;
}

function mat4Multiply(a: Mat4, b: Mat4, out = new Float32Array(16)): Mat4 {
  const a0 = a[0], a1 = a[1], a2 = a[2], a3 = a[3],
        a4 = a[4], a5 = a[5], a6 = a[6], a7 = a[7],
        a8 = a[8], a9 = a[9], a10 = a[10], a11 = a[11],
        a12 = a[12], a13 = a[13], a14 = a[14], a15 = a[15];
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4], b1 = b[col * 4 + 1], b2 = b[col * 4 + 2], b3 = b[col * 4 + 3];
    out[col * 4]     = a0 * b0 + a4 * b1 + a8  * b2 + a12 * b3;
    out[col * 4 + 1] = a1 * b0 + a5 * b1 + a9  * b2 + a13 * b3;
    out[col * 4 + 2] = a2 * b0 + a6 * b1 + a10 * b2 + a14 * b3;
    out[col * 4 + 3] = a3 * b0 + a7 * b1 + a11 * b2 + a15 * b3;
  }
  return out;
}

function mat4Translate(x: number, y: number, z: number, out = new Float32Array(16)): Mat4 {
  mat4Identity(out);
  out[12] = x; out[13] = y; out[14] = z;
  return out;
}

function mat4RotateX(rad: number, out = new Float32Array(16)): Mat4 {
  const c = Math.cos(rad), s = Math.sin(rad);
  mat4Identity(out);
  out[5] = c; out[6] = s; out[9] = -s; out[10] = c;
  return out;
}

function mat4RotateY(rad: number, out = new Float32Array(16)): Mat4 {
  const c = Math.cos(rad), s = Math.sin(rad);
  mat4Identity(out);
  out[0] = c; out[2] = -s; out[8] = s; out[10] = c;
  return out;
}

function mat4RotateZ(rad: number, out = new Float32Array(16)): Mat4 {
  const c = Math.cos(rad), s = Math.sin(rad);
  mat4Identity(out);
  out[0] = c; out[1] = s; out[4] = -s; out[5] = c;
  return out;
}

function mat4Perspective(fovRad: number, aspect: number, near: number, far: number, out = new Float32Array(16)): Mat4 {
  const f = 1 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

const SCRATCH_NORMAL = new Float32Array(9);
const SCRATCH_MVP = new Float32Array(16);

function normalMatFromMat4(m: Mat4): Mat3 {
  SCRATCH_NORMAL[0] = m[0]; SCRATCH_NORMAL[1] = m[1]; SCRATCH_NORMAL[2] = m[2];
  SCRATCH_NORMAL[3] = m[4]; SCRATCH_NORMAL[4] = m[5]; SCRATCH_NORMAL[5] = m[6];
  SCRATCH_NORMAL[6] = m[8]; SCRATCH_NORMAL[7] = m[9]; SCRATCH_NORMAL[8] = m[10];
  return SCRATCH_NORMAL;
}

function buildBoxGeometry(
  w: number,
  h: number,
  d: number,
  inflate: number,
  ox: number,
  oy: number,
  texW: number,
  texH: number,
  flipX = false,
  centerY = 0,
): Float32Array {
  const hx = (w + inflate * 2) / 2;
  const hy = (h + inflate * 2) / 2;
  const hz = (d + inflate * 2) / 2;
  const verts: number[] = [];

  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number],
    ux: number,
    uy: number,
    uw: number,
    uh: number,
    swapU: boolean,
  ) => {
    const u0 = ux / texW;
    const v0 = uy / texH;
    const u1 = (ux + uw) / texW;
    const v1 = (uy + uh) / texH;
    const lu0 = swapU ? u1 : u0;
    const lu1 = swapU ? u0 : u1;
    const tri = [
      p0, lu0, v0,
      p3, lu0, v1,
      p2, lu1, v1,
      p0, lu0, v0,
      p2, lu1, v1,
      p1, lu1, v0,
    ];
    for (let i = 0; i < tri.length; i += 3) {
      const p = tri[i] as [number, number, number];
      const u = tri[i + 1] as number;
      const v = tri[i + 2] as number;
      verts.push(p[0], p[1] + centerY, p[2], n[0], n[1], n[2], u, v);
    }
  };

  // Minecraft box UV layout
  const rightRect: [number, number, number, number] = [ox, oy + d, d, h]; // viewer's left (-X face)
  const frontRect: [number, number, number, number] = [ox + d, oy + d, w, h]; // +Z face
  const leftRect: [number, number, number, number]  = [ox + d + w, oy + d, d, h]; // viewer's right (+X face)
  const backRect: [number, number, number, number]  = [ox + d + w + d, oy + d, w, h]; // -Z face
  const topRect: [number, number, number, number]   = [ox + d, oy, w, d]; // +Y face
  const botRect: [number, number, number, number]   = [ox + d + w, oy, w, d]; // -Y face

  // Front (+Z)
  pushQuad([-hx, hy, hz], [hx, hy, hz], [hx, -hy, hz], [-hx, -hy, hz], [0, 0, 1], ...frontRect, flipX);
  // Back (-Z)
  pushQuad([hx, hy, -hz], [-hx, hy, -hz], [-hx, -hy, -hz], [hx, -hy, -hz], [0, 0, -1], ...backRect, flipX);
  // Character's Left (+X)
  const pxRect = flipX ? rightRect : leftRect;
  pushQuad([hx, hy, hz], [hx, hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [1, 0, 0], ...pxRect, flipX);
  // Character's Right (-X)
  const nxRect = flipX ? leftRect : rightRect;
  pushQuad([-hx, hy, -hz], [-hx, hy, hz], [-hx, -hy, hz], [-hx, -hy, -hz], [-1, 0, 0], ...nxRect, flipX);
  // Top (+Y)
  pushQuad([-hx, hy, -hz], [hx, hy, -hz], [hx, hy, hz], [-hx, hy, hz], [0, 1, 0], ...topRect, flipX);
  // Bottom (-Y)
  pushQuad([-hx, -hy, hz], [hx, -hy, hz], [hx, -hy, -hz], [-hx, -hy, -hz], [0, -1, 0], ...botRect, flipX);

  return new Float32Array(verts);
}

function buildCapeGeometry(texW: number, texH: number): Float32Array {
  // Cape hangs from pivot (0, 0, 0) downward from y=0 to y=-16, thickness 1
  const hx = 5, hz = 0.5;
  const h = 16;
  const verts: number[] = [];
  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number],
    ux: number,
    uy: number,
    uw: number,
    uh: number,
  ) => {
    const u0 = ux / texW;
    const v0 = uy / texH;
    const u1 = (ux + uw) / texW;
    const v1 = (uy + uh) / texH;
    const tri = [
      p0, u0, v0, p3, u0, v1, p2, u1, v1,
      p0, u0, v0, p2, u1, v1, p1, u1, v0,
    ];
    for (let i = 0; i < tri.length; i += 3) {
      const p = tri[i] as [number, number, number];
      verts.push(p[0], p[1], p[2], n[0], n[1], n[2], tri[i + 1] as number, tri[i + 2] as number);
    }
  };
  const s = texW >= 64 ? texW / 64 : 1;
  // Outer back face of cape (-Z faces away from player back)
  pushQuad([hx, 0, -hz], [-hx, 0, -hz], [-hx, -h, -hz], [hx, -h, -hz], [0, 0, -1], 1 * s, 1 * s, 10 * s, 16 * s);
  // Inner face (+Z touches player back)
  pushQuad([-hx, 0, hz], [hx, 0, hz], [hx, -h, hz], [-hx, -h, hz], [0, 0, 1], 12 * s, 1 * s, 10 * s, 16 * s);
  // Right edge (-X)
  pushQuad([-hx, 0, -hz], [-hx, 0, hz], [-hx, -h, hz], [-hx, -h, -hz], [-1, 0, 0], 0, 1 * s, 1 * s, 16 * s);
  // Left edge (+X)
  pushQuad([hx, 0, hz], [hx, 0, -hz], [hx, -h, -hz], [hx, -h, hz], [1, 0, 0], 11 * s, 1 * s, 1 * s, 16 * s);
  // Top (+Y)
  pushQuad([-hx, 0, -hz], [hx, 0, -hz], [hx, 0, hz], [-hx, 0, hz], [0, 1, 0], 1 * s, 0, 10 * s, 1 * s);
  // Bottom (-Y)
  pushQuad([-hx, -h, hz], [hx, -h, hz], [hx, -h, -hz], [-hx, -h, -hz], [0, -1, 0], 11 * s, 0, 10 * s, 1 * s);
  return new Float32Array(verts);
}

export class NameMcGlRenderer {
  private gl: WebGLRenderingContext;
  private prog: WebGLProgram;
  private uMvp: WebGLUniformLocation | null;
  private uNormalMat: WebGLUniformLocation | null;
  private uTex: WebGLUniformLocation | null;
  private aPos: number;
  private aNormal: number;
  private aUv: number;
  private buf: WebGLBuffer;
  private skinTex: WebGLTexture;
  private capeTex: WebGLTexture;
  private lastSkinSrc = '';
  private lastCapeSrc = '';
  private meshCache = new Map<string, { data: Float32Array; count: number }>();

  constructor(canvas: HTMLCanvasElement, preserveDrawingBuffer = false) {
    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer,
      powerPreference: 'low-power',
    });
    if (!gl) {
      throw new Error('WebGL unavailable');
    }
    this.gl = gl;

    const vs = this.compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = this.compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error('Shader link failed');
    }
    this.prog = prog;
    gl.useProgram(prog);

    this.uMvp = gl.getUniformLocation(prog, 'uMvp');
    this.uNormalMat = gl.getUniformLocation(prog, 'uNormalMat');
    this.uTex = gl.getUniformLocation(prog, 'uTex');
    this.aPos = gl.getAttribLocation(prog, 'aPos');
    this.aNormal = gl.getAttribLocation(prog, 'aNormal');
    this.aUv = gl.getAttribLocation(prog, 'aUv');

    this.buf = gl.createBuffer()!;
    this.skinTex = this.createNearestTexture();
    this.capeTex = this.createNearestTexture();

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
  }

  private compile(type: number, src: string): WebGLShader {
    const gl = this.gl;
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s) || 'Shader compile error');
    }
    return s;
  }

  private createNearestTexture(): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  private getBox(
    key: string,
    w: number,
    h: number,
    d: number,
    inflate: number,
    ox: number,
    oy: number,
    texW: number,
    texH: number,
    flipX = false,
    centerY = 0,
  ) {
    const fullKey = `${key}_${w}_${h}_${d}_${inflate}_${texW}_${texH}_${flipX}_${centerY}`;
    let entry = this.meshCache.get(fullKey);
    if (!entry) {
      const data = buildBoxGeometry(w, h, d, inflate, ox, oy, texW, texH, flipX, centerY);
      entry = { data, count: data.length / 8 };
      this.meshCache.set(fullKey, entry);
    }
    return entry;
  }

  private uploadTexture(tex: WebGLTexture, img: HTMLImageElement) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  }

  private drawMesh(mesh: { data: Float32Array; count: number }, model: Mat4, vp: Mat4) {
    const gl = this.gl;
    const mvp = mat4Multiply(vp, model, SCRATCH_MVP);
    gl.uniformMatrix4fv(this.uMvp, false, mvp);
    gl.uniformMatrix3fv(this.uNormalMat, false, normalMatFromMat4(model));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STREAM_DRAW);
    const stride = 8 * 4;
    gl.enableVertexAttribArray(this.aPos);
    gl.vertexAttribPointer(this.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(this.aNormal);
    gl.vertexAttribPointer(this.aNormal, 3, gl.FLOAT, false, stride, 3 * 4);
    gl.enableVertexAttribArray(this.aUv);
    gl.vertexAttribPointer(this.aUv, 2, gl.FLOAT, false, stride, 6 * 4);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  public render(width: number, height: number, params: NameMcRenderParams) {
    const gl = this.gl;
    const canvas = gl.canvas as HTMLCanvasElement;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.prog);

    const { skinImg, capeImg, slim, rotX, rotY, pose, animTime = 0 } = params;
    const skinKey = skinImg.src + '|' + skinImg.width + 'x' + skinImg.height;
    if (skinKey !== this.lastSkinSrc) {
      this.uploadTexture(this.skinTex, skinImg);
      this.lastSkinSrc = skinKey;
    }

    const legacy = skinImg.height < skinImg.width; // classic 64x32 skin
    const texH = legacy ? 32 : 64;
    const armW = slim ? 3 : 4;

    // Camera framed exactly like namemc.com full-body skin card
    const proj = mat4Perspective((34 * Math.PI) / 180, width / Math.max(1, height), 1, 200);
    const view = mat4Translate(0, -16, -64);
    const vp = mat4Multiply(proj, view);

    const rad = Math.PI / 180;
    const root = mat4Multiply(
      mat4Translate(0, 16, 0),
      mat4Multiply(mat4RotateX(rotX * rad), mat4RotateY(rotY * rad)),
    );

    const isNameMc = pose === 'namemc';
    const sway = isNameMc ? Math.sin(animTime * 1.45) : 0;
    const breath = isNameMc ? Math.sin(animTime * 2.1) : 0;

    // Limbs swing around shoulder/hip joints identically to NameMC
    const rArmSwing = isNameMc ? (20 + sway * 5.5) * rad : 0;
    const lArmSwing = isNameMc ? (-20 - sway * 5.5) * rad : 0;
    const rLegSwing = isNameMc ? (-16 - sway * 4.5) * rad : 0;
    const lLegSwing = isNameMc ? (16 + sway * 4.5) * rad : 0;
    const armSplay = isNameMc ? (3.5 + breath * 1.2) * rad : 0;
    const headYaw = isNameMc ? (-4 + sway * 1.5) * rad : 0;
    const headPitch = isNameMc ? (2 + breath * 1.0) * rad : 0;

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.skinTex);
    gl.uniform1i(this.uTex, 0);

    // Coordinate origin: feet sit at y = -16, hips at y = -4, shoulders at y = +8, neck at y = +8, head center at y = +12
    const hipY = -4;
    const shoulderY = 8;

    // Head (pivot at neck y = +8, box center y = +4 above pivot)
    const headM = mat4Multiply(
      root,
      mat4Multiply(
        mat4Translate(0, shoulderY, 0),
        mat4Multiply(mat4RotateY(headYaw), mat4RotateX(headPitch)),
      ),
    );
    this.drawMesh(this.getBox('head', 8, 8, 8, 0, 0, 0, 64, texH, false, 4), headM, vp);
    this.drawMesh(this.getBox('hat', 8, 8, 8, 0.5, 32, 0, 64, texH, false, 4), headM, vp);

    // Torso (between hipY=-4 and shoulderY=+8 => center y=+2)
    const torsoM = mat4Multiply(root, mat4Translate(0, (hipY + shoulderY) / 2, 0));
    this.drawMesh(this.getBox('torso', 8, 12, 4, 0, 16, 16, 64, texH, false, 0), torsoM, vp);
    if (!legacy) {
      this.drawMesh(this.getBox('jacket', 8, 12, 4, 0.25, 16, 32, 64, 64, false, 0), torsoM, vp);
    }

    // Character's RIGHT arm (-X side, viewer's left when facing front)
    const rArmM = mat4Multiply(
      root,
      mat4Multiply(
        mat4Translate(-(4 + armW / 2), shoulderY - 2, 0),
        mat4Multiply(mat4RotateZ(-armSplay), mat4RotateX(rArmSwing)),
      ),
    );
    this.drawMesh(this.getBox('rArm', armW, 12, 4, 0, 40, 16, 64, texH, false, -4), rArmM, vp);
    if (!legacy) {
      this.drawMesh(this.getBox('rSleeve', armW, 12, 4, 0.25, 40, 32, 64, 64, false, -4), rArmM, vp);
    }

    // Character's LEFT arm (+X side, viewer's right when facing front)
    const lArmM = mat4Multiply(
      root,
      mat4Multiply(
        mat4Translate(4 + armW / 2, shoulderY - 2, 0),
        mat4Multiply(mat4RotateZ(armSplay), mat4RotateX(lArmSwing)),
      ),
    );
    if (legacy) {
      this.drawMesh(this.getBox('lArmLeg', armW, 12, 4, 0, 40, 16, 64, 32, true, -4), lArmM, vp);
    } else {
      this.drawMesh(this.getBox('lArm', armW, 12, 4, 0, 32, 48, 64, 64, false, -4), lArmM, vp);
      this.drawMesh(this.getBox('lSleeve', armW, 12, 4, 0.25, 48, 48, 64, 64, false, -4), lArmM, vp);
    }

    // Character's RIGHT leg (-X side)
    const rLegM = mat4Multiply(
      root,
      mat4Multiply(mat4Translate(-2, hipY, 0), mat4RotateX(rLegSwing)),
    );
    this.drawMesh(this.getBox('rLeg', 4, 12, 4, 0, 0, 16, 64, texH, false, -6), rLegM, vp);
    if (!legacy) {
      this.drawMesh(this.getBox('rPants', 4, 12, 4, 0.25, 0, 32, 64, 64, false, -6), rLegM, vp);
    }

    // Character's LEFT leg (+X side)
    const lLegM = mat4Multiply(
      root,
      mat4Multiply(mat4Translate(2, hipY, 0), mat4RotateX(lLegSwing)),
    );
    if (legacy) {
      this.drawMesh(this.getBox('lLegLeg', 4, 12, 4, 0, 0, 16, 64, 32, true, -6), lLegM, vp);
    } else {
      this.drawMesh(this.getBox('lLeg', 4, 12, 4, 0, 16, 48, 64, 64, false, -6), lLegM, vp);
      this.drawMesh(this.getBox('lPants', 4, 12, 4, 0.25, 0, 48, 64, 64, false, -6), lLegM, vp);
    }

    // Attached 3D Cape hanging from upper back (y = shoulderY = +8, z = -2.5), flaring cleanly backwards (+rotateX)
    if (capeImg && capeImg.complete && capeImg.naturalWidth > 0) {
      const capeKey = capeImg.src + '|' + capeImg.width + 'x' + capeImg.height;
      if (capeKey !== this.lastCapeSrc) {
        this.uploadTexture(this.capeTex, capeImg);
        this.lastCapeSrc = capeKey;
      }
      gl.bindTexture(gl.TEXTURE_2D, this.capeTex);
      const capeTilt = (12 + (isNameMc ? 4 + Math.abs(sway) * 2.5 : 0)) * rad;
      const capeM = mat4Multiply(
        root,
        mat4Multiply(mat4Translate(0, shoulderY, -2.5), mat4RotateX(capeTilt)),
      );
      const capeKeyMesh = `cape_${capeImg.width}_${capeImg.height}`;
      let capeMesh = this.meshCache.get(capeKeyMesh);
      if (!capeMesh) {
        const cw = capeImg.width >= 64 ? capeImg.width : 64;
        const ch = capeImg.height >= 32 ? capeImg.height : 32;
        const data = buildCapeGeometry(cw, ch);
        capeMesh = { data, count: data.length / 8 };
        this.meshCache.set(capeKeyMesh, capeMesh);
      }
      this.drawMesh(capeMesh, capeM, vp);
    }
  }

  public dispose() {
    const gl = this.gl;
    gl.deleteBuffer(this.buf);
    gl.deleteTexture(this.skinTex);
    gl.deleteTexture(this.capeTex);
    gl.deleteProgram(this.prog);
  }
}

// Shared offscreen snapshot renderer so dozens of Preset cards render true 3D NameMC previews
// without creating extra WebGL contexts.
let sharedCanvas: HTMLCanvasElement | null = null;
let sharedRenderer: NameMcGlRenderer | null = null;

export function renderNameMcSnapshot(
  params: NameMcRenderParams,
  width = 200,
  height = 266,
): string | null {
  try {
    if (!sharedCanvas) {
      sharedCanvas = document.createElement('canvas');
      sharedCanvas.width = width;
      sharedCanvas.height = height;
      sharedRenderer = new NameMcGlRenderer(sharedCanvas, true);
    }
    if (!sharedRenderer) return null;
    sharedRenderer.render(width, height, params);
    return sharedCanvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

export function disposeSharedNameMcRenderer() {
  if (sharedRenderer) {
    try {
      sharedRenderer.dispose();
    } catch {
      // ignore
    }
    sharedRenderer = null;
  }
  sharedCanvas = null;
}
