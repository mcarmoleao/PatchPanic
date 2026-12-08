import Phaser from 'phaser';

export default class LevelSelectScene extends Phaser.Scene {
  constructor() {
    super({ key: 'LevelSelectScene' });
  }

  create() {
    this.add.text(480, 95, 'Escolhe um nível', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '40px',
      fontStyle: 'bold',
      color: '#e5f3ff'
    }).setOrigin(0.5);

    this.add.text(480, 145, 'Seleciona a rede que queres proteger', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
      color: '#9ab0c9'
    }).setOrigin(0.5);

    this.createLevelCard(295, 300, {
      level: 1,
      title: 'Nível 1'
    });

    this.createLevelCard(665, 300, {
      level: 2,
      title: 'Nível 2'
    });

    this.createButton(480, 480, 'Voltar ao menu', () => {
      this.scene.start('MenuScene');
    }, false, 220, 44);
  }

  createLevelCard(x, y, { level, title }) {
    const width = 260;
    const height = 116;
    const background = this.add.graphics();
    const drawBackground = (hovered = false) => {
      background.clear();
      background.fillStyle(hovered ? 0x17263a : 0x111a2b, 1);
      background.fillRoundedRect(-width / 2, -height / 2, width, height, 18);
      background.lineStyle(2, hovered ? 0x37d8a1 : 0x344862, 1);
      background.strokeRoundedRect(-width / 2, -height / 2, width, height, 18);
    };
    drawBackground();

    const heading = this.add.text(0, -18, title, {
      fontFamily: 'Arial, sans-serif',
      fontSize: '28px',
      fontStyle: 'bold',
      color: '#e5f3ff'
    }).setOrigin(0.5);

    const callToAction = this.add.text(0, 28, 'Jogar', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
      fontStyle: 'bold',
      color: '#37d8a1'
    }).setOrigin(0.5);

    this.add.container(x, y, [
      background, heading, callToAction
    ]);

    const hitTarget = this.add.rectangle(x, y, width, height, 0xffffff, 0)
      .setInteractive({ useHandCursor: true });
    hitTarget.on('pointerover', () => drawBackground(true));
    hitTarget.on('pointerout', () => drawBackground());
    hitTarget.on('pointerdown', () => {
      this.scene.start('NetworkScene', { level });
    });
  }

  createButton(x, y, label, callback, primary, width, height) {
    const background = this.add.graphics();
    const drawBackground = (hovered = false) => {
      background.clear();
      if (primary) {
        background.fillStyle(hovered ? 0x55e6b2 : 0x37d8a1, 1);
        background.fillRoundedRect(-width / 2, -height / 2, width, height, 10);
      } else {
        background.lineStyle(2, hovered ? 0x37d8a1 : 0x8faac4, 1);
        background.strokeRoundedRect(-width / 2, -height / 2, width, height, 10);
      }
    };
    drawBackground();

    const text = this.add.text(0, 0, label, {
      fontFamily: 'Arial, sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
      color: primary ? '#07131c' : '#e5f3ff'
    }).setOrigin(0.5);

    const button = this.add.container(x, y, [background, text]);
    button.setSize(width, height);
    button.setInteractive(
      new Phaser.Geom.Rectangle(-width / 2, -height / 2, width, height),
      Phaser.Geom.Rectangle.Contains
    );
    button.on('pointerover', () => drawBackground(true));
    button.on('pointerout', () => drawBackground());
    button.on('pointerdown', callback);
  }
}
