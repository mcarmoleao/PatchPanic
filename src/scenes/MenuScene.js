import Phaser from 'phaser';

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  create() {
    this.add.text(480, 225, 'Patch Panic', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '56px',
      fontStyle: 'bold',
      color: '#e5f3ff'
    }).setOrigin(0.5);

    this.createButton(480, 340, 'Jogar', () => {
      this.scene.start('LevelSelectScene');
    }, true);

    this.createButton(480, 410, 'Como jogar', () => {
      this.showInstructions();
    });
  }

  createButton(x, y, label, callback, primary = false, width = 290, height = 52) {
    const background = this.add.graphics();
    const drawBackground = (hovered = false) => {
      background.clear();
      if (primary) {
        background.fillStyle(hovered ? 0x55e6b2 : 0x37d8a1, 1);
        background.fillRoundedRect(-width / 2, -height / 2, width, height, 12);
      } else {
        background.lineStyle(2, hovered ? 0x37d8a1 : 0x8faac4, 1);
        background.strokeRoundedRect(-width / 2, -height / 2, width, height, 12);
      }
    };
    drawBackground();

    const text = this.add.text(0, 0, label, {
      fontFamily: 'Arial, sans-serif',
      fontSize: '16px',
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
    return button;
  }

  showInstructions() {
    this.closeModal();

    const dimmer = this.add.rectangle(480, 270, 960, 540, 0x050914, 0.82)
      .setInteractive();
    const panel = this.add.graphics();
    panel.fillStyle(0x111a2b, 1);
    panel.fillRoundedRect(-310, -180, 620, 360, 18);

    const title = this.add.text(0, -130, 'Como jogar', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '30px',
      fontStyle: 'bold',
      color: '#e5f3ff'
    }).setOrigin(0.5);

    const instructions = this.add.text(
      -270,
      -96,
      '• Propagação: Nível 1 a cada 5 s; Nível 2 a cada 7 s.\n' +
      '  Um nó infetado pode infetar um vizinho ligado.\n' +
      '• Entrar: seleciona um nó infetado e carrega em Espaço ou clica\n' +
      '  em «Entrar no nó».\n' +
      '• Na sala: elimina os malwares, vai ao terminal e carrega em E.\n' +
      '• Após o patch, o nó fica em quarentena por 8 s. Depois, fica\n' +
      '  azul, com cadeado, e imune à infeção.\n' +
      '• Vitória: resiste até o tempo acabar sem deixar toda a rede\n' +
      '  infetada. Perdes se todos os nós infetarem ou se a vida chegar a zero.',
      {
        fontFamily: 'Arial, sans-serif',
        fontSize: '15px',
        color: '#c4d2e3',
        align: 'left',
        lineSpacing: 4
      }
    ).setOrigin(0, 0);

    const closeButton = this.createButton(0, 137, 'Fechar', () => {
      this.closeModal();
    }, false, 150, 40);

    this.modalDimmer = dimmer;
    this.modal = this.add.container(480, 270, [
      panel, title, instructions, closeButton
    ]);
  }

  closeModal() {
    if (this.modal) {
      this.modal.destroy();
      this.modal = undefined;
    }
    if (this.modalDimmer) {
      this.modalDimmer.destroy();
      this.modalDimmer = undefined;
    }
  }
}
