// ============================================================
// frames.js — função auxiliar para criar animações a partir de
// uma spritesheet em "tira" (todos os frames numa única linha).
//
// Porquê precisamos disto? O Phaser precisa de saber o tamanho de
// cada frame. Numa tira horizontal:
//     largura de um frame = largura da imagem / número de frames
//     altura de um frame  = altura da imagem
// (ex.: hero_idle.png tem 192x48 px e 4 frames -> cada frame 48x48)
// ============================================================

// scene      -> a cena onde estamos
// animKey    -> nome da animação (ex.: 'hero_run'), usado em sprite.play('hero_run')
// textureKey -> nome com que a imagem foi carregada no preload
// options    -> { frameCount, frameRate, repeat }
//   frameCount: nº de frames. Se não for dado, assume frames QUADRADOS
//               (largura / altura). É o caso das imagens do herói (48x48).
//   frameRate : frames por segundo (maior = animação mais rápida)
//   repeat    : -1 repete sempre; 0 toca uma vez
export function defineAnim(scene, animKey, textureKey, { frameCount, frameRate = 10, repeat = -1 } = {}) {
  const texture = scene.textures.get(textureKey);
  const image = texture.getSourceImage();

  const count = frameCount || Math.round(image.width / image.height);
  const frameWidth = image.width / count;

  // 1) Corta a imagem em frames numerados 0, 1, 2, ... (só uma vez por textura)
  if (!texture.has('0')) {
    for (let i = 0; i < count; i++) {
      texture.add(String(i), 0, i * frameWidth, 0, frameWidth, image.height);
    }
  }

  // 2) Cria a animação com esses frames (só uma vez)
  if (!scene.anims.exists(animKey)) {
    const frames = [];
    for (let i = 0; i < count; i++) {
      frames.push({ key: textureKey, frame: String(i) });
    }
    scene.anims.create({ key: animKey, frames, frameRate, repeat });
  }
}