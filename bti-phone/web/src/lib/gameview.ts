// FiveMのNUI(CEF)内で、ゲーム画面をそのままWebGLテクスチャとして受け取るための
// gameview実装。特定の手順でWebGLテクスチャを生成すると、FiveM側がそのテクスチャの
// 中身をゲームのバックバッファへ差し替える(ネイティブAPIではなくCEF内部の挙動)。
// 移植元: felipecoder/fivem-game-view (MITライセンス)
// ブラウザ(FiveM外)で動かした場合はテクスチャが初期値の青一色のまま表示される
// (これは異常ではない。映像確認は必ずゲーム内で行うこと)。

const VERTEX_SHADER_SRC = `
  attribute vec2 a_position;
  attribute vec2 a_texcoord;
  varying vec2 textureCoordinate;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    textureCoordinate = a_texcoord;
  }
`;

const FRAGMENT_SHADER_SRC = `
  varying highp vec2 textureCoordinate;
  uniform sampler2D external_texture;
  void main() {
    gl_FragColor = texture2D(external_texture, textureCoordinate);
  }
`;

export interface GameViewHandle {
  canvas: HTMLCanvasElement;
  destroy(): void;
}

// gameviewフックは稀に不完全なフレーム(領域の一部が未描画の黒のまま、または
// 初期テクスチャ色(0,0,255)が混じる)を生成することがある。実測では画面の一部
// (右側の黒帯・上端の欠け等)だけが壊れる形で現れ、フレームによって発生したり
// しなかったりする非決定的な挙動のため、根本原因(FiveM内部のテクスチャ差し替え
// タイミング)側の制御はできない。そこで、複数のサンプル点を読み取り「怪しい」
// 色が一定数以上見つかったフレームは無効と判定できるようにする(呼び出し元の
// CameraOverlay.svelteが、無効なフレームでは表示用canvasの更新をスキップし、
// 直前の正常なフレームをそのまま表示し続けることで、黒つぶれ/ちらつきを回避する)。
const VALIDITY_SAMPLE_POINTS: ReadonlyArray<readonly [number, number]> = [
  [0.5, 0.5],
  [0.9, 0.1],
  [0.1, 0.9],
  [0.9, 0.9],
];
const SUSPICIOUS_SAMPLE_THRESHOLD = 1;
const validityPixelBuf = new Uint8Array(4);

function isSuspiciousPixel(r: number, g: number, b: number): boolean {
  // 完全な黒(未描画/クリア直後)、またはmagic hook用の初期テクスチャ色(0,0,255)。
  // 実際のゲーム映像で複数のサンプル点が同時にこの値ちょうどになることはまず無い。
  return (r === 0 && g === 0 && b === 0) || (r === 0 && g === 0 && b === 255);
}

function checkFrameValidity(
  gl: WebGLRenderingContext,
  width: number,
  height: number,
): boolean {
  if (width === 0 || height === 0) return false;

  let suspicious = 0;
  for (const [fx, fy] of VALIDITY_SAMPLE_POINTS) {
    const x = Math.min(width - 1, Math.max(0, Math.floor(width * fx)));
    const y = Math.min(height - 1, Math.max(0, Math.floor(height * fy)));
    gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, validityPixelBuf);
    if (isSuspiciousPixel(validityPixelBuf[0], validityPixelBuf[1], validityPixelBuf[2])) {
      suspicious++;
      if (suspicious >= SUSPICIOUS_SAMPLE_THRESHOLD) return false;
    }
  }
  return true;
}

// 【表示品質に関する重要な制約】
// このcanvasはプレビューとして画面に直接表示されるため、コンテキストオプションで
// desynchronized / preserveDrawingBuffer を有効にしてはならない。どちらも
// 「描画途中の単一バッファをコンポジタがそのまま画面に出す」ことを許す設定で、
// 実機で部分的な黒帯・上端の櫛状の欠け・ちらつき(未完成フレームの表示)の原因に
// なることを確認済み。既定のダブルバッファリングなら、コンポジタには完成した
// フレームしか渡らない。
//
// その代償として、描画バッファは合成後にクリアされ得るため、canvasの内容を
// drawImage等で読み出せるのは「描画直後・同一フレーム内」だけになる。写真撮影の
// キャプチャは必ずonFrameコールバック(drawArrays直後に同期的に呼ばれる)の中で
// 行うこと。rAF外・別フレームからの読み出しはクリア済みの黒い内容を掴むことがある。

function makeShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("シェーダーの作成に失敗しました");
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  return shader;
}

function createTexture(gl: WebGLRenderingContext): WebGLTexture {
  const tex = gl.createTexture();
  if (!tex) throw new Error("テクスチャの作成に失敗しました");

  const texPixels = new Uint8Array([0, 0, 255, 255]);

  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    texPixels,
  );

  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);

  // Magic hook sequence — FiveM側がこの一連のtexParameterf呼び出しを検知して
  // このテクスチャをゲームのバックバッファに差し替える。順序を変えないこと。
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  return tex;
}

function createBuffers(gl: WebGLRenderingContext) {
  const vertexBuff = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuff);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );

  const texBuff = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, texBuff);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]),
    gl.STATIC_DRAW,
  );

  return { vertexBuff, texBuff };
}

function createProgram(gl: WebGLRenderingContext) {
  const vertexShader = makeShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
  const fragmentShader = makeShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);

  const program = gl.createProgram();
  if (!program) throw new Error("プログラムの作成に失敗しました");

  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  gl.useProgram(program);

  const vloc = gl.getAttribLocation(program, "a_position");
  const tloc = gl.getAttribLocation(program, "a_texcoord");

  return { program, vloc, tloc };
}

function setupScene(gl: WebGLRenderingContext) {
  createTexture(gl);
  const { program, vloc, tloc } = createProgram(gl);
  const { vertexBuff, texBuff } = createBuffers(gl);

  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program, "external_texture"), 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuff);
  gl.vertexAttribPointer(vloc, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(vloc);

  gl.bindBuffer(gl.ARRAY_BUFFER, texBuff);
  gl.vertexAttribPointer(tloc, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(tloc);

  gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
}

export function createGameView(
  canvas: HTMLCanvasElement,
  onFrame?: (isValid: boolean) => void,
): GameViewHandle {
  // canvasの内部解像度は必ずウィンドウの実寸と一致させること。past実装で品質/負荷
  // 対策のため縮小したところ、ウィンドウ実寸とcanvas解像度がズレたフレームで
  // 右側が黒帯になる・上端が欠けるといった部分的な描画崩れが悪化する事象を確認した
  // (FiveM側のテクスチャ差し替えがウィンドウの実ピクセルサイズを前提にしていると
  // 見られるため)。負荷対策が必要な場合はcanvas解像度ではなく別の手段で行うこと。
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const gl = canvas.getContext("webgl", {
    antialias: false,
    depth: false,
    stencil: false,
    alpha: false,
    // desynchronized / preserveDrawingBuffer は指定しない(既定false)。
    // 理由は冒頭のコメント参照(未完成フレームが画面に出る原因になる)。
    failIfMajorPerformanceCaveat: false,
  }) as WebGLRenderingContext | null;

  if (!gl) throw new Error("WebGLコンテキストの取得に失敗しました");

  setupScene(gl);

  let rafHandle = 0;
  let stopped = false;

  const renderLoop = () => {
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // gl.finish()(CPU-GPU完全同期)は冗長: 直後のreadPixels自体がそこまでの
    // 描画コマンド完了を保証するため、明示的な同期呼び出しは不要
    const isValid = checkFrameValidity(gl, canvas.width, canvas.height);
    onFrame?.(isValid);
    if (!stopped) {
      rafHandle = requestAnimationFrame(renderLoop);
    }
  };

  // GPUドライバのクラッシュ/リソース枯渇等でWebGLコンテキストが失われることがある。
  // preventDefault()しないとブラウザはコンテキストを復旧させないため、ここで
  // 明示的に許可した上で再構築する(何もしないと真っ黒のまま固まってしまう)。
  const onContextLost = (e: Event) => {
    e.preventDefault();
    stopped = true;
    cancelAnimationFrame(rafHandle);
  };
  const onContextRestored = () => {
    setupScene(gl);
    stopped = false;
    rafHandle = requestAnimationFrame(renderLoop);
  };
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);

  rafHandle = requestAnimationFrame(renderLoop);

  return {
    canvas,
    destroy() {
      stopped = true;
      cancelAnimationFrame(rafHandle);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
