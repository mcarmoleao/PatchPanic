import Phaser from 'phaser';

// ============================================================
// GameOverScene.js — ecrã final (vitória ou derrota)
// Recebe os resultados da NetworkScene e mostra: motivo do fim,
// pontuação, nós curados e os botões Jogar novamente / Menu.
// ============================================================
export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameOverScene' });
  }

  // init() recebe o objeto enviado por this.scene.start('GameOverScene', {...})
  init(data) {
    this.won = !!data.won;
    this.reason = data.reason || (this.won ? 'Rede protegida!' : 'Fim de jogo');
    this.scoreText = data.score || '000000';
    this.levelNumber = data.level || 1;
    this.cured = data.cured || 0;
    this.target = data.target || 0;
    this.health = data.health ?? 0;
  }

  create() {
    const cx = 480;
    const color = this.won ? '#37d8a1' : '#ff5366';

    this.add.text(cx, 120, this.reason, {
      fontFamily: 'Arial, sans-serif', fontSize: '52px', fontStyle: 'bold', color,
    }).setOrigin(0.5);

    this.add.text(cx, 175, `Nível ${this.levelNumber}`, {
      fontFamily: 'Arial, sans-serif', fontSize: '18px', color: '#8faac4',
    }).setOrigin(0.5);

    this.add.text(cx, 235, 'PONTUAÇÃO', {
      fontFamily: 'Arial, sans-serif', fontSize: '13px', color: '#8faac4', letterSpacing: 2,
    }).setOrigin(0.5);
    this.add.text(cx, 275, this.scoreText, {
      fontFamily: 'monospace', fontSize: '46px', fontStyle: 'bold', color: '#e5f3ff',
    }).setOrigin(0.5);

    this.add.text(cx, 330, `Nós curados: ${this.cured}/${this.target}   ·   Vida restante: ${this.health}/100`, {
      fontFamily: 'Arial, sans-serif', fontSize: '16px', color: '#b7c7d9',
    }).setOrigin(0.5);

    this.createButton(cx, 400, 'Jogar novamente  [Enter]', () => this.playAgain(), true);
    this.createButton(cx, 456, 'Voltar ao menu', () => this.scene.start('MenuScene'), false);

    // Atalho de teclado: Enter joga outra vez
    this.input.keyboard.once('keydown-ENTER', () => this.playAgain());
  }

  // Volta a começar o MESMO nível
  playAgain() {
    this.scene.start('NetworkScene', { level: this.levelNumber });
  }

  createButton(x, y, label, callback, primary) {
    const width = 260;
    const height = 44;
    const background = this.add.graphics();
    if (primary) {
      background.fillStyle(0x37d8a1, 1);
      background.fillRoundedRect(-width / 2, -height / 2, width, height, 10);
    } else {
      background.lineStyle(2, 0x8faac4, 1);
      background.strokeRoundedRect(-width / 2, -height / 2, width, height, 10);
    }
    const text = this.add.text(0, 0, label, {
      fontFamily: 'Arial, sans-serif', fontSize: '16px', fontStyle: 'bold',
      color: primary ? '#07131c' : '#e5f3ff',
    }).setOrigin(0.5);

    const button = this.add.container(x, y, [background, text]);
    button.setSize(width, height);
    button.setInteractive(
      new Phaser.Geom.Rectangle(-width / 2, -height / 2, width, height),
      Phaser.Geom.Rectangle.Contains
    );
    button.on('pointerdown', callback);
    return button;
  }
}