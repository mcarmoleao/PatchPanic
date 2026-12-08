import Phaser from 'phaser';
import sfxVictory from '../audio/victory.mp3';

const COLORS = {
  healthy: 0x37d8a1,
  infected: 0xff5366,
  quarantine: 0xffba39,
  cured: 0x4f9dff,
  link: 0x263954,
  text: '#e5f3ff'
};

const NODE_POSITIONS = [
  { x: 165, y: 190 },
  { x: 335, y: 140 },
  { x: 500, y: 220 },
  { x: 665, y: 140 },
  { x: 825, y: 220 },
  { x: 665, y: 330 },
  { x: 825, y: 400 },
  { x: 335, y: 410 },
  { x: 165, y: 330 }
];

const CONNECTIONS = [
  [0, 1], [0, 2], [0, 8],
  [1, 2], [1, 7],
  [2, 3], [2, 5], [2, 7],
  [3, 4], [3, 5],
  [4, 5], [4, 6],
  [5, 6], [5, 7],
  [7, 8]
];

const LEVELS = {
  1: {
    nodeCount: 7,
    initialInfected: [1, 2],
    timeLimit: 120,
    spreadInterval: 5000,
    spreadChance: 0.4
  },
  2: {
    nodeCount: 9,
    initialInfected: [1, 6],
    timeLimit: 150,
    spreadInterval: 7000,
    spreadChance: 0.35
  }
};

export default class NetworkScene extends Phaser.Scene {
  constructor() {
    super({ key: 'NetworkScene' });
  }

  init(data) {
    this.levelNumber = data && data.level === 2 ? 2 : 1;
  }

  preload() {
    if (!this.cache.audio.exists('sfx_victory')) {
      this.load.audio('sfx_victory', sfxVictory);
    }
  }

