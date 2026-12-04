import Phaser from 'phaser';

const gameConfig = {
  type: Phaser.AUTO,
  width: 960,
  height: 540,
  backgroundColor: '#0b1020',
  parent: 'game',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  scene: {
    create() {
      this.add.text(480, 235, 'Patch Panic', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '48px',
        fontStyle: 'bold',
        color: '#e5f3ff'
      }).setOrigin(0.5);

      this.add.text(480, 300, 'O jogo está a arrancar.', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '20px',
        color: '#8faac4'
      }).setOrigin(0.5);
    }
  }
};

new Phaser.Game(gameConfig);
