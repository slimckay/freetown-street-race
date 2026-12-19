class PauseScene extends Phaser.Scene {
  constructor() {
    super('PauseScene');
  }

  create() {
    const { width, height } = this.scale;

    this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.6)
      .setOrigin(0.5)
      .setDepth(0);

    this.add.text(width / 2, height / 2 - 30, 'PAUSED', {
      fontSize: '48px',
      color: '#ffffff',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(1);

    this.add.text(width / 2, height / 2 + 40, 'Press P or ESC to resume', {
      fontSize: '20px',
      color: '#cccccc',
    }).setOrigin(0.5).setDepth(1);

    this.keyP = this.input.keyboard.addKey('P');
    this.keyEsc = this.input.keyboard.addKey('ESC');
  }

  update() {
    if (
      Phaser.Input.Keyboard.JustDown(this.keyP) ||
      Phaser.Input.Keyboard.JustDown(this.keyEsc)
    ) {
      this.scene.resume('GameScene');
      this.scene.stop();
    }
  }
}