  create() {
    this.levelConfig = LEVELS[this.levelNumber];
    this.score = 0;
    this.health = 100;           // vida do herói (0 a 100)         
    this.roomActive = false;     // true enquanto a sala do nó está aberta
    this.timeLeft = this.levelConfig.timeLimit;
    this.selectedNode = undefined;
    this.ended = false;
    this.nodes = NODE_POSITIONS.slice(0, this.levelConfig.nodeCount).map((position, id) => ({
      id,
      ...position,
      status: this.levelConfig.initialInfected.includes(id) ? 'infected' : 'healthy'
    }));
    this.connections = CONNECTIONS.filter(([fromId, toId]) =>
      fromId < this.nodes.length && toId < this.nodes.length
    );

    this.drawHud();
    this.linkGraphics = this.add.graphics();
    this.createNodes();
    this.drawConnections();
    this.drawLegend();
    this.createBackButton();
    this.createActionButton();
    this.input.keyboard.on('keydown-SPACE', () => this.treatSelectedNode(true));

    this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: this.tickClock,
      callbackScope: this
    });
    this.time.addEvent({
      delay: this.levelConfig.spreadInterval,
      loop: true,
      callback: this.spreadInfection,
      callbackScope: this
    });
  }

  drawHud() {
    this.add.text(42, 23, 'PONTUAÇÃO', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '11px',
      color: '#8faac4',
      letterSpacing: 2
    });
    this.scoreText = this.add.text(42, 43, this.formatScore(), {
      fontFamily: 'monospace',
      fontSize: '27px',
      fontStyle: 'bold',
      color: COLORS.text
    });

    this.progressText = this.add.text(480, 24, '', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '14px',
      fontStyle: 'bold',
      color: COLORS.text
    }).setOrigin(0.5);
    this.add.text(350, 60, 'TEMPO', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '11px',
      color: '#8faac4',
      letterSpacing: 2
    });
    this.timerText = this.add.text(610, 60, '', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: COLORS.text
    }).setOrigin(1, 0);

    this.add.rectangle(350, 83, 260, 10, 0x172238)
      .setOrigin(0, 0.5);
    this.timerFill = this.add.rectangle(350, 83, 260, 10, 0xffba39)
      .setOrigin(0, 0.5);

    // Barra de vida do herói
    this.add.text(790, 22, 'VIDA', {
      fontFamily: 'Arial, sans-serif', fontSize: '11px', color: '#8faac4', letterSpacing: 2
    });
    this.add.rectangle(790, 46, 130, 12, 0x172238).setOrigin(0, 0.5);
    this.healthFill = this.add.rectangle(790, 46, 130, 12, 0x37d8a1).setOrigin(0, 0.5);
    this.healthText = this.add.text(790, 56, '', {
      fontFamily: 'monospace', fontSize: '12px', color: COLORS.text
    });

    this.selectionText = this.add.text(480, 111, 'Seleciona um nó da rede', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '14px',
      color: '#9ab0c9'
    }).setOrigin(0.5);
    this.feedbackText = this.add.text(480, 454, '', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#e5f3ff'
    }).setOrigin(0.5);

    this.refreshHud();
  }

  createBackButton() {
    const width = 94;
    const height = 24;
    const background = this.add.graphics();
    const drawBackground = (hovered = false) => {
      background.clear();
      background.fillStyle(hovered ? 0x1b2a47 : 0x111a2b, 1);
      background.lineStyle(1, hovered ? 0x37d8a1 : 0x8faac4, 1);
      background.fillRoundedRect(-width / 2, -height / 2, width, height, 6);
      background.strokeRoundedRect(-width / 2, -height / 2, width, height, 6);
    };
    drawBackground();

    const label = this.add.text(0, 0, '←  Voltar', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#e5f3ff'
    }).setOrigin(0.5);

    this.add.container(75, 515, [background, label]);
    const hitTarget = this.add.rectangle(75, 515, width, height, 0xffffff, 0)
      .setInteractive({ useHandCursor: true });
    hitTarget.on('pointerover', () => drawBackground(true));
    hitTarget.on('pointerout', () => drawBackground());
    hitTarget.on('pointerdown', () => this.scene.start('MenuScene'));
  }

  createNodes() {
    this.nodes.forEach((node) => {
      node.circle = this.add.circle(node.x, node.y, 17, this.statusColor(node.status))
        .setStrokeStyle(2, 0x0b1020, 1)
        .setInteractive({ useHandCursor: true });
      node.ring = this.add.circle(node.x, node.y, 25, 0xffffff, 0)
        .setStrokeStyle(2, 0xffffff, 1)
        .setVisible(false);
      node.symbol = this.add.text(node.x, node.y, this.statusSymbol(node.status), {
        fontFamily: 'Arial, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#07131c'
      }).setOrigin(0.5);

      node.circle.on('pointerover', () => node.circle.setScale(1.12));
      node.circle.on('pointerout', () => node.circle.setScale(1));
      node.circle.on('pointerdown', () => this.selectNode(node));
    });
  }

  drawConnections() {
    this.linkGraphics.clear();

    this.connections.forEach(([fromId, toId]) => {
      const from = this.nodes[fromId];
      const to = this.nodes[toId];
      const quarantined = from.status === 'quarantine' || to.status === 'quarantine';
      const infected = from.status === 'infected' || to.status === 'infected';
      const cured = from.status === 'cured' || to.status === 'cured';

      if (quarantined) {
        this.linkGraphics.lineStyle(2, COLORS.quarantine, 0.95);
        const distance = Phaser.Math.Distance.Between(from.x, from.y, to.x, to.y);
        const segments = Math.ceil(distance / 16);
        for (let segment = 0; segment < segments; segment += 2) {
          const start = segment / segments;
          const end = Math.min(segment + 1, segments) / segments;
          this.linkGraphics.lineBetween(
            Phaser.Math.Linear(from.x, to.x, start),
            Phaser.Math.Linear(from.y, to.y, start),
            Phaser.Math.Linear(from.x, to.x, end),
            Phaser.Math.Linear(from.y, to.y, end)
          );
        }
      } else {
        const color = infected ? COLORS.infected : cured ? COLORS.cured : COLORS.link;
        this.linkGraphics.lineStyle(2, color, 1);
        this.linkGraphics.lineBetween(from.x, from.y, to.x, to.y);
      }
    });
  }

  drawLegend() {
    const items = [
      { x: 48, color: COLORS.healthy, label: 'Saudável' },
      { x: 160, color: COLORS.infected, label: 'Infetado' },
      { x: 270, color: COLORS.quarantine, label: 'Quarentena' },
      { x: 390, color: COLORS.cured, label: 'Imune' }
    ];

    items.forEach((item) => {
      const dot = this.add.circle(item.x, 480, 6, item.color);
      if (item.ring) dot.setStrokeStyle(2, 0xffffff, 1);
      this.add.text(item.x + 14, 473, item.label, {
        fontFamily: 'Arial, sans-serif',
        fontSize: '12px',
        color: '#b7c7d9'
      });
    });
  }

  createActionButton() {
    const width = 250;
    const height = 46;
    const background = this.add.graphics();
    const drawBackground = (hovered = false) => {
      background.clear();
      background.fillStyle(hovered ? 0x55e6b2 : 0x37d8a1, 1);
      background.fillRoundedRect(-width / 2, -height / 2, width, height, 10);
    };
    drawBackground();

    const label = this.add.text(0, 0, 'Entrar no nó  [Space]', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#07131c'
    }).setOrigin(0.5);

    this.actionButton = this.add.container(810, 505, [background, label]);
    this.actionButton.setSize(width, height);
    this.actionButton.setInteractive(
      new Phaser.Geom.Rectangle(-width / 2, -height / 2, width, height),
      Phaser.Geom.Rectangle.Contains
    );
    this.actionButton.on('pointerover', () => drawBackground(true));
    this.actionButton.on('pointerout', () => drawBackground());
    this.actionButton.on('pointerdown', () => this.treatSelectedNode());
  }

  selectNode(node) {
    if (this.ended) {
      return;
    }
    if (this.selectedNode) {
      this.selectedNode.ring.setVisible(false);
    }

    this.selectedNode = node;
    node.ring.setVisible(true);
    const status = {
      healthy: 'SAUDÁVEL',
      infected: 'INFETADO',
      quarantine: 'EM QUARENTENA',
      cured: 'CURADO / IMUNE'
    }[node.status];
    this.selectionText.setText(`Nó ${String(node.id + 1).padStart(2, '0')}  ·  ${status}`);
  }

  treatSelectedNode(enteredWithSpace = false) {
    const node = this.selectedNode;
    if (this.ended || this.roomActive) {
      return;
    }
    if (!node) {
      this.showFeedback('Seleciona primeiro um nó infetado.');
      return;
    }
    if (node.status !== 'infected') {
      this.showFeedback('Só podes tratar um nó infetado.');
      return;
    }

    this.roomActive = true;
    this.input.enabled = false; // o mapa deixa de reagir ao rato enquanto a sala está aberta
    this.scene.launch('RoomScene', {
      nodeId: node.id,
      level: this.levelNumber,
      enteredWithSpace
    });
  }

  // A RoomScene chama isto quando fecha. success = true se o patch foi aplicado.
  onRoomFinished(nodeId, success) {
    this.roomActive = false;
    this.input.enabled = true;
    if (this.ended) {
      return;
    }
    if (!success) {
      this.showFeedback('Saíste do nó sem aplicar o patch.');
      return;
    }

    const node = this.nodes[nodeId];
    if (node.status !== 'infected') {
      return;
    }

    node.status = 'quarantine';
    this.updateNode(node);
    this.score += 120;
    this.refreshHud();
    if (this.nodes.every((currentNode) => currentNode.status !== 'infected')) {
      this.finishGame(true);
      return;
    }

    this.showFeedback('Patch aplicado. Nó protegido em quarentena.');

    this.time.delayedCall(8000, () => {
      if (this.ended || node.status !== 'quarantine') {
        return;
      }
      node.status = 'cured';
      this.updateNode(node);
      this.refreshHud();
      this.showFeedback('Nó curado e imune. A infeção já não o pode atingir.');
    });
  }

  // Usados pela sala do nó
  addScore(points) {
    this.score += points;
    this.refreshHud();
  }

  takeDamage(amount) {
    this.health = Math.max(0, this.health - amount);
    this.score -= 30;
    this.refreshHud();
    if (this.health === 0) {
      this.finishGame(false);
    }
    return this.health;
  }

  updateNode(node) {
    node.circle.setFillStyle(this.statusColor(node.status));
    node.symbol.setText(this.statusSymbol(node.status));
    node.ring.setVisible(node === this.selectedNode);
    const cured = node.status === 'cured';
    node.circle.setStrokeStyle(cured ? 3 : 2, cured ? 0xb7dcff : 0x0b1020, 1);
    this.drawConnections();
    if (node === this.selectedNode) {
      const status = {
        healthy: 'SAUDÁVEL',
        infected: 'INFETADO',
        quarantine: 'EM QUARENTENA',
        cured: 'CURADO / IMUNE'
      }[node.status];
      this.selectionText.setText(`Nó ${String(node.id + 1).padStart(2, '0')}  ·  ${status}`);
    }
  }

  spreadInfection() {
    if (this.ended) {
      return;
    }

    const infectedNodes = this.nodes.filter((node) => node.status === 'infected');
    let newlyInfected = 0;

    infectedNodes.forEach((infectedNode) => {
      if (Math.random() >= this.levelConfig.spreadChance) {
        return;
      }

      const adjacentHealthy = this.connections
        .filter(([fromId, toId]) => fromId === infectedNode.id || toId === infectedNode.id)
        .map(([fromId, toId]) => this.nodes[fromId === infectedNode.id ? toId : fromId])
        .filter((node) => node.status === 'healthy');

      if (adjacentHealthy.length === 0) {
        return;
      }

      const nextNode = Phaser.Utils.Array.GetRandom(adjacentHealthy);
      nextNode.status = 'infected';
      this.updateNode(nextNode);
      newlyInfected += 1;
    });

    if (newlyInfected > 0) {
      this.score -= newlyInfected * 40;
      this.refreshHud();
      this.showFeedback('O malware propagou-se pela rede!');
    }

    // A rede só é comprometida quando TODOS os nós estão infetados
    if (this.isNetworkFullyInfected()) {
      this.finishGame(false);
    }
  }

  isNetworkFullyInfected() {
    return this.nodes.every((node) => node.status === 'infected');
  }

  tickClock() {
    if (this.ended) {
      return;
    }
    this.timeLeft -= 1;
    this.refreshHud();
    if (this.timeLeft <= 0) {
      this.finishGame(!this.isNetworkFullyInfected());
    }
  }

  refreshHud() {
    this.scoreText.setText(this.formatScore());
    this.healthFill.setScale(this.health / 100, 1);
    this.healthFill.setFillStyle(this.health <= 30 ? COLORS.infected : COLORS.healthy);
    this.healthText.setText(`${this.health}/100`);
    this.progressText.setText(
      `NÍVEL ${this.levelNumber}`
    );
    const minutes = Math.floor(this.timeLeft / 60);
    const seconds = this.timeLeft % 60;
    this.timerText.setText(`${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`);
    this.timerFill.width = 260 * Math.max(0, this.timeLeft / this.levelConfig.timeLimit);
    this.timerFill.setFillStyle(this.timeLeft <= 20 ? COLORS.infected : COLORS.quarantine);
  }

  showFeedback(message) {
    this.feedbackText.setText(message).setAlpha(1);
    this.tweens.killTweensOf(this.feedbackText);
    this.tweens.add({
      targets: this.feedbackText,
      alpha: 0,
      delay: 2400,
      duration: 500
    });
  }

  finishGame(won) {
    if (this.ended) {
      return;
    }
    this.ended = true;
    if (won) {
      this.sound.play('sfx_victory', { volume: 0.6 });
    }
    this.time.removeAllEvents();
    this.scene.stop('RoomScene');  // se a sala estiver aberta, fecha-a
    this.roomActive = false;
    this.input.enabled = true;     // volta a ligar o rato para os botões do ecrã final

    this.add.rectangle(480, 270, 960, 540, 0x050914, 0.82)
      .setInteractive();
    const panel = this.add.graphics();
    panel.fillStyle(0x111a2b, 1);
    panel.fillRoundedRect(-250, -145, 500, 290, 18);
    const title = this.add.text(0, -70, won ? 'Rede protegida!' : (this.health === 0 ? 'Herói derrotado' : 'Rede comprometida'), {
      fontFamily: 'Arial, sans-serif',
      fontSize: '30px',
      fontStyle: 'bold',
      color: won ? '#37d8a1' : '#ff5366'
    }).setOrigin(0.5);
    const result = this.add.text(0, -15, `Pontuação: ${this.formatScore()}`, {
      fontFamily: 'Arial, sans-serif',
      fontSize: '19px',
      color: COLORS.text
    }).setOrigin(0.5);
    const restart = this.createOverlayButton(0, 48, 'Jogar novamente', () => {
      this.scene.restart({ level: this.levelNumber });
    });
    const menu = this.createOverlayButton(0, 105, 'Voltar ao menu', () => {
      this.scene.start('MenuScene');
    }, false);
    this.add.container(480, 270, [panel, title, result, restart, menu]);
  }

  createOverlayButton(x, y, label, callback, primary = true) {
    const width = 230;
    const height = 42;
    const background = this.add.graphics();
    if (primary) {
      background.fillStyle(0x37d8a1, 1);
      background.fillRoundedRect(-width / 2, -height / 2, width, height, 9);
    } else {
      background.lineStyle(2, 0x8faac4, 1);
      background.strokeRoundedRect(-width / 2, -height / 2, width, height, 9);
    }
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
    button.on('pointerdown', callback);
    return button;
  }

  formatScore() {
    return String(Math.max(0, this.score)).padStart(6, '0');
  }

  statusColor(status) {
    return COLORS[status];
  }

  statusSymbol(status) {
    return {
      healthy: '✓',
      infected: '×',
      quarantine: '||',
      cured: '★'
    }[status];
  }
}
